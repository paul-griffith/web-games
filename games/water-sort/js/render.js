// DOM rendering for tubes. Structure per tube:
//   button.tube > .tube-move (pour transforms) > .tube-lift (selection lift) > .cork + .glass > .liquid > .seg*

export const PALETTE = [
  { name: 'red', color: '#e5484d' },
  { name: 'blue', color: '#3e7bfa' },
  { name: 'green', color: '#1f9d55' },
  { name: 'yellow', color: '#f5c518' },
  { name: 'purple', color: '#9b5de5' },
  { name: 'orange', color: '#f7801a' },
  { name: 'pink', color: '#f06aa8' },
  { name: 'teal', color: '#0f9d8f' },
  { name: 'brown', color: '#8a5a35' },
  { name: 'grey', color: '#9aa3b2' },
  { name: 'navy', color: '#24358f' },
  { name: 'lime', color: '#a6d936' },
  { name: 'cyan', color: '#63d4f0' },
  { name: 'maroon', color: '#8e1b3c' },
];

export const colorOf = (id) => PALETTE[id % PALETTE.length].color;

const el = (tag, cls) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
};

/** Size tubes to fit the board: pick the row count that gives the largest tubes. */
export function layoutBoard(board, count, cap) {
  const W = board.clientWidth - 16;
  const H = board.clientHeight - 16;
  // Per tube width unit: cell width ≈ 1.5w; row height ≈ (cap*0.8 + 0.5)w glass + 1.0w gap/lift room.
  const rowUnits = cap * 0.8 + 0.5 + 1.0;
  let best = { w: 0, perRow: count };
  for (let rows = 1; rows <= 4; rows++) {
    const perRow = Math.ceil(count / rows);
    const w = Math.min(68, W / (perRow * 1.5), H / (rows * rowUnits));
    if (w > best.w + 0.5) best = { w, perRow };
  }
  const w = Math.max(18, Math.floor(best.w));
  board.style.setProperty('--tw', `${w}px`);
  board.style.setProperty('--seg-h', `${Math.round(w * 0.8)}px`);
  board.style.setProperty('--cap', String(cap));
  board.style.setProperty('--per-row', String(best.perRow));
}

/** Rebuild every tube element. Returns the array of tube buttons. */
export function buildBoard(container, tubes, cap, isComplete) {
  container.replaceChildren();
  const els = tubes.map((units, i) => {
    const btn = el('button', 'tube');
    btn.type = 'button';
    btn.dataset.index = String(i);
    const move = el('div', 'tube-move');
    const lift = el('div', 'tube-lift');
    const glass = el('div', 'glass');
    glass.append(el('div', 'liquid'));
    lift.append(el('div', 'cork'), glass);
    move.append(lift);
    btn.append(move);
    renderTube(btn, units, cap, isComplete(i), i);
    container.append(btn);
    return btn;
  });
  return els;
}

export function makeSeg(color) {
  const s = el('div', 'seg');
  s.style.setProperty('--c', colorOf(color));
  return s;
}

export function renderTube(btn, units, cap, complete, index) {
  const liquid = btn.querySelector('.liquid');
  liquid.replaceChildren(...units.map(makeSeg));
  btn.classList.toggle('complete', complete);
  const desc = units.length ? units.map((u) => PALETTE[u % PALETTE.length].name).join(', ') : 'empty';
  btn.setAttribute(
    'aria-label',
    `Tube ${index + 1}: ${desc}${units.length ? ' (bottom to top)' : ''}${complete ? ', complete' : ''}`,
  );
}
