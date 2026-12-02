// Deterministic screenshot scenes for ?shot=start|play|end&seed=N

import { stepForWave } from './world.js';
import { GRID_W, GRID_H, LIVES, COLORS } from './config.js';

function pathCells(waypoints) {
  const cells = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const [ax, ay] = waypoints[i];
    const [bx, by] = waypoints[i + 1];
    const dx = Math.sign(bx - ax);
    const dy = Math.sign(by - ay);
    let x = ax;
    let y = ay;
    cells.push({ x, y });
    let guard = 0;
    while ((x !== bx || y !== by) && guard++ < 200) {
      x += dx;
      y += dy;
      cells.push({ x, y });
    }
  }
  return cells;
}

const WIND = [
  [5, 16],
  [17, 16],
  [17, 13],
  [7, 13],
  [7, 10],
  [21, 10],
  [21, 7],
  [13, 7]
];

function setSnake(state, cells) {
  const list = cells.slice().reverse();
  state.snake = list;
  const h = list[0];
  const n = list[1] || { x: h.x - 1, y: h.y };
  const dx = Math.sign(h.x - n.x);
  const dy = Math.sign(h.y - n.y);
  state.dir = dx === 0 && dy === 0 ? { x: 1, y: 0 } : { x: dx, y: dy };
}

function sprinkle(state, x, y, color, count, spread) {
  for (let i = 0; i < count; i++) {
    const a = state.rng.next() * Math.PI * 2;
    const sp = 0.5 + state.rng.next() * spread;
    const life = 0.45 + state.rng.next() * 0.5;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life,
      max: life,
      color,
      size: 0.05 + state.rng.next() * 0.08
    });
  }
}

export function buildShot(state, mode) {
  state.particles.length = 0;
  state.flash = 0;
  state.shake = 0;
  state.deathPause = 0;

  if (mode === 'start') {
    state.phase = 'title';
    state.time = 0.85;
    state.best = 1240;
    state.score = 0;
    state.wave = 1;
    state.lives = LIVES;
    return state;
  }

  if (mode === 'end') {
    const cells = pathCells(WIND).slice(-17);
    setSnake(state, cells);
    state.phase = 'over';
    state.time = 2.35;
    state.score = 780;
    state.best = 1240;
    state.wave = 7;
    state.lives = 0;
    state.orbs = 33;
    state.stepInterval = stepForWave(7);
    state.food = { x: 9, y: 9 };
    state.bonus = null;
    const head = state.snake[0];
    sprinkle(state, head.x + 0.5, head.y + 0.5, COLORS.food, 22, 4);
    sprinkle(state, head.x + 0.5, head.y + 0.5, COLORS.snakeMid, 14, 3);
    return state;
  }

  // 'play'
  const cells = pathCells(WIND).slice(-31);
  setSnake(state, cells);
  state.phase = 'play';
  state.time = 1.9;
  state.score = 340;
  state.best = 1240;
  state.wave = 4;
  state.lives = 2;
  state.orbs = 17;
  state.stepInterval = stepForWave(4);
  state.food = { x: 11, y: 8 };
  state.bonus = { x: 24, y: 12, life: 4.2, max: 6 };
  state.bonusTimer = 7.4;

  const head = state.snake[0];
  sprinkle(state, head.x + 0.5, head.y + 0.5, COLORS.snakeMid, 10, 2.6);
  sprinkle(state, 11.5, 8.5, COLORS.food, 8, 2.2);
  sprinkle(state, 24.5, 12.5, COLORS.bonus, 8, 2.2);

  // keep everything inside the board
  for (const p of state.particles) {
    p.x = Math.max(0.2, Math.min(GRID_W - 0.2, p.x));
    p.y = Math.max(0.2, Math.min(GRID_H - 0.2, p.y));
  }

  return state;
}
