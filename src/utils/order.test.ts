import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SECTION_ORDER,
  sanitizeSectionOrder,
  sanitizeOrderNum,
  sortByOrder,
  reorderWithSequentialNumbers,
  normalizeOrderNumbers
} from './order';

test('sanitizeSectionOrder returns default order for empty or invalid input', () => {
  assert.deepEqual(sanitizeSectionOrder(undefined), [...DEFAULT_SECTION_ORDER]);
  assert.deepEqual(sanitizeSectionOrder(null), [...DEFAULT_SECTION_ORDER]);
  assert.deepEqual(sanitizeSectionOrder([]), [...DEFAULT_SECTION_ORDER]);
});

test('sanitizeSectionOrder deduplicates, normalizes casing, removes invalid keys, and appends missing sections', () => {
  assert.deepEqual(
    sanitizeSectionOrder(['Projects', ' invalid ', 'ABOUT', 'projects']),
    ['projects', 'about', 'experience', 'certificates', 'contact']
  );
});

test('sanitizeOrderNum parses positive integers and respects fallback', () => {
  assert.equal(sanitizeOrderNum('3.9', 1), 3);
  assert.equal(sanitizeOrderNum(0, 5), 1);
  assert.equal(sanitizeOrderNum(-4, 5), 1);
  assert.equal(sanitizeOrderNum('', 7), 7);
  assert.equal(sanitizeOrderNum('abc', 4), 4);
  assert.equal(sanitizeOrderNum(null, 2), 2);
});

test('sortByOrder sorts ascending by order_num/orderNum with created_at and id tiebreakers', () => {
  const items = [
    { id: 'c', order_num: 3 },
    { id: 'b', orderNum: 1, created_at: '2025-01-01T00:00:00Z' },
    { id: 'a', order_num: 1, created_at: '2025-06-01T00:00:00Z' },
    { id: 'd' }
  ];
  assert.deepEqual(
    sortByOrder(items).map((x) => x.id),
    ['a', 'b', 'c', 'd']
  );
});

test('reorderWithSequentialNumbers moves item and assigns sequential 1-based order numbers', () => {
  const items = [
    { id: 'first', order_num: 1 },
    { id: 'second', order_num: 2 },
    { id: 'third', order_num: 3 }
  ];
  const moved = reorderWithSequentialNumbers(items, 2, 0);
  assert.deepEqual(moved, [
    { id: 'third', order_num: 1, orderNum: 1 },
    { id: 'first', order_num: 2, orderNum: 2 },
    { id: 'second', order_num: 3, orderNum: 3 }
  ]);
});

test('normalizeOrderNumbers compacts sparse order numbers to 1..N', () => {
  const items = [
    { id: 'x', order_num: 10 },
    { id: 'y', orderNum: 25 },
    { id: 'z' }
  ];
  assert.deepEqual(normalizeOrderNumbers(items), [
    { id: 'x', order_num: 1, orderNum: 1 },
    { id: 'y', order_num: 2, orderNum: 2 },
    { id: 'z', order_num: 3, orderNum: 3 }
  ]);
});
