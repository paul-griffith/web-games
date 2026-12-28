// DOM rendering for Spelling Bee.

export function buildHive(hiveEl, onLetter) {
  hiveEl.replaceChildren();
  const buttons = [];

  // Index 0 = center, 1..6 = outer positions around the hexagon.
  for (let i = 0; i < 7; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = i === 0 ? 'hex center' : `hex outer pos-${i}`;
    btn.dataset.pos = String(i);
    btn.addEventListener('click', () => {
      const ch = btn.dataset.letter;
      if (ch) onLetter(ch);
    });
    hiveEl.append(btn);
    buttons.push(btn);
  }
  return buttons;
}

export function renderHive(buttons, game) {
  const letters = [game.center, ...game.outer];
  for (let i = 0; i < 7; i++) {
    const ch = letters[i];
    const btn = buttons[i];
    btn.dataset.letter = ch;
    btn.textContent = ch.toUpperCase();
    btn.setAttribute('aria-label', i === 0 ? `${ch.toUpperCase()} (center letter)` : ch.toUpperCase());
  }
}

export function renderInput(inputEl, game) {
  inputEl.replaceChildren();
  if (!game.input) {
    const placeholder = document.createElement('span');
    placeholder.className = 'placeholder';
    placeholder.textContent = 'Type or click';
    inputEl.append(placeholder);
    return;
  }

  for (let i = 0; i < game.input.length; i++) {
    const ch = game.input[i];
    const span = document.createElement('span');
    span.textContent = ch.toUpperCase();
    if (ch === game.center) {
      span.className = 'ch-center';
    } else if (!game.allowedSet.has(ch)) {
      span.className = 'ch-invalid';
    }
    inputEl.append(span);
  }
}

export function renderProgress(rankEl, scoreEl, fillEl, game) {
  const current = game.rank;
  rankEl.textContent = current.name;
  scoreEl.textContent = `${game.score} / ${game.maxScore} pts`;
  const pct = game.maxScore > 0 ? Math.min(100, (game.score / game.maxScore) * 100) : 0;
  fillEl.style.width = `${pct.toFixed(1)}%`;
}

export function renderFoundWords(countEl, listEl, game) {
  const total = game.words.length;
  const n = game.found.length;
  countEl.textContent = `${n} ${n === 1 ? 'word' : 'words'} found (of ${total})`;

  listEl.replaceChildren();
  const sorted = [...game.found].sort();
  for (const w of sorted) {
    const li = document.createElement('li');
    li.textContent = w;
    if (game.pangramSet.has(w)) {
      li.className = 'pangram';
      li.title = 'Pangram';
    }
    listEl.append(li);
  }
}
