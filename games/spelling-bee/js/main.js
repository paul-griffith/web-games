import { createStore } from '../../../shared/storage.js';
import { Game } from './model.js';
import { dailyLevel, practiceLevel, localDateString } from './levels.js';
import { buildHive, renderHive, renderInput, renderProgress, renderFoundWords } from './render.js';

// ---------- persistence ----------

const store = createStore('wg.spelling-bee.v1', {
  daily: { last: null, streak: 0, results: {} },
  solved: 0,
  current: null, // { desc, game }
});
let data = store.load();
const persist = () => store.save(data);

// ---------- DOM ----------

const $ = (id) => document.getElementById(id);
const titleEl = $('level-title');
const statusEl = $('level-status');
const rankEl = $('rank-label');
const scoreEl = $('score-label');
const fillEl = $('progress-fill');
const inputEl = $('word-input');
const hiveEl = $('hive');
const foundCountEl = $('found-count');
const foundListEl = $('found-list');
const deleteBtn = $('delete-btn');
const shuffleBtn = $('shuffle-btn');
const enterBtn = $('enter-btn');
const ranksBtn = $('ranks-btn');
const menuBtn = $('menu-btn');
const menu = $('menu');
const ranksDlg = $('ranks-dlg');
const winDlg = $('win');
const toastEl = $('toast');
const fx = $('fx');

// ---------- state ----------

let game = null;
let level = null; // { desc }
let hexBtns = [];
let toastTimer = null;
let geniusShown = false;

// ---------- levels ----------

function buildLevel(desc) {
  if (desc.kind === 'daily') return dailyLevel(desc.date);
  if (desc.kind === 'practice') return practiceLevel(desc.token);
  throw new Error(`Unknown level kind ${desc.kind}`);
}

function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function levelTitle(desc) {
  if (desc.kind === 'daily') return `Daily · ${formatDate(desc.date)}`;
  if (desc.kind === 'practice') return 'Practice';
  return 'Spelling Bee';
}

function newToken() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0].toString(36);
}

function startLevel(desc) {
  const lvl = buildLevel(desc);
  level = { desc };
  game = new Game(lvl);
  geniusShown = false;
  saveCurrent();
  showLevel();
}

function resumeLevel(saved) {
  level = { desc: saved.desc };
  game = new Game(saved.game);
  geniusShown = game.isGenius();
  showLevel();
}

function showLevel() {
  closeDialogs();
  titleEl.textContent = levelTitle(level.desc);
  renderHive(hexBtns, game);
  syncAll();
}

function saveCurrent() {
  data.current = { desc: level.desc, game: game.toJSON() };
  persist();
}

// ---------- rendering ----------

function syncAll() {
  renderInput(inputEl, game);
  renderProgress(rankEl, scoreEl, fillEl, game);
  renderFoundWords(foundCountEl, foundListEl, game);
  statusEl.textContent = game.isQueenBee()
    ? 'Queen Bee! All words found!'
    : game.isGenius()
      ? 'Genius reached'
      : '';
}

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
}

function shakeInput() {
  inputEl.classList.remove('shake');
  void inputEl.offsetWidth;
  inputEl.classList.add('shake');
}

// ---------- celebration ----------

const CONFETTI_COLORS = ['#f5c518', '#3b6fd8', '#16a34a', '#ef4444', '#a855f7'];
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function confetti(fxLayer) {
  if (reducedMotion()) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  for (let i = 0; i < 65; i++) {
    const p = document.createElement('i');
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

function handleWin(isQueenBee) {
  const { desc } = level;
  data.solved++;
  let detail = `${game.score} pts · ${game.found.length} of ${game.words.length} words`;

  if (desc.kind === 'daily') {
    const d = data.daily;
    const prevBest = d.results[desc.date];
    d.results[desc.date] = prevBest == null ? game.score : Math.max(prevBest, game.score);
    if (desc.date === localDateString() && d.last !== desc.date) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      d.streak = d.last === localDateString(y) ? d.streak + 1 : 1;
      d.last = desc.date;
    }
    detail += ` · streak ${d.streak}`;
  }

  persist();
  confetti(fx);
  $('win-title').textContent = isQueenBee ? 'Queen Bee!' : 'Genius!';
  $('win-detail').textContent = detail;
  $('win-continue').hidden = isQueenBee;
  $('win-continue').onclick = () => closeDialogs();
  $('win-menu').onclick = () => openMenu();
  $('win-practice').onclick = () => startLevel({ kind: 'practice', token: newToken() });
  showModal(winDlg);
  (isQueenBee ? $('win-practice') : $('win-continue')).focus();
}

// ---------- input handlers ----------

function onLetter(ch) {
  if (!game) return;
  if (game.addLetter(ch)) {
    renderInput(inputEl, game);
  }
}

function onDelete() {
  if (!game) return;
  if (game.backspace()) {
    renderInput(inputEl, game);
  }
}

function onShuffle() {
  if (!game) return;
  game.shuffleOuter();
  renderHive(hexBtns, game);
  saveCurrent();
}

function onSubmit() {
  if (!game) return;
  const res = game.submit();
  if (!res.ok) {
    renderInput(inputEl, game);
    shakeInput();
    showToast(res.message);
    return;
  }

  saveCurrent();
  syncAll();

  if (res.pangram) {
    showToast(`Pangram! +${res.points}`);
  } else {
    showToast(`+${res.points}`);
  }

  if (res.reachedQueenBee) {
    setTimeout(() => handleWin(true), reducedMotion() ? 0 : 250);
  } else if (res.reachedGenius && !geniusShown) {
    geniusShown = true;
    setTimeout(() => handleWin(false), reducedMotion() ? 0 : 250);
  }
}

// ---------- dialogs ----------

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
  if (ranksDlg.open) ranksDlg.close();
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
  closeDialogs();
  const body = $('menu-body');
  body.replaceChildren();

  const today = localDateString();
  const d = data.daily;
  const doneToday = d.results[today] != null;
  const streak = d.last === today || isYesterday(d.last) ? d.streak : 0;
  const dailySub = doneToday
    ? `${formatDate(today)} · best ${d.results[today]} pts · streak ${streak}`
    : `${formatDate(today)} · reach Genius (70%) · streak ${streak}`;

  body.append(
    modeRow('Daily Challenge', dailySub, [
      [doneToday ? 'Replay' : 'Play', () => startLevel({ kind: 'daily', date: today }), !doneToday],
    ]),
  );

  body.append(
    modeRow('Practice', 'Random 7-letter puzzle with a guaranteed pangram', [
      ['New puzzle', () => startLevel({ kind: 'practice', token: newToken() }), true],
    ]),
  );

  showModal(menu);
}

function openRanks() {
  if (!game) return;
  closeDialogs();
  const list = $('ranks-list');
  list.replaceChildren();
  const current = game.rank.name;
  for (const t of game.thresholds) {
    const li = document.createElement('li');
    if (t.name === current) li.className = 'current';
    else if (game.score >= t.minScore) li.className = 'reached';
    const name = document.createElement('span');
    name.textContent = t.name;
    const pts = document.createElement('span');
    pts.textContent = `${t.minScore} pts`;
    li.append(name, pts);
    list.append(li);
  }
  showModal(ranksDlg);
}

// ---------- events ----------

hexBtns = buildHive(hiveEl, onLetter);

deleteBtn.addEventListener('click', onDelete);
shuffleBtn.addEventListener('click', onShuffle);
enterBtn.addEventListener('click', onSubmit);
ranksBtn.addEventListener('click', openRanks);
menuBtn.addEventListener('click', openMenu);

for (const dlg of [menu, ranksDlg, winDlg]) {
  dlg.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', closeDialogs));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) closeDialogs();
  });
}

$('erase-btn').addEventListener('click', () => {
  store.clear();
  data = store.load();
  showToast('Saved data erased');
  startLevel({ kind: 'daily', date: localDateString() });
});

window.addEventListener('keydown', (e) => {
  if (menu.open || ranksDlg.open || winDlg.open) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (/^[a-zA-Z]$/.test(e.key)) {
    e.preventDefault();
    onLetter(e.key);
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault();
    onDelete();
  } else if (e.key === 'Enter') {
    e.preventDefault();
    onSubmit();
  } else if (e.key === ' ') {
    e.preventDefault();
    onShuffle();
  }
});

// ---------- boot ----------

if (data.current && data.current.desc && data.current.game) {
  resumeLevel(data.current);
} else {
  startLevel({ kind: 'daily', date: localDateString() });
}
