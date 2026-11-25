import { createStore } from '../../../shared/storage.js';
import { Game, cloneTubes, isTubeComplete, canAutoSolve } from './model.js';
import { solve } from './solver.js';
import {
  DIFFICULTIES, TUTORIAL, tutorialLevel, difficultyLevel, randomLevel, dailyLevel, localDateString,
} from './levels.js';
import { layoutBoard, buildBoard, renderTube } from './render.js';
import { animatePour, shake, sparkle, confetti, reducedMotion } from './animate.js';

// ---------- persistence ----------

const store = createStore('wg.watersort.v1', {
  progress: { easy: 1, medium: 1, hard: 1, expert: 1 }, // next level number per difficulty
  tutorialDone: 0,
  daily: { last: null, streak: 0, results: {} }, // results: date -> best moves
  solved: 0,
  current: null, // { desc, par, tip, game }
});
let data = store.load();
const persist = () => store.save(data);

// ---------- DOM ----------

const $ = (id) => document.getElementById(id);
const board = $('board');
const tubesEl = $('tubes');
const fx = $('fx');
const titleEl = $('level-title');
const statusEl = $('level-status');
const tipEl = $('tip');
const undoBtn = $('undo-btn');
const restartBtn = $('restart-btn');
const hintBtn = $('hint-btn');
const addBtn = $('add-btn');
const autoSolveBtn = $('auto-solve-btn');
const menu = $('menu');
const winDlg = $('win');

// ---------- state ----------

let game = null;
let level = null; // { desc, par, tip }
let tubeEls = [];
let selected = -1;
let winShown = false;
let hintTimer = 0;

// Animation queue: model updates immediately; visuals play in order.
let queue = Promise.resolve();
let pending = 0;
function enqueue(task) {
  pending++;
  queue = queue
    .then(task)
    .catch((err) => console.error(err))
    .finally(() => {
      pending--;
      if (pending === 0) onIdle();
    });
  return queue;
}

// ---------- levels ----------

const DIFF_KEYS = Object.keys(DIFFICULTIES);

function buildLevel(desc) {
  switch (desc.kind) {
    case 'tutorial':
      return tutorialLevel(desc.n);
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
    case 'tutorial':
      return `Tutorial ${desc.n + 1}/${TUTORIAL.length}`;
    case 'level':
      return `${DIFFICULTIES[desc.difficulty].label} · Level ${desc.n}`;
    case 'random':
      return `${DIFFICULTIES[desc.difficulty].label} · Random`;
    case 'daily':
      return `Daily · ${formatDate(desc.date)}`;
    default:
      return 'Water Sort';
  }
}

function startLevel(desc) {
  const lvl = buildLevel(desc);
  level = { desc, par: lvl.par, tip: lvl.tip ?? null };
  game = new Game({ tubes: lvl.tubes, cap: lvl.cap });
  data.current = { ...level, game: game.toJSON() };
  persist();
  showLevel();
}

function resumeLevel(saved) {
  level = { desc: saved.desc, par: saved.par, tip: saved.tip };
  game = new Game(saved.game);
  showLevel();
}

function showLevel() {
  selected = -1;
  winShown = false;
  closeDialogs();
  titleEl.textContent = levelTitle(level.desc);
  tipEl.hidden = !level.tip;
  tipEl.textContent = level.tip ?? '';
  rebuild();
}

function saveCurrent() {
  data.current = { ...level, game: game.toJSON() };
  persist();
}

// ---------- rendering ----------

const complete = (i) => isTubeComplete(game.tubes, i);

function rebuild() {
  layoutBoard(board, game.tubes.length, game.cap);
  tubeEls = buildBoard(tubesEl, game.tubes, game.cap, complete);
  tubeEls.forEach((el) => el.classList.toggle('no-anim', el.classList.contains('complete')));
  updateHud();
}

function relayout() {
  if (game) layoutBoard(board, game.tubes.length, game.cap);
}

function syncAll() {
  game.tubes.forEach((units, i) => renderTube(tubeEls[i], units, game.cap, complete(i), i));
  tubeEls.forEach((el) => el.classList.add('no-anim'));
}

function updateHud() {
  const par = level.par != null ? ` · Par ${level.par}` : '';
  statusEl.textContent = `Moves ${game.moves}${par}`;
  undoBtn.disabled = !game.canUndo();
  restartBtn.disabled = game.moves === 0 && !game.canUndo();
  addBtn.disabled = game.extraUsed;
  addBtn.title = game.extraUsed ? 'Extra tube already used this level' : 'Add an empty tube, once per level (T)';
  autoSolveBtn.hidden = !canAutoSolve(game.tubes);
}

function setSelected(i) {
  if (selected >= 0) tubeEls[selected]?.classList.remove('selected');
  selected = i;
  if (i >= 0) tubeEls[i].classList.add('selected');
}

function clearHint() {
  clearTimeout(hintTimer);
  tubeEls.forEach((el) => el.classList.remove('hint-from', 'hint-to'));
}

let toastTimer = 0;
function toast(msg, ms = 2200) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------- actions ----------

function onTubeClick(i) {
  if (!game || winShown) return;
  clearHint();
  if (selected === -1) {
    if (game.tubes[i].length === 0) return shake(tubeEls[i]);
    setSelected(i);
    return;
  }
  if (selected === i) return setSelected(-1);

  const from = selected;
  setSelected(-1);
  if (!game.canPour(from, i)) {
    shake(tubeEls[i]);
    return;
  }
  doPour(from, i);
}

function doPour(from, to) {
  const toBefore = game.tubes[to].slice();
  const wasComplete = complete(to);
  const res = game.pour(from, to);
  const fromAfter = game.tubes[from].slice();
  const toAfter = game.tubes[to].slice();
  const toDone = complete(to);
  const fromDone = complete(from);
  saveCurrent();
  updateHud();

  enqueue(async () => {
    const fromEl = tubeEls[from];
    const toEl = tubeEls[to];
    if (!fromEl || !toEl) return;
    // Catch up when moves are queued: speed up, and skip animating a deep backlog.
    if (pending <= 3) {
      await animatePour({
        fromEl,
        toEl,
        toUnitsBefore: toBefore,
        color: res.color,
        count: res.count,
        fxLayer: fx,
        speed: 1 + (pending - 1) * 0.8,
      });
    }
    renderTube(fromEl, fromAfter, game.cap, fromDone, from);
    renderTube(toEl, toAfter, game.cap, toDone, to);
    fromEl.classList.add('no-anim');
    toEl.classList.toggle('no-anim', wasComplete);
    if (toDone && !wasComplete) sparkle(toEl, fx, res.color);
  });
}

function undo() {
  if (!game?.canUndo() || winShown) return;
  clearHint();
  setSelected(-1);
  game.undo();
  saveCurrent();
  updateHud();
  enqueue(() => syncAll());
}

function restart() {
  if (!game || (game.moves === 0 && !game.canUndo())) return;
  clearHint();
  setSelected(-1);
  game.restart();
  saveCurrent();
  updateHud();
  enqueue(() => syncAll());
}

function addTube() {
  if (!game || game.extraUsed || winShown) return;
  clearHint();
  enqueue(() => {
    setSelected(-1);
    game.addTube();
    saveCurrent();
    rebuild();
    const el = tubeEls[tubeEls.length - 1];
    if (!reducedMotion()) {
      el.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }], {
        duration: 300,
        easing: 'cubic-bezier(.3,.7,.4,1.3)',
      });
    }
  });
}

function hint() {
  if (!game || winShown) return;
  enqueue(() => {
    clearHint();
    if (game.isSolved()) return;
    const { moves } = solve(game.tubes, game.cap, { maxNodes: 120000 });
    if (!moves) {
      toast(game.extraUsed ? 'No solution from here. Try undo.' : 'No solution from here. Try undo or + Tube.');
      return;
    }
    const [from, to] = moves[0];
    setSelected(-1);
    tubeEls[from].classList.add('hint-from');
    tubeEls[to].classList.add('hint-to');
    hintTimer = setTimeout(clearHint, 2800);
  });
}

function autoSolve() {
  if (!game || winShown || !canAutoSolve(game.tubes)) return;
  clearHint();
  setSelected(-1);
  const { moves } = solve(game.tubes, game.cap, { maxNodes: 120000 });
  if (!moves || moves.length === 0) {
    toast(game.extraUsed ? 'No solution from here. Try undo.' : 'No solution from here. Try undo or + Tube.');
    return;
  }
  for (const [from, to] of moves) {
    doPour(from, to);
  }
}

// ---------- win ----------

function onIdle() {
  if (!game || winShown || !game.isSolved()) return;
  winShown = true;
  setTimeout(handleWin, reducedMotion() ? 0 : 350);
}

function handleWin() {
  const { desc } = level;
  data.solved++;
  let detail = `${game.moves} ${game.moves === 1 ? 'move' : 'moves'}`;
  if (level.par != null) {
    detail += ` · par ${level.par}`;
    if (game.moves < level.par) detail += ' — under par!';
    else if (game.moves === level.par) detail += ' — right on par.';
  }
  if (game.extraUsed) detail += ' · used extra tube';

  let next = null;
  let nextLabel = 'Next level';
  if (desc.kind === 'tutorial') {
    data.tutorialDone = Math.max(data.tutorialDone, desc.n + 1);
    if (desc.n + 1 < TUTORIAL.length) next = { kind: 'tutorial', n: desc.n + 1 };
    else {
      next = { kind: 'level', difficulty: 'easy', n: data.progress.easy };
      nextLabel = 'Start Easy';
      detail += '. Tutorial complete!';
    }
  } else if (desc.kind === 'level') {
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
  $('win-title').textContent = ['Sorted!', 'Nicely done!', 'Solved!', 'Perfect pour!'][data.solved % 4];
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

/** Keep the effects layer above any open modal (both live in the top layer). */
function raiseFx() {
  try {
    if (fx.matches(':popover-open')) fx.hidePopover();
    fx.showPopover();
  } catch {
    /* popover unsupported: effects just render beneath dialogs */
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
      modeRow(d.label, `${d.colors[0]}–${d.colors[1]} colors · ${n - 1} solved`, [
        ['Random', () => startLevel({ kind: 'random', difficulty: key, token: newToken() })],
        [`Level ${n}`, () => startLevel({ kind: 'level', difficulty: key, n }), true],
      ]),
    );
  }

  const tDone = Math.min(data.tutorialDone, TUTORIAL.length);
  body.append(
    modeRow('Tutorial', `${tDone}/${TUTORIAL.length} complete`, [
      [tDone >= TUTORIAL.length ? 'Replay' : 'Play', () => startLevel({ kind: 'tutorial', n: tDone >= TUTORIAL.length ? 0 : tDone })],
    ]),
  );

  showModal(menu);
}

function isYesterday(iso) {
  if (!iso) return false;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return iso === localDateString(y);
}

// ---------- wiring ----------

tubesEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.tube');
  if (btn) onTubeClick(Number(btn.dataset.index));
});
undoBtn.addEventListener('click', undo);
restartBtn.addEventListener('click', restart);
hintBtn.addEventListener('click', hint);
addBtn.addEventListener('click', addTube);
autoSolveBtn.addEventListener('click', autoSolve);
$('menu-btn').addEventListener('click', openMenu);
menu.querySelector('[data-close]').addEventListener('click', () => menu.close());
menu.addEventListener('click', (e) => {
  if (e.target === menu) menu.close(); // backdrop click
});
menu.addEventListener('close', () => {
  if (!game) openMenu();
});
winDlg.addEventListener('cancel', (e) => e.preventDefault()); // keep the win screen until a choice is made
$('erase-btn').addEventListener('click', () => {
  if (!confirm('Erase all Water Sort progress saved in this browser?')) return;
  store.clear();
  data = store.load();
  game = null;
  menu.close();
  startLevel({ kind: 'tutorial', n: 0 });
  toast('Saved data erased.');
});

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (menu.open || winDlg.open) return;
  const k = e.key.toLowerCase();
  if (/^[0-9]$/.test(k)) {
    const i = k === '0' ? 9 : Number(k) - 1;
    if (game && i < game.tubes.length) onTubeClick(i);
  } else if (k === 'z' || k === 'u' || k === 'backspace') undo();
  else if (k === 'r') restart();
  else if (k === 'h') hint();
  else if (k === 't') addTube();
  else if (k === 'a') autoSolve();
  else if (k === 'm') openMenu();
  else if (k === 'escape') setSelected(-1);
  else return;
  e.preventDefault();
});

new ResizeObserver(relayout).observe(board);

// ---------- boot ----------

raiseFx();

try {
  if (data.current?.game) resumeLevel(data.current);
  else if (data.tutorialDone === 0) startLevel({ kind: 'tutorial', n: 0 });
  else openMenu();
} catch (err) {
  console.error('Could not restore saved game', err);
  data.current = null;
  persist();
  startLevel({ kind: 'tutorial', n: 0 });
}
