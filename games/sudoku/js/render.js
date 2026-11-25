// DOM rendering for the 9x9 Sudoku grid and 1-9 number pad.

function makeNotesGrid() {
  const wrap = document.createElement('div');
  wrap.className = 'notes';
  wrap.setAttribute('aria-hidden', 'true');
  for (let d = 1; d <= 9; d++) {
    const s = document.createElement('span');
    s.textContent = String(d);
    wrap.append(s);
  }
  return wrap;
}

export function buildGrid(gridEl) {
  gridEl.replaceChildren();
  const cells = [];
  for (let i = 0; i < 81; i++) {
    const r = (i / 9) | 0;
    const c = i % 9;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cell';
    btn.dataset.index = String(i);
    btn.dataset.r = String(r);
    btn.dataset.c = String(c);
    btn.setAttribute('role', 'gridcell');
    gridEl.append(btn);
    cells.push(btn);
  }
  return cells;
}

export function buildNumpad(numpadEl) {
  numpadEl.replaceChildren();
  const btns = [];
  for (let d = 1; d <= 9; d++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'num-btn';
    btn.dataset.digit = String(d);
    btn.textContent = String(d);
    btn.setAttribute('aria-label', `Digit ${d}`);
    numpadEl.append(btn);
    btns.push(btn);
  }
  return btns;
}

function isPeer(a, b) {
  if (a < 0 || b < 0 || a === b) return false;
  const ra = (a / 9) | 0;
  const ca = a % 9;
  const rb = (b / 9) | 0;
  const cb = b % 9;
  if (ra === rb || ca === cb) return true;
  return ((ra / 3) | 0) === ((rb / 3) | 0) && ((ca / 3) | 0) === ((cb / 3) | 0);
}

export function renderBoard(cells, numBtns, game, selected) {
  const selVal = selected >= 0 ? game.board[selected] : 0;

  for (let i = 0; i < 81; i++) {
    const el = cells[i];
    const val = game.board[i];
    const given = game.isGiven(i);
    const wrong = game.isIncorrect(i);

    el.classList.toggle('given', given);
    el.classList.toggle('guess', !given && val !== 0);
    el.classList.toggle('incorrect', wrong);
    el.classList.toggle('selected', i === selected);
    el.classList.toggle('peer', isPeer(i, selected));
    el.classList.toggle('same', i !== selected && selVal !== 0 && val === selVal);

    if (val !== 0) {
      if (el.firstElementChild || el.textContent !== String(val)) {
        el.textContent = String(val);
      }
      el.setAttribute('aria-label', `Row ${((i / 9) | 0) + 1} Column ${(i % 9) + 1}, ${val}${wrong ? ', incorrect' : ''}`);
    } else {
      const mask = game.notes[i];
      if (mask === 0) {
        if (el.firstElementChild || el.textContent !== '') el.textContent = '';
      } else {
        let notesEl = el.firstElementChild;
        if (!notesEl || !notesEl.classList.contains('notes')) {
          notesEl = makeNotesGrid();
          el.replaceChildren(notesEl);
        }
        const spans = notesEl.children;
        for (let d = 0; d < 9; d++) {
          spans[d].classList.toggle('on', Boolean(mask & (1 << d)));
        }
      }
      el.setAttribute('aria-label', `Row ${((i / 9) | 0) + 1} Column ${(i % 9) + 1}, empty`);
    }
  }

  const counts = game.digitCounts();
  for (let d = 1; d <= 9; d++) {
    numBtns[d - 1].classList.toggle('done', counts[d] >= 9);
  }
}
