# Socket.IO Event Contracts — VinodamTime

All Socket.IO connections require a valid session token (cookie or `auth.token`) validated in handshake middleware before joining any room. Every mutating event requires Zod validation, room membership check, authorization check, and accepts an optional `idempotencyKey` and returns a typed ack `{ ok: true, data } | { ok: false, error }`.

## Client → Server Events

| Event | Auth / Role | Purpose |
|---|---|---|
| `room:join` | Member or valid code/password | Subscribe socket to room & receive snapshot |
| `room:leave` | Member | Leave room |
| `room:reconnect` | Member | Recover latest authoritative snapshot + stateVersion |
| `room:ready` | Member | Toggle ready status |
| `room:kick` | Host | Remove a player (before/during lobby policy) |
| `room:transfer-host` | Host | Transfer host privilege to another member |
| `room:lock` | Host | Lock/unlock room against new joins |
| `room:reaction` | Member | Send preset family-safe emoji reaction (rate-limited) |
| `game:select` | Host | Select game in party room |
| `game:configure` | Host | Validate & save game configuration and reward pool |
| `game:start` | Host | Lock config, reserve coins, generate tickets/commitments, start game |
| `game:pause` | Host | Pause active game and stop timers |
| `game:resume` | Host | Resume paused game from exact state |
| `game:cancel` | Host | Cancel game and execute configured refund policy |
| `game:rematch` | Host | Return room to `CONFIGURING`/`LOBBY` preserving party & optional coins |
| `draw:ink` | Drawer | Draw and Guess: new strokes for the current drawing. Checked, kept in memory for this turn only, and passed on to the others |
| `game:aim` | Player | Carrom: where the striker is held right now. Passed on to the others in the room with the sender's `playerId`, never stored, and no part of the shot |
| `draw:sheet` | Member | Draw and Guess: everything on the current drawing, for someone who has just come in or back |
| `game:action` | Player | Submit move/action for secondary games (Tic-Tac-Toe, Connect Four, etc.) |
| `jaldi:draw` | Host | Reveal next number from committed sequence (manual mode) |
| `jaldi:calling-mode` | Host | Switch manual/auto or adjust validated speed / voice flag |
| `jaldi:mark-number` | Player | Toggle mark on an own-ticket cell (server checks number is called) |
| `jaldi:claim` | Player | Submit winning pattern claim for own ticket |
| `jaldi:review-claim` | Host | Request/acknowledge pause review display (cannot override validation!) |

## Server → Client Events

- `room:update` — Full authoritative room state snapshot (with monotonic `stateVersion`)
- `room:player-joined` / `room:player-left` / `room:host-transferred`
- `room:reaction` — Preset emoji burst
- `game:state` — Projected game snapshot (omits `sequence` and `nonce` while active; other players' unrevealed data masked as appropriate)
- `game:complete` — Final results summary + fairness reveal availability
- `game:cancel` — Cancellation & refund summary
- `jaldi:number-called` — Newly revealed number, `drawIndex`, remaining count, timestamp
- `jaldi:claim-result` — Validated or rejected claim result with human-readable reason
- `jaldi:winner` — Awarded winner(s) and exact integer coin reward
- `coin:balance` — Updated player room balances
- `coin:transaction` — Auditable ledger entry broadcast to room
- `spectate:update` — Public read-only board projection for spectator room
