import Attendance from '../models/Attendance.js';
import AttendanceImport from '../models/AttendanceImport.js';
import Employee from '../models/Employee.js';
import PayrollRun from '../models/PayrollRun.js';

const durationToMinutes = (value) => {
  const match = /^(\d+):([0-5]\d)$/.exec(value || '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
};

export const getCompanyDashboard = async (req, res) => {
  try {
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const tomorrow = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
    const period = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const periodEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    const [
      totalEmployees,
      activeEmployees,
      presentToday,
      absentToday,
      latestImport,
      payrollRuns,
      activeSalaryRecords,
      overtimeRecords,
    ] = await Promise.all([
      Employee.countDocuments({ company: req.user.company, isDeleted: { $ne: true } }),
      Employee.countDocuments({ company: req.user.company, isDeleted: { $ne: true }, status: 'active' }),
      Attendance.countDocuments({ company: req.user.company, date: { $gte: todayStart, $lt: tomorrow }, status: 'present' }),
      Attendance.countDocuments({ company: req.user.company, date: { $gte: todayStart, $lt: tomorrow }, status: 'absent' }),
      AttendanceImport.findOne({ company: req.user.company }).sort({ createdAt: -1 }).select('period sourceFileName status createdAt counts').lean(),
      PayrollRun.find({ company: req.user.company, payPeriod: period }).select('status netSalary').lean(),
      Employee.find({ company: req.user.company, isDeleted: { $ne: true }, status: 'active' }).select('baseSalary allowances').lean(),
      Attendance.find({ company: req.user.company, date: { $gte: periodStart, $lt: periodEnd } }).select('overtime').lean(),
    ]);

    const estimatedPayroll = activeSalaryRecords.reduce(
      (total, employee) => total + Number(employee.baseSalary || 0) + Number(employee.allowances || 0),
      0
    );
    const overtimeMinutes = overtimeRecords.reduce((total, record) => total + durationToMinutes(record.overtime), 0);

    return res.json({
      totalEmployees,
      activeEmployees,
      presentToday,
      absentToday,
      latestImport,
      currentPeriod: period,
      payrollStatus: payrollRuns.length ? payrollRuns[0].status : 'not_calculated',
      payrollRunCount: payrollRuns.length,
      estimatedPayroll,
      overtimeMinutes,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load dashboard data.', error: error.message });
  }
};
