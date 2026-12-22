import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLeaveDays } from './leaveCalculations.js';

test('paid leave does not consume the configured allowance for unpaid leave', () => {
  assert.deepEqual(
    calculateLeaveDays({ paidLeaveDays: 2, unpaidLeaveDays: 4 }, 1),
    { paidLeaveDays: 3, unpaidLeaveDays: 3 }
  );
});

test('paid leave allowance is capped at unpaid leave and cannot be negative', () => {
  assert.deepEqual(
    calculateLeaveDays({ paidLeaveDays: 1, unpaidLeaveDays: 2 }, 8),
    { paidLeaveDays: 3, unpaidLeaveDays: 0 }
  );
  assert.deepEqual(
    calculateLeaveDays({ paidLeaveDays: 1, unpaidLeaveDays: 2 }, -1),
    { paidLeaveDays: 1, unpaidLeaveDays: 2 }
  );
});
