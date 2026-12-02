// Global tuning constants for NEON SERPENT.

export const GRID_W = 28;
export const GRID_H = 21;

export const LIVES = 3;

// Seconds per cell at wave 1, and how fast it tightens per wave.
export const BASE_STEP = 0.155;
export const MIN_STEP = 0.062;
export const STEP_DECAY = 0.011;

export const ORBS_PER_WAVE = 5;

export const SCORE_ORB = 10;
export const SCORE_BONUS = 50;

export const BONUS_INTERVAL = 12;
export const BONUS_LIFETIME = 6;

export const MAX_PARTICLES = 420;

export const COLORS = {
  bg: '#05070d',
  bgDeep: '#02040a',
  grid: 'rgba(70,255,205,0.055)',
  gridMajor: 'rgba(70,255,205,0.10)',
  border: 'rgba(90,255,220,0.42)',
  snakeHead: '#d8fff2',
  snakeMid: '#3dffb6',
  snakeTail: '#0a6b52',
  snakeGlow: 'rgba(60,255,190,0.9)',
  food: '#ff2fd0',
  foodGlow: 'rgba(255,47,208,0.9)',
  bonus: '#ffd24a',
  bonusGlow: 'rgba(255,210,74,0.9)',
  hud: '#9dffe4',
  hudDim: 'rgba(157,255,228,0.42)',
  text: '#eafff8',
  danger: '#ff3b6b',
  cyan: '#5ff0ff'
};
