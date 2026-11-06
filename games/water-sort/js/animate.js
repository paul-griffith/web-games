// Animations via the Web Animations API (no inline styles needed, CSP-friendly).

import { colorOf, makeSeg, PALETTE } from './render.js';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Glass geometry in viewport coordinates, ignoring the selection lift. */
function glassGeom(btn) {
  const move = btn.querySelector('.tube-move');
  const glass = btn.querySelector('.glass');
  const r = move.getBoundingClientRect();
  const left = r.left + glass.offsetLeft;
  const top = r.top + glass.offsetTop;
  return {
    left,
    top,
    w: glass.offsetWidth,
    h: glass.offsetHeight,
    cx: left + glass.offsetWidth / 2,
    bottom: top + glass.offsetHeight,
    // origin coordinates relative to .tube-move (for transform-origin)
    ox: glass.offsetLeft + glass.offsetWidth / 2,
    oy: glass.offsetTop,
  };
}

const segHeight = (btn) => parseFloat(getComputedStyle(btn).getPropertyValue('--seg-h')) || 32;

/**
 * Animate a pour of `count` units of `color` from one tube element to another.
 * The DOM must show the *before* state; caller re-renders the after state afterwards.
 */
export async function animatePour({ fromEl, toEl, toUnitsBefore, color, count, fxLayer, speed = 1 }) {
  if (reducedMotion()) return;
  const src = glassGeom(fromEl);
  const dst = glassGeom(toEl);
  const segH = segHeight(fromEl);
  const dir = dst.cx >= src.cx ? 1 : -1;
  const angle = dir * 72;
  const rad = (Math.abs(angle) * Math.PI) / 180;

  // Rotating about the mouth center puts the pouring lip at (w/2·cos, w/2·sin) from it.
  const lipDx = dir * (src.w / 2) * Math.cos(rad);
  const lipDy = (src.w / 2) * Math.sin(rad);
  const lipX = dst.cx;
  const lipY = dst.top - Math.max(8, segH * 0.3);
  const dx = lipX - lipDx - src.cx;
  const dy = lipY - lipDy - src.top;

  const move = fromEl.querySelector('.tube-move');
  move.style.transformOrigin = `${src.ox}px ${src.oy}px`;
  fromEl.classList.add('pouring');

  const t = (ms) => ms / speed;
  const tilted = `translate(${dx}px, ${dy}px) rotate(${angle}deg)`;

  // 1. Fly over and tilt.
  await move.animate(
    [
      { transform: 'none' },
      { transform: `translate(${dx * 0.6}px, ${dy * 0.85 - segH}px) rotate(${angle * 0.35}deg)`, offset: 0.55 },
      { transform: tilted },
    ],
    { duration: t(300), easing: 'ease-in-out', fill: 'forwards' },
  ).finished;

  // 2. Stream + level changes.
  const pourMs = t(200 + 110 * count);
  const surfaceY = dst.bottom - 3 - toUnitsBefore.length * segH;
  const stream = document.createElement('div');
  stream.className = 'stream';
  stream.style.setProperty('--c', colorOf(color));
  stream.style.left = `${lipX - 3}px`;
  stream.style.top = `${lipY}px`;
  stream.style.height = `${Math.max(0, surfaceY - lipY)}px`;
  fxLayer.append(stream);
  stream.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
    duration: t(90),
    easing: 'ease-in',
    fill: 'forwards',
  });

  const srcSegs = [...fromEl.querySelectorAll('.seg')].slice(-count);
  const anims = srcSegs.map((s) =>
    s.animate([{ height: `${segH}px` }, { height: '0px' }], { duration: pourMs, easing: 'linear', fill: 'forwards' }),
  );
  const liquid = toEl.querySelector('.liquid');
  for (let i = 0; i < count; i++) {
    const seg = makeSeg(color);
    liquid.append(seg);
    anims.push(
      seg.animate([{ height: '0px' }, { height: `${segH}px` }], {
        duration: pourMs,
        delay: t(60),
        easing: 'linear',
        fill: 'forwards',
      }),
    );
  }
  await Promise.all(anims.map((a) => a.finished));

  // Stream detaches from the lip and falls in.
  stream.style.transformOrigin = 'bottom';
  stream
    .animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: t(110), easing: 'ease-in', fill: 'forwards' })
    .finished.then(() => stream.remove());

  // 3. Return home.
  await move.animate([{ transform: tilted }, { transform: 'none' }], {
    duration: t(260),
    easing: 'ease-in-out',
    fill: 'forwards',
  }).finished;
  move.getAnimations().forEach((a) => a.cancel());
  fromEl.classList.remove('pouring');
}

export function shake(btn) {
  if (reducedMotion()) return;
  btn.querySelector('.tube-move').animate(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-6px)' },
      { transform: 'translateX(5px)' },
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(0)' },
    ],
    { duration: 280, easing: 'ease-out' },
  );
}

/** Sparkle burst above a freshly completed tube. */
export function sparkle(btn, fxLayer, color) {
  if (reducedMotion()) return;
  const g = glassGeom(btn);
  const n = 10;
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div');
    p.className = 'spark';
    p.style.setProperty('--c', colorOf(color));
    p.style.left = `${g.cx}px`;
    p.style.top = `${g.top}px`;
    fxLayer.append(p);
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
    const d = 26 + Math.random() * 22;
    p.animate(
      [
        { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 10}px)) scale(0.2)`, opacity: 0 },
      ],
      { duration: 650, easing: 'cubic-bezier(.2,.7,.3,1)' },
    ).finished.then(() => p.remove());
  }
}

export function confetti(fxLayer) {
  if (reducedMotion()) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  for (let i = 0; i < 90; i++) {
    const p = document.createElement('div');
    p.className = 'confetti';
    p.style.setProperty('--c', PALETTE[i % PALETTE.length].color);
    const x = W / 2 + (Math.random() - 0.5) * 80;
    p.style.left = `${x}px`;
    p.style.top = `${H * 0.45}px`;
    fxLayer.append(p);
    const vx = (Math.random() - 0.5) * W * 0.9;
    const up = H * (0.25 + Math.random() * 0.3);
    const spin = (Math.random() - 0.5) * 1440;
    p.animate(
      [
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
        { transform: `translate(${vx * 0.6}px, ${-up}px) rotate(${spin * 0.5}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${vx}px, ${H * 0.6}px) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: 1600 + Math.random() * 900, easing: 'cubic-bezier(.15,.6,.4,1)' },
    ).finished.then(() => p.remove());
  }
}
