# Threat Model — VinodamTime

## Assets to Protect

1. Integrity of random draw sequences & ticket contents before/during gameplay.
2. Integrity of virtual coin balances and reward pool conservation.
3. Session authentication tokens (guest, registered user, admin).
4. Private room privacy (preventing unauthorized eavesdropping or guessing room codes).
5. Availability of real-time rooms and timers against abuse/spam.
6. Child & family safety (no PII collection beyond optional account sign-in, no free-text public chat).

## Threats & Mitigations

| Threat | Mitigation |
|---|---|
| Future number leakage before draw | Server DTO projections explicitly omit `sequence` and `nonce` until game status is `COMPLETED` or `CANCELLED`. |
| Host or admin manipulating draws | No API accepts a client-chosen number or winner. Admin panel strictly has read/availability/moderation actions, zero game-outcome endpoints. |
| Duplicate draw / race condition | Monotonic `timerGeneration`, atomic state mutation guard, and `idempotencyKey` tracking prevent double-draws across double-taps, retries, reconnects, and multiple host tabs. |
| Coin inflation / negative balances / duplicate rewards | Integer-only arithmetic, pool conservation invariant checks, `ENTRY_RESERVATION` before start, `idempotencyKey` unique index per ledger operation, atomic transactions on MongoDB replica set. |
| Session hijacking / nickname impersonation | Nicknames are display labels only. Auth uses 256-bit CSPRNG opaque tokens stored SHA-256 hashed at rest, sent via `HttpOnly; SameSite=Lax; Secure (prod)` cookies (plus Socket.IO auth check). |
| Room-code brute force | 6-char alphabet (`32^6 = 1.07 billion` codes) + per-IP and per-session rate limiting on `/api/rooms/join` and `room:join`. |
| Spectator token leak | Spectator view uses a separate `spectatorCode` mapped strictly to public read-only snapshots (no session tokens, no uncalled numbers). |
| Arbitrary code execution in custom patterns | Declarative JSON schema only (`count`, `range`, `positions`) validated with strict Zod rules; zero `eval` / `Function` / script execution. |
| XSS / Injection / CSRF | React auto-escaping, Helmet CSP headers, Zod validation on every REST & Socket payload, Mongo query sanitization (typed field projections, no raw `$where`), `SameSite=Lax` cookies + origin allowlist on CORS & Socket.IO. |
| Offline score spoofing | Games played on a device can count for an account, but only if they fit in the time that has passed and do not overlap. Online wins are recorded by the server and ranked separately. Room coins are never touched. |
| Selective restart by operator (residual risk) | Documented in `FAIRNESS_SPECIFICATION.md`; mitigated long-term via audit logs and planned multi-party commit-reveal randomness. |
