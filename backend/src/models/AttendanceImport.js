import mongoose from 'mongoose';

const stagedEmployeeSchema = new mongoose.Schema(
  {
    employeeId: { type: String, required: true },
    name: { type: String, default: '' },
    department: { type: String, default: '' },
    summary: { type: mongoose.Schema.Types.Mixed, default: {} },
    existsInCompany: { type: Boolean, default: false },
  },
  { _id: false }
);

const stagedRecordSchema = new mongoose.Schema(
  {
    employeeId: { type: String, required: true },
    employeeName: { type: String, default: '' },
    department: { type: String, default: '' },
    date: { type: String, required: true },
    status: { type: String, required: true },
    originalStatus: { type: String, default: '' },
    shift: { type: String, default: null },
    checkIn: { type: String, default: null },
    checkOut: { type: String, default: null },
    duration: { type: String, default: null },
    totalDuration: { type: String, default: null },
    overtime: { type: String, default: null },
    lateBy: { type: String, default: null },
    earlyBy: { type: String, default: null },
    valid: { type: Boolean, default: true },
    error: { type: String, default: null },
  },
  { _id: false }
);

const attendanceImportSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
      index: true,
    },
    period: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}$/,
    },
    sourceFileName: {
      type: String,
      required: true,
      maxlength: 255,
    },
    sourceHash: {
      type: String,
      required: true,
    },
    worksheet: {
      type: String,
      default: '',
    },
    format: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['preview', 'confirming', 'confirmed', 'failed'],
      default: 'preview',
    },
    employees: {
      type: [stagedEmployeeSchema],
      default: [],
    },
    records: {
      type: [stagedRecordSchema],
      default: [],
    },
    errors: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    warnings: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    summaryMismatches: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    counts: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    summaryTotals: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    dailyTotals: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

attendanceImportSchema.index({ company: 1, period: 1, sourceHash: 1 }, { unique: true });
attendanceImportSchema.index({ company: 1, createdAt: -1 });

export default mongoose.model('AttendanceImport', attendanceImportSchema);
