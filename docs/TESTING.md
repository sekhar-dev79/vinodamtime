# Testing Strategy — VinodamTime

## Test Layers

1. **Unit Tests (Vitest):**
   - `@vinodam/fairness`: unbiased randomInt bounds, Fisher–Yates permutation validity, canonical JSON stability, SHA-256 commit-reveal verify pass/fail tampering checks.
   - `@vinodam/game-jaldi-five`: ticket invariants (3×9, 15 numbers, 5/row, 1–3/col, ranges, ascending order), 6-ticket strip exact 1..90 partition, duplicate rejection, bounded retries, all 15+ patterns + empty-set prevention + custom declarative pattern builder, manual/auto marking, pause/resume invariants.
   - `@vinodam/coin-engine`: integer-only math, pool calculation, manual/equal/percent distribution validation, over-allocation rejection, same-draw shared remainder policy, refund & unclaimed policies, conservation invariants.
   - `@vinodam/game-engine`: room & game state machine transition checks (valid + rejected).
   - Secondary games: Tic-Tac-Toe, Connect Four, Memory Match, Number Rush, Color Rush, Reaction Battle core rules & bot legality.
   - Localization fallback & audio queue behavior.

2. **Property-Based Tests (`fast-check`):**
   - Hundreds of generated Tambola tickets all obey every structural invariant.
   - Random permutations always contain exact integers `1..90` once each.
   - Random valid reward splits conserve `totalPool` with zero negative balances.
   - Arbitrary sequences of invalid state transitions never corrupt state.

3. **Statistical Randomness Tests:**
   - Sample sizes documented directly inside the test file (e.g., `N = 3,600` shuffled sequences and `N = 5,000` tickets).
   - Chi-square goodness-of-fit test on draw-position frequencies, ticket number coverage, column fill counts, and ticket-vs-sequence independence.
   - **Interpretation caveat:** Passing statistical tests provides empirical sanity checking only; it does **not** mathematically prove perfect cryptographic randomness.

4. **Integration & Concurrency Tests (Supertest + Socket.IO client):**
   - Guest auth creation, session check, logout, unauthorized access rejection.
   - Room lifecycle, password join, brute-force guard, host transfer, kick, reconnect snapshot.
   - Complete Jaldi Five multiplayer run: configure → reward validation → lock → commitment published → manual/auto draw → pause/resume → valid & invalid claims → tie split → settlement → fairness reveal & verify → coin ledger audit.
   - Concurrency: double-clicked `jaldi:draw`, duplicate `idempotencyKey`, simultaneous claims, concurrent pause + draw race, double settlement retry.

5. **End-to-End & Responsive Browser Verification:**
   - Playwright tests across multiple independent browser contexts + visual verification across mobile (`360px`, `390px`), tablet (`768px`), and desktop (`1280px`, `1440px`) viewports.
