import crypto from 'crypto';
import path from 'path';
import Attendance from '../models/Attendance.js';
import AttendanceImport from '../models/AttendanceImport.js';
import Employee from '../models/Employee.js';
import { parseAttendanceWorkbook } from '../services/excel/attendanceImport.js';

const isValidPeriod = (period) => /^\d{4}-(0[1-9]|1[0-2])$/.test(period);
const toDate = (date) => new Date(`${date}T00:00:00.000Z`);
const toHours = (duration) => {
  const match = /^(\d+):([0-5]\d)$/.exec(duration || '');
  return match ? Number(match[1]) + Number(match[2]) / 60 : null;
};

export const previewAttendanceImport = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Select an .xls or .xlsx file to preview.' });
    const period = String(req.body.period || '');
    if (!isValidPeriod(period)) {
      return res.status(400).json({ message: 'Select a valid attendance month in YYYY-MM format.' });
    }

    const sourceHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');
    const existingImport = await AttendanceImport.findOne({
      company: req.user.company,
      period,
      sourceHash,
    }).select('_id status createdAt');
    if (existingImport) {
      return res.status(409).json({
        message: 'This file has already been submitted for this month.',
        import: existingImport,
      });
    }

    const parsed = await parseAttendanceWorkbook(req.file.buffer, { period });
    const employeeIds = [...new Set(parsed.employees.map((employee) => employee.employeeId).filter(Boolean))];
    const existingEmployees = await Employee.find({
      company: req.user.company,
      employeeId: { $in: employeeIds },
      isDeleted: { $ne: true },
    }).select('_id employeeId firstName lastName department');
    const employeeByCode = new Map(existingEmployees.map((employee) => [employee.employeeId, employee]));
    const errors = [...parsed.errors];
    const warnings = [...parsed.warnings];
    const seenRecords = new Set();
    const stagedRecords = parsed.records.map((record) => {
      const key = `${record.employeeId}:${record.date}`;
      const rowErrors = record.valid === false ? [record.error || 'Invalid attendance record.'] : [];
      if (!employeeByCode.has(record.employeeId)) rowErrors.push('Employee ID is not in this company.');
      if (seenRecords.has(key)) rowErrors.push('Duplicate employee/date record in this workbook.');
      seenRecords.add(key);

      return {
        ...record,
        valid: record.valid !== false && rowErrors.length === 0,
        error: rowErrors.length ? [...new Set(rowErrors)].join(' ') : null,
      };
    });

    const unknownEmployeeIds = employeeIds.filter((employeeId) => !employeeByCode.has(employeeId));
    if (unknownEmployeeIds.length) {
      warnings.push({ message: 'Some workbook employees are not in the employee master.', employeeIds: unknownEmployeeIds });
    }

    const periodStart = toDate(`${period}-01`);
    const [year, month] = period.split('-').map(Number);
    const periodEnd = new Date(Date.UTC(year, month, 1));
    const mappedEmployeeObjectIds = existingEmployees.map((employee) => employee._id);
    const existingAttendance = await Attendance.find({
      company: req.user.company,
      employee: { $in: mappedEmployeeObjectIds },
      date: { $gte: periodStart, $lt: periodEnd },
    }).select('employee date');
    const existingKeys = new Set(existingAttendance.map((record) =>
      `${String(record.employee)}:${record.date.toISOString().slice(0, 10)}`
    ));

    stagedRecords.forEach((record) => {
      const employee = employeeByCode.get(record.employeeId);
      if (employee && existingKeys.has(`${String(employee._id)}:${record.date}`)) {
        record.valid = false;
        record.error = [record.error, 'Attendance already exists for this employee and date.'].filter(Boolean).join(' ');
      }
    });

    const employeeRows = parsed.employees.map((employee) => {
      const matched = employeeByCode.get(employee.employeeId);
      return {
        ...employee,
        existsInCompany: Boolean(matched),
      };
    });
    const validCount = stagedRecords.filter((record) => record.valid).length;
    const counts = {
      employeesDetected: employeeRows.length,
      recordsDetected: stagedRecords.length,
      validRecords: validCount,
      invalidRecords: stagedRecords.length - validCount,
      duplicateRecords: stagedRecords.filter((record) => record.error?.includes('Duplicate') || record.error?.includes('already exists')).length,
      unknownEmployees: unknownEmployeeIds.length,
      missingEmployeeIds: errors.filter((error) => /employee id/i.test(error.message || '')).length,
      summaryMismatches: parsed.summaryMismatches.length,
    };

    const attendanceImport = await AttendanceImport.create({
      company: req.user.company,
      period,
      sourceFileName: path.basename(req.file.originalname).slice(0, 255),
      sourceHash,
      worksheet: parsed.worksheet,
      format: parsed.format,
      employees: employeeRows,
      records: stagedRecords,
      errors,
      warnings,
      summaryMismatches: parsed.summaryMismatches,
      counts,
      summaryTotals: parsed.summaryTotals || null,
      dailyTotals: parsed.dailyTotals || null,
    });

    return res.status(201).json({
      importId: attendanceImport._id,
      status: attendanceImport.status,
      sourceFileName: attendanceImport.sourceFileName,
      worksheet: attendanceImport.worksheet,
      format: attendanceImport.format,
      period: attendanceImport.period,
      employees: attendanceImport.employees,
      records: attendanceImport.records,
      errors: attendanceImport.errors,
      warnings: attendanceImport.warnings,
      summaryMismatches: attendanceImport.summaryMismatches,
      summaryTotals: attendanceImport.summaryTotals,
      dailyTotals: attendanceImport.dailyTotals,
      counts: attendanceImport.counts,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'This file has already been submitted for this month.' });
    }
    return res.status(400).json({ message: error.message || 'Attendance preview failed.' });
  }
};

export const confirmAttendanceImport = async (req, res) => {
  const createdEmployeeIds = [];
  try {
    const attendanceImport = await AttendanceImport.findOneAndUpdate({
      _id: req.params.id,
      company: req.user.company,
      status: 'preview',
    }, { $set: { status: 'confirming' } }, { new: true });
    if (!attendanceImport) return res.status(404).json({ message: 'Import preview not found.' });

    const period = attendanceImport.period;
    const [year, month] = period.split('-').map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));
    const employeeIds = [...new Set(attendanceImport.employees.map((employee) => employee.employeeId))];
    let employees = await Employee.find({
      company: req.user.company,
      employeeId: { $in: employeeIds },
      isDeleted: { $ne: true },
    });
    let employeeByCode = new Map(employees.map((employee) => [employee.employeeId, employee]));

    if (req.body.createMissingEmployees === true) {
      const missing = attendanceImport.employees.filter((employee) => !employeeByCode.has(employee.employeeId) && employee.name);
      for (const employee of missing) {
        const [firstName, ...lastParts] = employee.name.trim().split(/\s+/);
        const created = await Employee.create({
          company: req.user.company,
          employeeId: employee.employeeId,
          firstName: firstName || 'Unknown',
          lastName: lastParts.join(' ') || '-',
          department: employee.department || 'Unassigned',
          designation: 'Unassigned',
          baseSalary: 0,
          status: 'active',
        });
        createdEmployeeIds.push(created._id);
        employeeByCode.set(created.employeeId, created);
      }
    }

    const recordsToSave = attendanceImport.records.filter((record) => {
      if (!employeeByCode.has(record.employeeId)) return false;
      if (record.valid) return true;
      return req.body.createMissingEmployees === true
        && record.error === 'Employee ID is not in this company.';
    });
    const candidateKeys = new Set();
    const duplicateKeys = new Set();
    for (const record of recordsToSave) {
      const employee = employeeByCode.get(record.employeeId);
      const key = `${String(employee._id)}:${record.date}`;
      if (candidateKeys.has(key)) duplicateKeys.add(key);
      candidateKeys.add(key);
    }
    const existing = await Attendance.find({
      company: req.user.company,
      employee: { $in: [...employeeByCode.values()].map((employee) => employee._id) },
      date: { $gte: start, $lt: end },
    }).select('employee date');
    for (const record of existing) duplicateKeys.add(`${String(record.employee)}:${record.date.toISOString().slice(0, 10)}`);

    if (duplicateKeys.size) {
      if (createdEmployeeIds.length) {
        await Employee.deleteMany({ _id: { $in: createdEmployeeIds }, company: req.user.company });
        createdEmployeeIds.length = 0;
      }
      attendanceImport.status = 'preview';
      await attendanceImport.save();
      return res.status(409).json({
        message: 'Attendance for this month has changed since preview. Create a new preview after resolving existing records.',
        duplicateRecords: duplicateKeys.size,
      });
    }

    const docs = recordsToSave.map((record) => {
      const employee = employeeByCode.get(record.employeeId);
      return {
        company: req.user.company,
        employee: employee._id,
        employeeId: employee.employeeId,
        employeeName: `${employee.firstName} ${employee.lastName}`.trim(),
        department: employee.department || record.department || '',
        date: toDate(record.date),
        checkIn: record.checkIn,
        checkOut: record.checkOut,
        totalHours: toHours(record.duration) ?? toHours(record.totalDuration) ?? 0,
        status: record.status,
        originalStatus: record.originalStatus,
        shift: record.shift,
        duration: record.duration,
        overtime: record.overtime,
        lateBy: record.lateBy,
        earlyBy: record.earlyBy,
        importId: attendanceImport._id,
      };
    });
    if (!docs.length) {
      if (createdEmployeeIds.length) {
        await Employee.deleteMany({ _id: { $in: createdEmployeeIds }, company: req.user.company });
        createdEmployeeIds.length = 0;
      }
      attendanceImport.status = 'preview';
      await attendanceImport.save();
      return res.status(422).json({ message: 'There are no valid attendance records to import.' });
    }

    await Attendance.insertMany(docs, { ordered: true });
    attendanceImport.status = 'confirmed';
    attendanceImport.confirmedAt = new Date();
    await attendanceImport.save();

    return res.json({
      message: 'Attendance import confirmed.',
      importId: attendanceImport._id,
      importedRecords: docs.length,
      skippedRecords: attendanceImport.records.length - docs.length,
    });
  } catch (error) {
    await Attendance.deleteMany({ importId: req.params.id, company: req.user.company });
    if (createdEmployeeIds.length) {
      await Employee.deleteMany({ _id: { $in: createdEmployeeIds }, company: req.user.company });
    }
    await AttendanceImport.updateOne(
      { _id: req.params.id, company: req.user.company, status: 'confirming' },
      { $set: { status: 'preview' } }
    );
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Attendance already exists for one or more employee dates.' });
    }
    return res.status(500).json({ message: 'Attendance confirmation failed.', error: error.message });
  }
};

export const listAttendanceImports = async (req, res) => {
  try {
    const imports = await AttendanceImport.find({ company: req.user.company })
      .select('-records')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.json(imports);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load import history.', error: error.message });
  }
};
