import { Game } from './core/Game.js';

const game = new Game({
  canvas: document.querySelector('#game-canvas'),
  uiRoot: document.querySelector('#ui-root'),
  loading: document.querySelector('#loading'),
});

game.init().catch((error) => {
  console.error(error);
  document.querySelector('#loading').hidden = true;
  const panel = document.querySelector('#error-panel');
  panel.hidden = false;
  panel.textContent += `The game could not start: ${error?.message ?? error}\n`;
});

// Handy for debugging and automated checks.
window.westUp = game;
