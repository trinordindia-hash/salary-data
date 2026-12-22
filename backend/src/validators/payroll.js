import { z } from 'zod';

export const payrollSettingsSchema = z.object({
  payCycle: z.enum(['weekly', 'biweekly', 'monthly']).optional(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
  salaryBasis: z.enum(['fixed_days', 'calendar_days']).optional(),
  standardHours: z.number().positive().max(24).optional(),
  overtimeMultiplier: z.number().min(0).max(10).optional(),
  taxRate: z.number().min(0).max(1).optional(),
  salaryDivisor: z.number().positive().max(366).optional(),
  paidWeeklyOffs: z.boolean().optional(),
  paidLeaveDays: z.number().min(0).max(366).optional(),
  overtimeHourlyRate: z.number().min(0).optional(),
  deductionsRule: z.string().max(500).optional(),
  formula: z.string().min(1).max(500).optional(),
}).strict();

export const payrollPeriodSchema = z.object({
  payPeriod: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
});
