// Pure Sudoku game state: givens, sure guesses, possibilities (notes), undo, restart, win check.

export const PEERS = Array.from({ length: 81 }, (_, idx) => {
  const r = (idx / 9) | 0;
  const c = idx % 9;
  const br = ((r / 3) | 0) * 3;
  const bc = ((c / 3) | 0) * 3;
  const set = new Set();
  for (let i = 0; i < 9; i++) {
    set.add(r * 9 + i);
    set.add(i * 9 + c);
    set.add((br + ((i / 3) | 0)) * 9 + (bc + (i % 3)));
  }
  set.delete(idx);
  return [...set];
});

export class Game {
  constructor({ puzzle, solution, board = null, notes = null, mode = 'guess', moves = 0, history = [] }) {
    this.puzzle = [...puzzle];
    this.solution = [...solution];
    this.board = board ? [...board] : [...puzzle];
    this.notes = notes ? [...notes] : new Array(81).fill(0);
    this.mode = mode === 'notes' ? 'notes' : 'guess';
    this.moves = moves;
    this.history = history.map((h) => ({
      ...h,
      peerNotes: h.peerNotes ? h.peerNotes.map((p) => [...p]) : [],
    }));
  }

  isGiven(idx) {
    return this.puzzle[idx] !== 0;
  }

  isIncorrect(idx) {
    return !this.isGiven(idx) && this.board[idx] !== 0 && this.board[idx] !== this.solution[idx];
  }

  setMode(mode) {
    this.mode = mode === 'notes' ? 'notes' : 'guess';
  }

  toggleMode() {
    this.mode = this.mode === 'guess' ? 'notes' : 'guess';
    return this.mode;
  }

  inputDigit(idx, digit) {
    if (idx < 0 || idx >= 81 || digit < 1 || digit > 9) return false;
    if (this.isGiven(idx)) return false;

    if (this.mode === 'guess') {
      if (this.board[idx] === digit) {
        return this.clearCell(idx);
      }
      const bit = 1 << (digit - 1);
      const peerNotes = [];
      for (const p of PEERS[idx]) {
        if (this.notes[p] & bit) {
          peerNotes.push([p, this.notes[p]]);
          this.notes[p] &= ~bit;
        }
      }
      this.history.push({
        idx,
        prevVal: this.board[idx],
        prevNotes: this.notes[idx],
        peerNotes,
      });
      this.board[idx] = digit;
      this.notes[idx] = 0;
      this.moves++;
      return true;
    }

    // Possibilities (notes) mode
    if (this.board[idx] !== 0) return false;
    const bit = 1 << (digit - 1);
    this.history.push({
      idx,
      prevVal: 0,
      prevNotes: this.notes[idx],
      peerNotes: [],
    });
    this.notes[idx] ^= bit;
    this.moves++;
    return true;
  }

  clearCell(idx) {
    if (idx < 0 || idx >= 81 || this.isGiven(idx)) return false;
    if (this.board[idx] === 0 && this.notes[idx] === 0) return false;

    this.history.push({
      idx,
      prevVal: this.board[idx],
      prevNotes: this.notes[idx],
      peerNotes: [],
    });
    this.board[idx] = 0;
    this.notes[idx] = 0;
    this.moves++;
    return true;
  }

  hint() {
    const candidates = [];
    for (let i = 0; i < 81; i++) {
      if (this.board[i] !== this.solution[i]) candidates.push(i);
    }
    if (candidates.length === 0) return null;

    // Prefer incorrect cells first, then empty cells
    const wrong = candidates.filter((i) => this.board[i] !== 0);
    const idx = wrong.length > 0 ? wrong[0] : candidates[0];
    const digit = this.solution[idx];
    const bit = 1 << (digit - 1);
    const peerNotes = [];
    for (const p of PEERS[idx]) {
      if (this.notes[p] & bit) {
        peerNotes.push([p, this.notes[p]]);
        this.notes[p] &= ~bit;
      }
    }
    this.history.push({
      idx,
      prevVal: this.board[idx],
      prevNotes: this.notes[idx],
      peerNotes,
    });
    this.board[idx] = digit;
    this.notes[idx] = 0;
    this.moves++;
    return { idx, digit };
  }

  undo() {
    const last = this.history.pop();
    if (!last) return false;
    this.board[last.idx] = last.prevVal;
    this.notes[last.idx] = last.prevNotes;
    for (const [p, prev] of last.peerNotes) {
      this.notes[p] = prev;
    }
    return true;
  }

  restart() {
    this.board = [...this.puzzle];
    this.notes.fill(0);
    this.history = [];
    this.moves = 0;
  }

  isSolved() {
    for (let i = 0; i < 81; i++) {
      if (this.board[i] !== this.solution[i]) return false;
    }
    return true;
  }

  digitCounts() {
    const counts = new Array(10).fill(0);
    for (let i = 0; i < 81; i++) {
      const v = this.board[i];
      if (v >= 1 && v <= 9) counts[v]++;
    }
    return counts;
  }

  toJSON() {
    return {
      puzzle: this.puzzle,
      solution: this.solution,
      board: this.board,
      notes: this.notes,
      mode: this.mode,
      moves: this.moves,
      history: this.history,
    };
  }
}
