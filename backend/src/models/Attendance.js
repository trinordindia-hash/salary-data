import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
    },
    employeeId: {
      type: String,
      required: true,
    },
    employeeName: {
      type: String,
      required: true,
    },
    department: {
      type: String,
      default: '',
    },
    date: {
      type: Date,
      required: true,
    },
    checkIn: {
      type: String,
      default: null,
    },
    checkOut: {
      type: String,
      default: null,
    },
    totalHours: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'leave', 'paid_leave', 'weekly_off', 'holiday'],
      default: 'present',
    },
    originalStatus: {
      type: String,
      default: '',
    },
    shift: {
      type: String,
      default: null,
    },
    duration: {
      type: String,
      default: null,
    },
    overtime: {
      type: String,
      default: null,
    },
    lateBy: {
      type: String,
      default: null,
    },
    earlyBy: {
      type: String,
      default: null,
    },
    importId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AttendanceImport',
      default: null,
    },
    correctionNote: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

attendanceSchema.index({ company: 1, employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ company: 1, date: -1, status: 1 });

export default mongoose.model('Attendance', attendanceSchema);
