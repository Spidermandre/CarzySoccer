import { Stage } from './gfx/stage.js';
import { Game } from './game.js';
import { UI, $ } from './ui.js';
import { Input } from './input.js';
import { data, load } from './storage.js';
import { BALL_R } from './physics.js';
import * as audio from './audio.js';

load();
if (new URLSearchParams(location.search).get('modo') === 'untasto') Object.assign(data.opt, { mode: 'untasto', frozen: true, calmTime: true });

const ui = new UI();
let stage;
try { stage = new Stage($('tela')); } catch {
  const p = document.createElement('p'); p.className = 'avviso'; p.setAttribute('role', 'alert');
  p.textContent = 'Questo browser non mostra il 3D. Aggiornalo o provane un altro.';
  document.body.append(p); $('gioca').disabled = true;
  throw new Error('WebGL non disponibile');
}
const game = new Game(stage, ui);
let input;
ui.attach(game, { resize: () => stage.resize(), panels: () => input.panels(), turn: () => input.turn() });
input = new Input(game, stage, ui);
ui.show('home');

// ---------- Mirino disegnato sopra la scena ----------
const croce = $('m-croce'), anello = $('m-anello'), presa = $('m-presa'), livello = $('m-livello'), curve = [$('m-curva'), $('m-curva-f')];
const rings = croce.querySelectorAll('circle');
function overlay() {
  const aiming = game.phase === 'mira' || game.phase === 'carica';
  croce.style.display = aiming ? '' : 'none';
  const free = data.opt.mode === 'trascina';
  anello.style.display = game.phase === 'carica' || (aiming && !free) ? '' : 'none';
  presa.style.display = game.phase === 'mira' && free && ui.input === 'touch' ? '' : 'none';
  if (!aiming) return;
  const [x, y] = stage.project(game.aim[0], game.aim[1], 0), r = Math.max(16, (game.errorRadius ?? 0.2) * stage.pixelsPerMeter());
  croce.setAttribute('transform', `translate(${x} ${y})`); rings.forEach((c) => c.setAttribute('r', r));
  const [bx, by] = stage.project(game.cfg.ball[0], BALL_R, game.cfg.ball[1]);
  anello.setAttribute('transform', `translate(${bx} ${by})`); presa.setAttribute('transform', `translate(${bx} ${by})`);
  livello.setAttribute('stroke-dasharray', `${game.power * 100} 100`);
  const c = game.curl, d = c ? `M0 -84Q${-c * 16} -112 ${c * 52} -122m${-c * 15 - 3} -9l${c * 15 + 3} 9l${-c * 13 + 5} 12` : '';
  curve.forEach((p) => p.setAttribute('d', d));
}

// ---------- Ciclo principale ----------
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const ms = now - last; last = now;
  if (document.hidden) return;
  const dt = Math.min(0.05, ms / 1000);
  input.frame(dt);
  if (document.body.dataset.schermo === 'album' || game.paused) return;
  game.frame(dt);
  overlay();
  stage.render();
  if (game.playing) stage.measure(ms);
}
requestAnimationFrame(loop);

const resize = () => { stage.resize(); game.dirty = true; if (game.playing) input.turn && game.turn === 'para' && input.placeZones(); };
addEventListener('resize', resize);
new ResizeObserver(resize).observe($('campo'));
new ResizeObserver(resize).observe($('vetrina'));
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (game.playing) ui.pause(); audio.sleep(); } else if (!game.paused) audio.wake(); });
addEventListener('blur', () => { if (game.playing) ui.pause(); });
$('tela').addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (game.playing) ui.pause(); });

// Per i test automatici e per i curiosi
window.__gioco = { stato: () => game.state(), game, stage, input, data };
