# Game Rules Reference — VinodamTime

VinodamTime uses independent game modules with clear classic and custom rules.

## Playable Games

### 1. Jaldi Five (90-Ball Tambola / Housie)
See full specification in [JALDI_FIVE_SPECIFICATION.md](./JALDI_FIVE_SPECIFICATION.md).

### 2. Tic-Tac-Toe
- Grid size: Classic `3×3` (custom `4×4`, `5×5` with configurable winning line length `3..5`).
- Turns alternate strictly; occupied cells rejected.
- Best-of / multi-round matches, optional turn timer, minimax/heuristic AI bots (`easy`, `medium`, `hard`).
- Modes: Online Private, Solo vs Bot, Same-Device Pass-and-Play, Offline.

### 3. Connect Four
- Standard `6 rows × 7 columns` (customizable dimensions and connect length `3..5`).
- Gravity-drop tokens into the lowest unoccupied row of a chosen column.
- Win on horizontal, vertical, or diagonal run; full board with no run is a draw.
- Modes: Online Private, Solo vs Bot, Same-Device Pass-and-Play, Offline.

### 4. Memory Match
- Even card grid (`4×3`, `4×4`, `5×4`, `6×4`) with matched pairs across accessible themed symbol sets (festivals, fruits, shapes, numbers).
- Reveal two cards per turn; matches score points and optionally grant an extra turn.
- Tracks moves, accuracy, elapsed time, and optional mismatch penalty.
- Modes: Online Private, Solo, Same-Device Pass-and-Play, Offline.

### 5. Number Rush
- Grid (`3×3`, `4×4`, `5×5`) containing numbers in ascending or descending target sequence.
- Tap the next expected number as quickly as possible. Wrong taps optionally incur time penalty.
- Score by completion time and accuracy across configurable rounds.
- Modes: Solo, Offline, Online race (same-rule comparison).

### 6. Color Rush
- Stroop-style cognitive challenge pairing color words, ink hues, and **accessible distinct shape markers** so colorblind players can compete fairly.
- Configurable response timer, rounds, and wrong-answer penalty.
- Modes: Solo, Offline.

### 7. Reaction Battle
- Randomized delay (`1.5s–5.0s`) before the GO cue (visual + audio + shape change).
- Tapping before GO registers a false-start penalty.
- Measures reaction time in milliseconds across configurable rounds; lowest average valid reaction wins.
- Modes: Solo, Same-Device Split/Turn, Offline. *(Online multiplayer clearly notes network latency variance.)*

### More playable games

These run solo, and in private online rooms, with the same rules engine:

- **Ludo** (4 players, 4 tokens each, safe zones, capture, extra turn on 6, consecutive-six rule)
- **Snake and Ladder** (100-square board, exact finish option, custom snakes/ladders)
- **Carrom** (physics board, queen cover rules, fouls)
- **Word Hunt** (multilingual dictionary grid search)
- **Quiz Battle** (family trivia packs, categories, timed answers)
- **Maze Race** (identical seeded maze per player, shortest time)
- **2048 Battle** (equivalent starting boards, highest score / target tile)
- **Chess** (full legal moves, castling, en passant, promotion, draws)
- **Checkers** (mandatory captures, multi-jump, kings)

Solo puzzles: **Sudoku**, **Brainvita** (peg solitaire), **Minesweeper** (first tap is always safe) and **15-Puzzle**.
