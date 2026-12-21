import { z } from 'zod';
import { COMMON_PASSWORDS } from './common-passwords.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

// bcrypt only reads the first 72 bytes, so longer passwords are rejected instead of silently truncated
const withinBcryptLimit = (v: string) => Buffer.byteLength(v, 'utf8') <= 72;

export const SignupBody = z.object({
  email,
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .refine(withinBcryptLimit, 'Use at most 72 bytes')
    .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), 'This password is too common'),
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name')
    .max(40, 'Use at most 40 characters')
    .refine((v) => !/\p{Cc}/u.test(v), 'Name contains invalid characters'),
});

export const LoginBody = z.object({
  email,
  password: z.string().min(1, 'Enter your password').refine(withinBcryptLimit, 'Use at most 72 bytes'),
});

export type SignupInput = z.output<typeof SignupBody>;
export type LoginInput = z.output<typeof LoginBody>;
