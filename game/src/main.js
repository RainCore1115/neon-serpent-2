import { createState, update, startGame, turn } from './world.js';
import { draw, computeLayout } from './render.js';
import { attachInput } from './input.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');
const shotMode = shotParam === 'start' || shotParam === 'play' || shotParam === 'end' ? shotParam : null;

const seedRaw = params.get('seed');
const seedNum = seedRaw !== null && seedRaw !== '' ? Number(seedRaw) : NaN;
const seed = Number.isFinite(seedNum) ? seedNum >>> 0 : undefined;

const state = createState(seed);
if (shotMode) buildShot(state, shotMode);

let layout = computeLayout(1, 1);
let raf = 0;
let lastTs = 0;
let acc = 0;
const FIXED = 1 / 120;

function updateStatus() {
  if (!statusEl) return;
  if (state.phase === 'title') {
    statusEl.textContent = 'Neon Serpent. Press Enter or click to play.';
  } else if (state.phase === 'over') {
    statusEl.textContent = `Game over. Final score ${state.score}. Best ${Math.max(state.best, state.score)}. Wave reached ${state.wave}. Press R to play again.`;
  } else if (state.phase === 'paused') {
    statusEl.textContent = `Paused. Score ${state.score}, wave ${state.wave}, ${state.lives} lives.`;
  } else {
    statusEl.textContent = `Score ${state.score}. Wave ${state.wave}. ${state.lives} lives.`;
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layout = computeLayout(w, h);
  if (shotMode) {
    draw(ctx, state, layout);
  }
}

function renderOnce() {
  draw(ctx, state, layout);
}

function frame(ts) {
  raf = requestAnimationFrame(frame);
  if (!lastTs) lastTs = ts;
  let dt = (ts - lastTs) / 1000;
  lastTs = ts;
  if (dt > 0.25) dt = 0.25;

  acc += dt;
  let steps = 0;
  while (acc >= FIXED && steps < 8) {
    update(state, FIXED);
    acc -= FIXED;
    steps += 1;
  }
  if (steps >= 8) acc = 0;

  draw(ctx, state, layout);
}

function startLoop() {
  if (raf) return;
  lastTs = 0;
  acc = 0;
  raf = requestAnimationFrame(frame);
}

function stopLoop() {
  if (!raf) return;
  cancelAnimationFrame(raf);
  raf = 0;
}

attachInput(canvas, {
  onDir(dx, dy) {
    turn(state, dx, dy);
  },
  onConfirm() {
    if (state.phase === 'title') {
      startGame(state);
      updateStatus();
    } else if (state.phase === 'over') {
      startGame(state);
      updateStatus();
    } else if (state.phase === 'paused') {
      state.phase = 'play';
      updateStatus();
    }
  },
  onRestart() {
    startGame(state);
    updateStatus();
  },
  onPause() {
    if (state.phase === 'play') {
      state.phase = 'paused';
      updateStatus();
    } else if (state.phase === 'paused') {
      state.phase = 'play';
      updateStatus();
    }
  }
});

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);

document.addEventListener('visibilitychange', () => {
  if (shotMode) return;
  if (document.hidden) {
    stopLoop();
  } else {
    startLoop();
  }
});

resize();
updateStatus();

if (shotMode) {
  renderOnce();
} else {
  startLoop();
}
