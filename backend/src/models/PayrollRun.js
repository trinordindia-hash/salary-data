import mongoose from 'mongoose';

const payrollRunSchema = new mongoose.Schema(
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
    payPeriod: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
    grossSalary: {
      type: Number,
      default: 0,
    },
    deductions: {
      type: Number,
      default: 0,
    },
    netSalary: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['draft', 'processed', 'paid'],
      default: 'draft',
    },
    breakdown: {
      type: Object,
      default: {},
    },
    batchId: {
      type: String,
      required: true,
    },
    formulaSnapshot: {
      type: String,
      required: true,
    },
    settingsSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    attendanceSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    salarySnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    finalizedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

payrollRunSchema.index({ company: 1, employee: 1, payPeriod: 1 }, { unique: true });
payrollRunSchema.index({ company: 1, payPeriod: 1, createdAt: -1 });

export default mongoose.model('PayrollRun', payrollRunSchema);
