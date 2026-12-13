// Emberfall Tactics — mouse and keyboard translation. Raw DOM events go
// in, plain intents come out through the handler object main.js supplies:
// onTileClick, onTileHover, onButton, onKey. Coordinates are converted
// from CSS pixels to the fixed 1280x720 logical space here, once.

import { VIEW } from './config.js';
import { tileAtPixel } from './render.js';

export function attachInput(canvas, handlers) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      px: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      py: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  function buttonAt(px, py) {
    const buttons = handlers.buttons();
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b;
    }
    return null;
  }

  canvas.addEventListener('pointermove', (event) => {
    const { px, py } = toLogical(event);
    const button = buttonAt(px, py);
    canvas.style.cursor = button && button.enabled ? 'pointer' : 'default';
    handlers.onHover(tileAtPixel(px, py), button);
  });

  canvas.addEventListener('pointerdown', (event) => {
    handlers.onGesture();
    const { px, py } = toLogical(event);
    const button = buttonAt(px, py);
    if (button) {
      if (button.enabled) handlers.onButton(button.id);
      return;
    }
    const tile = tileAtPixel(px, py);
    if (tile) handlers.onTileClick(tile);
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['tab', ' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
    }
    handlers.onGesture();
    handlers.onKey(key);
  });
}

export const CURSOR_KEYS = {
  arrowup: [0, -1], w: [0, -1],
  arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0],
  arrowright: [1, 0], d: [1, 0],
};
