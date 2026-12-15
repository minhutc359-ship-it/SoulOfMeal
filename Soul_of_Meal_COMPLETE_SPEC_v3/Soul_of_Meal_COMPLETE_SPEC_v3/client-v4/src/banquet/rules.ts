// M8-01, PROPOSED. Tiles encode type + 6 × special (row, column, colour).
import { isCount, isRecord } from '../core/contracts.ts';
import { localDay } from '../core/clock.ts';
import { addItems } from '../core/inventory.ts';
import type { Save, SaveStore } from '../core/save.ts';

export const SIDE = 8, TYPES = 6, GOAL = 1200, MOVES = 20;
export type Board = { seed: number; cells: number[]; moves: number; score: number };
export type Wave = { cells: number[]; hits: number[]; drop: number[]; points: number };
const type = (tile: number) => tile % TYPES;
const special = (tile: number) => Math.floor(tile / TYPES);
const inside = (i: number) => Number.isInteger(i) && i >= 0 && i < 64;
const line = (i: number, step: number) => step === 1 ? i - i % SIDE : i % SIDE;
function roll(b: Board) {
  b.seed = (Math.imul(b.seed, 1664525) + 1013904223) >>> 0;
  return (b.seed >>> 16) % TYPES;
}

export function groups(cells: number[]) {
  const found: number[][] = [];
  for (const stride of [1, SIDE]) for (let j = 0; j < SIDE; j++) {
    const start = j * (stride === 1 ? SIDE : 1);
    for (let i = 0; i < SIDE;) {
      const group = [start + i++ * stride];
      while (i < SIDE && type(cells[start + i * stride]!) === type(cells[group[0]!]!)) group.push(start + i++ * stride);
      if (group.length >= 3) found.push(group);
    }
  }
  return found;
}

function swap(cells: number[], a: number, b: number) {
  [cells[a], cells[b]] = [cells[b]!, cells[a]!];
}
export function legal(cells: number[], a: number, b: number) {
  if (!inside(a) || !inside(b) || (Math.abs(a-b) !== SIDE &&
      (Math.abs(a-b) !== 1 || line(a,1) !== line(b,1))) || type(cells[a]!) === type(cells[b]!)) return false;
  // Only the two changed squares can complete a new line.
  swap(cells,a,b);
  const hit = [a,b].some(p => [1,SIDE].some(step => {
    let count = 1;
    for (const d of [step,-step]) for (let i = p+d; inside(i) && line(i,step) === line(p,step)
      && type(cells[i]!) === type(cells[p]!); i+=d) count++;
    return count >= 3;
  }));
  swap(cells,a,b);
  return hit;
}
export function hint(cells: number[]): number[] {
  for (let i=0; i<64; i++) for (const j of [i+1,i+SIDE]) if (legal(cells,i,j)) return [i,j];
  return [];
}

// Free shuffle on a dead board, carrying the actual earned power tiles.
function shuffle(board: Board) {
  const cells=board.cells;
  const powers=cells.filter(c=>special(c)>0);
  for (let pass=0; pass<24; pass++) {
    for (let i=cells.length-1;i>0;i--) {
      roll(board);
      swap(cells,i,(board.seed>>>8)%(i+1));
    }
    if (!groups(cells).length && hint(cells).length) return;
  }
  refill(board);
  for (const power of powers) {
    const index=cells.findIndex(c=>c===type(power));
    if (index>=0) cells[index]=power;
    else {
      const next=cells.findIndex(c=>!special(c));
      if (next>=0) cells[next]!+=special(power)*TYPES;
    }
  }
}
function refill(board: Board) {
  const c = board.cells;
  for (let i=0; i<64; i++) {
    let k = roll(board);
    while ((i%8 >= 2 && c[i-1] === k && c[i-2] === k) || (i>=16 && c[i-8] === k && c[i-16] === k))
      k = (k+1)%TYPES;
    c[i] = k;
  }
  // A fixed, legal opening on a dead board. Preserve neighbours by changing the first two rows.
  if (!hint(c).length) {
    for (let col=0; col<8; col++) {
      c[col] = [0,1,0,2,3,4,5,2][col]!;
      c[col+8] = [1,0,2,3,4,5,2,3][col]!;
    }
    for (let i=16; i<64; i++) {
      while ((i%8 >= 2 && c[i-1] === c[i] && c[i-2] === c[i]) ||
             (c[i-8] === c[i] && c[i-16] === c[i])) c[i] = (c[i]!+1)%TYPES;
    }
  }
}
export function start(seed: number): Board {
  const b: Board = {seed:seed>>>0,cells:[],moves:MOVES,score:0};
  refill(b);
  return b;
}
export const finished = (b: Board) => b.moves === 0 || b.score >= GOAL;

export function play(previous: Board, a: number, b: number) {
  const board = structuredClone(previous);
  const c = board.cells;
  if (finished(board) || !legal(c,a,b)) return null;
  board.moves--;
  swap(c,a,b);
  const waves: Wave[] = [];
  let runs=groups(c);
  while (runs.length && waves.length < 32) {
    const hits = new Set(runs.flat());
    const births = new Map<number,number>();
    for (const run of runs) if (run.length >= 4) {
      const p = [b,a,...run].find(i=>run.includes(i) && !special(c[i]!));
      if (p === undefined) continue;
      const bonus = run.length >= 5 ? 3 : run[1]! - run[0]! === 1 ? 1 : 2;
      births.set(p,Math.max(births.get(p) ?? 0,c[p]!+TYPES*bonus));
    }
    // Set iteration also visits newly triggered specials, once per tile.
    for (const p of hits) {
      const power = special(c[p]!);
      if (power === 3) c.forEach((x,i)=>{ if (type(x)===type(c[p]!)) hits.add(i); });
      else if (power) {
        const step = power===1 ? 1 : SIDE;
        for (let i=0; i<SIDE; i++) hits.add(line(p,step)+i*step);
      }
    }
    const points = hits.size * 10 * Math.min(4,waves.length+1);
    board.score += points;
    const drop = Array(64).fill(0);
    waves.push({cells:c.slice(),hits:[...hits],drop,points});
    for (const [p,tile] of births) { hits.delete(p); c[p]=tile; }
    for (let col=0;col<SIDE;col++) {
      let write=56+col;
      for (let read=write;read>=0;read-=8) if (!hits.has(read)) {
        drop[write]=(write-read)/8;
        c[write]=c[read]!;
        write-=8;
      }
      const depth = Math.floor(write/8)+1;
      for (;write>=0;write-=8) { c[write]=roll(board); drop[write]=depth; }
    }
    runs=groups(c);
  }
  const refreshed = !!runs.length || !hint(c).length;
  if (refreshed) shuffle(board);
  return {board,waves,refreshed};
}

export function readKitchen(save: Save) {
  const data = save.modes.kitchenMatch;
  const current = isRecord(data) ? data : {};
  const value = current.board;
  const board = isRecord(value) && isCount(value.seed) && isCount(value.score) && isCount(value.moves)
    && value.moves<=MOVES && Array.isArray(value.cells) && value.cells.length===64
    && value.cells.every((x):x is number=>isCount(x) && x<24) && !groups(value.cells).length && hint(value.cells).length
    ? value as Board : null;
  return {board, best:isCount(current.best)?current.best:0, paid:isCount(current.paid)?current.paid:-1,
    revision:isCount(current.revision)?current.revision:0};
}

// Atomic checkpoint and first-win reward. Reject stale input from a second tab.
export function kitchenTurn(store: SaveStore, revision: number, command: number | [number,number], day=localDay()) {
  return store.transact(draft=>{
    const state=readKitchen(draft);
    if (state.revision!==revision) throw Error('stale');
    const turn=typeof command==='number' ? {board:start(command),waves:[],refreshed:false}
      : state.board && play(state.board,command[0],command[1]);
    if (!turn) throw Error('invalid');
    const won=turn.board.score>=GOAL;
    const reward=won && day>state.paid;
    if (reward) addItems(draft,{scallion:1,shiitake:1});
    const next={board:turn.board, best:Math.max(state.best,turn.board.score),
      paid:reward?day:state.paid,revision:revision+1};
    draft.modes.kitchenMatch=next;
    return {changed:true,value:{...turn,...next,reward}};
  });
}
