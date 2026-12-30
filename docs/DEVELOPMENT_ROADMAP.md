# Development Roadmap — VinodamTime

- **Phase 0 — Planning & Architecture:** Docs, specs, threat model, schemas, contracts.
- **Phase 1 — Platform Foundation:** Monorepo, TS/ESLint/Vitest, design system, 8 themes, localization (`en`/`te`/`hi`), audio, IndexedDB storage, PWA shell.
- **Phase 2 — Auth & Rooms:** Secure guest sessions, create/join/invite/QR, lobby, host controls, Socket.IO, reconnection, state machine.
- **Phase 3 — Game & Coin Engine:** `GameModule` contract, registry, integer ledger, reward pools, distribution/tie/refund rules.
- **Phase 4 — Flagship Jaldi Five:** Valid 3×9 generator + 6-ticket strip, 15+ patterns + custom builder, host/TV/spectator/player UIs, manual/auto/voice/silent calling, pause/resume, winner validation, SHA-256 commit-reveal & browser verifier, results report.
- **Phase 5 — QA & Hardening:** Unit, property-based, statistical, integration, concurrency, build checks, responsive multi-viewport browser QA.
- **Phase 6 — Additional Playable Games:** Tic-Tac-Toe, Connect Four, Memory Match, Number Rush, Color Rush, Reaction Battle (online + solo/bot + offline + pass-and-play where appropriate).
- **Phase 7 — Offline PWA Experience:** Service worker caching, IndexedDB history/preferences, install prompt, offline status indicators.
- **Phase 8 — Optional Accounts:** Env-gated Google Sign-In & passwordless email endpoints + guest migration contract (external creds required).
- **Phase 9 — Admin Dashboard:** `/admin` in the web app for accounts on the server's list, with overview, analytics, players, room monitor, availability toggle, feedback moderation, audit logs, ledger consistency check.
- **Phase 10 — Future Expansion:** Ludo, Snake & Ladder, Carrom, Word Hunt, Quiz Battle, Maze Race, 2048 Battle, public matchmaking, friends, multi-party commit-reveal randomness, React Native/Expo apps, local LAN multiplayer.
