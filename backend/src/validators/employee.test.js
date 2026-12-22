import test from 'node:test';
import assert from 'node:assert/strict';
import { employeeSchema, employeeUpdateSchema } from './employee.js';

const employee = {
  employeeId: 'EMP-01',
  firstName: 'Test',
  lastName: 'Employee',
  department: 'Operations',
  designation: 'Associate',
  baseSalary: 30000,
};

test('employee salary fields default to zero and accept persisted amounts', () => {
  const created = employeeSchema.safeParse(employee);
  assert.equal(created.success, true);
  if (created.success) {
    assert.equal(created.data.allowances, 0);
    assert.equal(created.data.deductions, 0);
  }

  const updated = employeeUpdateSchema.safeParse({ allowances: 2000, deductions: 500 });
  assert.equal(updated.success, true);
  if (updated.success) assert.deepEqual(updated.data, { allowances: 2000, deductions: 500 });
});

test('employee salary fields reject negative or non-finite amounts', () => {
  assert.equal(employeeUpdateSchema.safeParse({ allowances: -1 }).success, false);
  assert.equal(employeeUpdateSchema.safeParse({ deductions: -1 }).success, false);
  assert.equal(employeeUpdateSchema.safeParse({ allowances: Infinity }).success, false);
});
