import { Injectable } from '@nestjs/common';
import { tooMany } from '../../common/errors.js';

const MAX_FAILURES = 8;
const LOCK_MS = 10 * 60 * 1000;

/** Brute-force guard: 8 failed sign-ins per username + IP lock that pair for 10 minutes. */
@Injectable()
export class LoginAttemptsService {
  private readonly failures = new Map<string, { count: number; at: number }>();

  assertNotLocked(key: string) {
    const f = this.failures.get(key);
    if (f && f.count >= MAX_FAILURES && Date.now() - f.at < LOCK_MS) {
      throw tooMany('Too many failed attempts. Please wait 10 minutes and try again.');
    }
  }

  recordFailure(key: string) {
    const f = this.failures.get(key);
    const fresh = !f || Date.now() - f.at > LOCK_MS;
    this.failures.set(key, { count: fresh ? 1 : f.count + 1, at: Date.now() });
    if (this.failures.size > 10_000) this.prune();
  }

  clear(key: string) {
    this.failures.delete(key);
  }

  private prune() {
    const cutoff = Date.now() - LOCK_MS;
    for (const [k, v] of this.failures) if (v.at < cutoff) this.failures.delete(k);
  }
}
