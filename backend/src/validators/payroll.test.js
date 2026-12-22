import test from 'node:test';
import assert from 'node:assert/strict';
import { payrollSettingsSchema } from './payroll.js';

test('payroll settings accept monthly frequency and INR currency', () => {
  const parsed = payrollSettingsSchema.safeParse({ payCycle: 'monthly', currency: 'INR' });
  assert.equal(parsed.success, true);
});

test('payroll settings reject unsupported salary frequency and currency values', () => {
  assert.equal(payrollSettingsSchema.safeParse({ payCycle: 'daily' }).success, false);
  assert.equal(payrollSettingsSchema.safeParse({ currency: 'XXX' }).success, false);
});
