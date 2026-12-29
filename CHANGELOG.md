# Changelog

## 0.1.0 — Initial Platform Release (In Development)

- Initialized VinodamTime monorepo architecture and complete engineering documentation.
- Added specifications for Jaldi Five, SHA-256 commit-reveal fairness, threat model, database schema, REST API, Socket.IO contracts, testing, and deployment.

### Game screens

- Every solo game now runs on a shared full-screen stage: title screen with match setup, pause menu, live clock, and a result screen that waits until the final move has been seen.
- Each game has its own arena: colours, lighting, drifting particles, generated background music, and screen shake or glow on big moments. Music, vibration and automatic full screen can be switched off in the pause menu; reduced-motion settings are respected.
- Personal bests (per difficulty or size), win streaks and a "Jump back in" row, stored on the device. All solo games now appear in local history.
- New controls: swipe to select in Word Hunt, press and hold to flag in Minesweeper, keyboard play for Sudoku, 15-Puzzle and Connect Four.
- 2048, 15-Puzzle, Chess and Checkers pieces glide instead of jumping; Connect Four discs fall.
- Boards use the full height of the window, with side-by-side controls on wide screens and phones held sideways.
- Online turn-based games use the same arenas and boards, and no longer show confetti to the player who lost.
