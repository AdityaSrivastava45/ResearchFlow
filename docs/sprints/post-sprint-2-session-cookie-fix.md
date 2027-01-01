# Post-Sprint-2 Fix — Sliding Session Cookie Expiry (FR-004)

## Defect

`sessionCookieOptions()` in `apps/api/src/core/session.ts` issued `rf_session` with a fixed 7-day `maxAge`. `resolveSession()` in `apps/api/src/modules/auth/service.ts` extended the database session's idle `expiresAt` (capped by the absolute 30-day deadline), but `attachSession()` never re-issued the browser cookie. An actively used session could therefore be discarded by the browser after 7 days despite the server-side session being valid.

## Correction

- `resolveSession(token, now = new Date())` now returns `renewedCookieMaxAgeMs` only when the idle expiry is renewed past the 60-second throttle, computed from `boundedExpiry(createdAt, now)` so it never exceeds the absolute 30-day deadline. The optional `now` parameter permits deterministic tests without real-time sleeps.
- `attachSession(service, config)` re-issues the **same** token via `res.cookie(...)` only when `renewedCookieMaxAgeMs` is present, preserving `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` in production. No token rotation, no raw token or hash logging, and no `Set-Cookie` or database write on requests within the throttle.
- `sessionExpiry`, `totalExpiryLimit`, `boundedExpiry`, `SESSION_IDLE_MS`, `SESSION_TOTAL_MS` and `SESSION_RENEWAL_THROTTLE_MS` are centralised in `apps/api/src/core/session.ts`.
- The server remains authoritative: idle-expired and absolutely expired sessions are deleted and rejected with `401 UNAUTHENTICATED` even if a browser still presents an old cookie.

## Regression coverage (`apps/api/test/session-sliding-expiry.test.ts`)

1. Active session past the renewal threshold extends server `lastSeenAt`/`expiresAt` and refreshes the browser cookie with the same token, security attributes and 7-day `Max-Age`.
2. Requests within the 60-second throttle produce no `Set-Cookie` and no database update.
3. Controllable-time continuous activity over 29+ days never exceeds the absolute 30-day deadline; the final hour is capped and the session is rejected immediately after the deadline.
4. HTTP `Max-Age` is clamped to the remaining absolute deadline when close to 30 days.
5. Idle-expired and absolutely expired sessions still return 401 and delete the session row without refreshing the cookie.
6. Production cookie options retain `Secure: true`.

Existing auth, logout, password-change, CSRF, permission-matrix and Playwright E2E tests continue to pass.
