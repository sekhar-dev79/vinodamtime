# Contributing to VinodamTime

## Adding a New Game

1. Create a package under `packages/games/<game-id>/` with zero React/DOM/Express/Mongoose imports.
2. Implement `GameModule` from `@vinodam/game-engine`:
   - Metadata (`id`, `name`, `supportedModes`, `minPlayers`, `maxPlayers`, `offlineCapable`, `status: 'available' | 'coming_soon'`, `version`).
   - Zod `configSchema`, `defaultConfig`, `validateConfig`.
   - Pure `createInitialState`, `validateAction`, `applyAction`, `getPublicState`, `getPlayerState`, `evaluateResult`.
   - Optional deterministic/fair bot selector.
3. Register the module in `@vinodam/game-engine` / app game registry.
4. Add localization strings in `packages/localization` (`en`, `te`, `hi`).
5. Add unit & property-based tests before marking playable.
6. Build a lazy-loaded UI board component in `apps/web/src/games/<game-id>/`.

## Code Standards

- Strict TypeScript (`noImplicitAny`, `strictNullChecks`); avoid `any`.
- Never use `Math.random()` for online outcomes — always inject RNG from `@vinodam/fairness`.
- Never use floating-point math for coin balances — always use safe integers via `@vinodam/coin-engine`.
- Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` before opening a PR.
