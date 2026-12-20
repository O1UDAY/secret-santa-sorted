import type { Schema } from '../../data/resource';
import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import { getAmplifyDataClientConfig } from '@aws-amplify/backend/function/runtime';
import { env } from '$amplify/env/santa';
import { draw, handleDropout, buildChat, DrawError, type Assignments, type Pair } from './logic';

// Amplify's deep model types overflow the compiler when compared across functions.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
let client: ReturnType<typeof generateClient<Schema>> | undefined;
async function db(): Promise<Db> {
  if (!client) {
    const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env);
    Amplify.configure(resourceConfig, libraryOptions);
    client = generateClient<Schema>({ authMode: 'iam' });
  }
  return client;
}

class UserError extends Error {}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function listAll(fn: (token?: string | null) => Promise<{ data: any[]; nextToken?: string | null }>) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const out: any[] = [];
  let token: string | null | undefined;
  do {
    const r = await fn(token);
    out.push(...r.data);
    token = r.nextToken;
  } while (token);
  return out;
}

const newCode = () => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
};

async function load(c: Db, code: string) {
  const g = (await c.models.Group.get({ id: code })).data;
  if (!g) throw new UserError('Group not found. Check the code.');
  const [members, exclusions, assigns] = await Promise.all([
    listAll((t) => c.models.Member.list({ filter: { groupId: { eq: code } }, nextToken: t })),
    listAll((t) => c.models.Exclusion.list({ filter: { groupId: { eq: code } }, nextToken: t })),
    listAll((t) => c.models.Assignment.list({ filter: { groupId: { eq: code } }, nextToken: t })),
  ]);
  return { g, members, exclusions, assigns };
}

async function loadMessages(c: Db, code: string) {
  const rows = await listAll((t) => c.models.Message.list({ filter: { groupId: { eq: code } }, nextToken: t }));
  return rows.map((r) => ({ id: r.id as string, giverId: r.giverId as string, recipientId: r.recipientId as string, fromGiver: !!r.fromGiver, text: r.text as string, at: String(r.createdAt ?? '') }));
}

async function wipeMessages(c: Db, code: string) {
  for (const m of await loadMessages(c, code)) await c.models.Message.delete({ id: m.id });
}

async function view(c: Db, code: string, me: string) {
  const { g, members, exclusions, assigns } = await load(c, code);
  const mine = members.find((m) => m.userId === me);
  if (!mine) throw new UserError('You are not in this group.');
  const nameOf = (id: string) => members.find((m) => m.userId === id)?.name ?? 'Unknown';
  const isOwner = g.ownerId === me;
  const myAssign = assigns.find((x) => x.giverId === me);
  const recipient = myAssign ? members.find((m) => m.userId === myAssign.recipientId) : undefined;
  return {
    code,
    name: g.name,
    budget: g.budget,
    status: g.status,
    isOwner,
    me,
    members: members.map((m) => ({ id: m.userId, name: m.name })),
    // exclusions are organiser-only configuration, not secret pairs
    exclusions: isOwner
      ? exclusions.map((e) => ({ id: e.id, a: nameOf(e.memberA), b: nameOf(e.memberB), aId: e.memberA, bId: e.memberB }))
      : [],
    myWishlist: mine.wishlist ?? '',
    // The ONLY pair information any caller ever receives: their own.
    myRecipient: recipient ? { name: recipient.name, wishlist: recipient.wishlist ?? '' } : null,
    myRecipientChanged: myAssign?.changed ?? false,
    drawReady: g.status === 'open' && members.length >= 3,
  };
}

export const handler: Schema['santa']['functionHandler'] = async (event) => {
  const me = (event.identity as { sub?: string } | null)?.sub;
  if (!me) throw new Error('Not signed in');
  const p = JSON.parse(event.arguments.payload ?? '{}');
  const c = await db();
  const code: string = (p.code ?? '').toString().toUpperCase();

  try {
    const needOwner = async () => {
      const { g } = await load(c, code);
      if (g.ownerId !== me) throw new UserError('Only the organiser can do that.');
      return g;
    };

    switch (event.arguments.action) {
      case 'create': {
        if (!p.name || !p.myName) throw new UserError('Group name and your name are required.');
        const id = newCode();
        await c.models.Group.create({ id, name: String(p.name).slice(0, 60), budget: String(p.budget ?? '').slice(0, 30), ownerId: me, status: 'open' });
        await c.models.Member.create({ id: `${id}#${me}`, groupId: id, userId: me, name: String(p.myName).slice(0, 40), wishlist: '' });
        return JSON.stringify(await view(c, id, me));
      }
      case 'join': {
        const { g, members } = await load(c, code);
        const already = members.some((m) => m.userId === me);
        if (!already && g.status !== 'open') throw new UserError('This draw already happened.');
        if (!already && !p.myName) throw new UserError('Your name is required.');
        if (!already) {
          await c.models.Member.create({ id: `${code}#${me}`, groupId: code, userId: me, name: String(p.myName).slice(0, 40), wishlist: '' });
        }
        return JSON.stringify(await view(c, code, me));
      }
      case 'mine': {
        const mems = await listAll((t) => c.models.Member.list({ filter: { userId: { eq: me } }, nextToken: t }));
        const groups = [];
        for (const m of mems) {
          const g = (await c.models.Group.get({ id: m.groupId })).data;
          if (g) groups.push({ code: g.id, name: g.name, status: g.status, isOwner: g.ownerId === me });
        }
        return JSON.stringify(groups);
      }
      case 'get':
        return JSON.stringify(await view(c, code, me));
      case 'wishlist': {
        const { members } = await load(c, code);
        if (!members.some((m) => m.userId === me)) throw new UserError('You are not in this group.');
        await c.models.Member.update({ id: `${code}#${me}`, wishlist: String(p.items ?? '').slice(0, 1000) });
        return JSON.stringify(await view(c, code, me));
      }
      case 'exclude': {
        await needOwner();
        const { members, exclusions } = await load(c, code);
        const ids = members.map((m) => m.userId);
        if (!ids.includes(p.a) || !ids.includes(p.b) || p.a === p.b) throw new UserError('Pick two different members.');
        const dupe = exclusions.some((e) => (e.memberA === p.a && e.memberB === p.b) || (e.memberA === p.b && e.memberB === p.a));
        if (!dupe) await c.models.Exclusion.create({ groupId: code, memberA: p.a, memberB: p.b });
        return JSON.stringify(await view(c, code, me));
      }
      case 'unexclude': {
        await needOwner();
        await c.models.Exclusion.delete({ id: String(p.id) });
        return JSON.stringify(await view(c, code, me));
      }
      case 'draw': {
        const g = await needOwner();
        if (g.status !== 'open') throw new UserError('Already drawn.');
        const { members, exclusions } = await load(c, code);
        const pairs: Pair[] = exclusions.map((e) => [e.memberA, e.memberB]);
        const result = draw(members.map((m) => m.userId), pairs);
        for (const [giver, recipient] of Object.entries(result)) {
          await c.models.Assignment.create({ id: `${code}#${giver}`, groupId: code, giverId: giver, recipientId: recipient, changed: false });
        }
        await c.models.Group.update({ id: code, status: 'drawn' });
        return JSON.stringify(await view(c, code, me));
      }
      case 'redraw': {
        const g = await needOwner();
        if (g.status !== 'drawn') throw new UserError('Nothing to redraw yet.');
        const { assigns } = await load(c, code);
        for (const x of assigns) {
          await c.models.Assignment.delete({ id: x.id });
        }
        await wipeMessages(c, code);
        await c.models.Group.update({ id: code, status: 'open' });
        return JSON.stringify(await view(c, code, me));
      }
      case 'chat_get': {
        const { g, members, assigns } = await load(c, code);
        if (!members.some((m) => m.userId === me)) throw new UserError('You are not in this group.');
        if (g.status !== 'drawn') return JSON.stringify({ asSanta: [], asGiftee: [], giftee: null });
        const map: Assignments = Object.fromEntries(assigns.map((x) => [x.giverId, x.recipientId]));
        const chat = buildChat(me, map, await loadMessages(c, code));
        const gifteeName = members.find((m) => m.userId === map[me])?.name ?? null;
        return JSON.stringify({ ...chat, giftee: gifteeName });
      }
      case 'chat_send': {
        const { g, members, assigns } = await load(c, code);
        if (!members.some((m) => m.userId === me)) throw new UserError('You are not in this group.');
        if (g.status !== 'drawn') throw new UserError('Chat opens after the draw.');
        const text = String(p.text ?? '').trim().slice(0, 300);
        if (!text) throw new UserError('Write a message first.');
        const map: Assignments = Object.fromEntries(assigns.map((x) => [x.giverId, x.recipientId]));
        let giverId: string;
        let recipientId: string;
        let fromGiver: boolean;
        if (p.as === 'santa') {
          giverId = me; recipientId = map[me]; fromGiver = true;
        } else {
          const gv = assigns.find((x) => x.recipientId === me);
          if (!gv) throw new UserError('Nobody is gifting you yet.');
          giverId = gv.giverId; recipientId = me; fromGiver = false;
        }
        if (!recipientId) throw new UserError('You have no pick yet.');
        const rows = await loadMessages(c, code);
        if (rows.filter((r) => r.giverId === giverId && r.recipientId === recipientId).length >= 50) {
          throw new UserError('This chat is full.');
        }
        await c.models.Message.create({ groupId: code, giverId, recipientId, fromGiver, text });
        const chat = buildChat(me, map, await loadMessages(c, code));
        const gifteeName = members.find((m) => m.userId === map[me])?.name ?? null;
        return JSON.stringify({ ...chat, giftee: gifteeName });
      }
      case 'delete': {
        await needOwner();
        const { members, exclusions, assigns } = await load(c, code);
        for (const x of assigns) await c.models.Assignment.delete({ id: x.id });
        for (const x of exclusions) await c.models.Exclusion.delete({ id: x.id });
        for (const x of members) await c.models.Member.delete({ id: x.id });
        await wipeMessages(c, code);
        await c.models.Group.delete({ id: code });
        return JSON.stringify({ deleted: true });
      }
      case 'dropout': {
        const g = await needOwner();
        const out: string = p.memberId;
        const { members, exclusions, assigns } = await load(c, code);
        if (!members.some((m) => m.userId === out)) throw new UserError('Not a member.');
        if (out === g.ownerId) throw new UserError('The organiser cannot drop out.');
        if (g.status === 'drawn') {
          const current: Assignments = Object.fromEntries(assigns.map((x) => [x.giverId, x.recipientId]));
          const pairs: Pair[] = exclusions.map((e) => [e.memberA, e.memberB]);
          const r = handleDropout(current, out, pairs); // throws DrawError if the organiser must redraw
          for (const giver of r.changed) {
            await c.models.Assignment.update({ id: `${code}#${giver}`, recipientId: r.assignments[giver], changed: true });
          }
          await c.models.Assignment.delete({ id: `${code}#${out}` });
        }
        for (const e of exclusions.filter((e) => e.memberA === out || e.memberB === out)) {
          await c.models.Exclusion.delete({ id: e.id });
        }
        await c.models.Member.delete({ id: `${code}#${out}` });
        return JSON.stringify(await view(c, code, me));
      }
      default:
        throw new UserError('Unknown action');
    }
  } catch (e) {
    if (e instanceof UserError || e instanceof DrawError) throw new Error(e.message);
    console.error(e);
    throw new Error('Something went wrong. Try again.');
  }
};
