import { z } from 'zod';

export const SCHOOL_TYPES = ['School', 'Academy', 'College', 'School & College', 'Coaching Center'] as const;
export const SCHOOL_STATUSES = ['Pending', 'Approved', 'Rejected', 'Suspended'] as const;
export const INQUIRY_STATUSES = ['New', 'Contacted', 'Resolved'] as const;
export const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad (ICT)', 'Gilgit-Baltistan', 'Azad Kashmir'] as const;

const websiteField = z
  .string()
  .trim()
  .max(250)
  .optional()
  .default('')
  .transform((v) => {
    if (!v) return '';
    if (/^(javascript|data|vbscript):/i.test(v)) return '__invalid__';
    return /^https?:\/\//i.test(v) ? v : `https://${v}`;
  })
  .refine((v) => v !== '__invalid__', { message: 'Enter a valid http:// or https:// website URL.' });

const optStr = (max = 200) => z.string().trim().max(max).optional().default('');

export const registerSchoolSchema = z.object({
  name: z.string({ error: 'Institution name is required.' }).trim().min(2, 'Institution name must be at least 2 characters.').max(150),
  short_name: optStr(30),
  type: z.enum(SCHOOL_TYPES).default('School'),
  city: z.string({ error: 'City is required.' }).trim().min(2, 'Enter a valid city name.').max(80),
  province: optStr(60).transform((v) => v || 'Punjab'),
  address: optStr(250),
  phone: z.string({ error: 'Phone number is required.' }).trim().min(7, 'Enter a valid contact phone number.').max(40),
  email: z.string().trim().email('Enter a valid email address.').max(120).or(z.literal('')).optional().default(''),
  website: websiteField,
  principal_name: optStr(120),
  tagline: optStr(180),
  description: optStr(1000),
  affiliation: optStr(180),
  emis_code: optStr(60),
  established: optStr(10),
  levels: optStr(160),
  fee_range: optStr(80),
  student_count: z.coerce.number().int().min(0).max(500000).optional().default(0),
  staff_count: z.coerce.number().int().min(0).max(50000).optional().default(0),
  logo_color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#0f5257'),
  admin_name: z.string({ error: 'Administrator name is required.' }).trim().min(2, 'Enter the administrator full name.').max(120),
  admin_username: z
    .string({ error: 'Admin username is required.' })
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters.')
    .max(50)
    .regex(/^[a-z0-9._-]+$/, 'Username may contain lowercase letters, numbers, dots, underscores, or hyphens.'),
  admin_phone: optStr(40),
  admin_email: z.string().trim().email('Enter a valid admin email.').max(120).or(z.literal('')).optional().default(''),
  password: z.string({ error: 'Password is required.' }).min(6, 'Password must be at least 6 characters.').max(200),
});
export type RegisterSchoolDto = z.infer<typeof registerSchoolSchema>;

export const createSchoolSchema = z.object({
  name: z.string({ error: 'Institution name is required.' }).trim().min(2).max(150),
  short_name: optStr(30),
  type: z.enum(SCHOOL_TYPES).default('School'),
  city: z.string({ error: 'City is required.' }).trim().min(2).max(80),
  province: optStr(60).transform((v) => v || 'Punjab'),
  address: optStr(250),
  phone: optStr(40),
  email: z.string().trim().email('Enter a valid email address.').max(120).or(z.literal('')).optional().default(''),
  website: websiteField,
  principal_name: optStr(120),
  tagline: optStr(180),
  description: optStr(1000),
  affiliation: optStr(180),
  emis_code: optStr(60),
  established: optStr(10),
  levels: optStr(160),
  fee_range: optStr(80),
  student_count: z.coerce.number().int().min(0).max(500000).optional().default(0),
  staff_count: z.coerce.number().int().min(0).max(50000).optional().default(0),
  logo_color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#0f5257'),
  status: z.enum(SCHOOL_STATUSES).optional().default('Approved'),
  is_featured: z.coerce.boolean().optional().default(false),
  admin_name: optStr(120),
  admin_username: z
    .string()
    .trim()
    .toLowerCase()
    .max(50)
    .regex(/^[a-z0-9._-]*$/, 'Invalid username format.')
    .optional()
    .default(''),
  admin_phone: optStr(40),
  admin_email: z.string().trim().email('Enter a valid admin email.').max(120).or(z.literal('')).optional().default(''),
  password: z.string().max(200).optional().default(''),
});
export type CreateSchoolDto = z.infer<typeof createSchoolSchema>;

export const updateSchoolSchema = createSchoolSchema.partial().extend({
  rejection_reason: optStr(400).optional(),
});
export type UpdateSchoolDto = z.infer<typeof updateSchoolSchema>;

export const rejectSchoolSchema = z.object({
  reason: z.string().trim().max(400).optional().default('Did not meet verification criteria.'),
});
export type RejectSchoolDto = z.infer<typeof rejectSchoolSchema>;

export const contactSchoolSchema = z.object({
  sender_name: z.string({ error: 'Your name is required.' }).trim().min(2, 'Enter your name.').max(120),
  sender_phone: z.string({ error: 'Phone number is required.' }).trim().min(7, 'Enter a valid phone number.').max(40),
  sender_email: z.string().trim().email('Enter a valid email.').max(120).or(z.literal('')).optional().default(''),
  program_sought: optStr(120),
  message: z.string({ error: 'Message is required.' }).trim().min(5, 'Please write a short message (at least 5 characters).').max(1200),
});
export type ContactSchoolDto = z.infer<typeof contactSchoolSchema>;

export const updateInquiryStatusSchema = z.object({
  status: z.enum(INQUIRY_STATUSES),
});
export type UpdateInquiryStatusDto = z.infer<typeof updateInquiryStatusSchema>;
