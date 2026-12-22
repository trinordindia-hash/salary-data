import { calculateLeaveDays } from './leaveCalculations.js';
import { evaluatePayrollFormulaWithUsage } from './formulaEngine.js';

export const calculateEmployeePayroll = ({ employee, attendance, period, periodDays, settings }) => {
  const { paidLeaveDays, unpaidLeaveDays } = calculateLeaveDays(attendance, settings.paidLeaveDays);
  const paidWeeklyOffDays = settings.paidWeeklyOffs ? attendance.weeklyOffDays : 0;
  const unpaidWeeklyOffDays = attendance.weeklyOffDays - paidWeeklyOffDays;
  const paidDays = attendance.presentDays + paidLeaveDays + paidWeeklyOffDays;
  const unpaidDays = attendance.absentDays + unpaidLeaveDays + unpaidWeeklyOffDays;
  const divisor = settings.salaryBasis === 'calendar_days'
    ? periodDays
    : Number(settings.salaryDivisor || 30);
  if (!Number.isFinite(divisor) || divisor <= 0) {
    throw new Error('Payroll salary divisor must be greater than zero.');
  }

  const attendanceFactor = Math.min(paidDays / divisor, 1);
  const monthlySalary = Math.max(Number(employee.baseSalary) || 0, 0);
  const salaryProration = monthlySalary * attendanceFactor;
  const allowances = Math.max(Number(employee.allowances) || 0, 0) * attendanceFactor;
  const overtimeHours = Math.max(Number(attendance.overtimeHours) || 0, 0);
  const hourlyRate = Number(settings.overtimeHourlyRate) > 0
    ? Number(settings.overtimeHourlyRate)
    : monthlySalary / divisor / Number(settings.standardHours || 8);
  const overtimePayment = overtimeHours * hourlyRate * Number(settings.overtimeMultiplier || 1);
  const { result: grossSalary, usedVariables } = evaluatePayrollFormulaWithUsage(settings.formula, {
    basicSalary: monthlySalary,
    salaryProration,
    monthlySalary,
    allowances,
    overtimePayment,
    presentDays: attendance.presentDays,
    absentDays: attendance.absentDays,
    paidLeaveDays,
    unpaidLeaveDays,
    weeklyOffDays: attendance.weeklyOffDays,
    paidDays,
    unpaidDays,
    overtimeHours,
  });
  const includesSalaryProration = usedVariables.has('salaryProration');
  const baseEarnings = includesSalaryProration
    ? salaryProration
    : usedVariables.has('basicSalary') || usedVariables.has('monthlySalary')
      ? monthlySalary
      : 0;
  const absenceDeduction = includesSalaryProration ? 0 : unpaidDays * monthlySalary / divisor;
  const fixedDeductions = Math.max(Number(employee.deductions) || 0, 0);
  const tax = Math.max(grossSalary, 0) * Math.max(Number(settings.taxRate) || 0, 0);
  const requestedDeductions = absenceDeduction + fixedDeductions + tax;

  let remainingEarnings = Math.max(grossSalary, 0);
  const appliedAbsenceDeduction = Math.min(absenceDeduction, remainingEarnings);
  remainingEarnings -= appliedAbsenceDeduction;
  const appliedFixedDeductions = Math.min(fixedDeductions, remainingEarnings);
  remainingEarnings -= appliedFixedDeductions;
  const appliedTax = Math.min(tax, remainingEarnings);
  const deductions = appliedAbsenceDeduction + appliedFixedDeductions + appliedTax;
  const unappliedDeductions = requestedDeductions - deductions;
  const netSalary = Math.max(0, grossSalary - deductions);

  return {
    employee: {
      id: employee._id,
      employeeId: employee.employeeId,
      name: `${employee.firstName} ${employee.lastName}`.trim(),
    },
    payPeriod: period,
    status: 'preview',
    grossSalary,
    deductions,
    netSalary,
    breakdown: {
      monthlySalary,
      baseEarnings,
      salaryProration,
      salaryDivisor: divisor,
      presentDays: attendance.presentDays,
      absentDays: attendance.absentDays,
      paidLeaveDays,
      unpaidLeaveDays,
      weeklyOffDays: attendance.weeklyOffDays,
      paidWeeklyOffDays,
      paidDays,
      unpaidDays,
      overtimeHours,
      overtimePayment,
      allowances,
      absenceDeduction,
      appliedAbsenceDeduction,
      fixedDeductions,
      appliedFixedDeductions,
      tax,
      appliedTax,
      requestedDeductions,
      unappliedDeductions,
    },
    attendanceSnapshot: {
      recordIds: attendance.recordIds,
      counts: {
        presentDays: attendance.presentDays,
        absentDays: attendance.absentDays,
        paidLeaveDays,
        unpaidLeaveDays,
        weeklyOffDays: attendance.weeklyOffDays,
        overtimeHours,
      },
    },
    salarySnapshot: {
      baseSalary: employee.baseSalary,
      allowances: employee.allowances,
      deductions: employee.deductions,
    },
  };
};
