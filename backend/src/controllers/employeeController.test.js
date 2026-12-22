import test from 'node:test';
import assert from 'node:assert/strict';
import Employee from '../models/Employee.js';
import { updateEmployee } from './employeeController.js';

test('employee update persists allowances and fixed deductions', async (t) => {
  let updateArguments;
  t.mock.method(Employee, 'findOneAndUpdate', async (...args) => {
    updateArguments = args;
    return {
      _id: 'employee-1',
      baseSalary: 30000,
      allowances: 2000,
      deductions: 500,
      ...args[1].$set,
    };
  });

  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  await updateEmployee(
    {
      params: { id: 'employee-1' },
      user: { company: 'company-1' },
      body: { baseSalary: 30000, allowances: 2000, deductions: 500 },
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(updateArguments[1].$set, { baseSalary: 30000, allowances: 2000, deductions: 500 });
  assert.equal(response.body.allowances, 2000);
  assert.equal(response.body.deductions, 500);
});
