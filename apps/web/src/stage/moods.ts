import type { CSSProperties } from 'react';
import type { AmbienceMood, MusicTrack } from '@vinodam/audio';
import type { GameId } from '@vinodam/shared-types';

export type ParticleKind = 'embers' | 'fireflies' | 'dust' | 'stars' | 'petals' | 'bubbles' | 'sparks';
export type PatternKind = 'beams' | 'checks' | 'grid' | 'dots' | 'rings' | 'weave' | 'blocks' | 'pixels' | 'none';

export interface GameMood {
  /** One line that sets the scene on the title screen */
  scene: string;
  /** Darkest edge, mid tone and light pool of the arena */
  edge: string;
  mid: string;
  glow: string;
  /** Main action colour, its pressed edge, and readable ink on top of it */
  key: string;
  keyEdge: string;
  keyInk: string;
  accent: string;
  particles: ParticleKind;
  particleColors: ReadonlyArray<string>;
  pattern: PatternKind;
  music: AmbienceMood;
  howTo: ReadonlyArray<string>;
  /** Vertical space (px) the HUD and controls around the board need; the board fills the rest */
  reserve: number;
  /** Fast games open with a 3-2-1 countdown */
  countdown?: boolean;
}

// Raga-inspired scales give each arena its own emotional colour
const MOHANAM = [0, 2, 4, 7, 9];
const HAMSADHWANI = [0, 2, 4, 7, 11];
const HINDOLAM = [0, 3, 5, 8, 10];
const SHIVARANJANI = [0, 2, 3, 7, 9];
const MAYAMALAVAGOWLA = [0, 1, 4, 5, 7, 8, 11];
const KIRAVANI = [0, 2, 3, 5, 7, 8, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];

/** The recorded piece each game plays */
export const GAME_TRACK: Record<GameId, MusicTrack> = {
  'jaldi-five': 'folk', ludo: 'folk', 'snake-and-ladder': 'folk', 'ashta-chamma': 'folk', 'vamana-guntalu': 'folk',
  chess: 'royal', checkers: 'royal', reversi: 'royal', 'nine-mens-morris': 'royal', crowns: 'royal',
  carrom: 'lounge', '8-ball-pool': 'lounge', 'last-card': 'lounge',
  sudoku: 'puzzle', 'sum-up': 'puzzle', 'hidden-picture': 'puzzle', bridges: 'puzzle', quilt: 'puzzle', 'sun-and-moon': 'puzzle', 'word-hunt': 'puzzle', 'word-trails': 'puzzle',
  'water-sort': 'water', 'number-rush': 'water',
  'tic-tac-toe': 'arcade', 'connect-four': 'arcade', 'battle-2048': 'arcade', 'color-rush': 'arcade', 'maze-race': 'arcade',
  'quiz-battle': 'quiz', minesweeper: 'quiz', 'reaction-battle': 'quiz',
  'draw-and-guess': 'funny', 'memory-match': 'funny',
  brainvita: 'evening', diyas: 'evening', 'one-path': 'evening',
  'magic-cube': 'focus', 'sliding-puzzle': 'focus',
};

export const GAME_MOODS: Record<GameId, GameMood> = {
  'jaldi-five': {
    scene: 'Festival night. Marigolds, string lights, and one lucky ticket.',
    edge: '#1C0709', mid: '#5A1220', glow: '#A8351F',
    key: '#FFB52E', keyEdge: '#A45A06', keyInk: '#3A1503', accent: '#FF7A59',
    particles: 'petals', particleColors: ['#FFB52E', '#FF7A2F', '#FFD978'], pattern: 'dots',
    music: { root: 53, scale: MOHANAM, tempo: 96, voice: 'marimba', density: 0.5 },
    howTo: ['Listen for each number and tap it on your tickets.', 'Tap a prize to see which numbers it needs. Finished it? Claim it before a rival does.', 'Every claim is checked in front of the hall. All 15 numbers on one ticket is a Full House.', 'Finish on the same number as someone else and you share the prize.'],
    reserve: 330,
  },
  ludo: {
    scene: 'The royal courtyard. Four armies, one throne.',
    edge: '#0B0D26', mid: '#23286B', glow: '#4A4FB8',
    key: '#FFC93C', keyEdge: '#9C6A00', keyInk: '#2B1D00', accent: '#FF6B6B',
    particles: 'dust', particleColors: ['#FFE08A', '#C9CEFF'], pattern: 'weave',
    music: { root: 52, scale: HAMSADHWANI, tempo: 92, voice: 'pluck', density: 0.42 },
    howTo: ['Tap your dice. A 6 brings a token out of its yard.', 'Tap a glowing token to move it. Land on a rival to send them back. Stars are safe.', 'Get every token to the centre first.'],
    reserve: 300,
  },
  'snake-and-ladder': {
    scene: 'Deep jungle, after dark. Something is moving in the vines.',
    edge: '#03140C', mid: '#0D3B25', glow: '#1F6B3C',
    key: '#B8F04A', keyEdge: '#4E7A0B', keyInk: '#142300', accent: '#FFB84D',
    particles: 'fireflies', particleColors: ['#D9FF7A', '#FFF3A3'], pattern: 'none',
    music: { root: 50, scale: MAYAMALAVAGOWLA, tempo: 80, voice: 'marimba', density: 0.4 },
    howTo: ['Tap your dice when it glows. Your pawn walks the squares by itself.', 'Stop at the foot of a ladder to climb it. Stop on a snake\u2019s head and you slide to its tail.', 'A six rolls again, but three sixes in a row lose the turn. First to square 100 wins.'],
    reserve: 318,
  },
  carrom: {
    scene: 'One warm lamp over a well-worn board. The room goes quiet.',
    edge: '#120A05', mid: '#3B2110', glow: '#8A5423',
    key: '#FFC46B', keyEdge: '#8F5512', keyInk: '#2C1703', accent: '#5EC6B5',
    particles: 'dust', particleColors: ['#FFDFA8', '#FFC97A'], pattern: 'none',
    music: { root: 50, scale: DORIAN, tempo: 70, voice: 'pluck', density: 0.34 },
    howTo: ['Move the striker with the slider under the board.', 'Pull back from the striker to aim, all the way round. Pull up to hit a coin behind your line. Let go to shoot.', 'Pocket your nine coins. Take the queen, then cover her with your next shot.'],
    reserve: 326,
  },
  chess: {
    scene: 'A candlelit study. Take your time. Your opponent will.',
    edge: '#0D0B0A', mid: '#2C2622', glow: '#6B5138',
    key: '#E9C48A', keyEdge: '#87602A', keyInk: '#271A08', accent: '#8FB7D9',
    particles: 'embers', particleColors: ['#FFC67A', '#FF9A4D'], pattern: 'checks',
    music: { root: 45, scale: KIRAVANI, tempo: 56, voice: 'soft', density: 0.42 },
    howTo: ['Drag a piece, or tap it and then tap a dot. Orange rings are captures.', 'Trap the enemy king to win. Castling, en passant and promotion all work.', 'It is a draw by stalemate, by the same position three times, or after fifty moves with no capture or pawn move.'],
    reserve: 336,
  },
  checkers: {
    scene: 'Corner table at the old tea house. Winner stays on.',
    edge: '#160606', mid: '#4A1414', glow: '#8C2F22',
    key: '#FF8F5A', keyEdge: '#98380F', keyInk: '#2B0C00', accent: '#F4D9A0',
    particles: 'embers', particleColors: ['#FFB27A', '#FF7850'], pattern: 'checks',
    music: { root: 48, scale: DORIAN, tempo: 78, voice: 'marimba', density: 0.36 },
    howTo: ['Drag a piece, or tap it and then tap a dot. Men go forward, kings go both ways.', 'If you can jump, you must. The same piece keeps jumping while it can.', 'Reach the far row to be crowned. Take every piece, or leave your rival stuck, to win.'],
    reserve: 330,
  },
  'tic-tac-toe': {
    scene: 'Back bench, last period. The chalk is yours.',
    edge: '#07150F', mid: '#1B3D30', glow: '#356B56',
    key: '#FFE27A', keyEdge: '#937412', keyInk: '#2A2100', accent: '#FF9BB0',
    particles: 'dust', particleColors: ['#FFFFFF', '#D5EADF'], pattern: 'grid',
    music: { root: 57, scale: MOHANAM, tempo: 100, voice: 'pluck', density: 0.36 },
    howTo: ['Get your marks in a row before your rival does.', 'Vanishing: you only keep three marks, and the faded one goes next.', 'Ultimate: the square you pick decides which small board your rival plays in.'],
    reserve: 330,
  },
  'connect-four': {
    scene: 'Seaside arcade, coin in the slot. Drop to win.',
    edge: '#050B24', mid: '#112A73', glow: '#2B5FD0',
    key: '#FFD23F', keyEdge: '#9A7200', keyInk: '#2A1F00', accent: '#FF5D73',
    particles: 'bubbles', particleColors: ['#FFD23F', '#FF5D73', '#8FB8FF'], pattern: 'dots',
    music: { root: 55, scale: MOHANAM, tempo: 108, voice: 'marimba', density: 0.42 },
    howTo: ['Slide along the top to aim, let go to drop.', 'Line up four across, down or diagonally.', 'Pop Out: you may also push one of your own discs out of the bottom row.'],
    reserve: 390,
  },
  'memory-match': {
    scene: 'Moonlight on a deck of secrets. Remember what you saw.',
    edge: '#120A26', mid: '#35205F', glow: '#6A3FA3',
    key: '#FFB3DA', keyEdge: '#A34377', keyInk: '#37081F', accent: '#9FE8FF',
    particles: 'stars', particleColors: ['#FFFFFF', '#E3CCFF'], pattern: 'none',
    music: { root: 57, scale: SHIVARANJANI, tempo: 66, voice: 'bell', density: 0.4 },
    howTo: ['Turn two cards at a time. Pairs stay open.', 'On your own, clear the table in as few turns as you can.', 'Against a rival, a pair means you go again. Most pairs wins.'],
    reserve: 130,
  },
  'number-rush': {
    scene: 'Clock is running. Eyes up, fingers ready.',
    edge: '#031519', mid: '#07434D', glow: '#0F8391',
    key: '#5CF2D6', keyEdge: '#0C7A69', keyInk: '#00251F', accent: '#FFD166',
    particles: 'sparks', particleColors: ['#5CF2D6', '#B5FFF1'], pattern: 'grid',
    music: { root: 50, scale: HINDOLAM, tempo: 132, voice: 'pluck', density: 0.5, pulse: true },
    howTo: ['Tap the numbers in order. The next one is shown at the top.', 'Look at the middle and let the edges come to you.', 'Every wrong tap adds a second.'],
    reserve: 160, countdown: true,
  },
  'color-rush': {
    scene: 'Neon signs that lie. Trust the ink, not the word.',
    edge: '#19041B', mid: '#4C0F55', glow: '#96289B',
    key: '#FF8AE2', keyEdge: '#9A2380', keyInk: '#33052A', accent: '#6EE7FF',
    particles: 'bubbles', particleColors: ['#FF8AE2', '#6EE7FF', '#FFE66D'], pattern: 'beams',
    music: { root: 52, scale: DORIAN, tempo: 124, voice: 'pluck', density: 0.5, pulse: true },
    howTo: ['Answer the question above the sign. Mostly it is about the ink.', 'Five right in a row doubles your points, and it keeps growing.', 'A wrong answer ends the streak and costs two seconds.'],
    reserve: 260, countdown: true,
  },
  'reaction-battle': {
    scene: 'Starting blocks. Silence. Wait for the green.',
    edge: '#0C0C10', mid: '#2B2C36', glow: '#5C3440',
    key: '#FF6B57', keyEdge: '#962113', keyInk: '#FFFFFF', accent: '#7CF0A5',
    particles: 'sparks', particleColors: ['#FF9F8F', '#FFFFFF'], pattern: 'beams',
    music: { root: 45, scale: HINDOLAM, tempo: 104, voice: 'soft', density: 0.16, pulse: true },
    howTo: ['Keep your hands off until the light turns green.', 'First tap takes the round. First to three takes the match.', 'Too early, and the round goes to the other side.'],
    reserve: 200,
  },
  'word-hunt': {
    scene: 'A lost library. The words are hiding in plain sight.',
    edge: '#04161A', mid: '#134450', glow: '#2F7F86',
    key: '#FFD58A', keyEdge: '#93611A', keyInk: '#2B1B02', accent: '#8BE8C9',
    particles: 'dust', particleColors: ['#FFE7B8', '#BFEFE5'], pattern: 'none',
    music: { root: 53, scale: SHIVARANJANI, tempo: 72, voice: 'bell', density: 0.34 },
    howTo: ['Swipe across a word, from either end.', 'Or tap the first letter, then the last.', 'Longer words are worth more, and against a rival whoever finds a word first keeps it.'],
    reserve: 325, countdown: true,
  },
  'quiz-battle': {
    scene: 'Lights down. Spotlight up. This one is for the family name.',
    edge: '#090825', mid: '#241F72', glow: '#5046C8',
    key: '#FFD447', keyEdge: '#987100', keyInk: '#271C00', accent: '#7DE3FF',
    particles: 'stars', particleColors: ['#FFE68A', '#C8C3FF'], pattern: 'beams',
    music: { root: 48, scale: KIRAVANI, tempo: 88, voice: 'soft', density: 0.4, pulse: true },
    howTo: ['Pick one of four answers. A right one is worth 100 points, and up to 50 more if you are quick.', 'Several right in a row add a bonus.', 'Once each: fifty-fifty takes away two wrong answers, and double or drop counts the next answer twice but costs 100 if you miss.'],
    reserve: 260,
  },
  'draw-and-guess': {
    scene: 'A clean sheet, a sharp pencil, and friends who all shout at once.',
    edge: '#07202B', mid: '#0E5266', glow: '#1C97A8',
    key: '#FFC94A', keyEdge: '#96670A', keyInk: '#2A1A00', accent: '#FF8FA3',
    particles: 'dust', particleColors: ['#FFE3A0', '#BDF3FF'], pattern: 'dots',
    music: { root: 50, scale: MOHANAM, tempo: 92, voice: 'pluck', density: 0.42, pulse: true },
    howTo: ['One player draws a secret word. The others type what they think it is.', 'Quick guesses earn more, and the one drawing earns points for everybody who gets it.', 'No letters or numbers in the drawing.'],
    reserve: 400,
  },
  'maze-race': {
    scene: 'Torches lit. The stone walls have moved again.',
    edge: '#0B0E13', mid: '#252F3D', glow: '#6E4B2C',
    key: '#FFA94D', keyEdge: '#94500A', keyInk: '#2B1500', accent: '#7FD6FF',
    particles: 'embers', particleColors: ['#FFB866', '#FF7E3D'], pattern: 'none',
    music: { root: 45, scale: MAYAMALAVAGOWLA, tempo: 84, voice: 'soft', density: 0.4, pulse: true },
    howTo: ['Swipe, use the arrow pad or press the arrow keys. You run on until there is a choice to make.', 'One long drag can take several turns.', 'By torchlight you only see the cells around you and the way you came.'],
    reserve: 330, countdown: true,
  },
  'battle-2048': {
    scene: 'Dunes at sunset. Every merge burns a little brighter.',
    edge: '#1F0C0B', mid: '#6B2A1B', glow: '#C96A2E',
    key: '#FFD166', keyEdge: '#9C6A09', keyInk: '#2C1C00', accent: '#FF8C69',
    particles: 'dust', particleColors: ['#FFD9A0', '#FFB37A'], pattern: 'none',
    music: { root: 50, scale: HAMSADHWANI, tempo: 84, voice: 'bell', density: 0.36 },
    howTo: ['Swipe or press arrow keys to slide every tile.', 'Equal tiles merge and double.', 'Reach your goal tile before the board fills up, then play on if you like.', 'Against a rival you both get the same new tiles. First to the goal wins, or the better score if nobody gets there.'],
    reserve: 290,
  },
  sudoku: {
    scene: 'A raked garden at dawn. Nine rows, nine breaths.',
    edge: '#0A1512', mid: '#1F3B34', glow: '#4B7A68',
    key: '#CDE7B0', keyEdge: '#5F803B', keyInk: '#172508', accent: '#F2C6A0',
    particles: 'petals', particleColors: ['#F7C9D4', '#FBE3E8'], pattern: 'rings',
    music: { root: 53, scale: SHIVARANJANI, tempo: 50, voice: 'bell', density: 0.36 },
    howTo: ['Tap a square, then a number. Or tap a number first and place it all over the board.', 'Use Notes to pencil in possibilities. Hint explains the next step before it helps.', 'On a keyboard: arrows, digits, N for notes, H for a hint, Ctrl+Z to undo.'],
    reserve: 346,
  },
  brainvita: {
    scene: 'Cool marble, polished stones. Leave only one.',
    edge: '#06131A', mid: '#17384A', glow: '#3F7F95',
    key: '#9FE3F2', keyEdge: '#2D7386', keyInk: '#04222B', accent: '#F6C177',
    particles: 'dust', particleColors: ['#CFF3FA', '#FFFFFF'], pattern: 'rings',
    music: { root: 50, scale: HINDOLAM, tempo: 58, voice: 'bell', density: 0.34 },
    howTo: ['Drag or tap a marble to jump over its neighbour into an empty hole.', 'The marble you jumped rolls into the groove round the rim.', 'Finish with a single marble. In the middle is perfect.'],
    reserve: 210,
  },
  minesweeper: {
    scene: 'Night patrol. The ground is not as empty as it looks.',
    edge: '#080D08', mid: '#24331F', glow: '#4F6B35',
    key: '#B9E769', keyEdge: '#54781A', keyInk: '#172200', accent: '#FF7A6B',
    particles: 'fireflies', particleColors: ['#CFF58A'], pattern: 'rings',
    music: { root: 43, scale: HINDOLAM, tempo: 76, voice: 'soft', density: 0.24, pulse: true },
    howTo: ['Dig to reveal. A number counts the mines touching that square.', 'Long-press, right-click or switch to Flag to mark a mine.', 'With its mines flagged, tap a number to open the rest around it.', 'Your first dig is always safe, and no field needs a guess.'],
    reserve: 230,
  },
  'nine-mens-morris': {
    scene: 'A board scratched into old stone. Somebody has been waiting for you.',
    edge: '#0E1013', mid: '#343A3F', glow: '#7A7465',
    key: '#F0C36A', keyEdge: '#8A621A', keyInk: '#2A1B02', accent: '#7FD1C2',
    particles: 'dust', particleColors: ['#E8D9B5', '#C9C2B2'], pattern: 'rings',
    music: { root: 50, scale: DORIAN, tempo: 72, voice: 'pluck', density: 0.38 },
    howTo: ['Put your men down in turn. Three in a line is a mill, and it takes a rival man.', 'Then slide them along the lines. Open a mill and close it again to take another.', 'Leave your rival with two men, or with no move.'],
    reserve: 300,
  },
  reversi: {
    scene: 'Green felt, two colours, and everything can still turn.',
    edge: '#03130E', mid: '#0B4A37', glow: '#1C8A62',
    key: '#F4F1E4', keyEdge: '#8E8A78', keyInk: '#13201A', accent: '#FFB45C',
    particles: 'dust', particleColors: ['#CFF5E2', '#FFFFFF'], pattern: 'grid',
    music: { root: 53, scale: HAMSADHWANI, tempo: 84, voice: 'marimba', density: 0.42 },
    howTo: ['Trap rival discs between two of yours and they turn over.', 'No move? Your turn passes.', 'Most discs at the end wins, and corners are worth the most.'],
    reserve: 300,
  },
  'ashta-chamma': {
    scene: 'A cool red floor, a square drawn in chalk, four cowries in the hand.',
    edge: '#1D0A06', mid: '#5C2416', glow: '#A8482C',
    key: '#FFD23F', keyEdge: '#A37406', keyInk: '#331B00', accent: '#5FD16A',
    particles: 'dust', particleColors: ['#FFE3B8', '#FFC58A'], pattern: 'none',
    music: { root: 52, scale: MOHANAM, tempo: 94, voice: 'pluck', density: 0.44 },
    howTo: ['Tap your shells. The ones that show their mouth are the squares you walk. All four is chamma, none is ashta, 8. Both throw again.', 'Hit a rival and it starts again. You throw once more, and may now turn into the inner squares.', 'Crossed squares are safe. Reach the middle with an exact throw. First with every pawn home wins.'],
    reserve: 318,
  },
  'vamana-guntalu': {
    scene: 'Grandmother\u2019s wooden board, a handful of tamarind seeds, a long afternoon.',
    edge: '#1A0A05', mid: '#6A2A14', glow: '#C4622A',
    key: '#FFCE5C', keyEdge: '#A3680C', keyInk: '#331800', accent: '#8FE0A4',
    particles: 'petals', particleColors: ['#FFCE5C', '#FF9A4A'], pattern: 'weave',
    music: { root: 52, scale: MOHANAM, tempo: 88, voice: 'marimba', density: 0.46 },
    howTo: ['Tap one of your pits. The seeds are sown round the board by themselves.', 'Your hand is empty and the next pit too? You win the pit after it.', 'Most seeds when the board runs dry wins.'],
    reserve: 300,
  },
  'last-card': {
    scene: 'Everyone leans in. One of them is about to get four.',
    edge: '#140A2B', mid: '#40207A', glow: '#8A3FC9',
    key: '#FFD23F', keyEdge: '#A87A00', keyInk: '#2B1D00', accent: '#FF7A8A',
    particles: 'bubbles', particleColors: ['#FFD23F', '#5BE3B0', '#6EC3FF', '#FF7A8A'], pattern: 'beams',
    music: { root: 53, scale: MOHANAM, tempo: 112, voice: 'pluck', density: 0.5, pulse: true },
    howTo: ['Match the suit or the number of the top card.', 'Nothing fits? Draw one.', 'Tap \u201cLast card!\u201d before you play your second to last one.'],
    reserve: 260,
  },
  '8-ball-pool': {
    scene: 'Low lamp, blue cloth, chalk on the cue. Your break.',
    edge: '#05070E', mid: '#14243F', glow: '#2F5E9E',
    key: '#6FD6FF', keyEdge: '#1C6E97', keyInk: '#01222F', accent: '#FFC65C',
    particles: 'dust', particleColors: ['#BFE6FF', '#FFE2A8'], pattern: 'none',
    music: { root: 48, scale: DORIAN, tempo: 78, voice: 'soft', density: 0.4, pulse: true },
    howTo: ['Drag to aim, then pull the power bar and let go.', 'Tap the white ball by the bar to add spin.', 'Clear your group, then the eight.'],
    reserve: 260,
  },
  'magic-cube': {
    scene: 'Forty-three quintillion ways to be wrong. One way to be done.',
    edge: '#070B1E', mid: '#1B2B66', glow: '#4568D6',
    key: '#FFE14D', keyEdge: '#A78600', keyInk: '#2A2200', accent: '#5CF2B0',
    particles: 'sparks', particleColors: ['#FF6B5E', '#FFE14D', '#5CF2B0', '#7FB2FF'], pattern: 'grid',
    music: { root: 57, scale: HAMSADHWANI, tempo: 96, voice: 'bell', density: 0.4 },
    howTo: ['Drag on the cube to turn a layer, and beside it to look round.', 'Solve the bottom layer, then the middle, then the top.', 'Hint shows the next turn. Learn shows all of them, with the reasons.'],
    reserve: 280,
  },
  'one-path': {
    scene: "One line. Every square. No way back.",
    edge: '#1A0B1E', mid: '#4B1D5E', glow: '#A0449B',
    key: '#FF9A6B', keyEdge: '#A84A1E', keyInk: '#331000', accent: '#8FD8FF',
    particles: 'sparks', particleColors: ['#FF9A6B', '#C58BFF'], pattern: 'grid',
    music: { root: 57, scale: MOHANAM, tempo: 84, voice: 'marimba', density: 0.4 },
    howTo: ["Start at 1 and drag. The line meets the numbers in order and ends on the last one.", "It cannot cross a wall, or itself. Drag back along it to undo.", "Watch the corners: a square with one way in and none out can only be the end."],
    reserve: 292,
  },
  'sun-and-moon': {
    scene: "Half the sky is burning, half of it asleep.",
    edge: '#081029', mid: '#22366F', glow: '#E08A3C',
    key: '#FFCB45', keyEdge: '#A26E00', keyInk: '#2E1E00', accent: '#9DB4F2',
    particles: 'stars', particleColors: ['#FFE9A8', '#C9D6FF'], pattern: 'none',
    music: { root: 52, scale: HAMSADHWANI, tempo: 72, voice: 'soft', density: 0.4 },
    howTo: ["Each row and column has as many suns as moons.", "Never three of a kind together, across or down.", "A = between two squares means they are the same, a × that they differ."],
    reserve: 292,
  },
  crowns: {
    scene: "Every kingdom gets one ruler, and rulers keep their distance.",
    edge: '#160B24', mid: '#3E2470', glow: '#7E52C4',
    key: '#FFCB2E', keyEdge: '#9A6A00', keyInk: '#2B1B00', accent: '#7FE0C8',
    particles: 'dust', particleColors: ['#FFE08A', '#D8C4FF'], pattern: 'rings',
    music: { root: 55, scale: DORIAN, tempo: 76, voice: 'pluck', density: 0.36 },
    howTo: ["No two crowns may touch, not even at a corner.", "Tap once for a cross, twice for a crown. Drag to cross out several squares.", "Start with the smallest area. It has the fewest places to choose from."],
    reserve: 292,
  },
  'sum-up': {
    scene: "Two become one, and one is all you may keep.",
    edge: '#0B1220', mid: '#1E3A5F', glow: '#2E7DA8',
    key: '#FFB05C', keyEdge: '#9E5A0C', keyInk: '#2E1600', accent: '#7DE3B4',
    particles: 'bubbles', particleColors: ['#FFD28A', '#7DE3FF'], pattern: 'dots',
    music: { root: 53, scale: MOHANAM, tempo: 96, voice: 'marimba', density: 0.42 },
    howTo: ["Drag a number onto the same number right beside it. They become their sum.", "A helper such as +3 or ×2 joins any number.", "A tile with no neighbours can never be merged again, so bring in the corners early."],
    reserve: 292,
  },
  'word-trails': {
    scene: "Letters lie scattered on the forest floor. Some of them are walking.",
    edge: '#07170F', mid: '#1B4A33', glow: '#4F9A5B',
    key: '#FFE07A', keyEdge: '#93720A', keyInk: '#2A1F00', accent: '#FF9D7A',
    particles: 'fireflies', particleColors: ['#FFF0A0', '#BDF5B0'], pattern: 'weave',
    music: { root: 50, scale: SHIVARANJANI, tempo: 74, voice: 'pluck', density: 0.36 },
    howTo: ["Drag from letter to letter, up, down or sideways. A word may turn at any letter.", "Each letter belongs to one word only, and stones block the way.", "The boxes show how long the words are. Tap a word to take it back."],
    reserve: 292,
  },
  quilt: {
    scene: "Scraps of old saris, one needle, a long winter evening.",
    edge: '#1D0A12', mid: '#5C2138', glow: '#B4505E',
    key: '#FFD27A', keyEdge: '#9C6512', keyInk: '#321A00', accent: '#8FD6C8',
    particles: 'petals', particleColors: ['#FFD27A', '#F59DB5'], pattern: 'weave',
    music: { root: 53, scale: KIRAVANI, tempo: 78, voice: 'pluck', density: 0.38 },
    howTo: ["Drag from corner to corner to lay a patch. Each one holds exactly one clue.", "The number is how many squares the patch has. The little shape says square, wide or tall.", "Look for a square that only one clue can reach."],
    reserve: 292,
  },
  'hidden-picture': {
    scene: "There is something under the paper. The numbers know what.",
    edge: '#0C1418', mid: '#27414B', glow: '#5B8A8C',
    key: '#F7EBD0', keyEdge: '#8F7F5A', keyInk: '#1E1A10', accent: '#FF8F78',
    particles: 'dust', particleColors: ['#F7EBD0', '#FFB9A6'], pattern: 'grid',
    music: { root: 55, scale: HINDOLAM, tempo: 70, voice: 'bell', density: 0.32 },
    howTo: ["The numbers are the blocks of filled squares in that row or column, in order.", "There is at least one empty square between two blocks.", "Cross out what must stay empty. Long blocks in short lines are the best start."],
    reserve: 292,
  },
  bridges: {
    scene: "Small islands, still water, and a boat full of planks.",
    edge: '#03182B', mid: '#0C4A6E', glow: '#2C93B8',
    key: '#FFD98A', keyEdge: '#9A6D1C', keyInk: '#2B1B00', accent: '#8FF0C0',
    particles: 'bubbles', particleColors: ['#BFF0FF', '#FFFFFF'], pattern: 'none',
    music: { root: 50, scale: MOHANAM, tempo: 68, voice: 'soft', density: 0.4 },
    howTo: ["Tap between two islands to build a bridge, and again for a second one.", "The number on an island is how many bridges end there.", "Bridges run straight and never cross."],
    reserve: 292,
  },
  diyas: {
    scene: "The courtyard is dark, and the oil is ready.",
    edge: '#12060A', mid: '#3F1420', glow: '#B4501E',
    key: '#FFB347', keyEdge: '#9A4E06', keyInk: '#331400', accent: '#FFE28A',
    particles: 'embers', particleColors: ['#FFB347', '#FFE28A'], pattern: 'none',
    music: { root: 52, scale: MAYAMALAVAGOWLA, tempo: 66, voice: 'bell', density: 0.36 },
    howTo: ["A diya shines along its row and column until a pillar stops it.", "No diya may shine on another one.", "A number on a pillar is how many diyas stand right beside it."],
    reserve: 292,
  },
  'water-sort': {
    scene: "Holi is over, and all the colours are in the wrong bottles.",
    edge: '#0A1030', mid: '#2A2F7A', glow: '#5B6FE0',
    key: '#7FE8E0', keyEdge: '#1C7F78', keyInk: '#002B28', accent: '#FF9BC8',
    particles: 'bubbles', particleColors: ['#FF9BC8', '#7FE8E0', '#FFE07A'], pattern: 'dots',
    music: { root: 57, scale: HAMSADHWANI, tempo: 88, voice: 'marimba', density: 0.44 },
    howTo: ["Tap a tube, then the one to pour into.", "You can pour onto the same colour, or into an empty tube, while there is room.", "Emptying a tube is worth more than it looks."],
    reserve: 292,
  },
  'sliding-puzzle': {
    scene: 'The clockmaker left this drawer half-solved.',
    edge: '#120D16', mid: '#3A2A47', glow: '#7B5578',
    key: '#FFC58F', keyEdge: '#98591F', keyInk: '#2C1503', accent: '#A9D8FF',
    particles: 'dust', particleColors: ['#FFE0C2', '#E3CFF0'], pattern: 'weave',
    music: { root: 52, scale: DORIAN, tempo: 68, voice: 'marimba', density: 0.34 },
    howTo: ['Tap or drag a tile towards the gap. A whole row can slide at once.', 'Arrow keys work too.', 'Finish the numbers or the picture, with the gap in the last corner.'],
    reserve: 170,
  },
};

/**
 * Re-maps the app-wide design tokens inside an arena, so every existing component
 * (cards, badges, buttons, HUD text) takes on the mood of its game.
 */
/** Boards are laid out for these letterforms and corners, so a site theme never changes them */
export const STAGE_TYPE_VARS = {
  '--vt-font-heading': '"Baloo 2", "Noto Sans Telugu", "Noto Sans Devanagari", system-ui, sans-serif',
  '--vt-font-body': '"Nunito", "Noto Sans Telugu", "Noto Sans Devanagari", system-ui, sans-serif',
  '--vt-font-number': '"Baloo 2", system-ui, sans-serif',
  '--vt-heading-transform': 'none',
  '--vt-heading-tracking': '-0.02em',
  '--vt-radius': '1.125rem',
  '--vt-radius-btn': '0.9rem',
  '--vt-border-w': '1.5px',
} as CSSProperties;

export function moodCssVars(mood: GameMood): CSSProperties {
  const tint = (pct: number) => `color-mix(in srgb, ${mood.mid} ${100 - pct}%, white ${pct}%)`;
  return {
    '--vt-bg': `color-mix(in srgb, ${mood.edge} 55%, ${mood.mid})`,
    '--vt-surface': tint(7),
    '--vt-surface-muted': tint(15),
    '--vt-fg': '#FFFAF2',
    '--vt-fg-muted': `color-mix(in srgb, ${mood.mid} 24%, white)`,
    '--vt-border': tint(20),
    '--vt-border-strong': tint(38),
    '--vt-primary': mood.key,
    '--vt-primary-fg': mood.keyInk,
    '--vt-accent': mood.accent,
    '--vt-accent-fg': '#16100A',
    '--vt-ring': mood.key,
    '--vt-btn-bg': `linear-gradient(180deg, color-mix(in srgb, ${mood.key} 80%, white) 0%, ${mood.key} 58%)`,
    '--vt-shadow-btn': `0 4px 0 ${mood.keyEdge}, 0 10px 22px -8px rgba(0,0,0,0.6)`,
    '--vt-shadow-btn-active': `0 1px 0 ${mood.keyEdge}`,
    '--vt-shadow-card': '0 18px 40px -16px rgba(0,0,0,0.6)',
    '--vt-btn-fg': mood.keyInk,
    '--vt-ink': `color-mix(in srgb, ${tint(38)} 53%, transparent)`,
    '--arena-edge': mood.edge,
    '--arena-mid': mood.mid,
    '--arena-glow': mood.glow,
    '--vt-board': `max(248px, min(680px, calc(var(--vt-vh, 100dvh) - ${mood.reserve}px)))`,
  } as CSSProperties;
}
