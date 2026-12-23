# REST API Documentation — VinodamTime

Base prefix: `/api/v1` (JSON responses with structured `{ ok, data }` or `{ ok: false, error: { code, message, details? } }`).

## Health & Metadata
- `GET /api/v1/health` — Server status, storage mode (`mongo` | `memory`), uptime, game count.
- `GET /api/v1/games` — Public catalog of registered games (playable + coming soon).
- `GET /api/v1/games/:gameId` — Game metadata, rules summary, default config schema.

## Sessions & Auth
- `POST /api/v1/auth/guest` — Creates a secure guest session (`nickname`, `avatarId`). Sets `HttpOnly; SameSite=Lax` cookie and returns non-secret player DTO + short-lived socket session token hint.
- `GET /api/v1/auth/session` — Returns active guest/user session or `401`.
- `PATCH /api/v1/auth/profile` — Updates nickname/avatar/preferences for authenticated session.
- `POST /api/v1/auth/logout` — Revokes active session and clears cookie.
- `POST /api/v1/auth/google` — Returns `503 NOT_CONFIGURED` until `GOOGLE_CLIENT_ID` is configured; validates ID token and links guest profile when configured.
- `POST /api/v1/auth/email/request` — Returns `503 NOT_CONFIGURED` until SMTP/email provider is configured.

## Rooms
- `POST /api/v1/rooms` — Creates a private/party/single-game room (auth required).
- `GET /api/v1/rooms/:roomCode` — Returns public room metadata (password flag, capacity, status) or full snapshot if caller is a member.
- `POST /api/v1/rooms/:roomCode/join` — Joins room with optional password (rate-limited against brute force).
- `POST /api/v1/rooms/:roomCode/leave` — Leaves room cleanly; transfers host if host leaves.
- `GET /api/v1/spectate/:spectatorCode` — Read-only TV display snapshot (NO tokens, NO future numbers, NO private player data).

## Games, Results & Fairness
- `GET /api/v1/results/:gameId` — Completed/cancelled game summary, winners, coin deltas, unclaimed policy report, fairness summary.
- `GET /api/v1/fairness/:gameId` — Pre-game published commitments during gameplay; full reveal (`sequence`, `nonce`, canonical tickets, locked config) **only** after game status is `COMPLETED` or `CANCELLED`.
- `GET /api/v1/ledger/:roomCode` — Room coin balances and auditable transaction ledger for room members.

## Feedback
- `POST /api/v1/feedback` — Submits contact/feedback message (validated, rate-limited, persisted).

## Admin (RBAC `ADMIN` required; ZERO outcome-manipulation endpoints)
- `POST /api/v1/admin/login` — Authenticates administrator via scrypt-hashed password from env/DB.
- `GET /api/v1/admin/overview` — Aggregate counts, active rooms, game usage, fairness failure count, ledger consistency check.
- `GET /api/v1/admin/rooms` — Active room summaries (no future numbers or session tokens).
- `PATCH /api/v1/admin/games/:gameId/availability` — Enables/disables a game for *future* sessions (audit-logged).
- `GET /api/v1/admin/feedback` — Lists user feedback items.
- `PATCH /api/v1/admin/feedback/:id` — Updates moderation status (audit-logged).
- `GET /api/v1/admin/audit-logs` — Immutable administrative audit trail.
- `GET /api/v1/admin/ledger-check` — Verifies conservation invariant across all rooms.
