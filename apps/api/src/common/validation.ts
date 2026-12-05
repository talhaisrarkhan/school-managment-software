import { StandardSchemaValidationPipe } from '@nestjs/common';
import { AppException } from './errors.js';

/**
 * Validates @Body({ schema }) / @Query({ schema }) with zod (Standard Schema) and reports
 * failures in the app's `{ error, details: { field: message } }` shape.
 */
export const schemaValidationPipe = new StandardSchemaValidationPipe({
  exceptionFactory: (issues) => {
    const details: Record<string, string> = {};
    for (const issue of issues) {
      const key = (issue.path ?? []).map((p) => (typeof p === 'object' ? String(p.key) : String(p))).join('.') || 'body';
      details[key] ??= issue.message;
    }
    return new AppException(400, Object.values(details)[0] || 'Please correct the highlighted fields.', details);
  },
});
