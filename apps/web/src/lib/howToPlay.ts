import type { GameId } from '@vinodam/shared-types';

/** The rules in a few lines: what you are after, how a turn goes, and what people forget */
export const HOW_TO_PLAY: Record<GameId, { goal: string; steps: string[] }> = {
  'jaldi-five': {
    goal: 'Mark the called numbers on your ticket and be first to claim each prize.',
    steps: [
      'Every ticket has 15 numbers from 1 to 90, five in each row.',
      'Numbers are called one at a time. Tap one on your ticket when you hear it.',
      'When you complete a prize, claim it before anyone else: first five numbers, a whole row, the corners, or the full house.',
      'A claim is checked against the numbers called so far, so a wrong one wins nothing.',
    ],
  },
  ludo: {
    goal: 'Bring all your tokens around the board and home before the others.',
    steps: [
      'Tap the die to roll. A six brings a token out and gives you another roll.',
      'Land on a rival token to send it back to its yard. Star squares are safe.',
      'You need the exact number to step into home.',
      'Three sixes in a row lose the turn.',
    ],
  },
  'snake-and-ladder': {
    goal: 'Be first to reach square 100.',
    steps: [
      'Roll the die and move that many squares.',
      'Stop at the foot of a ladder and you climb it. Stop on a snake’s head and you slide down.',
      'A six rolls again. If a roll would take you past 100, you stay where you are.',
    ],
  },
  carrom: {
    goal: 'Pocket all your coins and cover the queen before your rival does.',
    steps: [
      'Slide the striker along your base line, then pull back anywhere on the board to aim and set the power.',
      'Pocket one of your own coins and you shoot again.',
      'After the red queen drops, your very next shot must pocket one of your coins to keep her.',
      'If the striker falls into a pocket, one of your coins comes back to the middle.',
    ],
  },
  'tic-tac-toe': {
    goal: 'Get your marks in a row before your rival.',
    steps: ['Take turns to mark an empty square.', 'A full row, column or diagonal wins the round. If the board fills up first, it is a draw.', 'Rounds make up a match, and the player who starts changes each time.'],
  },
  'connect-four': {
    goal: 'Line up four of your discs in any direction.',
    steps: ['Tap a column and your disc falls to the lowest free place.', 'Four across, up or on a slant wins.', 'Watch the squares above: the disc you play is what your rival can stand on.'],
  },
  chess: {
    goal: 'Trap the enemy king so it cannot escape.',
    steps: [
      'Tap a piece to see where it can go, then tap a square. You can also drag.',
      'When your king is attacked you must answer it: move away, block, or take the attacker.',
      'A pawn that reaches the far side becomes a stronger piece.',
      'If a player has no legal move and is not in check, the game is a draw.',
    ],
  },
  checkers: {
    goal: 'Take all of your rival’s pieces, or leave them with no move.',
    steps: ['Pieces move on a slant to the next dark square.', 'Jump over a rival piece to take it. If you can jump, you must, and one jump can lead to another.', 'Reach the far row and your piece becomes a king, which can also move backwards.'],
  },
  sudoku: {
    goal: 'Fill the grid so that no digit repeats.',
    steps: ['Every row, column and box holds each digit once.', 'Every puzzle has only one answer, so you never have to guess.', 'Use notes for the digits that could still fit. A hint explains the next step instead of only giving it away.'],
  },
  brainvita: {
    goal: 'Clear the board until one marble is left.',
    steps: ['Jump a marble over its neighbour into an empty hole. The one you jumped is removed.', 'Jumps go up, down or sideways. Only on the triangle boards they also go along the slant.', 'The best finish leaves the last marble in the middle.', 'The clock runs from your first look. Solve a board quickly and you can be the fastest in the ranks.'],
  },
  minesweeper: {
    goal: 'Open every square that has no mine.',
    steps: ['The first square you open is always safe.', 'A number tells you how many mines touch that square.', 'Put a flag where you are sure there is a mine. Tap a number whose mines are all flagged to open the rest around it.'],
  },
  'sliding-puzzle': {
    goal: 'Put the tiles back in order.',
    steps: ['Tap a tile beside the gap to slide it.', 'Tap one further away in the same row or column and the whole line moves.', 'Solve the top row first, then the left side, and leave the last corner for the end.'],
  },
  'memory-match': {
    goal: 'Find every pair.',
    steps: ['Turn over two cards. If they match, they stay open.', 'With a rival, a pair gives you another turn and a miss passes it on.', 'On your own, use as few turns as you can.'],
  },
  'number-rush': {
    goal: 'Tap every number in order, as fast as you can.',
    steps: ['Start from the first number shown and find the next one.', 'A wrong tap adds time.', 'Count up, count down, or switch between black and red.'],
  },
  'color-rush': {
    goal: 'Answer what the sign asks, even when the word lies.',
    steps: ['Read the rule: sometimes it asks for the colour of the ink, sometimes for the word.', 'Right answers in a row are worth more.', 'A wrong answer costs you time.'],
  },
  'reaction-battle': {
    goal: 'Tap the moment the light turns green.',
    steps: ['Wait for green. It comes when you least expect it.', 'Tap too early and you lose the round.', 'Against a rival, first to three rounds wins.'],
  },
  'word-hunt': {
    goal: 'Find the hidden words.',
    steps: ['Drag from the first letter to the last, or tap both ends.', 'Words run straight: across, down or on a slant.', 'With friends, a word belongs to whoever finds it first.'],
  },
  'quiz-battle': {
    goal: 'Score the most points.',
    steps: ['Pick the right answer. Faster answers and streaks earn more.', 'Fifty-fifty takes away two wrong answers.', 'Double or drop pays twice if you are right and costs you points if you are wrong. You have one of each.'],
  },
  'maze-race': {
    goal: 'Be first to reach the way out.',
    steps: ['Swipe, or use the arrow keys, to run.', 'You run on until the path gives you a choice.', 'Everyone gets the same maze.'],
  },
  'nine-mens-morris': {
    goal: 'Bring your rival down to two men, or leave them with no move.',
    steps: [
      'Take turns to put your men on the points, one at a time.',
      'Three in a row along a line make a mill. Each time you close one, take a rival man that is not in a mill itself.',
      'When every man is down, slide one along a line to the next free point.',
      'With only three men left you may fly to any free point.',
    ],
  },
  reversi: {
    goal: 'Have the most discs of your colour when nobody can move.',
    steps: [
      'Place a disc so that rival discs lie in a straight line between it and another of yours. They all turn over.',
      'If you have no such move, your turn passes.',
      'Corners can never be turned back. Stay off the squares beside an empty one.',
    ],
  },
  'vamana-guntalu': {
    goal: 'Win more seeds than your rival.',
    steps: [
      'Lift all the seeds from one of your pits and drop them one by one in the pits that follow, round the board.',
      'When your hand is empty, lift the next pit and go on.',
      'If the next pit is empty, you win the seeds in the pit after it, and your turn is over.',
      'A pit that reaches exactly four goes to the player whose side it is on.',
      'Houses play it differently. You can switch the rule of four off, or play Kalah, which has a store at each end.',
    ],
  },
  'last-card': {
    goal: 'Be first to play every card in your hand.',
    steps: [
      'Play a card that matches the top one by suit or by number. A wild card fits anything, and you choose the suit.',
      'If nothing fits, draw one. If that one fits, you may play it.',
      'Skip passes over the next player, Turn changes direction, and Plus two makes the next player draw two.',
      'Tap “Last card!” before you play your second to last card, or you draw two.',
      'You may play a Plus four while you hold the suit in play, but if the next player challenges you, you draw the four.',
    ],
  },
  '8-ball-pool': {
    goal: 'Pot all your balls, then the eight.',
    steps: [
      'Drag round the table to aim. Pull the cue back on the power bar and let go to shoot.',
      'After the break, the first ball you pot decides your group: solids (1 to 7) or stripes (9 to 15).',
      'Pot one of yours and you shoot again.',
      'Hit your own ball first, and make sure something reaches a cushion or a pocket. Otherwise your rival may put the white ball anywhere.',
      'Pot the eight too early, or lose the white ball with it, and you lose.',
    ],
  },
  'magic-cube': {
    goal: 'Make every side of the cube one colour.',
    steps: [
      'Drag across the cube to turn a layer. Drag beside it to look round.',
      'The middle of each side never moves, so it tells you which colour belongs there.',
      'Work in layers: the bottom first, then the middle, then the top.',
      'Stuck? A hint shows the next turn, and Learn solves the whole cube in front of you.',
    ],
  },
  'battle-2048': {
    goal: 'Join equal tiles until you make the big one.',
    steps: ['Swipe and every tile slides that way. Two equal tiles that meet become one.', 'A new tile appears after every move. When nothing can move, it is over.', 'Keep your biggest tile in a corner.'],
  },
};
