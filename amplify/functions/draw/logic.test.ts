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
