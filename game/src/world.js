// Pure game state + rules. No DOM, no canvas.

import {
  GRID_W,
  GRID_H,
  LIVES,
  BASE_STEP,
  MIN_STEP,
  STEP_DECAY,
  ORBS_PER_WAVE,
  SCORE_ORB,
  SCORE_BONUS,
  BONUS_INTERVAL,
  BONUS_LIFETIME,
  MAX_PARTICLES,
  COLORS
} from './config.js';
import { makeRng } from './random.js';

export function stepForWave(wave) {
  return Math.max(MIN_STEP, BASE_STEP - (wave - 1) * STEP_DECAY);
}

export function createState(seed) {
  const resolved =
    seed === undefined || seed === null || Number.isNaN(seed)
      ? (Math.random() * 4294967296) >>> 0
      : seed >>> 0;

  const state = {
    rng: makeRng(resolved),
    seed: resolved,
    phase: 'title',
    snake: [],
    dir: { x: 1, y: 0 },
    queue: [],
    grow: 0,
    food: { x: 0, y: 0 },
    bonus: null,
    particles: [],
    score: 0,
    best: 0,
    lives: LIVES,
    wave: 1,
    orbs: 0,
    moveTimer: 0,
    stepInterval: BASE_STEP,
    bonusTimer: BONUS_INTERVAL,
    flash: 0,
    shake: 0,
    deathPause: 0,
    time: 0
  };

  resetBoard(state);
  return state;
}

export function resetBoard(state) {
  const cx = Math.floor(GRID_W / 2);
  const cy = Math.floor(GRID_H / 2);

  state.snake = [];
  for (let i = 0; i < 4; i++) state.snake.push({ x: cx - i, y: cy });

  state.dir = { x: 1, y: 0 };
  state.queue = [];
  state.grow = 0;
  state.moveTimer = 0;
  state.bonus = null;
  state.bonusTimer = BONUS_INTERVAL;
  state.stepInterval = stepForWave(state.wave);
  spawnFood(state);
}

export function startGame(state) {
  state.score = 0;
  state.lives = LIVES;
  state.wave = 1;
  state.orbs = 0;
  state.particles.length = 0;
  state.flash = 0;
  state.shake = 0;
  state.deathPause = 0;
  state.phase = 'play';
  resetBoard(state);
}

export function turn(state, dx, dy) {
  if (state.phase !== 'play') return;
  const last = state.queue.length ? state.queue[state.queue.length - 1] : state.dir;
  if (last.x === dx && last.y === dy) return;
  if (last.x === -dx && last.y === -dy) return;
  if (state.queue.length < 2) state.queue.push({ x: dx, y: dy });
}

function occupied(state, x, y) {
  for (let i = 0; i < state.snake.length; i++) {
    if (state.snake[i].x === x && state.snake[i].y === y) return true;
  }
  if (state.food.x === x && state.food.y === y) return true;
  if (state.bonus && state.bonus.x === x && state.bonus.y === y) return true;
  return false;
}

function freeCells(state) {
  const cells = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      if (!occupied(state, x, y)) cells.push({ x, y });
    }
  }
  return cells;
}

function spawnFood(state) {
  const cells = freeCells(state);
  if (!cells.length) return;
  const c = cells[state.rng.int(cells.length)];
  state.food = { x: c.x, y: c.y };
}

function spawnBonus(state) {
  const cells = freeCells(state);
  if (!cells.length) return;
  const c = cells[state.rng.int(cells.length)];
  state.bonus = { x: c.x, y: c.y, life: BONUS_LIFETIME, max: BONUS_LIFETIME };
}

export function burst(state, x, y, color, count, spread = 3.4) {
  for (let i = 0; i < count; i++) {
    if (state.particles.length >= MAX_PARTICLES) break;
    const a = state.rng.next() * Math.PI * 2;
    const sp = 0.6 + state.rng.next() * spread;
    const life = 0.35 + state.rng.next() * 0.55;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life,
      max: life,
      color,
      size: 0.05 + state.rng.next() * 0.09
    });
  }
}

function updateParticles(state, dt) {
  const list = state.particles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) {
      list.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.4 * dt;
    p.vy = p.vy * (1 - 2.4 * dt) + 2.6 * dt;
  }
}

function die(state) {
  state.lives -= 1;
  state.flash = 1;
  state.shake = 1;

  const head = state.snake[0];
  if (head) burst(state, head.x + 0.5, head.y + 0.5, COLORS.food, 26, 4.2);
  for (let i = 1; i < state.snake.length; i += 2) {
    const seg = state.snake[i];
    burst(state, seg.x + 0.5, seg.y + 0.5, COLORS.snakeMid, 3, 2.4);
  }

  if (state.lives <= 0) {
    state.lives = 0;
    state.phase = 'over';
    if (state.score > state.best) state.best = state.score;
  } else {
    resetBoard(state);
    state.deathPause = 0.4;
  }
}

function eatOrb(state) {
  state.score += SCORE_ORB * state.wave;
  state.grow += 2;
  state.orbs += 1;
  burst(state, state.food.x + 0.5, state.food.y + 0.5, COLORS.food, 20, 3.8);
  if (state.orbs % ORBS_PER_WAVE === 0) {
    state.wave += 1;
    state.stepInterval = stepForWave(state.wave);
  }
  spawnFood(state);
}

function eatBonus(state) {
  state.score += SCORE_BONUS;
  state.grow += 1;
  burst(state, state.bonus.x + 0.5, state.bonus.y + 0.5, COLORS.bonus, 30, 4.6);
  state.bonus = null;
  state.bonusTimer = BONUS_INTERVAL;
}

function stepSnake(state) {
  if (state.queue.length) {
    const d = state.queue.shift();
    if (!(d.x === -state.dir.x && d.y === -state.dir.y)) state.dir = d;
  }

  const head = state.snake[0];
  const nx = head.x + state.dir.x;
  const ny = head.y + state.dir.y;

  if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) {
    die(state);
    return;
  }

  for (let i = 0; i < state.snake.length - 1; i++) {
    if (state.snake[i].x === nx && state.snake[i].y === ny) {
      die(state);
      return;
    }
  }

  state.snake.unshift({ x: nx, y: ny });

  let ate = false;
  if (state.food.x === nx && state.food.y === ny) {
    eatOrb(state);
    ate = true;
  } else if (state.bonus && state.bonus.x === nx && state.bonus.y === ny) {
    eatBonus(state);
    ate = true;
  }

  if (!ate) {
    if (state.grow > 0) state.grow -= 1;
    else state.snake.pop();
  }
}

export function update(state, dt) {
  state.time += dt;
  updateParticles(state, dt);

  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.1);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3.2);

  if (state.phase !== 'play') return;
  if (state.deathPause > 0) {
    state.deathPause -= dt;
    return;
  }

  if (state.bonus) {
    state.bonus.life -= dt;
    if (state.bonus.life <= 0) {
      burst(state, state.bonus.x + 0.5, state.bonus.y + 0.5, COLORS.bonus, 10, 2.2);
      state.bonus = null;
      state.bonusTimer = BONUS_INTERVAL;
    }
  } else {
    state.bonusTimer -= dt;
    if (state.bonusTimer <= 0) spawnBonus(state);
  }

  state.moveTimer += dt;
  let guard = 0;
  while (state.moveTimer >= state.stepInterval && guard < 4) {
    state.moveTimer -= state.stepInterval;
    stepSnake(state);
    guard += 1;
    if (state.phase !== 'play' || state.deathPause > 0) break;
  }
}
