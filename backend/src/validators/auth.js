import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(6),
});

export const adminRegistrationSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(12).max(128),
}).strict();

export const resetPasswordSchema = z.object({
  password: z.string().min(8),
});
