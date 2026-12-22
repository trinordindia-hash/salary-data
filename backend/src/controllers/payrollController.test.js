import test from 'node:test';
import assert from 'node:assert/strict';
import Company from '../models/Company.js';
import PayrollSetting from '../models/PayrollSetting.js';
import { updatePayrollSettings } from './payrollController.js';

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
