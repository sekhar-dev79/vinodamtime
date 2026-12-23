# Product Requirements — VinodamTime

- **Brand:** VinodamTime (`వినోదం టైమ్`)
- **Domain target:** `vinodamtime.com`
- **Tagline:** *Together is more fun.*
- **Promise:** *Real randomness. Real competition. Real fun.*

## Product Goals

1. Enable families and friends (children, adults, elderly) to start a live private multiplayer digital game in under 30 seconds without creating an account.
2. Provide a complete, trustworthy, configurable **Jaldi Five** (90-ball Tambola/Housie) implementation with verifiable SHA-256 commit-reveal fairness and integer-only virtual room coins.
3. Offer genuinely playable solo, offline, and same-device casual games alongside online multiplayer.
4. Keep the platform strictly non-monetary and family-safe (no wagering, no payments, no unrestricted public chat in initial release).

## Target Personas

- **Party Host:** Creates a room, configures tickets/patterns/rewards, manages calls (manual/auto, voice/silent), pauses/resumes for discussions, reviews claims, starts rematches.
- **Family Player (mobile-first):** Joins via 6-character code, link, or QR code; chooses nickname/avatar; views readable 3×9 tickets; marks numbers (manual/auto); submits claims; checks coin balance and fairness proof.
- **Elderly / Accessibility User:** Uses large-text mode, high-contrast theme, clear voice announcements in English/Telugu/Hindi, and non-color-only indicators.
- **Spectator (TV Display):** Opens a read-only URL showing the 1–90 board, current number, winners, and game status with zero private tokens exposed.
- **Administrator:** Monitors system health, room counts, feedback, game availability, audit logs, and ledger integrity — **cannot** alter active game outcomes, tickets, or RNG sequences.

## Core Functional Requirements

- Guest authentication via CSPRNG opaque session tokens (never nicknames).
- Explicit room lifecycle state machine (`CREATED → LOBBY → CONFIGURING → READY → IN_PROGRESS → PAUSED → COMPLETED → LOBBY | CLOSED`).
- Independent game module contract and game registry so new games plug in cleanly.
- Server-authoritative online outcomes with `node:crypto` CSPRNG (never `Math.random()`).
- Zero-cash virtual room coin ledger with atomic integer arithmetic and idempotency keys.
- Multilingual UI and TTS announcements (`en`, `te`, `hi`).
- PWA shell caching, IndexedDB offline storage, and honest offline capability labeling.

## Non-Goals (Initial Release)

- Real-money payments, wallets, deposits, withdrawals, crypto, or prizes.
- Public matchmaking and unrestricted public text chat.
- Native iOS/Android builds (architecture keeps game/validation/protocol packages RN/Expo-ready).
- Legal/regulatory compliance certification (Privacy Policy and Terms are clearly marked draft for legal review).

## Resolved Default Decisions

| Area | Default Decision | Rationale |
|---|---|---|
| Package manager | `pnpm` workspaces + Turborepo | Fast, strict dependency graph, matches prompt |
| Frontend stack | React 18.3, Vite 6, TypeScript strict, Tailwind CSS 3.4 | Battle-tested ecosystem compatibility |
| Backend stack | Node.js 22 LTS, Express 4.21, Socket.IO 4.8, Mongoose 8 | Mature LTS, reliable WebSocket support |
| Room code format | 6 chars from ambiguity-free alphabet (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) | Easy to read aloud across a room; brute-force rate-limited |
| Default Jaldi Five tie policy | Same-draw shared reward (deterministic remainder by ticket ID sort order) | Eliminates network-latency unfairness |
| Default unclaimed reward policy | Proportional refund to original ticket contributors (configurable to Full House rollover) | Transparent, zero silent coin loss |
| Dev storage without Docker/Mongo | Explicit `STORAGE_MODE=memory` adapter (blocked in `NODE_ENV=production`) | Lets local machines run/test immediately while keeping real Mongoose layer primary |
| Chat / social safety | Preset family-safe emoji reactions only | Minimizes moderation burden and protects children |
