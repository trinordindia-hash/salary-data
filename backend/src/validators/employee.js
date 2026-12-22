import { z } from 'zod';

const nonNegativeAmount = z.number().finite().min(0, 'Amount must be a non-negative number.');

export const employeeSchema = z.object({
  employeeId: z.string().min(2),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  email: z.union([z.string().trim().email(), z.literal('')]).optional().nullable(),
  phone: z.string().min(8).optional().or(z.literal('')),
  department: z.string().min(2),
  designation: z.string().min(2),
  baseSalary: nonNegativeAmount,
  allowances: nonNegativeAmount.default(0),
  deductions: nonNegativeAmount.default(0),
  status: z.enum(['active', 'inactive']).default('active'),
}).strict();

export const employeeUpdateSchema = employeeSchema.partial().extend({
  status: z.enum(['active', 'inactive']).optional(),
});
