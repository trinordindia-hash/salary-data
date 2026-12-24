import test from 'node:test';
import assert from 'node:assert/strict';
import Company from '../models/Company.js';
import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import PayrollSetting from '../models/PayrollSetting.js';
import { previewPayroll, updatePayrollSettings } from './payrollController.js';

test('payroll settings persist monthly frequency and company currency', async (t) => {
  let companyUpdate;
  let payrollUpdate;

  t.mock.method(Company, 'findByIdAndUpdate', (...args) => {
    companyUpdate = args;
    return {
      select: async () => ({ settings: { currency: 'INR' } }),
    };
  });
  t.mock.method(PayrollSetting, 'findOneAndUpdate', async (...args) => {
    payrollUpdate = args;
    return {
      payCycle: 'monthly',
      toObject: () => ({ company: 'company-1', payCycle: 'monthly' }),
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

  await updatePayrollSettings(
    { user: { company: 'company-1' }, body: { payCycle: 'monthly', currency: 'INR' } },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(companyUpdate[1], { $set: { 'settings.currency': 'INR' } });
  assert.deepEqual(payrollUpdate[1].$set, { payCycle: 'monthly' });
  assert.equal(response.body.currency, 'INR');
  assert.equal(response.body.salaryFrequency, 'monthly');
});

test('payroll preview includes inactive employees', async (t) => {
  let employeeFilter;
  t.mock.method(Employee, 'find', (filter) => {
    employeeFilter = filter;
    return {
      lean: async () => [{
        _id: 'employee-1',
        employeeId: 'EMP-01',
        firstName: 'Inactive',
        lastName: 'Employee',
        status: 'inactive',
        baseSalary: 30000,
        allowances: 0,
        deductions: 0,
      }],
    };
  });
  t.mock.method(PayrollSetting, 'findOne', () => ({ lean: async () => null }));
  t.mock.method(Company, 'findById', () => ({
    select: () => ({ lean: async () => ({ settings: { currency: 'INR' } }) }),
  }));
  t.mock.method(Attendance, 'find', () => ({
    select: () => ({ lean: async () => [] }),
  }));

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

  await previewPayroll({ user: { company: 'company-1' }, body: { payPeriod: '2026-10' } }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(employeeFilter.status, undefined);
  assert.equal(response.body.employeeCount, 1);
  assert.equal(response.body.calculations[0].employee.name, 'Inactive Employee');
});
