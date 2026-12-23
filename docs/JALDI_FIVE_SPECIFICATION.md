# Jaldi Five Specification (90-Ball Tambola / Housie)

## Ticket Structure Invariants

Every ticket is a `3 × 9` matrix (`27` cells) containing:

- Exactly `15` unique integers from `1..90` and `12` empty (`null`) cells.
- Exactly `5` numbers in each of the `3` rows.
- Between `1` and `3` numbers (inclusive) in each of the `9` columns (no empty columns).
- Column ranges:
  - Col 0: `1–9` (9 values)
  - Col 1: `10–19` (10 values)
  - Col 2: `20–29` (10 values)
  - Col 3: `30–39` (10 values)
  - Col 4: `40–49` (10 values)
  - Col 5: `50–59` (10 values)
  - Col 6: `60–69` (10 values)
  - Col 7: `70–79` (10 values)
  - Col 8: `80–90` (11 values)
- Within each column, numbers are sorted strictly ascending from top row (0) to bottom row (2).

## Ticket Generation Algorithm

1. **Unbiased Column Count Distribution:** Assign `1` mandatory number to each of the `9` columns, leaving `6` extra numbers to distribute subject to `count[c] <= 3`. To sample uniformly over valid column-count tuples (not naive greedy placement), we use exact DP counting (`ways[col][remaining]`) over `c = 0..8, r = 0..6` so every structurally valid count vector has exact uniform probability `1 / totalValidVectors` via CSPRNG unbiased draws.
2. **Unbiased Row Layout Sampling:** Given `count[0..8]` summing to `15`, place column occupancies into the `3` rows so every row has exactly `5` occupied cells. Using exact memoized DP counting over `(col, r0, r1, r2)` remaining capacities, we sample uniformly among all valid binary matrices matching those column counts.
3. **Unbiased Number Selection:** For each column `c`, sample `count[c]` distinct numbers without replacement from column `c`'s valid range using partial Fisher–Yates with CSPRNG unbiased integers, sort them ascending, and place them into that column's occupied rows top-to-bottom.
4. **Uniqueness & Independence:** Each ticket is canonicalized (sorted 15-number signature). Duplicates within the same game are rejected and retried with a strict upper bound (`MAX_RETRIES = 64`). Ticket generation receives an independent RNG domain and never reads player name, ID, role, history, balance, or draw sequence.

> Note on Six-Ticket Strip Mode: Also implemented as an optional helper (`generateStrip()`) partitioning all `90` numbers across `6` valid tickets so each number `1..90` appears **exact once** per strip (with backtracking/randomized valid allocation and bounded retries).

## Winning Pattern Library

| Pattern ID | Name | Condition | Minimum Eligibility |
|---|---|---|---|
| `early_five` | Early Five | First 5 ticket numbers called | Ticket has ≥ 5 numbers (always 15) |
| `early_seven` | Early Seven | First 7 ticket numbers called | Ticket has ≥ 7 numbers |
| `early_ten` | Early Ten | First 10 ticket numbers called | Ticket has ≥ 10 numbers |
| `top_line` | Top Line | All 5 numbers in row 0 | Row 0 has 5 numbers |
| `middle_line` | Middle Line | All 5 numbers in row 1 | Row 1 has 5 numbers |
| `bottom_line` | Bottom Line | All 5 numbers in row 2 | Row 2 has 5 numbers |
| `four_corners` | Four Corners | First & last occupied cells of row 0 and row 2 | 4 distinct occupied corner cells |
| `top_corners` | Top Corners | First & last occupied cells of row 0 | 2 distinct cells |
| `bottom_corners` | Bottom Corners | First & last occupied cells of row 2 | 2 distinct cells |
| `breakfast` | Breakfast | All ticket numbers in `1..30` | Ticket must have ≥ 1 number in `1..30` |
| `lunch` | Lunch | All ticket numbers in `31..60` | Ticket must have ≥ 1 number in `31..60` |
| `dinner` | Dinner | All ticket numbers in `61..90` | Ticket must have ≥ 1 number in `61..90` |
| `full_house` | Full House | All 15 numbers | Always 15 |
| `second_full_house` | 2nd Full House | 2nd distinct qualifying Full House | Respects `allowPriorFullHouseTicket` |
| `third_full_house` | 3rd Full House | 3rd distinct qualifying Full House | Respects `allowPriorFullHouseTicket` |
| `center_number` | Center Number | 3rd occupied number of middle row (row 1) | Row 1 has 5 numbers |
| `first_column` | First Column | All numbers in col 0 (1–9) | Col 0 has ≥ 1 number |
| `last_column` | Last Column | All numbers in col 8 (80–90) | Col 8 has ≥ 1 number |
| `top_and_middle` | Top & Middle Lines | All 10 numbers in rows 0 & 1 | Always 10 |
| `middle_and_bottom` | Middle & Bottom Lines | All 10 numbers in rows 1 & 2 | Always 10 |
| `top_and_bottom` | Top & Bottom Lines | All 10 numbers in rows 0 & 2 | Always 10 |
| `odd_numbers` | Odd Numbers | All odd numbers on the ticket | Ticket has ≥ 1 odd number |
| `even_numbers` | Even Numbers | All even numbers on the ticket | Ticket has ≥ 1 even number |
| `custom` | Custom Declarative | Safe JSON rule: `count`, `range`, or `positions` (no executable code) | Requires non-empty target set (`>= minRequired`, default `1`) |

Empty-set matches are **never** eligible to win.

## Claim Modes & Tie Policy

- **Claim modes:**
  - `manual`: Players click Claim after marking required called numbers (or all called numbers required by pattern).
  - `automatic`: Server evaluates and awards eligible claims on each draw.
  - `auto_detect_manual_confirm`: Server highlights ready claims on the player screen; player taps Confirm to submit.
- **Tie policy:**
  - `same_draw_shared` (default): All qualifying claims submitted within the claim window for the same `drawIndex` split the integer reward equally; remainder (`pool % winners`) goes to lowest canonical `ticketId` (or earliest `claimedAt` if configured).
  - `first_valid_claim`: First valid claim accepted by the server wins the slot.
  - `multiple_winners`: Fixed winner slots with explicit per-rank amounts (e.g., 1st/2nd).
- **Pause & Resume:** Pausing halts auto-call timers, rejects `jaldi:draw`, preserves tickets/marks/sequence/rewards, and blocks new authoritative claims unless `allowClaimsDuringPause` is enabled (e.g., claim-review pause).
