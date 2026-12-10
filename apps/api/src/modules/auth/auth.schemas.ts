import { z } from 'zod';
import { PASSWORD_RULE } from '../../common/utils/passwords.js';

export const loginSchema = z.object({
  username: z.string({ error: 'Enter your username and password.' }).trim().min(1, 'Enter your username and password.').max(100),
  password: z.string({ error: 'Enter your username and password.' }).min(1, 'Enter your username and password.').max(200),
});
export type LoginDto = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  current: z.string({ error: 'Incorrect password' }).max(200),
  next: z.string({ error: PASSWORD_RULE }).max(200),
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
