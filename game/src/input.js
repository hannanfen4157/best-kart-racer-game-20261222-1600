// Keyboard + mouse input. Keys are tracked as a set; the game polls a
// controls snapshot each fixed step. Mouse clicks on the item slot (or
// anywhere during the race) use the held item, and the results button
// restarts — handled via the onAction callback.
import { VIEW_H, VIEW_W } from './config.js';

export function createInput(canvas, onAction) {
  const keys = new Set();
  const state = { useItemQueued: false };

  const down = (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ') state.useItemQueued = true;
    if (k === 'r') onAction('restart');
    if (k === 'p') onAction('pause');
    if (k === 'm') onAction('mute');
    if (k === 'enter') onAction('confirm');
  };
  const up = (e) => keys.delete(e.key.toLowerCase());
  const blur = () => keys.clear();

  const click = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
    const y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    onAction('click', { x, y });
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('pointerdown', click);

  return {
    snapshot() {
      const has = (...names) => names.some((n) => keys.has(n));
      const controls = {
        steer: (has('a', 'arrowleft') ? -1 : 0) + (has('d', 'arrowright') ? 1 : 0),
        throttle: has('w', 'arrowup') ? 1 : 0,
        brake: has('s', 'arrowdown') ? 1 : 0,
        useItem: state.useItemQueued,
      };
      state.useItemQueued = false;
      return controls;
    },
    queueUseItem() {
      state.useItemQueued = true;
    },
  };
}
