import ExcelJS from 'exceljs';
import Attendance from '../models/Attendance.js';
import Employee from '../models/Employee.js';
import PayrollRun from '../models/PayrollRun.js';
import { formatPeriodForFilename } from '../utils/formatPeriodForFilename.js';

const isValidPeriod = (period) => /^\d{4}-(0[1-9]|1[0-2])$/.test(period || '');
const filename = (report, period) => `${report}-${formatPeriodForFilename(period)}.xlsx`;

const sendWorkbook = async (res, workbook, report, period) => {
  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename(report, period)}"`);
  return res.send(Buffer.from(buffer));
};

const getPeriod = (req, res) => {
  const period = String(req.query.period || '');
  if (!isValidPeriod(period)) {
    res.status(400).json({ message: 'Select a reporting period in YYYY-MM format.' });
    return null;
  }
  const [year, month] = period.split('-').map(Number);
  return {
    name: period,
    start: new Date(Date.UTC(year, month - 1, 1)),
    end: new Date(Date.UTC(year, month, 1)),
  };
};

export const exportAttendanceReport = async (req, res) => {
  try {
    const period = getPeriod(req, res);
    if (!period) return;
    const filter = {
      company: req.user.company,
      date: { $gte: period.start, $lt: period.end },
    };
    if (req.query.employee) filter.employee = req.query.employee;
    if (req.query.department) filter.department = String(req.query.department);
    if (req.query.status) filter.status = String(req.query.status);

    const records = await Attendance.find(filter).sort({ date: 1, employeeName: 1 }).lean();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Attendance');
    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 18 },
      { header: 'Employee Name', key: 'employeeName', width: 28 },
      { header: 'Department', key: 'department', width: 24 },
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Status', key: 'status', width: 16 },
      { header: 'Original Status', key: 'originalStatus', width: 20 },
      { header: 'Shift', key: 'shift', width: 18 },
      { header: 'In Time', key: 'checkIn', width: 14 },
      { header: 'Out Time', key: 'checkOut', width: 14 },
      { header: 'Duration', key: 'duration', width: 14 },
      { header: 'Overtime', key: 'overtime', width: 14 },
      { header: 'Late By', key: 'lateBy', width: 14 },
      { header: 'Early By', key: 'earlyBy', width: 14 },
    ];
    for (const record of records) {
      sheet.addRow({
        ...record,
        date: record.date.toISOString().slice(0, 10),
      });
    }
    sheet.getRow(1).font = { bold: true };
    return await sendWorkbook(res, workbook, 'attendance-report', period.name);
  } catch (error) {
    return res.status(500).json({ message: 'Attendance report export failed.', error: error.message });
  }
};

export const exportPayrollReport = async (req, res) => {
  try {
    const period = getPeriod(req, res);
    if (!period) return;
    const runs = await PayrollRun.find({
      company: req.user.company,
      payPeriod: period.name,
    }).populate('employee').sort({ createdAt: 1 }).lean();

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Payroll');
    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 18 },
      { header: 'Employee Name', key: 'employeeName', width: 28 },
      { header: 'Period', key: 'period', width: 14 },
      { header: 'Monthly Salary', key: 'monthlySalary', width: 18 },
      { header: 'Present Days', key: 'presentDays', width: 14 },
      { header: 'Absent Days', key: 'absentDays', width: 14 },
      { header: 'Paid Days', key: 'paidDays', width: 14 },
      { header: 'Overtime Hours', key: 'overtimeHours', width: 16 },
      { header: 'Gross Salary', key: 'grossSalary', width: 18 },
      { header: 'Deductions', key: 'deductions', width: 18 },
      { header: 'Net Salary', key: 'netSalary', width: 18 },
      { header: 'Status', key: 'status', width: 14 },
    ];
    for (const run of runs) {
      sheet.addRow({
        employeeId: run.employee?.employeeId || '',
        employeeName: `${run.employee?.firstName || ''} ${run.employee?.lastName || ''}`.trim(),
        period: run.payPeriod,
        monthlySalary: run.breakdown?.monthlySalary ?? run.salarySnapshot?.baseSalary ?? 0,
        presentDays: run.breakdown?.presentDays ?? 0,
        absentDays: run.breakdown?.absentDays ?? 0,
        paidDays: run.breakdown?.paidDays ?? 0,
        overtimeHours: run.breakdown?.overtimeHours ?? 0,
        grossSalary: run.grossSalary,
        deductions: run.deductions,
        netSalary: run.netSalary,
        status: run.status,
      });
    }
    sheet.getRow(1).font = { bold: true };
    return await sendWorkbook(res, workbook, 'payroll-report', period.name);
  } catch (error) {
    return res.status(500).json({ message: 'Payroll report export failed.', error: error.message });
  }
};

export const exportEmployeeReport = async (req, res) => {
  try {
    const employees = await Employee.find({
      company: req.user.company,
      isDeleted: { $ne: true },
    }).sort({ employeeId: 1 }).lean();
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Employees');
    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 18 },
      { header: 'First Name', key: 'firstName', width: 20 },
      { header: 'Last Name', key: 'lastName', width: 20 },
      { header: 'Email', key: 'email', width: 28 },
      { header: 'Phone', key: 'phone', width: 18 },
      { header: 'Department', key: 'department', width: 22 },
      { header: 'Designation', key: 'designation', width: 22 },
      { header: 'Base Salary', key: 'baseSalary', width: 18 },
      { header: 'Allowances', key: 'allowances', width: 18 },
      { header: 'Deductions', key: 'deductions', width: 18 },
      { header: 'Status', key: 'status', width: 14 },
    ];
    employees.forEach((employee) => sheet.addRow(employee));
    sheet.getRow(1).font = { bold: true };
    return await sendWorkbook(res, workbook, 'employees', new Date().toISOString().slice(0, 7));
  } catch (error) {
    return res.status(500).json({ message: 'Employee export failed.', error: error.message });
  }
};
