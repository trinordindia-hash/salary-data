import { z } from 'zod';

export const companySchema = z.object({
  companyName: z.string().min(2),
  companyEmail: z.string().trim().email(),
  companyPhone: z.string().min(8),
  companyAddress: z.string().min(8),
  contactPerson: z.string().min(2),
  loginEmail: z.string().trim().email(),
  accountStatus: z.enum(['active', 'inactive']).default('active'),
  initialPassword: z.string().min(8),
});
