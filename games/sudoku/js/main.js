import { createStore } from '../../../shared/storage.js';
import { Game } from './model.js';
import { DIFFICULTIES, difficultyLevel, randomLevel, dailyLevel, localDateString } from './levels.js';
import { buildGrid, buildNumpad, renderBoard } from './render.js';

// ---------- persistence ----------

const store = createStore('wg.sudoku.v1', {
  progress: { easy: 1, medium: 1, hard: 1 },
  daily: { last: null, streak: 0, results: {} },
  solved: 0,
  current: null, // { desc, game }
});
let data = store.load();
const persist = () => store.save(data);

// ---------- DOM ----------

const $ = (id) => document.getElementById(id);
const gridEl = $('grid');
const numpadEl = $('numpad');
const fx = $('fx');
const titleEl = $('level-title');
const statusEl = $('level-status');
const modeGuessBtn = $('mode-guess');
const modeNotesBtn = $('mode-notes');
const undoBtn = $('undo-btn');
const eraseCellBtn = $('erase-btn-cell');
const hintBtn = $('hint-btn');
const restartBtn = $('restart-btn');
const menu = $('menu');
const winDlg = $('win');

// ---------- state ----------

let game = null;
let level = null; // { desc }
let cellEls = [];
let numBtns = [];
let selected = -1;
let winShown = false;

// ---------- levels ----------

const DIFF_KEYS = Object.keys(DIFFICULTIES);

function buildLevel(desc) {
  switch (desc.kind) {
    case 'level':
      return difficultyLevel(desc.difficulty, desc.n);
    case 'random':
      return randomLevel(desc.difficulty, desc.token);
    case 'daily':
      return dailyLevel(desc.date);
    default:
      throw new Error(`Unknown level kind ${desc.kind}`);
  }
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function levelTitle(desc) {
  switch (desc.kind) {
    case 'level':
      return `${DIFFICULTIES[desc.difficulty].label} · Level ${desc.n}`;
    case 'random':
      return `${DIFFICULTIES[desc.difficulty].label} · Random`;
    case 'daily':
      return `Daily · ${formatDate(desc.date)}`;
    default:
      return 'Sudoku';
  }
}

function startLevel(desc) {
  const lvl = buildLevel(desc);
  level = { desc };
  game = new Game({ puzzle: lvl.puzzle, solution: lvl.solution });
  saveCurrent();
  showLevel();
}

function resumeLevel(saved) {
  level = { desc: saved.desc };
  game = new Game(saved.game);
  showLevel();
}

function showLevel() {
  selected = -1;
  winShown = false;
  closeDialogs();
  titleEl.textContent = levelTitle(level.desc);
  syncAll();
}

function saveCurrent() {
  data.current = { desc: level.desc, game: game.toJSON() };
  persist();
}

// ---------- rendering ----------

function syncAll() {
  renderBoard(cellEls, numBtns, game, selected);
  syncModeUi();
  updateHud();
}

function syncModeUi() {
  const isNotes = game.mode === 'notes';
  modeGuessBtn.setAttribute('aria-pressed', String(!isNotes));
  modeNotesBtn.setAttribute('aria-pressed', String(isNotes));
  numpadEl.classList.toggle('notes-mode', isNotes);
}

function updateHud() {
  let remaining = 0;
  let mistakes = 0;
  for (let i = 0; i < 81; i++) {
    if (game.board[i] === 0) remaining++;
    else if (game.isIncorrect(i)) mistakes++;
  }
  const parts = [`${remaining} left`];
  if (mistakes > 0) parts.push(`${mistakes} wrong`);
  statusEl.textContent = parts.join(' · ');

  undoBtn.disabled = game.history.length === 0;
  const canErase = selected >= 0 && !game.isGiven(selected) && (game.board[selected] !== 0 || game.notes[selected] !== 0);
  eraseCellBtn.disabled = !canErase;
  hintBtn.disabled = game.isSolved();
}

// ---------- interactions ----------

function onCellTap(idx) {
  if (!game || winShown) return;
  selected = selected === idx ? -1 : idx;
  syncAll();
}

function onDigitTap(digit) {
  if (!game || winShown) return;
  if (selected < 0) {
    toast('Tap a cell first');
    return;
  }
  if (game.isGiven(selected)) {
    toast('Given number cannot be changed');
    return;
  }
  if (game.mode === 'notes' && game.board[selected] !== 0) {
    toast('Erase the cell first to add possibilities');
    return;
  }
  if (!game.inputDigit(selected, digit)) return;
  saveCurrent();
  syncAll();
  checkWin();
}

function onErase() {
  if (!game || winShown || selected < 0) return;
  if (!game.clearCell(selected)) return;
  saveCurrent();
  syncAll();
}

function onUndo() {
  if (!game || winShown) return;
  if (!game.undo()) return;
  saveCurrent();
  syncAll();
}

function onHint() {
  if (!game || winShown) return;
  const h = game.hint();
  if (!h) return;
  selected = h.idx;
  saveCurrent();
  syncAll();
  checkWin();
}

function onRestart() {
  if (!game) return;
  game.restart();
  selected = -1;
  winShown = false;
  saveCurrent();
  syncAll();
}

function setMode(mode) {
  if (!game) return;
  game.setMode(mode);
  saveCurrent();
  syncModeUi();
}

// ---------- win & confetti ----------

const CONFETTI_COLORS = ['#e74c3c', '#3b82f6', '#facc15', '#16a34a', '#a855f7', '#fb923c'];

function reducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function confetti(fxLayer) {
  if (reducedMotion()) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  for (let i = 0; i < 80; i++) {
    const p = document.createElement('div');
    p.className = 'confetti';
    p.style.setProperty('--c', CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
    p.style.left = `${Math.random() * W}px`;
    p.style.top = '-20px';
    fxLayer.append(p);
    const drift = (Math.random() - 0.5) * 180;
    const rot = (Math.random() - 0.5) * 900;
    p.animate(
      [
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${drift}px, ${H + 40}px) rotate(${rot}deg)`, opacity: 0.9 },
      ],
      {
        duration: 1300 + Math.random() * 900,
        delay: Math.random() * 400,
        easing: 'cubic-bezier(.2,.6,.3,1)',
      },
    ).finished.then(() => p.remove());
  }
}

function checkWin() {
  if (!game || winShown || !game.isSolved()) return;
  winShown = true;
  setTimeout(handleWin, reducedMotion() ? 0 : 250);
}

function handleWin() {
  const { desc } = level;
  data.solved++;
  let detail = `${game.moves} ${game.moves === 1 ? 'move' : 'moves'}`;

  let next = null;
  let nextLabel = 'Next level';
  if (desc.kind === 'level') {
    data.progress[desc.difficulty] = Math.max(data.progress[desc.difficulty], desc.n + 1);
    next = { kind: 'level', difficulty: desc.difficulty, n: desc.n + 1 };
  } else if (desc.kind === 'random') {
    next = { kind: 'random', difficulty: desc.difficulty, token: newToken() };
    nextLabel = 'Another';
  } else if (desc.kind === 'daily') {
    const d = data.daily;
    const prevBest = d.results[desc.date];
    d.results[desc.date] = prevBest == null ? game.moves : Math.min(prevBest, game.moves);
    if (desc.date === localDateString() && d.last !== desc.date) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      d.streak = d.last === localDateString(y) ? d.streak + 1 : 1;
      d.last = desc.date;
    }
    detail += ` · streak ${d.streak}`;
  }

  data.current = null;
  persist();

  confetti(fx);
  $('win-title').textContent = ['Solved!', 'Nicely done!', 'Clean sweep!', 'Well played!'][data.solved % 4];
  $('win-detail').textContent = detail;
  const nextBtn = $('win-next');
  nextBtn.hidden = !next;
  nextBtn.textContent = nextLabel;
  nextBtn.onclick = () => next && startLevel(next);
  $('win-replay').onclick = () => startLevel(desc);
  $('win-menu').onclick = () => openMenu();
  showModal(winDlg);
  (next ? nextBtn : $('win-menu')).focus();
}

function newToken() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0].toString(36);
}

// ---------- menu ----------

function raiseFx() {
  try {
    if (fx.matches(':popover-open')) fx.hidePopover();
    fx.showPopover();
  } catch {
    /* popover unsupported */
  }
}

function showModal(dlg) {
  dlg.showModal();
  raiseFx();
}

function closeDialogs() {
  if (menu.open) menu.close();
  if (winDlg.open) winDlg.close();
}

function isYesterday(iso) {
  if (!iso) return false;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return iso === localDateString(y);
}

function modeRow(title, sub, actions) {
  const row = document.createElement('div');
  row.className = 'mode';
  const info = document.createElement('div');
  info.className = 'mode-info';
  const strong = document.createElement('strong');
  strong.textContent = title;
  const small = document.createElement('small');
  small.textContent = sub;
  info.append(strong, small);
  const acts = document.createElement('div');
  acts.className = 'mode-actions';
  for (const [label, fn, primary] of actions) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = primary ? 'btn primary' : 'btn';
    b.textContent = label;
    b.addEventListener('click', fn);
    acts.append(b);
  }
  row.append(info, acts);
  return row;
}

function openMenu() {
  if (winDlg.open) winDlg.close();
  const body = $('menu-body');
  body.replaceChildren();

  const today = localDateString();
  const todayResult = data.daily.results[today];
  const streak = data.daily.last === today || isYesterday(data.daily.last) ? data.daily.streak : 0;
  body.append(
    modeRow(
      'Daily challenge',
      (todayResult != null ? `Done today in ${todayResult} moves` : 'A new Hard puzzle every day') +
        (streak ? ` · streak ${streak}` : ''),
      [['Play', () => startLevel({ kind: 'daily', date: today }), todayResult == null]],
    ),
  );

  for (const key of DIFF_KEYS) {
    const d = DIFFICULTIES[key];
    const n = data.progress[key];
    body.append(
      modeRow(d.label, `${d.clues[0]}–${d.clues[1]} clues · ${n - 1} solved`, [
        ['Random', () => startLevel({ kind: 'random', difficulty: key, token: newToken() })],
        [`Level ${n}`, () => startLevel({ kind: 'level', difficulty: key, n }), true],
      ]),
    );
  }

  showModal(menu);
}

// ---------- toast ----------

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------- wiring ----------

cellEls = buildGrid(gridEl);
numBtns = buildNumpad(numpadEl);

gridEl.addEventListener('click', (e) => {
  const cell = e.target.closest('.cell');
  if (cell) onCellTap(Number(cell.dataset.index));
});

numpadEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.num-btn');
  if (btn) onDigitTap(Number(btn.dataset.digit));
});

modeGuessBtn.addEventListener('click', () => setMode('guess'));
modeNotesBtn.addEventListener('click', () => setMode('notes'));
undoBtn.addEventListener('click', onUndo);
eraseCellBtn.addEventListener('click', onErase);
hintBtn.addEventListener('click', onHint);
restartBtn.addEventListener('click', onRestart);
$('menu-btn').addEventListener('click', openMenu);

menu.addEventListener('click', (e) => {
  if (e.target === menu || e.target.closest('[data-close]')) menu.close();
});

$('erase-btn').addEventListener('click', () => {
  const btn = $('erase-btn');
  if (btn.dataset.confirm !== '1') {
    btn.dataset.confirm = '1';
    btn.textContent = 'Tap again to erase';
    setTimeout(() => {
      btn.dataset.confirm = '';
      btn.textContent = 'Erase saved data';
    }, 3000);
    return;
  }
  store.clear();
  data = store.load();
  btn.dataset.confirm = '';
  btn.textContent = 'Erase saved data';
  startLevel({ kind: 'level', difficulty: 'easy', n: 1 });
  toast('Saved data erased');
});

// ---------- boot ----------

if (data.current) {
  resumeLevel(data.current);
} else {
  startLevel({ kind: 'level', difficulty: 'easy', n: 1 });
}
