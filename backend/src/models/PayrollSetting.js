import mongoose from 'mongoose';

const payrollSettingSchema = new mongoose.Schema(
  {
    company: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    payCycle: {
      type: String,
      enum: ['weekly', 'biweekly', 'monthly'],
      default: 'monthly',
    },
    salaryBasis: {
      type: String,
      enum: ['fixed_days', 'calendar_days'],
      default: 'fixed_days',
    },
    standardHours: {
      type: Number,
      default: 8,
    },
    overtimeMultiplier: {
      type: Number,
      default: 1.5,
    },
    taxRate: {
      type: Number,
      default: 0.1,
    },
    salaryDivisor: {
      type: Number,
      min: 1,
      default: 30,
    },
    paidWeeklyOffs: {
      type: Boolean,
      default: true,
    },
    paidLeaveDays: {
      type: Number,
      min: 0,
      default: 0,
    },
    overtimeHourlyRate: {
      type: Number,
      min: 0,
      default: 0,
    },
    deductionsRule: {
      type: String,
      default: 'tax + provident fund',
    },
    formula: {
      type: String,
      default: 'basicSalary + allowances + overtimePayment',
    },
  },
  { timestamps: true }
);

export default mongoose.model('PayrollSetting', payrollSettingSchema);
