# System Architecture — VinodamTime

## High-Level Diagram

```mermaid
flowchart LR
  Web["apps/web (React PWA + IndexedDB + SW)"]
  Admin["/admin in apps/web (listed accounts)"]
  Server["apps/server (Express + Socket.IO)"]
  Mongo[("MongoDB 7 Replica Set")]
  Redis[("Redis (Optional Scaling Adapter)")]

  Web -- "HTTPS REST + HttpOnly Cookie" --> Server
  Web -- "Socket.IO (Auth Handshake)" --> Server
  Admin -- "HTTPS REST (Admin RBAC)" --> Server
  Server -- "Mongoose + Transactions" --> Mongo
  Server -. "Pub/Sub & Distributed Locks" .-> Redis
```

## Layer Separation

| Package | Responsibility | Runtime |
|---|---|---|
| `@vinodam/config` | Shared env schema, constants, room code alphabet, timeouts | Universal |
| `@vinodam/shared-types` | Pure TS interfaces for Users, Rooms, Games, Coins, Fairness, Socket Events | Universal |
| `@vinodam/validation` | Zod schemas for REST payloads, socket events, game configs, claims | Universal |
| `@vinodam/fairness` | CSPRNG unbiased integers, Fisher–Yates shuffle, canonical serialization, SHA-256 commit-reveal & Web Crypto verifier | Node & Browser (Web Crypto verifier) |
| `@vinodam/coin-engine` | Integer-only ledger transitions, reward pool calculator, distribution validator, tie remainder allocator, refund engine | Universal |
| `@vinodam/game-engine` | `GameModule` interface, `GameRegistry`, Room & Game finite state machines | Universal |
| `@vinodam/authentication` | Role/RBAC helpers, session DTO helpers, cookie names | Universal |
| `@vinodam/localization` | `en`, `te`, `hi` dictionaries + interpolation & English fallback | Universal |
| `@vinodam/audio` | Serialized TTS queue (`en`/`te`/`hi`), recorded effects and music with Web Audio versions behind them, autoplay unlock | Browser |
| `@vinodam/storage` | IndexedDB wrapper for offline history, preferences, guest hint | Browser |
| `@vinodam/ui` | Accessible components, design tokens, themeable through CSS variables, 6 Jaldi Five ticket themes | React |
| `@vinodam/api-client` | Typed fetch wrapper for REST API | Browser / RN |
| `@vinodam/multiplayer` | Typed Socket.IO client with ack timeouts, sequence tracking, reconnection | Browser / RN |
| `@vinodam/game-jaldi-five` | Complete 90-ball Tambola/Housie rules, ticket generator, 15+ patterns, claim evaluator, reducer | Universal |
| `@vinodam/game-*` | Playable engines for Tic-Tac-Toe, Connect Four, Memory Match, Number Rush, Color Rush, Reaction Battle | Universal |

## Key Engineering Guarantees

1. **Zero Circular Dependencies:** `shared-types` ← `config`/`validation` ← `fairness`/`coin-engine`/`game-engine` ← `games/*` ← `apps/*`.
2. **Server-Authoritative Online Outcomes:** Clients only emit *intents* (`room:join`, `game:action`, `jaldi:draw`, `jaldi:claim`). Server validates identity, membership, state machine transition, idempotency key, and rate limit before mutating state and emitting versioned snapshots.
3. **Pure Universal Game Logic:** Game engines have zero imports from React, Express, DOM, or Mongoose, so they run identically in `apps/server`, `apps/web` (offline/solo/pass-and-play), Vitest, and future React Native / Expo apps.
4. **Concurrency & Timer Safety:** Every active Jaldi Five game tracks a monotonic `timerGeneration` token and `stateVersion`. Auto-call intervals, manual draw clicks, pauses, and reconnects check both atomically; duplicate `idempotencyKey` requests return the cached outcome rather than drawing twice or double-crediting coins.
5. **Dual Storage Backends:** `apps/server` defines a repository interface (`AppRepositories`) implemented by:
   - `MongoRepositories` (Mongoose schemas, indexes, TTL, multi-document transactions on replica sets).
   - `MemoryRepositories` (development/test-only adapter enabled explicitly via `STORAGE_MODE=memory`; rejected when `NODE_ENV=production`).
6. **Horizontal Scaling Path:** Single-instance initially to stay cost-effective. When scaling to N instances, configure `@socket.io/redis-adapter`, sticky sessions or pure WS transport, and Redis-backed room timer lease locks (documented in `DEPLOYMENT.md`).
