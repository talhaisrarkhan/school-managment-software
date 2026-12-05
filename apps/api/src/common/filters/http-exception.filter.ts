import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { AppException } from '../errors.js';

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

    const msg = String(err?.message || '');
    const unique = msg.match(/UNIQUE constraint failed: (\w+)\.(\w+)/);
    if (unique) {
      const field = unique[2];
      return send(HttpStatus.CONFLICT, `A record with this ${field.replaceAll('_', ' ')} already exists.`, { [field]: 'Already in use' });
    }
    if (msg.includes('FOREIGN KEY constraint failed')) return send(HttpStatus.CONFLICT, 'This record is linked to other records and cannot be changed this way.');
    if (msg.includes('CHECK constraint failed')) return send(HttpStatus.BAD_REQUEST, 'One of the values is not allowed.');

    this.logger.error(err?.stack || err);
    return send(HttpStatus.INTERNAL_SERVER_ERROR, 'Something went wrong on the server. Please try again.');
  }
}
