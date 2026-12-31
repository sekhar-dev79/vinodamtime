import React from 'react';
import {
  bridgesDone, crownsDone, diyasDone, hintBridges, hintCrowns, hintDiyas, hintPath, hintPicture, hintQuilt, hintSky, hintSum, hintWater, hintWords,
  islandCount, lengthsLeft, linesDone, litBy, makeBridges, makeCrowns, makeDiyas, makePath, makePicture, makeQuilt, makeSky, makeSum, makeWater, makeWords,
  pathDone, pictureDone, quiltDone, skyDone, startBridges, startCrowns, startDiyas, startPath, startPicture, startQuilt, startSky, startSum, startWater, startWords,
  sumDone, tilesLeft, TUBE, waterDone, wordsDone,
  type BridgePuzzle, type BridgeState, type CrownPuzzle, type CrownState, type DiyaPuzzle, type DiyaState, type PathPuzzle, type PathState, type PicturePuzzle, type PictureState,
  type QuiltPuzzle, type QuiltState, type SkyPuzzle, type SkyState, type SumPuzzle, type SumState, type WaterPuzzle, type WaterState, type WordPuzzle, type WordState,
} from '@vinodam/game-mind';
import type { GameId } from '@vinodam/shared-types';
import { MindGame } from './MindGame';
import { CrownBoard, PathBoard, SkyBoard } from './PathSkyCrown';
import { BridgeBoard, DiyaBoard, PictureBoard } from './PictureBridgeDiyaWater';
import { WaterBoard } from './water/WaterBoard';
import { QuiltBoard, SumBoard, WordBoard } from './SumWordQuilt';
import type { MindDef } from './types';

const PATH: MindDef<PathPuzzle, PathState> = {
  id: 'one-path', make: makePath, start: startPath, done: pathDone, hint: hintPath, Board: PathBoard,
  levels: { easy: '5×5, with plenty of numbers', medium: '6×6', hard: '7×7, fewer numbers and more walls', expert: '8×8, the longest way round' },
  status: (p, s) => `${s.length} of ${p.numbers.length} squares`,
  tip: 'Drag from 1 through every square, meeting the numbers in order',
  rules: 'One line runs from 1 to the last number. It goes through every square once and meets the numbers in order. It cannot cross a wall.',
  lesson: { level: 'medium', seed: 85 },
};
const SKY: MindDef<SkyPuzzle, SkyState> = {
  id: 'sun-and-moon', make: makeSky, start: startSky, done: skyDone, hint: hintSky, Board: SkyBoard,
  levels: { easy: '6×6, one step at a time', medium: '6×6, with fewer to start from', hard: '8×8', expert: '10×10' },
  status: (_p, s) => `${s.filter((c) => !c).length} to fill`,
  tip: 'Tap once for a sun, twice for a moon',
  rules: 'Every row and column has as many suns as moons, and never three of a kind together. A = joins two that are the same, a × two that differ.',
  lesson: { level: 'medium', seed: 84 },
};
const CROWNS: MindDef<CrownPuzzle, CrownState> = {
  id: 'crowns', make: makeCrowns, start: startCrowns, done: crownsDone, hint: hintCrowns, Board: CrownBoard,
  levels: { easy: '6 crowns', medium: '7 crowns', hard: '8 crowns', expert: '10 crowns' },
  status: (p, s) => `${s.filter((v) => v === 2).length} of ${p.size} crowns`,
  tip: 'Tap once for a cross, twice for a crown. Drag to cross out several',
  rules: 'One crown in each row, each column and each coloured area. No two crowns may touch, not even at a corner.',
  lesson: { level: 'medium', seed: 61 },
};
const SUM: MindDef<SumPuzzle, SumState> = {
  id: 'sum-up', make: makeSum, start: startSum, done: sumDone, hint: hintSum, Board: SumBoard,
  levels: { easy: '9 tiles', medium: '12 tiles and a helper', hard: '16 tiles and two helpers', expert: '20 tiles and three helpers' },
  status: (_p, s) => `${tilesLeft(s)} ${tilesLeft(s) === 1 ? 'tile' : 'tiles'} left`,
  tip: 'Drag a number onto the same number beside it, until one tile is left',
  rules: 'Two neighbours with the same number merge into their sum, on the square you drag to. A helper such as +3 or ×2 joins any number. Get down to a single tile.',
  lesson: { level: 'medium', seed: 3 },
};
const WORDS: MindDef<WordPuzzle, WordState> = {
  id: 'word-trails', make: makeWords, start: startWords, done: wordsDone, hint: hintWords, Board: WordBoard,
  levels: { easy: '4×4, short words', medium: '5×5', hard: '6×6', expert: '7×7, words of up to 8 letters' },
  status: (p, s) => `${lengthsLeft(p, s).length} ${lengthsLeft(p, s).length === 1 ? 'word' : 'words'} to find`,
  tip: 'Drag from letter to letter. A word may turn, but not go along the slant',
  rules: 'Every letter belongs to exactly one word. Words wind up, down and sideways, and never cross a stone. The boxes below show how long each word is.',
  lesson: { level: 'easy', seed: 1 },
};
const QUILT: MindDef<QuiltPuzzle, QuiltState> = {
  id: 'quilt', make: makeQuilt, start: startQuilt, done: quiltDone, hint: hintQuilt, Board: QuiltBoard,
  levels: { easy: '5×5, clues with size and shape', medium: '6×6, some clues tell only half', hard: '7×7', expert: '9×9' },
  status: (p, s) => `${s.length} of ${p.clues.length} patches`,
  tip: 'Drag from corner to corner to lay a patch. Tap it to lift it off',
  rules: 'Cover the whole cloth with patches. Each patch holds one clue. The number is how many squares it has, and the little shape says if it is square, wide or tall. A dashed shape can be any.',
  lesson: { level: 'medium', seed: 5 },
};
const SEEN = 'vt_pictures_v1';
const seenPictures = (): string[] => { try { return JSON.parse(localStorage.getItem(SEEN) ?? '[]') as string[]; } catch { return []; } };
const PICTURE: MindDef<PicturePuzzle, PictureState> = {
  id: 'hidden-picture', seen: seenPictures, make: (level, rng) => makePicture(level, rng, []), start: startPicture, done: pictureDone, hint: hintPicture, Board: PictureBoard,
  levels: { easy: 'A small picture, 5×5', medium: 'A picture in colour, 10×10', hard: 'A rangoli, 11×11, never the same twice', expert: 'A large rangoli, 15×15' },
  status: (p, s) => `${linesDone(p, s).filter(Boolean).length} of ${p.w + p.h} lines`,
  tip: 'The numbers are the blocks of filled squares in each line, in order',
  rules: 'The numbers beside a row and above a column say how long its blocks of filled squares are, in order. There is at least one empty square between two blocks. Fill them all and a picture appears.',
  lesson: { level: 'medium', seed: 5 },
  headline: (p) => (p.name === 'A rangoli' ? 'A rangoli!' : `It's ${p.name.toLowerCase()}!`),
  onSolved: (p) => { if (p.name !== 'A rangoli') try { localStorage.setItem(SEEN, JSON.stringify([...new Set([...seenPictures(), p.name])])); } catch { /* storage may be closed */ } },
};
const BRIDGES: MindDef<BridgePuzzle, BridgeState> = {
  id: 'bridges', make: makeBridges, start: startBridges, done: bridgesDone, hint: hintBridges, Board: BridgeBoard,
  levels: { easy: '9 islands', medium: '14 islands', hard: '20 islands', expert: '30 islands' },
  status: (p, s) => `${p.islands.filter((i, k) => islandCount(p, s, k) === i.n).length} of ${p.islands.length} islands`,
  tip: 'Tap between two islands, or drag from one towards the other. Tap again for a second bridge',
  rules: 'The number on an island is how many bridges end there. Two islands can share one or two. Bridges run straight, never cross, and join all the islands into one group.',
  lesson: { level: 'easy', seed: 2 },
};
const DIYAS: MindDef<DiyaPuzzle, DiyaState> = {
  id: 'diyas', make: makeDiyas, start: startDiyas, done: diyasDone, hint: hintDiyas, Board: DiyaBoard,
  levels: { easy: 'A 6×6 courtyard', medium: '7×7', hard: '9×9, most pillars keep quiet', expert: '11×11' },
  status: (p, s) => { const dark = litBy(p, s).filter((l, i) => !l && p.cells[i] === -1).length; return dark ? `${dark} squares dark` : 'All lit'; },
  tip: 'Tap once for a diya, twice for a cross',
  rules: 'A diya lights its row and column up to the next pillar. Light every square, but no diya may shine on another. A number on a pillar is how many diyas stand right beside it.',
  lesson: { level: 'medium', seed: 49 },
};
const WATERS: MindDef<WaterPuzzle, WaterState> = {
  id: 'water-sort', make: makeWater, start: startWater, done: waterDone, hint: hintWater, Board: WaterBoard,
  levels: { easy: '4 colours', medium: '6 colours', hard: '9 colours', expert: '12 colours' },
  status: (p, s) => `${s.filter((t) => t.length === TUBE && t.every((c) => c === t[0])).length} of ${p.colours} sorted`,
  tip: 'Tap a tube, then the one to pour into',
  rules: 'Pour until every tube holds one colour. You can pour onto the same colour or into an empty tube, as long as there is room.',
  lesson: { level: 'easy', seed: 1 },
  lastMoveMs: 1500,
};

const GAMES: Partial<Record<GameId, React.FC>> = {
  'one-path': () => <MindGame def={PATH} />,
  'sun-and-moon': () => <MindGame def={SKY} />,
  crowns: () => <MindGame def={CROWNS} />,
  'sum-up': () => <MindGame def={SUM} />,
  'word-trails': () => <MindGame def={WORDS} />,
  quilt: () => <MindGame def={QUILT} />,
  'hidden-picture': () => <MindGame def={PICTURE} />,
  bridges: () => <MindGame def={BRIDGES} />,
  diyas: () => <MindGame def={DIYAS} />,
  'water-sort': () => <MindGame def={WATERS} />,
};
const Mind: React.FC<{ gameId: GameId }> = ({ gameId }) => {
  const Game = GAMES[gameId]!;
  return <Game />;
};
export default Mind;
