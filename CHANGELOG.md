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

### Carrom aiming

- The striker can be aimed all the way round in every style, also straight back at coins behind the base line. Classic used to refuse those shots, in solo games and online.
- Take hold of the striker itself or pull anywhere on the board; full power is always within reach, also near the edge of the screen. Bringing the finger back cancels the shot.
- The slider is as long as the base line, shows your striker, and has buttons for fine steps.
- The aim line follows the rebound off a cushion and turns red when the striker is heading for a pocket.
- Free style shows what each coin is worth and is played to 160 points instead of 120. Bots also play coins behind their line.
- The chosen coin set now shows on dark boards too.

### Accounts, ranks and a new look

- New logo, icons and page design. The front page, header, footer, game pages and help pages were redrawn; the game screens stay as they were.
- 15 game themes replace the old list, each with its own lettering, buttons and page pattern, in light and dark. Comic Pop, in sky blue, cream, coral and lemon, is the default. High contrast is now a switch that works with every theme.
- Every game has its own sounds, built from what its pieces are made of: wood, card, glass marbles, chalk, pencil, earth. Nothing is downloaded.
- Optional accounts with a username and a password. Games already played on the device can come along.
- XP, levels with a rank name, 35 badges, play streaks and personal bests, for guests too.
- Profiles with a character, banner, title and favourite game. Ranks by level, wins, games, time, longest run and online wins, for all time or this week, and per game.
- Rules for each game on its own page.

### More games, lessons, real sounds

- Six new games: Nine Men's Morris (three, six, nine and twelve men), 8 Ball Pool (eight ball, nine ball, or alone against the clock), Last Card, Magic Cube (2×2 to 5×5), Vamana Guntalu (and Kalah) and Reversi. All but the cube can be played online.
- Learn: Brainvita and the new games play a whole game step by step, with play, pause, step and speed controls and the reason for every move. The cube lesson solves a mixed cube layer by layer.
- Brainvita has eight boards and fifteen figures, chosen from small drawings, and a clock. A new rank shows who is fastest, for every game against the clock.
- Music and game sounds are switched on and off separately, each with its own volume. Wood, glass, cards, dice, chalk and applause are now recordings; the loudness and edge of a Carrom or pool shot follow how hard the pieces meet.
- The winner is cheered on the board for two seconds, with their character, before the results come in.
- The characters are cut out and redrawn sharper, over a background that follows the theme and moves.
- A public page with the site's numbers, without cookies or outside services.
- The developer is named at the foot of every page and on the About page, with links to their portfolio and GitHub.

### Mind games

- Ten new puzzles: One Path, Sun and Moon, Crowns, Sum Up, Word Trails, Quilt, Hidden Picture, Bridges, Diyas and Water Sort. Each has a puzzle of the day that is the same for everybody, and endless new ones at four levels.
- Every logic puzzle can be solved without guessing. A hint says why a move is right before it makes it, points out a mistake first, and Learn solves a whole puzzle that way.
- Today's puzzles stand on the front page with a tick for the ones that are done. The first time at a puzzle goes to the "Fastest" ranks.
- Three new badges.
- Touching or dragging in a game no longer selects text, lifts pictures or opens a copy menu.

### Draw and Guess, a real dice throw, and smoother games

- New game: Draw and Guess. One player draws a secret word, and the others race to type what it is. Two to twelve players online with live strokes, two to eight around one phone, or alone with 50 pictures the computer draws. Words and guesses in English or Telugu.
- In Ludo and in Snake & Ladder the die is thrown across the board. It tumbles, bounces, rolls and comes to rest on its number. Every player's dice now sit on the right.
- One Path and Word Trails: the line glides after the finger, and a finger that cuts a corner no longer stops it.
- The cube turns only the layer you hold, and a flick carries it on.
- New materials for the mind games. Suns and moons light up their squares, clues grew larger, and digits and pieces fit their squares on every screen.
- Puzzles are thought up in the background, so the largest ones no longer hold up the page.
- Backgrounds rest while a finger is on the board, and stay still on phones that cannot keep up.

### Puzzle streaks and ranks, and a quick way out

- The ranks open with today's puzzles: who solved each one fastest, and who is ahead over all ten. Two more lists rank players by puzzle rank and by longest streak.
- Nine puzzle ranks, from Beginner to Godlike. The last 50 puzzles of the day count, and a faster solve is worth more. Profiles show the rank, the daily streak, puzzles solved and the best time in each.
- After a puzzle of the day, the result shows your place and the puzzles that are left, and one tap opens the next.
- A puzzle of the day that is left half way is kept until midnight, with its clock. The board is hidden before the clock starts and while the game is paused.
- Every game has an exit button beside full screen. It asks once before a running game is left, and so does the phone's back button.
- In a room, "To the lobby" now stays in the lobby, which offers the way back into the game.
- Five new badges.
- A heart on every game. Favourites stand on the front page, have a filter on the games page and follow the player to other devices.

### Admin page

- `/admin` for the people who run the site: a live dashboard, analytics for up to a year, every player with their games, open rooms and latest matches, games, messages from the contact page, and a log of everything done there. Players and days can be saved as tables.
- It opens only for accounts named in `ADMIN_USERNAMES`, and only after the password is typed again. The old shared admin login is gone.
- Admins can hide, rename, sign out or delete a player, close a room, and close a game for new rooms.
- The privacy page says what the site's owner can see.

### Carrom online, and truer physics

- Fixed: in an online match your own shot froze after a frame or two. The same position reaches the shooter twice, and the second copy made the board drop the shot it was showing. The fix covers every online game, 8 Ball Pool included.
- Your shot starts the moment you let go, without waiting for the server. The server still decides; if it disagrees, the coins glide to its answer.
- Players on other phones watch the striker slide and take aim live.
- Contacts are played in the exact order they happen, so a blow runs through the rack coin by coin. Discs turn, rub against each other and against the frame, and glide on a faster board. The aim line knows about all of it.
- A fast disc that only clips the rim of a pocket can skim past. Slow ones always drop.
- A turn timer starts once the last shot has come to rest.

### Ashta Chamma, smoother pieces, and much more to choose from

- New game: Ashta Chamma, the cowrie game of Andhra and Telangana. Two to four players, against the computer, on one phone or online, on 5×5 or 7×7, with the rules that differ from house to house as options, and a lesson that plays a whole game.
- Dice, cowries, pawns, chess pieces, draughts, cards, seeds and tiles move in one even run that the browser plays by itself, so nothing jerks while the page is busy. Captured pieces tip over, cards fly from the hand to the pile, seeds are carried from pit to pit, and 2048 tiles meet before they merge.
- Pieces and buttons are solid now: lit from above, with an edge that goes in when pressed.
- Sun and Moon judges a row or a column only once it is full, marks the whole line and says what is wrong with it.
- Draw and Guess: a pen that follows the finger or mouse exactly, with an even line, on a sheet that looks the same on every screen.
- Water Sort is played with glass tubes, real pouring and corks.
- Magic Cube: zoom by pinch, wheel or buttons, a book of formulas, and six ways of solving to learn (layer by layer, CFOP, Roux, ZZ, Petrus and Ortega), with a guide that solves your own cube the way you chose.
- Quiz Battle: choose the subject first, from 17, and the level, up to Master. More than 500 questions, and sums that are made up as you play.
- 8 Ball Pool: the power slider and every button stay on the screen in all sizes, also in full screen.
- Colours can be changed in every game, before and during play, solo and online, from the palette button. New "Blocks" and "Arcade" boards, and surroundings to go with them.
- Six new themes: Brick Box, Crystal Cave, Pixel Farm, Block Drop, Dot Maze and Star Blaster.
- New sounds and ten pieces of music, one for each kind of game, made with ElevenLabs.
- Fixed: a finished solo game of Ludo, Snake & Ladder, Carrom or 8 Ball Pool could count twice, for points, wins and streaks; buttons such as "I'm Ready" turned black on black after a tap in the default theme; a page opened from the foot of another one started half way down; a quick second tap online brought up "Wait for your turn".
