// Keyboard + pointer input. Never throws, never scrolls the page.

const DIRS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  W: [0, -1],
  S: [0, 1],
  A: [-1, 0],
  D: [1, 0]
};

export function attachInput(canvas, handlers) {
  const onKeyDown = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key;

    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight' || key === ' ') {
      e.preventDefault();
    }

    const dir = DIRS[key];
    if (dir) {
      handlers.onDir(dir[0], dir[1]);
      return;
    }

    if (key === 'Enter' || key === ' ' || key === 'Spacebar') {
      e.preventDefault();
      handlers.onConfirm();
      return;
    }

    if (key === 'r' || key === 'R') {
      handlers.onRestart();
      return;
    }

    if (key === 'p' || key === 'P' || key === 'Escape') {
      handlers.onPause();
    }
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    handlers.onConfirm();
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    canvas.removeEventListener('pointerdown', onPointerDown);
  };
}
