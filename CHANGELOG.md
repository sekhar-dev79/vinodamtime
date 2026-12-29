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

### Every game, one by one

- Ludo, Carrom, Sudoku and Jaldi Five were rebuilt; the other sixteen games got real rule variants, stronger computer players at four levels, hints, undo where it is fair, and new boards.
- Online matches fill the screen like solo games, in portrait and landscape. Hosts choose the rules in the lobby.
- Turn limits, a stand-in for players who drop out, draw offers, and time limits for games where everyone plays at once.
- Moves in Maze Race and 2048 show at once online instead of waiting for the server.
- Fixed: changing a second rule in the lobby failed; "Rematch" left the host on an empty page; an online match could follow other rules than the lobby showed.
- The first page downloads about 40% less code. The games load in the background, and after one visit solo games open without a connection.
