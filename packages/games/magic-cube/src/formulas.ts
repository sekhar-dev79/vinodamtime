/*
 * The formulas people learn for the cube, by method. Every one of them is played through by a test: it has to do what
 * its group says and nothing else, and the full sets have to hold every case exactly once.
 */
export type FormulaKind =
  /** Pairs a corner and an edge and puts them into the front right slot */
  | 'pair'
  /** Turns the top to one colour */
  | 'top-face'
  /** Moves the top pieces to their places */
  | 'top-place'
  /** Gets the pieces of the top layer into a stage of the beginner's way */
  | 'step'
  /** The same two for the small cube */
  | 'small-face' | 'small-place'
  /** Big cubes */
  | 'big';

export interface Formula {
  id: string;
  name: string;
  alg: string;
  kind: FormulaKind;
  /** When to use it, or how to spot it */
  tip: string;
  /** 3 unless said otherwise */
  n?: 2 | 4 | 5;
}
type Row = [name: string, alg: string, tip: string];
const set = (prefix: string, kind: FormulaKind, rows: Row[], n?: 2 | 4 | 5): Formula[] => rows.map(([name, alg, tip], i) => ({ id: `${prefix}-${i + 1}`, name, alg, kind, tip, ...(n ? { n } : {}) }));

export const BEGINNER: Formula[] = set('step', 'step', [
  ['Corner in', "R U R' U'", 'The corner stands above its place. Repeat until it drops in the right way round.'],
  ['Edge to the right', "U R U' R' U' F' U F", 'The edge on top matches the front side and belongs in the slot on its right.'],
  ['Edge to the left', "U' L' U L U F U' F'", 'The edge on top matches the front side and belongs in the slot on its left.'],
  ['Cross on top', "F R U R' U' F'", 'Dot to hook, hook to line, line to cross. Hold a hook at the back left, a line from left to right.'],
  ['Line up the cross', "R U R' U R U2 R' U", 'Two edges next to each other fit: hold them at the back and on the right.'],
  ['Corners to their places', "U R U' L' U R' U' L", 'Hold a corner that is already in its place at the front right. The other three walk round.'],
  ['Twist a corner', "R' D' R D", 'Twice or four times on the front right corner. Then turn only the top and do the next one.'],
]);

export const TWO_LOOK_TOP: Formula[] = set('look1', 'top-face', [
  ['Line', "F R U R' U' F'", 'Two edges in a line are right. Hold the line from left to right.'],
  ['Hook', "f R U R' U' f'", 'Two edges side by side are right. Hold them at the back and on the left.'],
  ['Dot', "F R U R' U' F' f R U R' U' f'", 'No edge is right yet: the line and the hook, one after the other.'],
  ['Sune', "R U R' U R U2 R'", 'The cross is there and one corner is right. Hold it at the front left.'],
  ['Antisune', "R U2 R' U' R U' R'", 'The cross is there and one corner is right. Hold it at the back right.'],
  ['H', "R U R' U R U' R' U R U2 R'", 'The cross is there, no corner is right, and they look out in two pairs.'],
  ['Pi', "R U2 R2 U' R2 U' R2 U2 R", 'The cross is there, no corner is right, and two look out to the left.'],
  ['Headlights', "R2 D R' U2 R D' R' U2 R'", 'Two corners are right, the other two look out on the same side, at the front.'],
  ['T', "r U R' U' r' F R F'", 'Two corners are right, the other two look out to the front and the back.'],
  ['Bowtie', "F' r U R' U' r' F R", 'Two corners are right, across from each other.'],
]);

/** All 57 ways the top can look before it is one colour */
export const OLL: Formula[] = set('oll', 'top-face', [
  ['OLL 1', "R U2 R2 F R F' U2 R' F R F'", 'Dot'], ['OLL 2', "F R U R' U' F' f R U R' U' f'", 'Dot'], ['OLL 3', "f R U R' U' f' U' F R U R' U' F'", 'Dot'], ['OLL 4', "f R U R' U' f' U F R U R' U' F'", 'Dot'],
  ['OLL 5', "r' U2 R U R' U r", 'Square'], ['OLL 6', "r U2 R' U' R U' r'", 'Square'], ['OLL 7', "r U R' U R U2 r'", 'Small bolt'], ['OLL 8', "r' U' R U' R' U2 r", 'Small bolt'],
  ['OLL 9', "R U R' U' R' F R2 U R' U' F'", 'Fish'], ['OLL 10', "R U R' U R' F R F' R U2 R'", 'Fish'], ['OLL 11', "r U R' U R' F R F' R U2 r'", 'Small bolt'], ['OLL 12', "F R U R' U' F' U F R U R' U' F'", 'Small bolt'],
  ['OLL 13', "F U R U' R2 F' R U R U' R'", 'Knight'], ['OLL 14', "R' F R U R' F' R F U' F'", 'Knight'], ['OLL 15', "r' U' r R' U' R U r' U r", 'Knight'], ['OLL 16', "r U r' R U R' U' r U' r'", 'Knight'],
  ['OLL 17', "R U R' U R' F R F' U2 R' F R F'", 'Dot'], ['OLL 18', "r U R' U R U2 r2 U' R U' R' U2 r", 'Dot'], ['OLL 19', "r' R U R U R' U' M' R' F R F'", 'Dot'], ['OLL 20', "r U R' U' M2 U R U' R' U' M'", 'Dot'],
  ['OLL 21', "R U R' U R U' R' U R U2 R'", 'Cross, H'], ['OLL 22', "R U2 R2 U' R2 U' R2 U2 R", 'Cross, Pi'], ['OLL 23', "R2 D R' U2 R D' R' U2 R'", 'Cross, headlights'], ['OLL 24', "r U R' U' r' F R F'", 'Cross, T'], ['OLL 25', "F' r U R' U' r' F R", 'Cross, bowtie'], ['OLL 26', "R U2 R' U' R U' R'", 'Cross, Antisune'], ['OLL 27', "R U R' U R U2 R'", 'Cross, Sune'],
  ['OLL 28', "r U R' U' r' R U R U' R'", 'All corners right'], ['OLL 29', "R U R' U' R U' R' F' U' F R U R'", 'Awkward'], ['OLL 30', "F R' F R2 U' R' U' R U R' F2", 'Awkward'],
  ['OLL 31', "R' U' F U R U' R' F' R", 'P'], ['OLL 32', "L U F' U' L' U L F L'", 'P'], ['OLL 33', "R U R' U' R' F R F'", 'T'], ['OLL 34', "R U R2 U' R' F R U R U' F'", 'C'],
  ['OLL 35', "R U2 R2 F R F' R U2 R'", 'Fish'], ['OLL 36', "L' U' L U' L' U L U L F' L' F", 'W'], ['OLL 37', "F R' F' R U R U' R'", 'Fish'], ['OLL 38', "R U R' U R U' R' U' R' F R F'", 'W'],
  ['OLL 39', "L F' L' U' L U F U' L'", 'Big bolt'], ['OLL 40', "R' F R U R' U' F' U R", 'Big bolt'], ['OLL 41', "R U R' U R U2 R' F R U R' U' F'", 'Awkward'], ['OLL 42', "R' U' R U' R' U2 R F R U R' U' F'", 'Awkward'],
  ['OLL 43', "F' U' L' U L F", 'P'], ['OLL 44', "F U R U' R' F'", 'P'], ['OLL 45', "F R U R' U' F'", 'T'], ['OLL 46', "R' U' R' F R F' U R", 'C'],
  ['OLL 47', "F' L' U' L U L' U' L U F", 'L'], ['OLL 48', "F R U R' U' R U R' U' F'", 'L'], ['OLL 49', "r U' r2 U r2 U r2 U' r", 'L'], ['OLL 50', "r' U r2 U' r2 U' r2 U r'", 'L'],
  ['OLL 51', "f R U R' U' R U R' U' f'", 'Line'], ['OLL 52', "R U R' U R U' B U' B' R'", 'Line'], ['OLL 53', "r' U' R U' R' U R U' R' U2 r", 'L'], ['OLL 54', "r U R' U R U' R' U R U2 r'", 'L'],
  ['OLL 55', "R' F R U R U' R2 F' R2 U' R' U R U R'", 'Line'], ['OLL 56', "r U r' U R U' R' U R U' R' r U' r'", 'Line'], ['OLL 57', "R U R' U' M' U R U' r'", 'All corners right'],
]);

/** All 21 ways to move the top pieces */
export const PLL: Formula[] = set('pll', 'top-place', [
  ['Aa', "x R' U R' D2 R U' R' D2 R2 x'", 'Three corners walk clockwise. One side looks solved up to its corners: hold it at the back.'],
  ['Ab', "x R2 D2 R U R' D2 R U' R x'", 'Three corners walk the other way.'],
  ['E', "x' R U' R' D R U R' D' R U R' D R U' R' D' x", 'Corners swap in two pairs, front with back.'],
  ['F', "R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R", 'One whole side is solved: hold it on the left.'],
  ['Ga', "R2 U R' U R' U' R U' R2 D U' R' U R D'", 'Three corners and three edges walk. The two alike corners look left.'],
  ['Gb', "R' U' R U D' R2 U R' U R U' R U' R2 D", 'Ga the other way.'],
  ['Gc', "R2 U' R U' R U R' U R2 D' U R U' R' D", 'The mirror of Ga.'],
  ['Gd', "R U R' U' D R2 U' R U' R' U R' U R2 D'", 'The mirror of Gb.'],
  ['H', "M2 U M2 U2 M2 U M2", 'All four edges swap with the one across. The corners are fine.'],
  ['Ja', "R' U L' U2 R U' R' U2 R L", 'One side is solved and a block of two stands beside it on the left.'],
  ['Jb', "R U R' F' R U R' U' R' F R2 U' R'", 'One side is solved: hold it on the left, with its block of two at the front.'],
  ['Na', "R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'", 'Two edges and two corners swap straight across.'],
  ['Nb', "R' U R U' R' F' U' F R U R' F R' F' R U' R", 'The mirror of Na.'],
  ['Ra', "R U' R' U' R U R D R' U' R D' R' U2 R'", 'Two corners side by side and two edges side by side swap.'],
  ['Rb', "R2 F R U R U' R' F' R U2 R' U2 R", 'The mirror of Ra.'],
  ['T', "R U R' U' R' F R2 U' R' U' R U R' F'", 'Alike corners on the left, and the left and right edges swap.'],
  ['Ua', "R U' R U R U R U' R' U' R2", 'One side is solved: hold it at the back. Three edges walk.'],
  ['Ub', "R2 U R U R' U' R' U' R' U R'", 'Ua the other way.'],
  ['V', "R' U R' U' y R' F' R2 U' R' U R' F R F y'", 'A block of two by two stands still at the back left.'],
  ['Y', "F R U' R' U' R U R' F' R U R' U' R' F R F'", 'Two corners across from each other swap.'],
  ['Z', "M' U M2 U M2 U M' U2 M2 U'", 'Edges swap with the one next to them, in two pairs.'],
]);
export const TWO_LOOK_PLACE: Formula[] = ['Jb', 'Y', 'Ua', 'Ub', 'H', 'Z'].map((name) => {
  const f = PLL.find((x) => x.name === name)!;
  const tip = { Jb: 'First the corners: two alike corners on one side. Hold that side on the left.', Y: 'First the corners: no side has alike corners.', Ua: 'The corners are done. Hold the solved side at the back.', Ub: 'The corners are done. Hold the solved side at the back.', H: 'The corners are done, no side is solved, and edges swap across.', Z: 'The corners are done, no side is solved, and edges swap with their neighbours.' }[name]!;
  return { ...f, id: `look2-${name}`, tip };
});

export const ORTEGA: Formula[] = [
  ...set('small', 'small-face', [
    ['Sune', "R U R' U R U2 R'", 'One corner shows the top colour. Hold it at the front left.'], ['Antisune', "R U2 R' U' R U' R'", 'One corner shows it. Hold it at the back right.'],
    ['H', "R2 U2 R U2 R2", 'No corner shows it. They look out in two pairs.'], ['Pi', "F R U R' U' R U R' U' F'", 'No corner shows it, and two look out to the left.'],
    ['Headlights', "F R U R' U' F'", 'Two show it, the other two look out on one side.'], ['T', "R U R' U' R' F R F'", 'Two show it, the other two look out front and back.'], ['Bowtie', "F R' F' R U R U' R'", 'Two show it, across from each other.'],
  ], 2),
  ...set('swap', 'small-place', [
    ['Two on top, side by side', "R U R' F' R U R' U' R' F R2 U' R'", 'The bottom is solved. Hold the alike corners on the left.'], ['Two on top, across', "F R U' R' U' R U R' F' R U R' U' R' F R F'", 'The bottom is solved and no side matches.'],
    ['Across on both', "R2 F2 R2", 'No side matches, neither above nor below.'], ['Side by side on both', "R2 U' R2 U2 F2 U' R2", 'Alike corners above and below: hold both at the back.'], ['Side by side and across', "R U' R F2 R' U R'", 'Alike corners on one layer only: hold them at the front, on top.'],
  ], 2),
];

export const BIG: Formula[] = [
  ...set('four', 'big', [
    ['Turn an edge over', "R U R' F R' F' R", 'Between two slices, this turns the front right edge over so that its halves meet.'],
    ['One edge pair is upside down', "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", 'The top cross has one or three edges right, which a 3×3 never has. Hold the wrong pair at the front.'],
    ['Two edge pairs swapped', "2R2 U2 2R2 Uw2 2R2 Uw2 U2", 'At the very end two pairs across from each other are swapped: front and back.'],
  ], 4),
  ...set('five', 'big', [
    ['Turn an edge over', "R U R' F R' F' R", 'Between two slices, this turns the front right edge over so that its parts meet.'],
    ['The last edge will not join', "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2", 'Its two outer parts sit the wrong way round. Hold it at the front, on top.'],
  ], 5),
];

export const ROUX_STEPS: Formula[] = set('roux', 'step', [
  ['Turn four edges over', "M' U M'", 'Four of the last six edges look the wrong way. This rights them, or leaves two for a second round.'],
  ['Three edges walk', "M2 U M U2 M' U M2", 'Only edges on top are left, and one is right: hold it at the back.'],
  ['Three edges walk back', "M2 U' M U2 M' U' M2", 'The same the other way.'],
  ['Edges swap across', "M2 U M2 U2 M2 U M2", 'All four top edges belong straight across.'],
  ['The last four', "M' U2 M U2", 'Moves three edges of the middle ring without touching anything else.'],
]);
