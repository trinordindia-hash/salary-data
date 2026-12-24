import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as XLSX from '@e965/xlsx';
import { parseAttendanceWorkbook } from './attendanceImport.js';
import { calculateHours } from '../attendance/attendanceService.js';

const makeEmployeeBlock = ({ id, name, department, statuses, present, absent, shift }) => {
  const days = Array.from({ length: 31 }, (_, index) => index + 1);
  const statusRow = ['Status', ...statuses];
  const shiftRow = ['Shift', ...days.map(() => shift)];
  const inRow = ['In Time', ...days.map(() => 0.875)];
  const outRow = ['Out Time', ...days.map(() => 0.25)];
  const durationRow = ['Duration', ...days.map(() => 0.5)];

  return [
    ['Employee Code', id, 'Employee Name', name, 'Department', department],
    shiftRow,
    inRow,
    outRow,
    durationRow,
    statusRow,
    ['Total Present', present],
    ['Total Absent', absent],
  ];
};

const buildWorkbook = (rows, bookType = 'xlsx') => {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), 'Monthly Report');
  return XLSX.write(workbook, { type: 'buffer', bookType });
};

test('parses repeated employee blocks, all days, P(Late), P(Early), and zero-attendance staff', async () => {
  const presentStatuses = Array.from({ length: 31 }, (_, index) => index < 22 ? 'P' : 'A');
  presentStatuses[0] = 'P(Late)';
  presentStatuses[1] = 'P(Early)';
  const absentStatuses = Array.from({ length: 31 }, () => 'A');
  const rows = [
    [null, ...Array.from({ length: 31 }, (_, index) => index + 1)],
    ...makeEmployeeBlock({
      id: 102,
      name: 'Employee One',
      department: 'Operations',
      statuses: presentStatuses,
      present: 22,
      absent: 9,
      shift: '20:00-08:00',
    }),
    ...makeEmployeeBlock({
      id: 108,
      name: 'Employee Two',
      department: 'Support',
      statuses: absentStatuses,
      present: 0,
      absent: 31,
      shift: '08:00-16:00',
    }),
  ];

  const parsed = await parseAttendanceWorkbook(buildWorkbook(rows), { period: '2026-10' });
  assert.equal(parsed.period, '2026-10');
  assert.equal(parsed.worksheet, 'Monthly Report');
  assert.equal(parsed.employees.length, 2);
  assert.equal(parsed.records.length, 62);
  assert.equal(parsed.records[0].date, '2026-10-01');
  assert.equal(parsed.records[0].status, 'present');
  assert.equal(parsed.records[0].originalStatus, 'P(Late)');
  assert.equal(parsed.records[1].originalStatus, 'P(Early)');
  assert.equal(parsed.employees[1].summary.present, 0);
  assert.equal(parsed.employees[1].summary.absent, 31);
  assert.equal(parsed.summaryMismatches.length, 0);
  assert.equal(parsed.records[0].shift, '20:00-08:00');
  assert.equal(parsed.records[0].duration, '12:00');
});

test('reads legacy BIFF8 .xls workbooks', async () => {
  const statuses = Array.from({ length: 31 }, () => 'A');
  const rows = [
    [null, ...Array.from({ length: 31 }, (_, index) => index + 1)],
    ...makeEmployeeBlock({
      id: 21,
      name: 'Legacy Excel Employee',
      department: 'Operations',
      statuses,
      present: 0,
      absent: 31,
      shift: '08:00-16:00',
    }),
  ];
  const parsed = await parseAttendanceWorkbook(buildWorkbook(rows, 'xls'), { period: '2026-10' });
  assert.equal(parsed.employees[0].employeeId, '21');
  assert.equal(parsed.records.length, 31);
  assert.equal(parsed.records[30].date, '2026-10-31');
});

test('detects the workbook month from explicit date columns instead of the selected month', async () => {
  const statuses = Array.from({ length: 31 }, () => 'P');
  const dates = Array.from({ length: 31 }, (_, index) => new Date(Date.UTC(2026, 9, index + 1)));
  const rows = [
    [null, ...dates],
    ...makeEmployeeBlock({
      id: 'EMP-12',
      name: 'Workbook Month Employee',
      department: 'Operations',
      statuses,
      present: 31,
      absent: 0,
      shift: '08:00-16:00',
    }),
  ];

  const parsed = await parseAttendanceWorkbook(buildWorkbook(rows), { period: '2026-11' });
  assert.equal(parsed.period, '2026-10');
  assert.equal(parsed.records[0].date, '2026-10-01');
  assert.equal(parsed.records.at(-1).date, '2026-10-31');
});

test('parses the actual SAI ASIAN October 2026 workbook', {
  skip: process.env.SAI_ASIAN_WORKBOOK ? false : 'Set SAI_ASIAN_WORKBOOK to the customer .xls file.',
}, async () => {
  const buffer = await fs.readFile(process.env.SAI_ASIAN_WORKBOOK);
  const parsed = await parseAttendanceWorkbook(buffer, { period: '2026-10' });
  const expected = [
    { employeeId: '102', name: 'BERAD SANJAY', present: 22, absent: 9 },
    { employeeId: '104', name: 'SUSHIL KHANDAGALE', present: 31, absent: 0 },
    { employeeId: '105', name: 'VIDYA KANDAVE', present: 0, absent: 31 },
    { employeeId: '106', name: 'SAMARTH LANDE', present: 29, absent: 2 },
    { employeeId: '107', name: 'RAHUL BORSE', present: 23, absent: 8 },
    { employeeId: '108', name: 'NIKITA ANDHALE', present: 26, absent: 5 },
    { employeeId: '302', name: 'NISHANT EDAKE', present: 24, absent: 7 },
  ];

  assert.equal(parsed.format, 'sai-asian-repeated-blocks');
  assert.equal(parsed.period, '2026-10');
  assert.equal(parsed.employees.length, 7);
  assert.equal(parsed.records.length, 7 * 31);
  assert.deepEqual(parsed.employees.map(({ employeeId, name, summary }) => ({
    employeeId,
    name,
    present: summary.present,
    absent: summary.absent,
  })), expected);
  assert.equal(parsed.summaryTotals.present, 155);
  assert.equal(parsed.summaryTotals.absent, 62);
  assert.deepEqual(parsed.dailyTotals, { present: 155, absent: 62 });
  assert.deepEqual(parsed.summaryMismatches, []);
  for (const employee of parsed.employees) {
    const records = parsed.records.filter((record) => record.employeeId === employee.employeeId);
    assert.equal(records.length, 31);
    assert.deepEqual(records.map((record) => record.date), Array.from(
      { length: 31 },
      (_, index) => `2026-10-${String(index + 1).padStart(2, '0')}`
    ));
  }
  assert.equal(parsed.records.some((record) => record.originalStatus === 'P(Late)' && record.status === 'present'), true);
  assert.equal(parsed.records.some((record) => record.originalStatus === 'P(Early)' && record.status === 'present'), true);
  const detectedMonth = await parseAttendanceWorkbook(buffer, { period: '2026-11' });
  assert.equal(detectedMonth.period, '2026-10');
});

test('rejects invalid reporting periods and unsupported status values', async () => {
  const rows = [
    [null, ...Array.from({ length: 31 }, (_, index) => index + 1)],
    ...makeEmployeeBlock({
      id: 5,
      name: 'Employee',
      department: 'Ops',
      statuses: ['X', ...Array.from({ length: 30 }, () => null)],
      present: 0,
      absent: 0,
      shift: '08:00-16:00',
    }),
  ];
  await assert.rejects(() => parseAttendanceWorkbook(buildWorkbook(rows), { period: '2026-13' }));
  const parsed = await parseAttendanceWorkbook(buildWorkbook(rows), { period: '2026-10' });
  assert.equal(parsed.records.length, 1);
  assert.equal(parsed.records[0].valid, false);
  assert.equal(parsed.errors.length, 1);
  assert.match(parsed.errors[0].message, /Unsupported attendance status/);
});

test('calculates overnight shifts without a negative duration', () => {
  assert.equal(calculateHours('20:00', '08:00'), 12);
  assert.equal(calculateHours('09:00', '17:00'), 8);
  assert.equal(calculateHours('invalid', '17:00'), 0);
});
