import type { z } from 'zod';
import { AppError } from './errors.js';

// Every route validates input with zod before touching a service (docs/08 section 4.2).
// Unknown keys are stripped, so e.g. a "role" sent at signup never reaches the service.
export function parseInput<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.') || 'body', message: i.message }));
    throw new AppError(400, 'VALIDATION_ERROR', 'Some fields are invalid', details);
  }
  return result.data;
}
