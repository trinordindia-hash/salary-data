import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePayrollFormula, evaluatePayrollFormulaWithUsage } from './formulaEngine.js';

test('evaluates arithmetic and numeric helper functions', () => {
  assert.equal(evaluatePayrollFormula('basicSalary + max(allowances, 0)', {
    basicSalary: 3000,
    allowances: 150,
  }), 3150);
});

test('supports lazy conditional formulas', () => {
  assert.equal(evaluatePayrollFormula('overtimeHours > 0 ? hourlyRate * overtimeHours : 0', {
    overtimeHours: 0,
    hourlyRate: 25,
  }), 0);
  assert.equal(evaluatePayrollFormula('if(presentDays >= 20, monthlySalary, 0)', {
    presentDays: 21,
    monthlySalary: 4000,
  }), 4000);
});

test('reports only variables used by the evaluated formula branch', () => {
  const { result, usedVariables } = evaluatePayrollFormulaWithUsage(
    'presentDays > 0 ? salaryProration : basicSalary',
    { presentDays: 0, salaryProration: 0, basicSalary: 16000 }
  );
  assert.equal(result, 16000);
  assert.equal(usedVariables.has('salaryProration'), false);
  assert.equal(usedVariables.has('basicSalary'), true);
});

test('rejects unknown variables, member access and non-finite results', () => {
  assert.throws(() => evaluatePayrollFormula('salary + missing', { salary: 10 }), /Unknown formula variable/);
  assert.throws(() => evaluatePayrollFormula('constructor.constructor("return 1")()', {}), /Unsupported formula expression/);
  assert.throws(() => evaluatePayrollFormula('amount / divisor', { amount: 10, divisor: 0 }), /finite number/);
});
