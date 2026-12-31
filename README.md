# VinodamTime (వినోదం టైమ్)

**Together is more fun.**

VinodamTime is a family-friendly, guest-first, online multiplayer digital gaming platform designed for family gatherings, birthday parties, festivals, friends' nights, and casual solo play.

> **Strictly Entertainment:** VinodamTime is **not** a gambling, betting, casino, or real-money gaming platform. All virtual coins are free, fictional, non-monetary room points with zero cash value.

## Highlights

- **Guest-first gameplay:** Open, pick a nickname and avatar, create or join a private room via code, invite link, or QR code — no registration, email, phone, or OTP required.
- **Flagship game — Jaldi Five (90-ball Tambola / Housie):**
  - Mathematically valid 3×9 ticket generator (15 unique numbers, 5/row, 1–3/col, ascending columns, unique per game).
  - Independent CSPRNG Fisher–Yates draw permutation committed via SHA-256 before the first draw.
  - 15+ traditional & configurable winning patterns plus a safe declarative custom pattern builder.
  - Flexible integer-only room coin ledger, reward pool calculator, presets, tie handling, and unclaimed-reward policies.
  - Manual/automatic calling, voice announcements (`English`, `తెలుగు`, `हिन्दी`), silent mode, Web Audio SFX, pause/resume, TV/spectator display, manual & auto marking, and client-side Web Crypto fairness verification.
- **38 games:** Ashta Chamma, Draw and Guess, One Path, Sun and Moon, Crowns, Sum Up, Word Trails, Quilt, Hidden Picture, Bridges, Diyas, Water Sort, Nine Men's Morris, 8 Ball Pool, Last Card, Magic Cube, Vamana Guntalu, Reversi, Jaldi Five, Ludo, Snake & Ladder, Carrom, Quiz Battle, Tic-Tac-Toe, Connect Four, Chess, Checkers, Sudoku, Brainvita, Minesweeper, 15-Puzzle, Memory Match, Color Rush, Word Hunt, Maze Race, 2048 Battle, Number Rush and Reaction Battle. Play bots, share a phone, or meet online.
- **Learn by watching:** Brainvita, the ten mind games and seven more play a whole game in front of you, one step at a time, with the reason for each move.
- **Draw and Guess:** One player draws a secret word and the others race to guess it, in English or Telugu. Online with live strokes, around one phone, or alone with the computer drawing.
- **Puzzles of the day:** Ten mind games with a new puzzle every day, the same for everybody, and as many more as you like at four levels. Every logic puzzle can be solved without guessing. Today's fastest stand in the ranks, solves build a daily streak, and speed leads through nine puzzle ranks, from Beginner to Godlike.
- **Optional accounts:** Level, stats, badges, history and ranks that follow you to every device. A username and a password, no email.
- **Themes & Accessibility:** 21 game themes, each in light and dark, with block and arcade styles for the boards too, and a high-contrast mode; 6 Jaldi Five ticket themes; large-text mode for elderly users; reduced-motion support; non-color-only state indicators.
- **Offline PWA:** Installable Progressive Web App with IndexedDB local history/settings and service worker shell caching for supported offline games.

## Monorepo Structure

```text
vinodamtime/
  apps/
    web/          # React + Vite + TypeScript + Tailwind CSS PWA
    server/       # Node.js + Express + Socket.IO + Mongoose backend
  packages/
    config/       # Shared TypeScript, ESLint, env & constant helpers
    shared-types/ # Domain models, state types, typed Socket.IO contracts
    validation/   # Zod schemas shared by client and server
    fairness/     # CSPRNG, Fisher-Yates, SHA-256 commit-reveal & verifier
    coin-engine/  # Integer-only ledger, pools, distribution & refund logic
    game-engine/  # GameModule contract, registry & state machines
    authentication/ # Guest/user/admin auth helpers & RBAC utilities
    api-client/   # Typed REST client
    multiplayer/  # Typed Socket.IO client wrapper
    localization/ # en, te, hi translation catalogs with English fallback
    audio/        # Audio queue, Web Speech TTS & Web Audio SFX synth
    storage/      # IndexedDB offline persistence helper
    ui/           # Reusable accessible React UI kit & theme tokens
    games/
      jaldi-five/     # Flagship 90-ball Tambola / Housie engine
      tic-tac-toe/    # Playable classic & custom Tic-Tac-Toe + AI
      connect-four/   # Playable Connect Four + AI
      memory-match/   # Playable Memory Match
      number-rush/    # Playable Number Rush
      color-rush/     # Playable Color Rush (accessible shape+color cues)
      reaction-battle/# Playable Reaction Battle
  tests/          # Integration, concurrency, statistical & E2E suites
  infrastructure/ # Dockerfiles & MongoDB replica-set init
  docs/           # Complete engineering & product documentation
```

## Quick Start (Local Development)

Prerequisites: **Node.js 22+ LTS**, **pnpm 10+** (or `corepack enable`). MongoDB 7+ replica set (via Docker Compose or local install) is recommended for full persistent storage and atomic multi-document transactions.

```bash
# 1. Copy environment variables
cp .env.example .env

# 2. Install dependencies
pnpm install

# 3. Start MongoDB replica set + Redis (optional Docker workflow)
docker compose up -d mongo redis

# 4. Run full dev stack (web + server)
pnpm dev
```

For quick local development without Docker or a local `mongod` service, set `STORAGE_MODE=memory` in `.env` (clearly logged as non-persistent development mode). **Never use `STORAGE_MODE=memory` in production.**

### Common Commands

```bash
pnpm build       # Build all packages and apps via Turborepo
pnpm typecheck   # Strict TypeScript checks across workspace
pnpm lint        # ESLint checks
pnpm test        # Vitest unit, property-based & statistical tests
pnpm test:int    # Backend integration & concurrency tests
pnpm test:e2e    # Playwright multi-context E2E tests
```

## Documentation

See `docs/` for full specifications:

- [ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [PRODUCT_REQUIREMENTS.md](./docs/PRODUCT_REQUIREMENTS.md)
- [GAME_RULES.md](./docs/GAME_RULES.md)
- [JALDI_FIVE_SPECIFICATION.md](./docs/JALDI_FIVE_SPECIFICATION.md)
- [FAIRNESS_SPECIFICATION.md](./docs/FAIRNESS_SPECIFICATION.md)
- [THREAT_MODEL.md](./docs/THREAT_MODEL.md)
- [API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md)
- [SOCKET_EVENTS.md](./docs/SOCKET_EVENTS.md)
- [DATABASE_SCHEMA.md](./docs/DATABASE_SCHEMA.md)
- [SECURITY.md](./docs/SECURITY.md)
- [TESTING.md](./docs/TESTING.md)
- [DEPLOYMENT.md](./docs/DEPLOYMENT.md)
- [CONTRIBUTING.md](./docs/CONTRIBUTING.md)
- [DEVELOPMENT_ROADMAP.md](./docs/DEVELOPMENT_ROADMAP.md)
- [IMPLEMENTATION_STATUS.md](./docs/IMPLEMENTATION_STATUS.md)
- [CHANGELOG.md](./CHANGELOG.md)
