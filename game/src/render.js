// All canvas drawing: board, snake, orbs, particles, HUD and screens.

import { GRID_W, GRID_H, COLORS, LIVES } from './config.js';

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(
    A[1] + (B[1] - A[1]) * k
  )},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
}

function hexA(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function computeLayout(w, h) {
  const hudH = Math.max(58, Math.min(104, h * 0.115));
  const pad = Math.max(10, Math.min(w, h) * 0.028);
  const availW = Math.max(40, w - pad * 2);
  const availH = Math.max(40, h - hudH - pad * 2);
  const cell = Math.max(4, Math.min(availW / GRID_W, availH / GRID_H));
  const bw = cell * GRID_W;
  const bh = cell * GRID_H;
  return {
    w,
    h,
    cell,
    hudH,
    ox: (w - bw) / 2,
    oy: hudH + (availH - bh) / 2,
    bw,
    bh
  };
}

function drawBackground(ctx, s, L) {
  const { w, h } = L;
  ctx.fillStyle = COLORS.bgDeep;
  ctx.fillRect(0, 0, w, h);

  const g = ctx.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.42, Math.max(w, h) * 0.78);
  g.addColorStop(0, 'rgba(10,60,54,0.55)');
  g.addColorStop(0.55, 'rgba(6,20,26,0.35)');
  g.addColorStop(1, 'rgba(2,4,10,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // faint full-screen grid
  const step = Math.max(28, Math.min(w, h) * 0.055);
  ctx.strokeStyle = 'rgba(70,255,205,0.028)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = 0; y <= h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // vignette
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.78);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function drawBoard(ctx, s, L) {
  const { cell, ox, oy, bw, bh } = L;

  const g = ctx.createRadialGradient(ox + bw / 2, oy + bh / 2, 0, ox + bw / 2, oy + bh / 2, Math.max(bw, bh) * 0.72);
  g.addColorStop(0, 'rgba(20,255,190,0.06)');
  g.addColorStop(1, 'rgba(5,7,13,0)');
  ctx.fillStyle = g;
  ctx.fillRect(ox, oy, bw, bh);

  ctx.lineWidth = Math.max(1, cell * 0.028);
  ctx.strokeStyle = COLORS.grid;
  ctx.beginPath();
  for (let x = 0; x <= GRID_W; x++) {
    const px = ox + x * cell;
    ctx.moveTo(px, oy);
    ctx.lineTo(px, oy + bh);
  }
  for (let y = 0; y <= GRID_H; y++) {
    const py = oy + y * cell;
    ctx.moveTo(ox, py);
    ctx.lineTo(ox + bw, py);
  }
  ctx.stroke();

  // major lines every 4 cells
  ctx.strokeStyle = COLORS.gridMajor;
  ctx.beginPath();
  for (let x = 0; x <= GRID_W; x += 4) {
    const px = ox + x * cell;
    ctx.moveTo(px, oy);
    ctx.lineTo(px, oy + bh);
  }
  for (let y = 0; y <= GRID_H; y += 4) {
    const py = oy + y * cell;
    ctx.moveTo(ox, py);
    ctx.lineTo(ox + bw, py);
  }
  ctx.stroke();

  ctx.save();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = Math.max(1.5, cell * 0.055);
  ctx.shadowColor = COLORS.border;
  ctx.shadowBlur = cell * 1.1;
  ctx.strokeRect(ox, oy, bw, bh);
  ctx.restore();
}

function drawParticles(ctx, s, L) {
  if (!s.particles.length) return;
  const { cell, ox, oy } = L;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < s.particles.length; i++) {
    const p = s.particles[i];
    const a = Math.max(0, Math.min(1, p.life / p.max));
    ctx.globalAlpha = a * 0.95;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(ox + p.x * cell, oy + p.y * cell, p.size * cell * (0.45 + a * 1.1), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawOrb(ctx, cx, cy, cell, color, pulse, coreScale) {
  const r = cell * (0.29 + 0.045 * Math.sin(pulse)) * coreScale;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 1.75);
  halo.addColorStop(0, hexA(color, 0.75));
  halo.addColorStop(0.32, hexA(color, 0.3));
  halo.addColorStop(1, hexA(color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * 1.75, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = cell * 1.3;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.26, cy - r * 0.28, r * 0.36, 0, TAU);
  ctx.fill();
}

function drawFood(ctx, s, L) {
  const { cell, ox, oy } = L;
  drawOrb(ctx, ox + (s.food.x + 0.5) * cell, oy + (s.food.y + 0.5) * cell, cell, COLORS.food, s.time * 4.2, 1);
}

function drawBonus(ctx, s, L) {
  const b = s.bonus;
  if (!b) return;
  const { cell, ox, oy } = L;
  const cx = ox + (b.x + 0.5) * cell;
  const cy = oy + (b.y + 0.5) * cell;
  const fade = Math.min(1, b.life / 1.1);
  ctx.save();
  ctx.globalAlpha = fade;
  drawOrb(ctx, cx, cy, cell, COLORS.bonus, s.time * 6.5, 1.05);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(s.time * 2.2);
  ctx.strokeStyle = hexA(COLORS.bonus, 0.85);
  ctx.lineWidth = Math.max(1.4, cell * 0.07);
  ctx.shadowColor = COLORS.bonus;
  ctx.shadowBlur = cell * 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.52, 0, TAU * 0.72);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, cell * 0.52, TAU * 0.5, TAU * 0.5 + TAU * 0.72);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawSnake(ctx, s, L) {
  const { cell, ox, oy } = L;
  const n = s.snake.length;
  if (!n) return;

  ctx.save();
  ctx.shadowColor = COLORS.snakeGlow;
  for (let i = n - 1; i >= 0; i--) {
    const seg = s.snake[i];
    const t = n === 1 ? 0 : i / (n - 1);
    const col = t < 0.5 ? mix(COLORS.snakeHead, COLORS.snakeMid, t * 2) : mix(COLORS.snakeMid, COLORS.snakeTail, (t - 0.5) * 2);
    const pad = cell * (0.085 + t * 0.075);
    const w = cell - pad * 2;
    ctx.fillStyle = col;
    ctx.shadowBlur = cell * (1.05 - t * 0.7);
    roundRect(ctx, ox + seg.x * cell + pad, oy + seg.y * cell + pad, w, w, w * 0.34);
    ctx.fill();
  }
  ctx.restore();

  const head = s.snake[0];
  const hx = ox + (head.x + 0.5) * cell;
  const hy = oy + (head.y + 0.5) * cell;

  const halo = ctx.createRadialGradient(hx, hy, 0, hx, hy, cell * 2.1);
  halo.addColorStop(0, 'rgba(190,255,240,0.5)');
  halo.addColorStop(0.45, 'rgba(90,255,205,0.18)');
  halo.addColorStop(1, 'rgba(90,255,205,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(hx, hy, cell * 2.1, 0, TAU);
  ctx.fill();

  const px = -s.dir.y;
  const py = s.dir.x;
  ctx.fillStyle = '#04140f';
  for (const sgn of [-1, 1]) {
    const ex = hx + s.dir.x * cell * 0.17 + px * cell * 0.19 * sgn;
    const ey = hy + s.dir.y * cell * 0.17 + py * cell * 0.19 * sgn;
    ctx.beginPath();
    ctx.arc(ex, ey, cell * 0.105, 0, TAU);
    ctx.fill();
  }
}

function drawHud(ctx, s, L) {
  const { w, hudH } = L;
  const pad = Math.max(16, w * 0.035);
  const label = Math.max(9, Math.min(13, hudH * 0.17));
  const value = Math.max(18, Math.min(38, hudH * 0.42));

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${label}px ${MONO}`;
  ctx.fillStyle = COLORS.hudDim;

  ctx.textAlign = 'left';
  ctx.fillText('WAVE', pad, hudH * 0.3);
  ctx.textAlign = 'center';
  ctx.fillText('SCORE', w / 2, hudH * 0.3);
  ctx.textAlign = 'right';
  ctx.fillText('LIVES', w - pad, hudH * 0.3);

  ctx.font = `800 ${value}px ${MONO}`;
  ctx.shadowColor = COLORS.hud;
  ctx.shadowBlur = 16;

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.hud;
  ctx.fillText(String(s.wave), pad, hudH * 0.74);

  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 22;
  ctx.fillText(String(s.score), w / 2, hudH * 0.74);
  ctx.restore();

  // lives icons
  const size = Math.max(12, Math.min(21, hudH * 0.27));
  const gap = size * 0.52;
  const total = LIVES * size + (LIVES - 1) * gap;
  let x = w - pad - total;
  const y = hudH * 0.74 - size / 2;
  for (let i = 0; i < LIVES; i++) {
    const alive = i < s.lives;
    ctx.save();
    ctx.fillStyle = alive ? COLORS.snakeHead : 'rgba(120,255,220,0.13)';
    if (alive) {
      ctx.shadowColor = COLORS.snakeGlow;
      ctx.shadowBlur = 13;
    }
    roundRect(ctx, x, y, size, size, size * 0.34);
    ctx.fill();
    ctx.restore();
    if (alive) {
      ctx.fillStyle = '#04140f';
      ctx.beginPath();
      ctx.arc(x + size * 0.33, y + size * 0.5, size * 0.085, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + size * 0.67, y + size * 0.5, size * 0.085, 0, TAU);
      ctx.fill();
    }
    x += size + gap;
  }
}

function overlay(ctx, L, inner, outer) {
  const { w, h } = L;
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.72);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawTitle(ctx, s, L) {
  const { w, h } = L;
  overlay(ctx, L, 'rgba(3,12,16,0.74)', 'rgba(2,4,9,0.95)');

  const cx = w / 2;
  const big = Math.min(w * 0.135, h * 0.155, 108);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `900 ${big}px ${MONO}`;
  ctx.shadowBlur = big * 0.6;
  ctx.shadowColor = COLORS.cyan;
  ctx.fillStyle = COLORS.snakeHead;
  ctx.fillText('NEON', cx, h * 0.33);

  ctx.shadowColor = COLORS.food;
  ctx.fillStyle = '#ff9ae8';
  ctx.fillText('SERPENT', cx, h * 0.33 + big * 1.03);

  ctx.shadowBlur = 12;
  ctx.shadowColor = COLORS.hud;
  ctx.font = `600 ${Math.max(11, big * 0.19)}px ${MONO}`;
  ctx.fillStyle = COLORS.hudDim;
  ctx.fillText('S U R V I V E   T H E   W A V E S', cx, h * 0.33 + big * 1.72);

  const blink = 0.55 + 0.45 * Math.sin(s.time * 4.4);
  ctx.globalAlpha = blink;
  ctx.shadowColor = COLORS.snakeGlow;
  ctx.shadowBlur = 20;
  ctx.fillStyle = COLORS.text;
  ctx.font = `800 ${Math.max(13, big * 0.24)}px ${MONO}`;
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY', cx, h * 0.72);
  ctx.globalAlpha = 1;

  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `500 ${Math.max(10, big * 0.16)}px ${MONO}`;
  ctx.fillText('ARROWS / WASD TO MOVE   ·   P TO PAUSE', cx, h * 0.79);

  if (s.best > 0) {
    ctx.fillStyle = COLORS.bonus;
    ctx.shadowColor = COLORS.bonus;
    ctx.shadowBlur = 14;
    ctx.font = `700 ${Math.max(11, big * 0.18)}px ${MONO}`;
    ctx.fillText(`BEST  ${s.best}`, cx, h * 0.87);
  }
  ctx.restore();
}

function drawOver(ctx, s, L) {
  const { w, h } = L;
  overlay(ctx, L, 'rgba(24,2,14,0.78)', 'rgba(3,3,9,0.96)');

  const cx = w / 2;
  const big = Math.min(w * 0.115, h * 0.135, 92);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = `900 ${big}px ${MONO}`;
  ctx.shadowColor = COLORS.danger;
  ctx.shadowBlur = big * 0.7;
  ctx.fillStyle = '#ff7ba0';
  ctx.fillText('GAME OVER', cx, h * 0.3);

  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 22;
  ctx.fillStyle = COLORS.text;
  ctx.font = `800 ${big * 0.62}px ${MONO}`;
  ctx.fillText(String(s.score), cx, h * 0.47);

  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `600 ${Math.max(10, big * 0.2)}px ${MONO}`;
  ctx.fillText('FINAL SCORE', cx, h * 0.4);

  ctx.fillStyle = COLORS.bonus;
  ctx.shadowColor = COLORS.bonus;
  ctx.shadowBlur = 14;
  ctx.font = `700 ${Math.max(12, big * 0.26)}px ${MONO}`;
  ctx.fillText(`BEST  ${Math.max(s.best, s.score)}`, cx, h * 0.58);

  ctx.fillStyle = COLORS.hud;
  ctx.shadowColor = COLORS.hud;
  ctx.font = `700 ${Math.max(11, big * 0.24)}px ${MONO}`;
  ctx.fillText(`WAVE REACHED  ${s.wave}`, cx, h * 0.66);

  const blink = 0.55 + 0.45 * Math.sin(s.time * 4.4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.text;
  ctx.shadowColor = COLORS.snakeGlow;
  ctx.shadowBlur = 18;
  ctx.font = `800 ${Math.max(12, big * 0.26)}px ${MONO}`;
  ctx.fillText('PRESS R TO PLAY AGAIN', cx, h * 0.78);
  ctx.restore();
}

function drawPaused(ctx, s, L) {
  const { w, h } = L;
  overlay(ctx, L, 'rgba(3,10,14,0.6)', 'rgba(2,4,9,0.85)');
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.min(w * 0.1, 72)}px ${MONO}`;
  ctx.fillStyle = COLORS.text;
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 26;
  ctx.fillText('PAUSED', w / 2, h * 0.46);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = `600 ${Math.max(11, Math.min(w * 0.024, 18))}px ${MONO}`;
  ctx.fillText('PRESS P TO RESUME', w / 2, h * 0.56);
  ctx.restore();
}

function drawFlash(ctx, s, L) {
  const { w, h } = L;
  const a = s.flash * 0.55;
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, `rgba(180,255,235,${a * 0.5})`);
  g.addColorStop(0.6, `rgba(255,60,140,${a * 0.35})`);
  g.addColorStop(1, `rgba(255,60,140,0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function draw(ctx, s, L) {
  drawBackground(ctx, s, L);

  ctx.save();
  const sh = s.shake * L.cell * 0.55;
  if (sh > 0.15) ctx.translate(Math.sin(s.time * 97) * sh, Math.cos(s.time * 83) * sh);
  drawBoard(ctx, s, L);
  drawParticles(ctx, s, L);
  drawFood(ctx, s, L);
  drawBonus(ctx, s, L);
  if (s.snake.length) drawSnake(ctx, s, L);
  ctx.restore();

  drawHud(ctx, s, L);

  if (s.phase === 'title') drawTitle(ctx, s, L);
  else if (s.phase === 'over') drawOver(ctx, s, L);
  else if (s.phase === 'paused') drawPaused(ctx, s, L);

  if (s.flash > 0) drawFlash(ctx, s, L);
}
