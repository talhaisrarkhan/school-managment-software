import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppException } from '../errors.js';
import { currentRequestId } from '../request-context.js';

/**
 * Turns every error into `{ error, details? }` with a friendly message.
 * Database constraint errors become 409/400 instead of leaking SQL; anything unexpected is logged and hidden.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(err: any, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const send = (status: number, error: string, details?: unknown) => res.status(status).json(details ? { error, details } : { error });

    if (err instanceof AppException) return send(err.getStatus(), (err.getResponse() as any).error, err.details);
    if (err instanceof ThrottlerException) return send(HttpStatus.TOO_MANY_REQUESTS, 'Too many requests. Please slow down and try again shortly.');
    // Express body-parser errors arrive wrapped by the adapter, with the original as `cause`.
    const parseError = err?.cause ?? err;
    if (parseError?.type === 'entity.parse.failed' || parseError instanceof SyntaxError) return send(HttpStatus.BAD_REQUEST, 'Invalid JSON body.');
    if (err?.type === 'entity.too.large' || parseError?.type === 'entity.too.large') return send(HttpStatus.PAYLOAD_TOO_LARGE, 'The request is too large.');
    if (err instanceof HttpException) {
      const status = err.getStatus();
      if (status === HttpStatus.NOT_FOUND) return send(status, 'Unknown API endpoint.');
      const body = err.getResponse() as any;
      const message = typeof body === 'string' ? body : body?.error && typeof body.error === 'string' && body.message ? body.message : body?.message || err.message;
      return send(status, Array.isArray(message) ? message.join(', ') : String(message), body?.details);
    }

    // PostgreSQL error codes (https://www.postgresql.org/docs/current/errcodes-appendix.html)
    switch (err?.code) {
      case '23505': { // unique_violation; detail: Key (school_id, name)=(3, Class 1) already exists.
        const cols = String(err.detail || '').match(/Key \(([^)]+)\)=/)?.[1].split(',').map((c) => c.trim().replace(/^lower\((.*)\)$/i, '$1')) || [];
        const field = cols.filter((c) => c !== 'school_id').pop() || cols.pop() || 'value';
        return send(HttpStatus.CONFLICT, `A record with this ${field.replaceAll('_', ' ')} already exists.`, { [field]: 'Already in use' });
      }
      case '23503': return send(HttpStatus.CONFLICT, 'This record is linked to other records and cannot be changed this way.');
      case '23514': return send(HttpStatus.BAD_REQUEST, 'One of the values is not allowed.');
      case '23502': {
        const field = String(err.column || 'value');
        return send(HttpStatus.BAD_REQUEST, `${field.replaceAll('_', ' ')} is required.`, { [field]: 'Required' });
      }
      case '22P02': case '22003': case '22007': case '22008': case '22001':
        return send(HttpStatus.BAD_REQUEST, 'One of the values is not valid.');
    }

    this.logger.error(`[${currentRequestId() ?? '-'}] ${err?.stack || err}`);
    return send(HttpStatus.INTERNAL_SERVER_ERROR, 'Something went wrong on the server. Please try again.');
  }
}
