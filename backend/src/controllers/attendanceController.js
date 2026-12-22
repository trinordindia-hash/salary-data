import { z } from 'zod';
import Attendance from '../models/Attendance.js';
import AuditLog from '../models/AuditLog.js';
import Employee from '../models/Employee.js';
import { calculateHours } from '../services/attendance/attendanceService.js';

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const attendanceSchema = z.object({
  employee: z.string().min(1),
  date: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
  checkIn: z.string().nullable().optional(),
  checkOut: z.string().nullable().optional(),
  status: z.enum(['present', 'absent', 'leave', 'paid_leave', 'weekly_off', 'holiday']),
  correctionNote: z.string().trim().max(500).optional(),
});

export const listAttendance = async (req, res) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 50, 1), 200);
    const filter = { company: req.user.company };

    if (req.query.month) {
      const parsed = monthSchema.safeParse(req.query.month);
      if (!parsed.success) return res.status(400).json({ message: 'Month must be YYYY-MM.' });
      const [year, month] = parsed.data.split('-').map(Number);
      filter.date = {
        $gte: new Date(Date.UTC(year, month - 1, 1)),
        $lt: new Date(Date.UTC(year, month, 1)),
      };
    }
    if (req.query.status) {
      if (!['present', 'absent', 'leave', 'paid_leave', 'weekly_off', 'holiday'].includes(String(req.query.status))) {
        return res.status(400).json({ message: 'Invalid attendance status filter.' });
      }
      filter.status = req.query.status;
    }
    if (req.query.employee) {
      const employee = await Employee.findOne({
        _id: Employee.db.base.Types.ObjectId.isValid(req.query.employee) ? req.query.employee : null,
        company: req.user.company,
        isDeleted: { $ne: true },
      }).select('_id');
      if (!employee) return res.status(404).json({ message: 'Employee not found.' });
      filter.employee = employee._id;
    }
    if (req.query.department) filter.department = String(req.query.department);

    const [items, total] = await Promise.all([
      Attendance.find(filter).sort({ date: -1, employeeName: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Attendance.countDocuments(filter),
    ]);
    return res.json({ items, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load attendance records.', error: error.message });
  }
};

export const getAttendanceSummary = async (req, res) => {
  const parsed = monthSchema.safeParse(req.query.month);
  if (!parsed.success) return res.status(400).json({ message: 'Month must be YYYY-MM.' });
  try {
    const [year, month] = parsed.data.split('-').map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));
    const match = {
      company: req.user.company,
      date: { $gte: start, $lt: end },
    };
    if (req.query.employee) {
      const employee = await Employee.findOne({
        _id: Employee.db.base.Types.ObjectId.isValid(req.query.employee) ? req.query.employee : null,
        company: req.user.company,
        isDeleted: { $ne: true },
      }).select('_id');
      if (!employee) return res.status(404).json({ message: 'Employee not found.' });
      match.employee = employee._id;
    }
    if (req.query.department) match.department = String(req.query.department);

    const summaries = await Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$employee',
          employeeId: { $first: '$employeeId' },
          employeeName: { $first: '$employeeName' },
          department: { $first: '$department' },
          presentDays: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          paidLeaveDays: { $sum: { $cond: [{ $eq: ['$status', 'paid_leave'] }, 1, 0] } },
          unpaidLeaveDays: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } },
          weeklyOffs: { $sum: { $cond: [{ $eq: ['$status', 'weekly_off'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          overtime: { $push: '$overtime' },
          lateBy: { $push: '$lateBy' },
          earlyBy: { $push: '$earlyBy' },
        },
      },
      { $sort: { employeeName: 1 } },
    ]);

    const minutes = (durations) => durations.reduce((total, duration) => {
      const match = /^(\d+):([0-5]\d)$/.exec(duration || '');
      return total + (match ? Number(match[1]) * 60 + Number(match[2]) : 0);
    }, 0);
    return res.json({
      month: parsed.data,
      items: summaries.map(({ overtime, lateBy, earlyBy, ...summary }) => ({
        ...summary,
        overtimeMinutes: minutes(overtime),
        lateMinutes: minutes(lateBy),
        earlyMinutes: minutes(earlyBy),
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load attendance summary.', error: error.message });
  }
};

export const createManualAttendance = async (req, res) => {
  try {
    const parsed = attendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid attendance record.', errors: parsed.error.flatten() });
    }
    const payload = parsed.data;
    const employee = await Employee.findOne({
      _id: payload.employee,
      company: req.user.company,
      isDeleted: { $ne: true },
    });
    if (!employee) return res.status(404).json({ message: 'Employee not found.' });

    const date = new Date(`${payload.date.slice(0, 10)}T00:00:00.000Z`);
    const attendance = await Attendance.create({
      company: req.user.company,
      employee: employee._id,
      employeeId: employee.employeeId,
      employeeName: `${employee.firstName} ${employee.lastName}`.trim(),
      department: employee.department,
      date,
      checkIn: payload.checkIn || null,
      checkOut: payload.checkOut || null,
      totalHours: calculateHours(payload.checkIn, payload.checkOut),
      status: payload.status,
      originalStatus: payload.status,
      correctionNote: payload.correctionNote || null,
    });

    return res.status(201).json(attendance);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Attendance already exists for this employee and date.' });
    return res.status(500).json({ message: 'Failed to create attendance record.', error: error.message });
  }
};

export const correctAttendance = async (req, res) => {
  try {
    const parsed = attendanceSchema.omit({ employee: true }).partial().safeParse(req.body);
    if (!parsed.success || !parsed.data.correctionNote) {
      return res.status(400).json({ message: 'A valid correction and correction note are required.' });
    }
    if (!Object.keys(parsed.data).some((key) => key !== 'correctionNote')) {
      return res.status(400).json({ message: 'Change at least one attendance field.' });
    }
    const attendance = await Attendance.findOne({ _id: req.params.id, company: req.user.company });
    if (!attendance) return res.status(404).json({ message: 'Attendance record not found.' });

    const before = attendance.toObject();
    const updates = { ...parsed.data };
    delete updates.correctionNote;
    if (updates.date) updates.date = new Date(`${updates.date.slice(0, 10)}T00:00:00.000Z`);
    if (updates.checkIn !== undefined || updates.checkOut !== undefined) {
      updates.totalHours = calculateHours(
        updates.checkIn ?? attendance.checkIn,
        updates.checkOut ?? attendance.checkOut
      );
    }
    Object.assign(attendance, updates, { correctionNote: parsed.data.correctionNote });
    await attendance.save();
    try {
      await AuditLog.create({
        company: req.user.company,
        actor: req.user._id,
        action: 'attendance.corrected',
        entity: 'Attendance',
        entityId: attendance._id,
        before,
        after: attendance.toObject(),
        metadata: { correctionNote: parsed.data.correctionNote },
      });
    } catch (auditError) {
      await Attendance.updateOne(
        { _id: attendance._id, company: req.user.company },
        { $set: {
          date: before.date,
          checkIn: before.checkIn,
          checkOut: before.checkOut,
          totalHours: before.totalHours,
          status: before.status,
          originalStatus: before.originalStatus,
          correctionNote: before.correctionNote,
        } }
      );
      throw new Error(`Correction was rolled back because its audit entry could not be saved: ${auditError.message}`);
    }
    return res.json(attendance);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'Attendance already exists for this employee and date.' });
    return res.status(500).json({ message: 'Failed to correct attendance.', error: error.message });
  }
};
