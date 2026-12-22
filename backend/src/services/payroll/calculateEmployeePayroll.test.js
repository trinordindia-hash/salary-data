import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateEmployeePayroll } from './calculateEmployeePayroll.js';

const settings = {
  formula: 'salaryProration + allowances + overtimePayment',
  salaryBasis: 'calendar_days',
  salaryDivisor: 30,
  standardHours: 8,
  overtimeMultiplier: 1.5,
  overtimeHourlyRate: 0,
  paidWeeklyOffs: true,
  paidLeaveDays: 0,
  taxRate: 0,
};

const calculate = ({ employee = {}, attendance = {}, formula = settings.formula, paySettings = {} } = {}) => (
  calculateEmployeePayroll({
    employee: {
      _id: 'employee-1',
      employeeId: 'EMP-01',
      firstName: 'Test',
      lastName: 'Employee',
      baseSalary: 31000,
      allowances: 0,
      deductions: 0,
      ...employee,
    },
    attendance: {
      presentDays: 0,
      absentDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      weeklyOffDays: 0,
      overtimeHours: 0,
      recordIds: [],
      ...attendance,
    },
    period: '2026-10',
    periodDays: 31,
    settings: { ...settings, formula, ...paySettings },
  })
);

test('all 31 October days present earns the full monthly base salary', () => {
  const result = calculate({ attendance: { presentDays: 31 } });
  assert.equal(result.breakdown.baseEarnings, 31000);
  assert.equal(result.grossSalary, 31000);
  assert.equal(result.deductions, 0);
  assert.equal(result.netSalary, 31000);
});

test('26 present and 5 absent days are prorated once when formula uses salaryProration', () => {
  const result = calculate({ attendance: { presentDays: 26, absentDays: 5 } });
  assert.equal(result.breakdown.baseEarnings, 26000);
  assert.equal(result.breakdown.absenceDeduction, 0);
  assert.equal(result.grossSalary, 26000);
  assert.equal(result.netSalary, 26000);
});

test('a full-salary formula applies the 5 absent days as a single deduction', () => {
  const result = calculate({
    attendance: { presentDays: 26, absentDays: 5 },
    formula: 'basicSalary + allowances + overtimePayment',
  });
  assert.equal(result.grossSalary, 31000);
  assert.equal(result.breakdown.absenceDeduction, 5000);
  assert.equal(result.deductions, 5000);
  assert.equal(result.netSalary, 26000);
});

test('zero present and 31 absent days produces zero pay, not negative pay', () => {
  const result = calculate({
    employee: { baseSalary: 16000 },
    attendance: { absentDays: 31 },
  });
  assert.equal(result.grossSalary, 0);
  assert.equal(result.breakdown.absenceDeduction, 0);
  assert.equal(result.deductions, 0);
  assert.equal(result.netSalary, 0);
});

test('lazy formulas only suppress absence deductions when salaryProration is used', () => {
  const result = calculate({
    employee: { baseSalary: 16000 },
    attendance: { absentDays: 31 },
    formula: 'presentDays > 0 ? salaryProration : basicSalary + allowances + overtimePayment',
  });
  assert.equal(result.grossSalary, 16000);
  assert.equal(result.breakdown.absenceDeduction, 16000);
  assert.equal(result.netSalary, 0);
});

test('prorates allowances and subtracts fixed deductions exactly once', () => {
  const result = calculate({
    employee: { allowances: 3100, deductions: 500 },
    attendance: { presentDays: 26, absentDays: 5 },
  });
  assert.equal(result.breakdown.allowances, 2600);
  assert.equal(result.grossSalary, 28600);
  assert.equal(result.deductions, 500);
  assert.equal(result.breakdown.appliedFixedDeductions, 500);
  assert.equal(result.netSalary, 28100);
});

test('weekly-off pay follows settings and overtime is added to gross earnings', () => {
  const attendance = { presentDays: 26, absentDays: 4, weeklyOffDays: 1, overtimeHours: 2 };
  const paidOffResult = calculate({ attendance });
  const unpaidOffResult = calculate({ attendance, paySettings: { paidWeeklyOffs: false } });

  assert.equal(paidOffResult.breakdown.paidDays, 27);
  assert.equal(paidOffResult.breakdown.unpaidDays, 4);
  assert.equal(paidOffResult.breakdown.overtimePayment, 375);
  assert.equal(paidOffResult.grossSalary, 27375);
  assert.equal(unpaidOffResult.breakdown.paidDays, 26);
  assert.equal(unpaidOffResult.breakdown.unpaidDays, 5);
  assert.equal(unpaidOffResult.grossSalary, 26375);
});

test('caps excessive deductions at payable earnings and reports the unapplied amount', () => {
  const result = calculate({
    employee: { baseSalary: 1000, deductions: 1500 },
    attendance: { presentDays: 31 },
  });
  assert.equal(result.grossSalary, 1000);
  assert.equal(result.deductions, 1000);
  assert.equal(result.netSalary, 0);
  assert.equal(result.breakdown.unappliedDeductions, 500);
});
