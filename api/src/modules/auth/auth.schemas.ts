import { z } from 'zod';
import { cleanLine } from '../../lib/text.js';
import { COMMON_PASSWORDS } from './common-passwords.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

// bcrypt only reads the first 72 bytes, so longer passwords are rejected instead of silently truncated
const withinBcryptLimit = (v: string) => Buffer.byteLength(v, 'utf8') <= 72;

// The name stands beside every message and on the leaderboard, so it must be readable and must not pose as the staff
const RESERVED = /^(?:admin|administrator|mod|moderator|support|staff|official|system|krikbuzz(?: live)?)$/i;

export const SignupBody = z.object({
  email,
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .refine(withinBcryptLimit, 'Use at most 72 bytes')
    .refine((v) => !COMMON_PASSWORDS.has(v.toLowerCase()), 'This password is too common'),
  name: z
    .string()
    .refine((v) => !/\p{Cc}/u.test(v), 'Name contains invalid characters')
    .transform(cleanLine)
    .pipe(
      z
        .string()
        .max(40, 'Use at most 40 characters')
        .refine((v) => /[\p{L}\p{N}]/u.test(v), 'Enter a name with letters or digits')
        .refine((v) => !RESERVED.test(v), 'Choose another name'),
    ),
});

export const LoginBody = z.object({
  email,
  password: z.string().min(1, 'Enter your password').refine(withinBcryptLimit, 'Use at most 72 bytes'),
});

// Someone who signs in with MyAuth has no password to give
export const DeleteBody = LoginBody.pick({ password: true }).partial();

export type SignupInput = z.output<typeof SignupBody>;
export type LoginInput = z.output<typeof LoginBody>;
