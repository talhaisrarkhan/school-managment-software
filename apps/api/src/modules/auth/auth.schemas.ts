import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string({ error: 'Enter your username and password.' }).trim().min(1, 'Enter your username and password.').max(100),
  password: z.string({ error: 'Enter your username and password.' }).min(1, 'Enter your username and password.').max(200),
});
export type LoginDto = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  current: z.string({ error: 'Incorrect password' }).max(200),
  next: z.string({ error: 'At least 6 characters' }).min(6, 'At least 6 characters').max(200),
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
