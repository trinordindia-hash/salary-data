import test from 'node:test';
import assert from 'node:assert/strict';
import Employee from '../models/Employee.js';
import { createEmployees, updateEmployee } from './employeeController.js';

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

test('bulk employee creation saves all submitted employee profiles', async (t) => {
  const createdEmployees = [];
  const employeeDetails = {
    firstName: 'Test',
    lastName: 'Employee',
    baseSalary: 30000,
  };
  t.mock.method(Employee, 'find', () => ({ select: async () => [] }));
  t.mock.method(Employee, 'create', async (employee) => {
    createdEmployees.push(employee);
    return { _id: `employee-${createdEmployees.length}`, ...employee };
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

  await createEmployees({
    user: { company: 'company-1' },
    body: {
      employees: [
        { ...employeeDetails, employeeId: 'EMP-01' },
        { ...employeeDetails, employeeId: 'EMP-02' },
      ],
    },
  }, response);

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.count, 2);
  assert.deepEqual(createdEmployees.map(({ employeeId }) => employeeId), ['EMP-01', 'EMP-02']);
  assert.ok(createdEmployees.every(({ company }) => company === 'company-1'));
  assert.ok(createdEmployees.every(({ department, designation }) =>
    department === 'Unassigned' && designation === 'Unassigned'
  ));
});
