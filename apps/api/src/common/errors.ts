import { HttpException, HttpStatus } from '@nestjs/common';

export type FieldErrors = Record<string, string>;

/**
 * Domain error with a user-facing message and optional per-field details.
 * Serialised by HttpExceptionFilter as `{ error, details }`, the shape the web and mobile apps read.
 */
export class AppException extends HttpException {
  constructor(status: number, message: string, readonly details?: FieldErrors) {
    super({ error: message, details }, status);
  }
}

export const bad = (message: string, details?: FieldErrors) => new AppException(HttpStatus.BAD_REQUEST, message, details);
export const unauthorized = (message = 'Please sign in.') => new AppException(HttpStatus.UNAUTHORIZED, message);
export const forbidden = (message = 'You do not have access to this.') => new AppException(HttpStatus.FORBIDDEN, message);
export const notFound = (message = 'Not found.') => new AppException(HttpStatus.NOT_FOUND, message);
export const conflict = (message: string, details?: FieldErrors) => new AppException(HttpStatus.CONFLICT, message, details);
export const tooMany = (message: string) => new AppException(HttpStatus.TOO_MANY_REQUESTS, message);
