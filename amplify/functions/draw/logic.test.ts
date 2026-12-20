import { test } from 'node:test';
import assert from 'node:assert/strict';
import { draw, handleDropout, DrawError, type Pair, type Assignments } from './logic';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `u${i}`);

function assertValid(a: Assignments, members: string[], ex: Pair[]) {
  assert.deepEqual(Object.keys(a).sort(), [...members].sort());
  assert.deepEqual(Object.values(a).sort(), [...members].sort());
  for (const [g, r] of Object.entries(a)) {
    assert.notEqual(g, r);
    for (const [x, y] of ex) assert.ok(!((g === x && r === y) || (g === y && r === x)));
  }
}

test('1000 random draws are valid', () => {
  const m = ids(10);
  const ex: Pair[] = [['u0', 'u1'], ['u2', 'u3'], ['u4', 'u5'], ['u0', 'u9']];
  for (let i = 0; i < 1000; i++) assertValid(draw(m, ex), m, ex);
});

test('infeasible draw gives a clear error', () => {
  assert.throws(() => draw(['a', 'b', 'c'], [['a', 'b']]), DrawError);
  assert.throws(() => draw(['a', 'b'], []), /at least 3/);
});

test('dropout: simple splice changes one person only', () => {
  const m = ids(6);
  const a = draw(m, []);
  const { assignments, changed } = handleDropout(a, 'u3', []);
  assert.equal(changed.length, 1);
  assert.ok(!('u3' in assignments));
  assert.ok(!Object.values(assignments).includes('u3'));
  assertValid(assignments, m.filter((x) => x !== 'u3'), []);
});

test('dropout: 500 random cases stay valid and touch at most 2 people', () => {
  const m = ids(8);
  const ex: Pair[] = [['u0', 'u1'], ['u2', 'u3'], ['u4', 'u5'], ['u6', 'u7']];
  for (let i = 0; i < 500; i++) {
    const a = draw(m, ex);
    const out = m[i % m.length];
    try {
      const { assignments, changed } = handleDropout(a, out, ex);
      assert.ok(changed.length <= 2);
      assertValid(assignments, m.filter((x) => x !== out), ex);
      for (const g of Object.keys(assignments)) {
        if (!changed.includes(g)) assert.equal(assignments[g], a[g]);
      }
    } catch (e) {
      assert.ok(e instanceof DrawError); // allowed: organiser redraws
    }
  }
});

import { buildChat, type ChatRow } from './logic';

test('chat: giver and giftee each see only their own threads, never ids', () => {
  const a: Assignments = { u0: 'u1', u1: 'u2', u2: 'u0' };
  const rows: ChatRow[] = [
    { giverId: 'u0', recipientId: 'u1', fromGiver: true, text: 'size?', at: '2026-12-20T10:00:00Z' },
    { giverId: 'u0', recipientId: 'u1', fromGiver: false, text: 'M', at: '2026-12-20T10:01:00Z' },
    { giverId: 'u1', recipientId: 'u2', fromGiver: true, text: 'colour?', at: '2026-12-20T10:02:00Z' },
  ];
  const u0 = buildChat('u0', a, rows);
  assert.deepEqual(u0.asSanta.map((l) => [l.from, l.text]), [['me', 'size?'], ['giftee', 'M']]);
  assert.equal(u0.asGiftee.length, 0); // u2 never wrote to u0
  const u1 = buildChat('u1', a, rows);
  assert.deepEqual(u1.asGiftee.map((l) => [l.from, l.text]), [['santa', 'size?'], ['me', 'M']]);
  assert.deepEqual(u1.asSanta.map((l) => l.text), ['colour?']);
  const u2 = buildChat('u2', a, rows);
  assert.deepEqual(u2.asGiftee.map((l) => l.text), ['colour?']);
  for (const v of [u0, u1, u2]) {
    for (const l of [...v.asSanta, ...v.asGiftee]) {
      assert.deepEqual(Object.keys(l).sort(), ['at', 'from', 'text']);
    }
  }
});

test('chat: after a dropout swap the giftee keeps history and cannot tell Santa changed', () => {
  // u1 used to be gifted by u0; now u3 gifts u1 (u0 changed to someone else)
  const a: Assignments = { u3: 'u1', u0: 'u2', u1: 'u0', u2: 'u3' };
  const rows: ChatRow[] = [
    { giverId: 'u0', recipientId: 'u1', fromGiver: true, text: 'old santa', at: '2026-12-20T10:00:00Z' },
    { giverId: 'u3', recipientId: 'u1', fromGiver: true, text: 'new santa', at: '2026-12-20T11:00:00Z' },
  ];
  const u1 = buildChat('u1', a, rows);
  assert.deepEqual(u1.asGiftee.map((l) => [l.from, l.text]), [['santa', 'old santa'], ['santa', 'new santa']]);
  const u0 = buildChat('u0', a, rows); // u0 now gifts u2, so the old thread is not shown to them
  assert.equal(u0.asSanta.length, 0);
});
