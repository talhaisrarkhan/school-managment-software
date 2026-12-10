# Security and Privacy Design

| | |
|---|---|
| Phase | 3: Design |
| Version | 2.2 |
| Date | 2026-12-09 |

## 1. Assets

| Asset | Why it matters |
|---|---|
| Children's personal data (name, B-Form, photo, address, results, attendance) | Privacy, child safety, PDP draft provisions |
| Parents' CNIC and phone numbers | Identity theft, spam |
| Fee and payroll records | Money, fraud |
| Logins and tokens | Access to all of the above |
| Backups | Contain every school |

## 2. Threat model (STRIDE)

| Threat | Example | Controls | Status |
|---|---|---|---|
| **S**poofing | Guessing a teacher's password; forged JWT | bcrypt; 8+ char policy; lockout after 8 failures; login rate limit; HS256 with a generated secret; `alg=none` refused | ✅ (2FA ⏳) |
| **T**ampering | Cashier edits a payment to hide money; client sends another `school_id` | Payments never edited, only reversed by admin with reason; body `school_id` ignored; foreign keys checked against the tenant | ✅ |
| **R**epudiation | "I did not change that fee" | Audit log with user, time, IP, old and new values, deleted rows | ✅ |
| **I**nformation disclosure | Parent changes a child id in the URL; school B reads school A; stack traces | Row scopes; tenant filters; 404 for foreign rows; error filter hides internals; hidden columns | ✅ |
| **D**enial of service | Flooding login or signup | Global and per-route rate limits; 2 MB body limit; paged lists | ✅ |
| **E**levation of privilege | Admin makes themself superadmin; teacher calls finance endpoints | Server-side `@Roles` on every route; admins cannot create superadmins or change their own role; role change ends sessions | ✅ |

## 3. OWASP Top 10 (2021) mapping

| Risk | Controls |
|---|---|
| A01 Broken access control | Global JWT and roles guards, row scopes, tenant filters, tests for every private route and id endpoint |
| A02 Cryptographic failures | TLS everywhere (Vercel, Render, Neon `sslmode=require` verified); bcrypt; no secrets in the repo |
| A03 Injection | Bound parameters only; identifiers come from the resource registry, never from input; injection-style tests |
| A04 Insecure design | Threat model above; idempotent payments; reversal instead of edit |
| A05 Security misconfiguration | helmet headers, CORS allowlist, `X-Powered-By` removed, `TRUST_PROXY` explicit |
| A06 Vulnerable components | Dependabot; `npm audit` during review |
| A07 Identification and authentication failures | Lockout, rate limits, password policy, token versioning, sign out everywhere |
| A08 Software and data integrity | CI on every push; lockfiles; Docker build from the repository |
| A09 Logging and monitoring failures | Audit log with IP; request ids; error logs; [monitoring plan](../07-maintenance/monitoring-and-on-call.md) |
| A10 SSRF | The API does not fetch user-supplied URLs; picture and website URLs are validated (https, no scripts) and only displayed |

## 4. Session management (OWASP ASVS V3)

- Tokens are bearer tokens kept in the browser's storage and sent only to the same origin (`/api` is proxied), so no cookies and no CSRF surface.
- `JwtAuthGuard` loads the user on every request and refuses the token when the user is inactive, the school is not Approved, or `tv` ≠ `users.token_version`.
- Version bumps: own password change (new token returned), admin reset, deactivation, role change, sign out everywhere ([ADR-0006](adr/0006-token-versioning.md)).

## 5. Passwords

- At least 8 and at most 200 characters, a letter and a digit, not containing the username; the same rule in signup, change, reset, user creation, seed and bootstrap.
- Generated passwords: 10 characters from an alphabet without look-alike characters, always with upper, lower and digit.
- Stored with bcrypt; never logged, never returned, masked as `***` in audit entries.

## 6. Privacy

Pakistan has no enacted general data protection law as of December 2026; the Personal Data Protection Bill is still a draft. Its drafts propose consent, purpose limitation, data-subject rights and stricter rules for children's data. PECA 2016 makes unauthorised access to information systems an offence. Taleem360 is designed to meet the likely requirements now:

| Principle | Design |
|---|---|
| Purpose limitation | Data is collected for school administration only; marketplace pages show only the school's public profile |
| Data minimisation | Optional fields stay optional; no biometric or location data |
| Access on need | RBAC and row scopes; superadmin cannot read school records |
| Children | Parents see only their own children; student logins see only themselves |
| Security | Controls above; backups superadmin-only |
| Retention | Deleting a school removes all its data; per-record retention rules ⏳ |
| Data-subject requests | Export of one family's data ⏳ ([roadmap](../07-maintenance/roadmap.md)); handled manually by the school admin until then |
| Breach handling | [Incident process](../07-maintenance/monitoring-and-on-call.md): notify affected schools within 24 h of confirmation |

The school is the controller of its students' data; Taleem360 acts as its processor. The terms of service should say so.

## 7. Secrets and configuration

`JWT_SECRET` (or the generated `data/.jwt-secret`), `DATABASE_URL`, `BOOTSTRAP_SUPERADMIN_*` (remove after first sign-in), `BLOB_READ_WRITE_TOKEN` (remove after legacy import). All are host environment variables, never committed. `.env.example` lists names only.

## 8. Security testing

`apps/api/test/security.e2e.test.mjs` (authentication on every route, roles, injection, body limits, headers, CORS, lockout, OpenAPI coverage), cross-tenant probes in `workflows.e2e`, and session/audit tests in `flows.e2e`. See the [test strategy](../05-testing/test-strategy.md).

## 9. Residual risks (accepted for now)

| Risk | Why accepted | Plan |
|---|---|---|
| The token is kept in `localStorage`; a cross-site scripting bug would expose it | React escapes output, stored text is returned as data (tested), no user HTML is rendered; tokens end at 12 h and can be revoked | Add a Content-Security-Policy header to the web app; consider an HttpOnly cookie session behind the same-origin proxy |
| Lockout and rate-limit counters are in memory | One API instance today | Move to PostgreSQL or Redis before running two instances |
| No two-factor sign-in | Pilot scale | Roadmap R7 (admin and superadmin first) |
