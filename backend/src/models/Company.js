import mongoose from 'mongoose';

const companySchema = new mongoose.Schema(
  {
    companyId: {
      type: String,
      required: true,
      unique: true,
    },
    companyName: {
      type: String,
      required: true,
      trim: true,
    },
    companyEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      unique: true,
    },
    companyPhone: {
      type: String,
      required: true,
    },
    companyAddress: {
      type: String,
      required: true,
    },
    contactPerson: {
      type: String,
      required: true,
    },
    loginEmail: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    accountStatus: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    createdBy: {
      type: String,
      default: 'admin',
    },
    settings: {
      currency: {
        type: String,
        enum: ['INR', 'USD', 'EUR', 'GBP'],
        default: 'INR',
      },
      timezone: {
        type: String,
        default: 'UTC',
      },
      payrollCycle: {
        type: String,
        default: 'monthly',
      },
    },
    payrollPreferences: {
      formula: {
        type: String,
        default: 'basicSalary + allowances - deductions',
      },
      overtimeRate: {
        type: Number,
        default: 1.5,
      },
      taxRate: {
        type: Number,
        default: 0.1,
      },
    },
  },
  { timestamps: true }
);

export default mongoose.model('Company', companySchema);
