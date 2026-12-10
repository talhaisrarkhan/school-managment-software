# ADR-0006: Token versioning for session revocation

| | |
|---|---|
| Status | Accepted |
| Date | 2026-12-09 |

## Context
Stateless JWTs stayed valid until expiry (12 h) after a password change, reset, deactivation or role change. OWASP ASVS V3.3 expects sessions to end in these cases.
## Options
1. Short-lived tokens + refresh tokens. 2. A deny-list of token ids. 3. A version number per user.
## Decision
Option 3. `users.token_version` (integer). Tokens carry `tv`. `JwtAuthGuard` already loads the user on every request, so comparing `tv` costs nothing extra. The version is bumped on password change (a new token is returned to the current device), admin reset, deactivation, role change and "sign out everywhere".
## Consequences
+ No extra table or cache. + Immediate effect. − Ends all of a user's sessions at once (no per-device sign-out); acceptable for this product.
