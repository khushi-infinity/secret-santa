import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatBudget,
  generateAssignments,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  parseBudget,
  parseWishlistLines,
  sanitizeWishlistItem,
  validateAssignments,
} from './santaLogic';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('generateRoomCode returns unambiguous uppercase code of requested length', () => {
  const code = generateRoomCode(6, createSeededRng(42));
  assert.equal(code.length, 6);
  assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  assert.equal(isValidRoomCode(code), true);
  assert.equal(normalizeRoomCode(' x7-k9! '), 'X7K9');
  assert.equal(isValidRoomCode('ab'), false);
});

test('formatBudget and parseBudget handle amounts and currencies cleanly', () => {
  assert.equal(formatBudget(35, 'USD'), '$35');
  assert.equal(formatBudget(1500, 'INR'), '₹1,500');
  assert.equal(formatBudget(24.5, 'EUR'), '€24.50');
  assert.equal(formatBudget(0, 'USD'), 'No limit');
  assert.equal(parseBudget('$45.50'), 45.5);
  assert.equal(parseBudget('abc'), 0);
});

test('sanitizeWishlistItem and parseWishlistLines clean titles and prepend https', () => {
  const item = sanitizeWishlistItem({
    title: '  Wool   Beanie  ',
    note: 'Forest green',
    link: 'example.com/beanie',
  });
  assert.ok(item);
  assert.equal(item.title, 'Wool Beanie');
  assert.equal(item.note, 'Forest green');
  assert.equal(item.link, 'https://example.com/beanie');

  assert.equal(sanitizeWishlistItem({ title: '   ' }), null);
  const parsed = parseWishlistLines('Scented candle\nMug, Dark chocolate\n');
  assert.equal(parsed.length, 3);
  assert.deepEqual(
    parsed.map((p) => p.title),
    ['Scented candle', 'Mug', 'Dark chocolate'],
  );
});

test('generateAssignments rejects fewer than 3 participants', () => {
  assert.equal(generateAssignments(['a', 'b'], [], createSeededRng(1)), null);
  assert.equal(generateAssignments(['a'], [], createSeededRng(1)), null);
});

test('generateAssignments creates valid derangement with no self-matches across 50 seeds', () => {
  const players = ['alice', 'bob', 'carol', 'dave', 'eve', 'frank'];
  for (let seed = 1; seed <= 50; seed++) {
    const result = generateAssignments(players, [], createSeededRng(seed));
    assert.ok(result, `Expected assignment for seed ${seed}`);
    assert.equal(validateAssignments(players, result, []), true);
  }
});

test('generateAssignments honors mutual exclusions using backtracking fallback', () => {
  const players = ['p1', 'p2', 'p3', 'p4', 'p5'];
  const exclusions = [
    { aId: 'p1', bId: 'p2' },
    { aId: 'p3', bId: 'p4' },
    { aId: 'p1', bId: 'p3' },
  ];
  for (let seed = 1; seed <= 30; seed++) {
    const result = generateAssignments(players, exclusions, createSeededRng(seed));
    assert.ok(result, `Expected valid assignment with exclusions for seed ${seed}`);
    assert.equal(validateAssignments(players, result, exclusions), true);
  }
});

test('generateAssignments returns null when exclusions make a draw impossible', () => {
  const players = ['p1', 'p2', 'p3'];
  const exclusions = [
    { aId: 'p1', bId: 'p2' },
    { aId: 'p1', bId: 'p3' },
  ];
  assert.equal(generateAssignments(players, exclusions, createSeededRng(7)), null);
});
