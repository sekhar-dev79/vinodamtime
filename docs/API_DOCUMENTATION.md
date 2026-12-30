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

## Accounts

An account is optional. It needs a username and a password, and no email. Signing in links the guest session in use, so a player keeps their seat in a room, and always issues a new token.

- `POST /api/v1/auth/register`: `username`, `password`, `displayName`, `avatarId`, `showOnRanks`. Returns the session, the profile and a recovery code that is shown once.
- `POST /api/v1/auth/login`: `username`, `password`. Eight tries per username in 15 minutes.
- `POST /api/v1/auth/recover`: `username`, `recoveryCode`, `newPassword`. Uses up the code, returns a new one and signs out every other device.
- `GET /api/v1/me`: your account and stats. `PATCH /api/v1/me`: name, avatar, banner, title, favourite game, `showOnRanks`.
- `GET /api/v1/me/plays?before=`: finished games, newest first, 30 at a time.
- `POST /api/v1/me/plays`: up to 50 games played on the device (`solo` or `same_device`). Returns the new profile and the ids that counted. Online games are recorded by the server and refused here.
- `POST /api/v1/me/password`, `/me/recovery-code`, `/me/delete`: all ask for the current password. `POST /api/v1/me/sign-out-others`.

## Ranks

- `GET /api/v1/leaderboards?metric=&period=&game=`: `metric` is `xp`, `wins`, `plays`, `time`, `streak`, `online`, `fast`, `daily`, `rating` or `dailystreak`; `period` is `all` or `week`. `game` works with `wins`, `plays`, `time` and `streak`. Includes your own row when you are signed in. `daily` takes `day=YYYY-MM-DD`, the player's own calendar day, and with a `game` ranks today's times in milliseconds. Without one it ranks all ten puzzles together: `value` is a thousand million for each one solved, less the total time.
- With `metric=fast`, `game` picks the game and `variant` the setup. The answer lists the setups somebody has a time for. Times made with hints, or on a second go at the same puzzle, are left out.
- `GET /api/v1/players/:username`: public profile and stats, or `404` when the player is hidden.

## Site numbers

- `POST /api/v1/visits`: `kind` (`view` or `play`), `page` (a page kind, never a full address), `game`, `device`. Always answers `204`.
- `GET /api/v1/stats/site?days=30`: totals by day, the most opened pages, the most played games, kinds of device, sign-ups, and how many browsers were seen in the last five minutes. Public.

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
