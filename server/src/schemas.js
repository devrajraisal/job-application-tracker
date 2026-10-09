import { z } from 'zod'
import { STATUSES } from './constants.js'

const text = (max) => z.string().trim().max(max)

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a real date')

// Only http and https links are accepted, so a saved link can never be a javascript: URL.
const link = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || (/^https?:\/\//i.test(v) && URL.canParse(v)), 'Must be a valid http or https link')

const appliedDate = z
  .union([dateOnly, z.literal('')])
  .nullable()
  .transform((v) => v || null)

const fields = {
  company: text(100).min(1, 'Company is required'),
  role: text(100).min(1, 'Role is required'),
  status: z.enum(STATUSES, 'Status must be one of: ' + STATUSES.join(', ')),
  location: text(100),
  url: link,
  notes: text(2000),
  appliedDate,
}

export const createApplicationSchema = z.object({
  company: fields.company,
  role: fields.role,
  status: fields.status.default('applied'),
  location: fields.location.default(''),
  url: fields.url.default(''),
  notes: fields.notes.default(''),
  appliedDate: fields.appliedDate.default(null),
})

// Unknown keys are dropped by default, so a client cannot set fields such as userId.
export const updateApplicationSchema = z
  .object(fields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide at least one field to update')

export const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  q: text(100).optional(),
})

export const registerSchema = z.object({
  name: text(80).min(1, 'Name is required'),
  email: z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address').max(254)),
  // bcrypt only uses the first 72 bytes, so longer passwords are rejected instead of silently cut.
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((v) => Buffer.byteLength(v) <= 72, 'Password must be at most 72 bytes'),
})

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required').max(200),
})
