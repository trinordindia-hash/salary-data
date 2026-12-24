import test from 'node:test';
import assert from 'node:assert/strict';
import Attendance from '../models/Attendance.js';
import AttendanceImport from '../models/AttendanceImport.js';
import Employee from '../models/Employee.js';
import { confirmAttendanceImport, deleteAttendanceImport } from './attendanceImportController.js';

const makeImport = () => ({
  _id: 'import-1',
  period: '2026-10',
  employees: [{ employeeId: 'NEW-1', name: 'New Employee', department: 'Operations' }],
  records: [{
    employeeId: 'NEW-1',
    employeeName: 'New Employee',
    department: 'Operations',
    date: '2026-10-01',
    status: 'present',
    valid: true,
  }],
  status: 'confirming',
  save: async function save() {},
});

const makeResponse = () => ({
  statusCode: 200,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

const mockImportDependencies = (t, attendanceImport) => {
  t.mock.method(AttendanceImport, 'findOneAndUpdate', async () => attendanceImport);
  t.mock.method(Employee, 'find', async () => []);
  t.mock.method(Attendance, 'find', () => ({ select: async () => [] }));
};

test('requires complete details before creating a new employee during import', async (t) => {
  const attendanceImport = makeImport();
  mockImportDependencies(t, attendanceImport);
  const employeeCreate = t.mock.method(Employee, 'create', async () => {
    throw new Error('Should not create an employee without details.');
  });
  const response = makeResponse();

  await confirmAttendanceImport(
    { params: { id: 'import-1' }, user: { company: 'company-1' }, body: { newEmployees: [] } },
    response
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /Enter valid details for new employee NEW-1/);
  assert.equal(employeeCreate.mock.calls.length, 0);
  assert.equal(attendanceImport.status, 'preview');
});

test('creates the supplied employee profile and imports its valid attendance', async (t) => {
  const attendanceImport = makeImport();
  mockImportDependencies(t, attendanceImport);
  let createdEmployee;
  let insertedAttendance;
  t.mock.method(Employee, 'create', async (details) => {
    createdEmployee = { _id: 'employee-1', ...details };
    return createdEmployee;
  });
  t.mock.method(Attendance, 'insertMany', async (documents) => {
    insertedAttendance = documents;
    return documents;
  });
  const response = makeResponse();

  await confirmAttendanceImport({
    params: { id: 'import-1' },
    user: { company: 'company-1' },
    body: {
      newEmployees: [{
        employeeId: 'NEW-1',
        firstName: 'New',
        lastName: 'Employee',
        email: '',
        phone: '',
        department: 'Operations',
        designation: 'Associate',
        baseSalary: 30000,
        allowances: 1000,
        deductions: 500,
      }],
    },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(createdEmployee.employeeId, 'NEW-1');
  assert.equal(insertedAttendance.length, 1);
  assert.equal(insertedAttendance[0].employee, 'employee-1');
  assert.deepEqual(response.body.newEmployees, [{ employeeId: 'NEW-1', name: 'New Employee' }]);
  assert.equal(attendanceImport.status, 'confirmed');
});

test('removes only the attendance rows associated with the selected import', async (t) => {
  let attendanceFilter;
  let importFilter;
  t.mock.method(AttendanceImport, 'findOne', async () => ({ _id: 'import-1', status: 'confirmed' }));
  t.mock.method(Attendance, 'deleteMany', async (filter) => {
    attendanceFilter = filter;
    return { deletedCount: 2 };
  });
  t.mock.method(AttendanceImport, 'deleteOne', async (filter) => {
    importFilter = filter;
    return { deletedCount: 1 };
  });
  const response = makeResponse();

  await deleteAttendanceImport({
    params: { id: '0123456789abcdef01234567' },
    user: { company: 'company-1' },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(attendanceFilter, { company: 'company-1', importId: 'import-1' });
  assert.deepEqual(importFilter, { _id: 'import-1', company: 'company-1' });
  assert.equal(response.body.removedAttendanceRecords, 2);
});
