import test from 'node:test';
import assert from 'node:assert/strict';
import { formatPeriodForFilename } from './formatPeriodForFilename.js';

test('formats YYYY-MM periods with a readable month and year', () => {
  assert.equal(formatPeriodForFilename('2026-05'), 'May-2026');
  assert.equal(formatPeriodForFilename('2026-10'), 'Oct-2026');
});

test('leaves invalid period text unchanged', () => {
  assert.equal(formatPeriodForFilename('invalid-period'), 'invalid-period');
});
