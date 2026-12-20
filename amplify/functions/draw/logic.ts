// Pure draw + dropout logic. No AWS imports so it can be unit tested anywhere.

export type Pair = [string, string];
export type Assignments = Record<string, string>; // giverId -> recipientId

export class DrawError extends Error {}

const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

function excludedSet(exclusions: Pair[]): Set<string> {
  return new Set(exclusions.map(([a, b]) => key(a, b)));
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Randomised backtracking: every member gives to exactly one and receives from exactly one. */
export function draw(
  members: string[],
  exclusions: Pair[],
  rng: () => number = Math.random,
): Assignments {
  if (new Set(members).size !== members.length) throw new DrawError('Duplicate members');
  if (members.length < 3) throw new DrawError('Need at least 3 people');
  const bad = excludedSet(exclusions);
  // Most constrained givers first keeps backtracking small.
  const allowed = (g: string, r: string) => g !== r && !bad.has(key(g, r));
  const givers = [...members].sort(
    (a, b) => members.filter((r) => allowed(a, r)).length - members.filter((r) => allowed(b, r)).length,
  );
  const used = new Set<string>();
  const result: Assignments = {};
  let steps = 0;

  const solve = (i: number): boolean => {
    if (i === givers.length) return true;
    if (++steps > 200_000) return false;
    const g = givers[i];
    for (const r of shuffle(members, rng)) {
      if (used.has(r) || !allowed(g, r)) continue;
      used.add(r);
      result[g] = r;
      if (solve(i + 1)) return true;
      used.delete(r);
      delete result[g];
    }
    return false;
  };

  if (!solve(0)) throw new DrawError('No valid draw exists. Too many exclusions.');
  return result;
}

export type DropoutResult = {
  assignments: Assignments;
  /** givers whose recipient changed: the only people who need a new reveal */
  changed: string[];
};

/**
 * Remove `dropout`. G (who gave to X) takes over X's recipient R.
 * If G->R is forbidden, swap with another pair A->B so that G->B and A->R are both allowed.
 * Throws if no local fix exists; the organiser then redraws.
 */
export function handleDropout(
  assignments: Assignments,
  dropout: string,
  exclusions: Pair[],
): DropoutResult {
  if (!(dropout in assignments)) throw new DrawError('Not in this draw');
  const bad = excludedSet(exclusions);
  const ok = (g: string, r: string) => g !== r && !bad.has(key(g, r));

  const next: Assignments = { ...assignments };
  const R = next[dropout];
  delete next[dropout];
  const G = Object.keys(next).find((g) => next[g] === dropout)!;

  if (Object.keys(next).length < 2) throw new DrawError('Too few people left. Redraw.');

  if (ok(G, R)) {
    next[G] = R;
    return { assignments: next, changed: [G] };
  }
  for (const A of Object.keys(next)) {
    if (A === G) continue;
    const B = next[A];
    if (ok(G, B) && ok(A, R)) {
      next[G] = B;
      next[A] = R;
      return { assignments: next, changed: [G, A] };
    }
  }
  throw new DrawError('No clean fix for this dropout. With so few people left, the exclusions leave no valid pairing. Remove an exclusion or add a person, then use Reset and redraw.');
}

// ---------- anonymous chat between a Santa and their giftee ----------
export type ChatRow = { giverId: string; recipientId: string; fromGiver: boolean; text: string; at: string };
export type ChatLine = { from: 'me' | 'santa' | 'giftee'; text: string; at: string };
export type ChatView = {
  /** Thread with the person I am gifting. */
  asSanta: ChatLine[];
  /** Thread with whoever is gifting me. Never carries an id or a name. */
  asGiftee: ChatLine[];
};

/**
 * Builds what ONE caller may see. Rows are mapped to plain lines, so no giver id,
 * recipient id or name can leak to the client.
 * - Giver side: only messages of the pair (me, my current recipient).
 * - Giftee side: every message addressed to me, all labelled "santa". Messages from an
 *   earlier Santa stay, so a dropout or swap never shows who the new Santa is.
 */
export function buildChat(me: string, assignments: Assignments, rows: ChatRow[]): ChatView {
  const myRecipient = assignments[me];
  const byTime = (a: ChatRow, b: ChatRow) => a.at.localeCompare(b.at);
  const asSanta = rows
    .filter((r) => r.giverId === me && r.recipientId === myRecipient)
    .sort(byTime)
    .map((r) => ({ from: (r.fromGiver ? 'me' : 'giftee') as ChatLine['from'], text: r.text, at: r.at }));
  const asGiftee = rows
    .filter((r) => r.recipientId === me)
    .sort(byTime)
    .map((r) => ({ from: (r.fromGiver ? 'santa' : 'me') as ChatLine['from'], text: r.text, at: r.at }));
  return { asSanta, asGiftee };
}
