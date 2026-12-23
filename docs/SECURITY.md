# Security Architecture — VinodamTime

- **Session Tokens:** 32 bytes from `crypto.randomBytes`, base64url encoded, stored only as SHA-256 hex digest server-side. Transmitted via `HttpOnly; SameSite=Lax` cookie (`Secure` in production) and Socket.IO handshake auth.
- **Passwords (optional room password & admin login):** Hashed with `crypto.scryptSync` + per-record 16-byte random salt, verified using `crypto.timingSafeEqual`.
- **Headers & CORS:** `helmet` configured with CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Frameguard`; strict CORS allowlist from `CORS_ORIGINS`.
- **Input Validation:** Every REST body/params/query and every Socket.IO payload is parsed by shared `@vinodam/validation` Zod schemas before reaching handlers.
- **Rate Limiting:** Global API rate limiter, strict room-join/code limiter (brute-force defense), feedback limiter, and per-socket sliding-window limiter for draws/claims/reactions.
- **Authorization:** Middleware verifies authenticated session, room membership, host role, ticket ownership, or `ADMIN` RBAC role on every protected action. Never relies on client UI hiding buttons.
- **No Secrets in Client:** Frontend env only contains non-secret public configuration (`VITE_API_URL`, `VITE_SOCKET_URL`).
- **Safe Error Responses:** Central error handler logs structured details internally via Pino and returns clean error codes/messages without stack traces or internal DB details.
- **Admin Separation:** Admin endpoints cannot manipulate RNG sequences, active tickets, reward pools, or winners. All admin mutations append to `admin_audit_logs`.
- **Family Safety:** Preset avatars and preset emoji reactions only in initial release; no unrestricted free-text public chat.
