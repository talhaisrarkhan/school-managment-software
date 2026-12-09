import { AsyncLocalStorage } from 'node:async_hooks';
import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** Per-request facts that deep code (the audit log, error logs) needs without passing them through every call. */
export interface RequestContext {
  ip: string | null;
  requestId: string;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();

const REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Express middleware: records the client IP (as resolved through the trusted proxy chain) and a request id.
 * A well-formed X-Request-Id from the caller is kept so one id can be followed from the website to the API logs;
 * anything else is replaced. The id is echoed in the X-Request-Id response header for support tickets.
 */
export function requestContextMiddleware(req: Request, res: Response, next: NextFunction) {
  const incoming = req.header('x-request-id');
  const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
  res.setHeader('X-Request-Id', requestId);
  requestContext.run({ ip: req.ip ?? null, requestId }, next);
}

export const currentIp = () => requestContext.getStore()?.ip ?? null;
export const currentRequestId = () => requestContext.getStore()?.requestId ?? null;
