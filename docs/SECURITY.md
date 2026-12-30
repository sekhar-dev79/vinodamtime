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
- **Accounts:** Password and recovery code are stored as salted scrypt hashes. Every sign-in issues a new token and retires the old one. Wrong tries are counted per username before the password is checked, so parallel guesses do not slip through, and there is a second limit per address. Changing or recovering the password signs out other devices. An unknown username takes as long to refuse as a wrong password.
- **Results sent by a device:** Solo games are reported by the browser and can't be proven. The server refuses games from the future, games older than its window and games that overlap in time, so nobody can report more play than there are hours in the day. Online results come from the server only and have their own rank.
- **Privacy in the ranks:** Only players who keep `showOnRanks` on are listed or have a public page. Deleting an account removes the account and its games.
- **Counting visits:** The server keeps totals only. To tell a second visit from a first one it mixes address and browser with a random value for the day, one way, and forgets both within two days. Known robots and browsers that ask not to be tracked are not counted. Page names are kinds of page, so no room code or username is ever part of one.
- **Hidden hands:** In Last Card each player is sent only their own cards. Rival hands, the pile to draw from and whether a Plus four was a bluff stay on the server.
