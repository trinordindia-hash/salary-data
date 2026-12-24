import crypto from 'crypto';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import Attendance from '../models/Attendance.js';
import Company from '../models/Company.js';
import Employee from '../models/Employee.js';
import PayrollRun from '../models/PayrollRun.js';
import PayrollSetting from '../models/PayrollSetting.js';
import { calculateEmployeePayroll } from '../services/payroll/calculateEmployeePayroll.js';
import { evaluatePayrollFormula } from '../services/payroll/formulaEngine.js';
import { formatPeriodForFilename } from '../utils/formatPeriodForFilename.js';
import { payrollPeriodSchema, payrollSettingsSchema } from '../validators/payroll.js';

const defaultSettings = {
  payCycle: 'monthly',
  formula: 'basicSalary + allowances + overtimePayment',
  salaryDivisor: 30,
  standardHours: 8,
  overtimeMultiplier: 1.5,
  overtimeHourlyRate: 0,
  paidWeeklyOffs: true,
  paidLeaveDays: 0,
  taxRate: 0.1,
};

const periodDates = (period) => {
  const [year, month] = period.split('-').map(Number);
  return {
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
    days: new Date(Date.UTC(year, month, 0)).getUTCDate(),
  };
};

const durationToHours = (duration) => {
  const match = /^(\d+):([0-5]\d)$/.exec(duration || '');
  return match ? Number(match[1]) + Number(match[2]) / 60 : 0;
};

const calculateForPeriod = async (companyId, period) => {
  const { start, end, days } = periodDates(period);
  const [employees, settingsDocument, company] = await Promise.all([
    Employee.find({ company: companyId, isDeleted: { $ne: true } }).lean(),
    PayrollSetting.findOne({ company: companyId }).lean(),
    Company.findById(companyId).select('settings.currency').lean(),
  ]);

  const settings = {
    ...defaultSettings,
    ...(settingsDocument || {}),
    salaryFrequency: settingsDocument?.payCycle || defaultSettings.payCycle,
    currency: company?.settings?.currency || 'INR',
  };
  if (employees.length === 0) return { calculations: [], settings };
  const attendanceRecords = await Attendance.find({
    company: companyId,
    employee: { $in: employees.map((employee) => employee._id) },
    date: { $gte: start, $lt: end },
  }).select('employee date status overtime lateBy earlyBy').lean();
  const attendanceByEmployee = new Map();
  for (const attendance of attendanceRecords) {
    const employeeId = String(attendance.employee);
    if (!attendanceByEmployee.has(employeeId)) {
      attendanceByEmployee.set(employeeId, {
        presentDays: 0,
        absentDays: 0,
        paidLeaveDays: 0,
        unpaidLeaveDays: 0,
        weeklyOffDays: 0,
        overtimeHours: 0,
        recordIds: [],
      });
    }
    const summary = attendanceByEmployee.get(employeeId);
    summary.recordIds.push(attendance._id);
    if (attendance.status === 'present') summary.presentDays += 1;
    if (attendance.status === 'absent') summary.absentDays += 1;
    if (attendance.status === 'leave') summary.unpaidLeaveDays += 1;
    if (attendance.status === 'paid_leave') summary.paidLeaveDays += 1;
    if (attendance.status === 'weekly_off') summary.weeklyOffDays += 1;
    summary.overtimeHours += durationToHours(attendance.overtime);
  }

  const calculations = employees.map((employee) => {
    const attendance = attendanceByEmployee.get(String(employee._id)) || {
      presentDays: 0,
      absentDays: 0,
      paidLeaveDays: 0,
      unpaidLeaveDays: 0,
      weeklyOffDays: 0,
      overtimeHours: 0,
      recordIds: [],
    };
    return calculateEmployeePayroll({ employee, attendance, period, periodDays: days, settings });
  });
  return { calculations, settings };
};

export const getPayrollSettings = async (req, res) => {
  try {
    const [settings, company] = await Promise.all([
      PayrollSetting.findOneAndUpdate(
        { company: req.user.company },
        { $setOnInsert: { company: req.user.company } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ),
      Company.findById(req.user.company).select('settings.currency').lean(),
    ]);
    if (!company) return res.status(404).json({ message: 'Company settings were not found.' });
    return res.json({
      ...settings.toObject(),
      currency: company.settings?.currency || 'INR',
      salaryFrequency: settings.payCycle,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load payroll settings.', error: error.message });
  }
};

export const updatePayrollSettings = async (req, res) => {
  try {
    const parsed = payrollSettingsSchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
      return res.status(400).json({ message: 'Provide valid payroll settings.', errors: parsed.error?.flatten() });
    }
    const { currency, ...payrollValues } = parsed.data;
    const company = currency !== undefined
      ? await Company.findByIdAndUpdate(
        req.user.company,
        { $set: { 'settings.currency': currency } },
        { new: true, runValidators: true }
      ).select('settings.currency')
      : await Company.findById(req.user.company).select('settings.currency').lean();
    if (!company) return res.status(404).json({ message: 'Company settings were not found.' });

    const settings = await PayrollSetting.findOneAndUpdate(
      { company: req.user.company },
      { $set: payrollValues, $setOnInsert: { company: req.user.company } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    return res.json({
      ...settings.toObject(),
      currency: company.settings?.currency || 'INR',
      salaryFrequency: settings.payCycle,
    });
  } catch (error) {
    return res.status(400).json({ message: 'Failed to update payroll settings.', error: error.message });
  }
};

export const testPayrollFormula = async (req, res) => {
  const schema = z.object({
    formula: z.string().min(1).max(500),
    variables: z.record(z.string(), z.number().finite()),
  }).strict();
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Provide a formula and numeric test variables.' });
  try {
    return res.json({ result: evaluatePayrollFormula(parsed.data.formula, parsed.data.variables) });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
};

export const previewPayroll = async (req, res) => {
  const parsed = payrollPeriodSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Pay period must use YYYY-MM format.' });
  try {
    const result = await calculateForPeriod(req.user.company, parsed.data.payPeriod);
    if (result.calculations.length === 0) return res.status(422).json({ message: 'There are no employees in this company to calculate payroll.' });
    return res.json({
      payPeriod: parsed.data.payPeriod,
      employeeCount: result.calculations.length,
      settings: result.settings,
      calculations: result.calculations,
    });
  } catch (error) {
    return res.status(400).json({ message: 'Payroll preview failed.', error: error.message });
  }
};

export const finalizePayroll = async (req, res) => {
  const parsed = payrollPeriodSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Pay period must use YYYY-MM format.' });
  const batchId = crypto.randomUUID();
  try {
    const { calculations, settings } = await calculateForPeriod(req.user.company, parsed.data.payPeriod);
    if (calculations.length === 0) return res.status(422).json({ message: 'There are no employees in this company to calculate payroll.' });
    const existing = await PayrollRun.exists({ company: req.user.company, payPeriod: parsed.data.payPeriod });
    if (existing) return res.status(409).json({ message: 'Payroll has already been finalized for this period.' });

    const documents = calculations.map((calculation) => ({
      company: req.user.company,
      employee: calculation.employee.id,
      payPeriod: calculation.payPeriod,
      grossSalary: calculation.grossSalary,
      deductions: calculation.deductions,
      netSalary: calculation.netSalary,
      status: 'processed',
      breakdown: calculation.breakdown,
      batchId,
      formulaSnapshot: settings.formula,
      settingsSnapshot: settings,
      attendanceSnapshot: calculation.attendanceSnapshot,
      salarySnapshot: calculation.salarySnapshot,
      finalizedAt: new Date(),
    }));

    const runs = await PayrollRun.insertMany(documents, { ordered: true });
    return res.status(201).json({ message: 'Payroll finalized.', payPeriod: parsed.data.payPeriod, total: runs.length, runs });
  } catch (error) {
    await PayrollRun.deleteMany({ batchId, company: req.user.company });
    if (error.code === 11000) return res.status(409).json({ message: 'Payroll has already been finalized for this period.' });
    return res.status(500).json({ message: 'Payroll finalization failed.', error: error.message });
  }
};

export const listPayrollRuns = async (req, res) => {
  try {
    const filter = { company: req.user.company };
    if (req.query.payPeriod) {
      const parsed = payrollPeriodSchema.safeParse({ payPeriod: req.query.payPeriod });
      if (!parsed.success) return res.status(400).json({ message: 'Pay period must use YYYY-MM format.' });
      filter.payPeriod = parsed.data.payPeriod;
    }
    const runs = await PayrollRun.find(filter).populate('employee').sort({ payPeriod: -1, createdAt: -1 }).lean();
    return res.json(runs);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load payroll history.', error: error.message });
  }
};

export const downloadPayrollSlip = async (req, res) => {
  try {
    if (!/^[\da-f]{24}$/i.test(req.params.id)) {
      return res.status(400).json({ message: 'Invalid payroll record.' });
    }
    const run = await PayrollRun.findOne({ _id: req.params.id, company: req.user.company }).populate('employee').lean();
    if (!run) return res.status(404).json({ message: 'Payroll record not found.' });

    const document = new PDFDocument({ size: 'A4', margin: 52 });
    const chunks = [];
    document.on('data', (chunk) => chunks.push(chunk));
    const pdf = new Promise((resolve, reject) => {
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);
    });

    const employeeName = run.employee
      ? `${run.employee.firstName} ${run.employee.lastName}`.trim()
      : 'Employee no longer available';
    document.fontSize(20).text('Salary slip', { align: 'center' });
    document.moveDown();
    document.fontSize(11).text(`Pay period: ${run.payPeriod}`);
    document.text(`Employee: ${employeeName}`);
    document.text(`Employee ID: ${run.employee?.employeeId || 'Unavailable'}`);
    document.text(`Status: ${run.status}`);
    document.moveDown();
    document.fontSize(14).text('Pay summary');
    document.moveDown(0.5);
    document.fontSize(11);
    document.text(`Gross salary: ${Number(run.grossSalary).toFixed(2)}`);
    document.text(`Deductions: ${Number(run.deductions).toFixed(2)}`);
    document.fontSize(13).text(`Net pay: ${Number(run.netSalary).toFixed(2)}`);
    document.moveDown();
    document.fontSize(14).text('Attendance and pay details');
    document.moveDown(0.5);
    document.fontSize(10);
    for (const [label, value] of Object.entries(run.breakdown || {})) {
      document.text(`${label.replace(/([A-Z])/g, ' $1')}: ${value}`);
    }
    document.end();

    const buffer = await pdf;
    const employeeReference = String(run.employee?.employeeId || run._id).replace(/[^a-zA-Z0-9_-]/g, '_');
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="salary-slip-${formatPeriodForFilename(run.payPeriod)}-${employeeReference}.pdf"`,
      'Content-Length': buffer.length,
    });
    return res.send(buffer);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to generate salary slip.', error: error.message });
  }
};
