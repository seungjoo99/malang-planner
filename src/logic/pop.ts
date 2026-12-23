/**
 * Macaron pop: tap a group of two or more touching macarons of one flavour to box them.
 * Bigger groups are worth far more, and there are only so many boxes. Pure functions only.
 */
export const COLS = 6;
export const ROWS = 7;
export const FLAVOURS = 4;
export const BOXES = 15;

/** `id` follows a macaron as it falls, so the screen can animate it. */
export interface Macaron { id: number; f: number }
/** cells[row * COLS + col], row 0 at the top. */
export interface PopGame { cells: Macaron[]; nextId: number; score: number; boxes: number; over: boolean }

export function groupAt(cells: Macaron[], i: number): number[] {
  const f = cells[i]?.f;
  if (f === undefined) return [];
  const seen = new Set([i]);
  const todo = [i];
  while (todo.length) {
    const c = todo.pop()!;
    const x = c % COLS;
    const near = [x > 0 ? c - 1 : -1, x < COLS - 1 ? c + 1 : -1, c - COLS, c + COLS];
    for (const n of near) if (n >= 0 && n < cells.length && !seen.has(n) && cells[n].f === f) { seen.add(n); todo.push(n); }
  }
  return [...seen];
}

const hasMove = (cells: Macaron[]) => cells.some((_, i) => groupAt(cells, i).length > 1);

export function newPop(rand: () => number = Math.random): PopGame {
  let cells: Macaron[];
  do cells = Array.from({ length: COLS * ROWS }, (_, id) => ({ id, f: Math.floor(rand() * FLAVOURS) }));
  while (!hasMove(cells));
  return { cells, nextId: COLS * ROWS, score: 0, boxes: BOXES, over: false };
}

export const pointsFor = (n: number) => n * (n - 1);

/** Box the group at `i`; the ones above fall and new ones come in from the top. */
export function pop(g: PopGame, i: number, rand: () => number = Math.random): { game: PopGame; n: number } {
  const group = groupAt(g.cells, i);
  if (g.over || group.length < 2) return { game: g, n: 0 };
  const gone = new Set(group);
  let nextId = g.nextId;
  const cells: Macaron[] = new Array(g.cells.length);
  for (let x = 0; x < COLS; x++) {
    const keep: Macaron[] = [];
    for (let y = 0; y < ROWS; y++) if (!gone.has(y * COLS + x)) keep.push(g.cells[y * COLS + x]);
    while (keep.length < ROWS) keep.unshift({ id: nextId++, f: Math.floor(rand() * FLAVOURS) });
    keep.forEach((m, y) => { cells[y * COLS + x] = m; });
  }
  // never leave a board with nothing to tap
  if (!hasMove(cells)) cells[1] = { ...cells[1], f: cells[0].f };
  const boxes = g.boxes - 1;
  return { game: { cells, nextId, score: g.score + pointsFor(group.length), boxes, over: boxes === 0 }, n: group.length };
}
