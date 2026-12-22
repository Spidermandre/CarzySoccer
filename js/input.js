// Mouse, dita, tastiera, pulsanti e modalità a un solo tasto.
import { clamp, AIM_LIMIT, BALL_R } from './physics.js';
import { data } from './storage.js';
import { $, el } from './ui.js';
import * as audio from './audio.js';

const KEYS = { ArrowLeft: 'sx', KeyA: 'sx', ArrowRight: 'dx', KeyD: 'dx', ArrowUp: 'su', KeyW: 'su', ArrowDown: 'giu', KeyS: 'giu' };
const shortSide = () => Math.min(innerWidth, innerHeight);

export class Input {
  constructor(game, stage, ui) {
    this.game = game; this.stage = stage; this.ui = ui;
    this.held = {}; this.drag = null; this.fine = false;
    const c = $('campo');
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    c.addEventListener('pointerup', (e) => this.up(e));
    c.addEventListener('pointercancel', () => this.drop());
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this.key(e));
    addEventListener('keyup', (e) => this.keyUp(e));
    addEventListener('blur', () => { this.drop(); this.held = {}; });
    // il primo gesto accende l'audio
    for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => { if (!game.paused) audio.wake(); }, { capture: true });
    addEventListener('click', (e) => { if (e.target.closest?.('button')) audio.play('tocco'); }, { capture: true });
    addEventListener('pointerdown', (e) => this.switchPress(e), { capture: true });
    addEventListener('click', (e) => { if (data.opt.mode === 'untasto' && e.isTrusted) { e.preventDefault(); e.stopPropagation(); } }, { capture: true });
    addEventListener('keydown', (e) => { if (data.opt.mode === 'untasto' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) this.press(); } }, { capture: true });
    addEventListener('keyup', (e) => { if (data.opt.mode === 'untasto' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); e.stopPropagation(); } }, { capture: true });
    this.buildSliders(); this.buildZones();
  }

  kind(k) { if (this.ui.input !== k) { this.ui.input = k; this.tip(); } }
  tip() { if (this.game.phase === 'mira' || this.game.phase === 'carica') this.ui.hint(this.ui.tip(this.game)); }
  get free() { return data.opt.mode === 'trascina'; }

  // ---------- Puntatore ----------
  pos(e) { const r = $('campo').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  down(e) {
    if (data.opt.mode === 'untasto' || e.target.closest('.zone button')) return;
    const g = this.game;
    if (this.free) $('campo').focus({ preventScroll: true });
    this.kind(e.pointerType === 'mouse' ? 'mouse' : 'touch');
    if (g.phase === 'esito') { g.skip(); return; }
    if (this.drag) return;
    const [x, y] = this.pos(e);
    if (e.pointerType === 'mouse' && e.button === 2) { g.cancelCharge(); return; }
    if (g.phase !== 'mira') return;
    const mouse = e.pointerType === 'mouse';
    try { $('campo').setPointerCapture(e.pointerId); } catch { /* puntatore già rilasciato */ }
    if (!this.free) { this.jump(x, y); return; }
    if (mouse) this.jump(x, y);
    const b = this.stage.project(g.cfg.ball[0], BALL_R, g.cfg.ball[1]);
    if (mouse || Math.hypot(x - b[0], y - b[1]) <= 64) {
      if (g.startCharge()) { this.drag = { id: e.pointerId, charge: true, x, y }; this.tip(); }
    } else this.drag = { id: e.pointerId, x, y, aim: [...g.aim], moved: false, t: performance.now() };
  }

  jump(x, y) {
    const p = this.stage.toGoalPlane(x, y);
    this.game.setAim(p[0], p[1]);
  }

  move(e) {
    const g = this.game, [x, y] = this.pos(e), d = this.drag;
    if (!this.free) return;
    if (!d) { if (e.pointerType === 'mouse' && g.phase === 'mira') { this.kind('mouse'); this.jump(x, y); this.tip(); } return; }
    if (d.id !== e.pointerId) return;
    if (d.charge) {
      g.setCurl((x - d.x) / clamp(0.22 * shortSide(), 70, 140));
      g.setCancel(y - d.y > 0.14 * shortSide());
      return;
    }
    if (Math.hypot(x - d.x, y - d.y) > 6) d.moved = true;
    if (!d.moved) return;
    const k = 1.25 / this.stage.pixelsPerMeter();
    g.setAim(d.aim[0] + (x - d.x) * k, d.aim[1] - (y - d.y) * k);
    this.tip();
  }

  up(e) {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (d.charge) { this.game.release(); return; }
    if (!d.moved) { const [, h] = this.stage.toGoalPlane(d.x, d.y); if (h > -0.6) { this.jump(d.x, d.y); this.tip(); } }
  }
  drop() { this.drag = null; this.keyCharge = false; this.game.cancelCharge(); }

  // ---------- Tastiera ----------
  inField() { const a = document.activeElement; return this.game.playing && !this.game.paused && !document.querySelector('dialog[open]') && (a === $('campo') || a === document.body); }

  key(e) {
    const g = this.game;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && g.playing && !document.querySelector('dialog[open]')) { e.preventDefault(); if (g.phase === 'carica') { this.drop(); this.held = {}; } else this.ui.pause(); return; }
    if (g.turn === 'para' && g.playing && KEYS[e.code] && !document.querySelector('dialog[open]') && !document.activeElement?.closest('.hud')) { e.preventDefault(); this.zoneMove(KEYS[e.code]); return; }
    if (!this.inField()) return;
    if (e.code === 'KeyP') { this.ui.pause(); return; }
    if (e.code === 'KeyM') { $('muto').click(); return; }
    this.fine = e.shiftKey;
    const fire = e.code === 'Space' || e.code === 'Enter';
    if (fire || KEYS[e.code]) e.preventDefault(); else return;
    if (e.repeat) return;
    if (g.phase === 'esito') { g.skip(); return; }
    if (!this.free) return;
    this.kind('tasti');
    if (fire) { if (g.startCharge()) { this.keyCharge = true; this.tip(); } return; }
    this.held[KEYS[e.code]] = performance.now();
    if (g.phase === 'mira') { const s = this.fine ? 0.05 : 0.15; this.nudge(KEYS[e.code], s); this.tip(); }
  }
  keyUp(e) {
    if (KEYS[e.code]) delete this.held[KEYS[e.code]];
    if (!e.shiftKey) this.fine = false;
    if ((e.code === 'Space' || e.code === 'Enter') && this.keyCharge) { this.keyCharge = false; this.game.release(); }
  }
  nudge(dir, s) {
    const a = this.game.aim;
    this.game.setAim(a[0] + (dir === 'dx' ? s : dir === 'sx' ? -s : 0), a[1] + (dir === 'su' ? s : dir === 'giu' ? -s : 0));
  }

  frame(dt) {
    const g = this.game;
    if (g.paused) return;
    const now = performance.now();
    if (g.phase === 'carica' && this.keyCharge) {
      const k = (this.held.dx ? 1 : 0) - (this.held.sx ? 1 : 0);
      if (k) { this.rawCurl = clamp((this.rawCurl ?? 0) + k * 2.5 * dt, -1, 1); g.setCurl(this.rawCurl); }
    } else this.rawCurl = 0;
    if (g.phase === 'mira') for (const [d, t] of Object.entries(this.held)) if (now - t > 180) this.nudge(d, (this.fine ? 0.6 : now - t > 530 ? 4.5 : 2.2) * dt);
    this.scan(dt);
  }

  // ---------- Pannello a pulsanti ----------
  buildSliders() {
    const g = this.game;
    const side = (v) => (Math.abs(v) < 0.05 ? 'al centro' : `${Math.abs(v).toFixed(1).replace('.', ',')} metri a ${v < 0 ? 'sinistra' : 'destra'}`);
    this.sliders = [
      ['direzione', 'Direzione', -4, 4, 0.1, 0.3, () => g.aim[0], (v) => g.setAim(v, g.aim[1]), (v) => side(v) + (Math.abs(v) > 3.66 * (g.cfg?.goalScale ?? 1) ? ', fuori dalla porta' : '')],
      ['altezza', 'Altezza', 0.2, AIM_LIMIT.yMax, 0.1, 0.3, () => g.aim[1], (v) => g.setAim(g.aim[0], v), (v) => `${v.toFixed(1).replace('.', ',')} metri${v > 2.44 * (g.cfg?.goalScale ?? 1) ? ', sopra la traversa' : ''}`],
      ['potenza', 'Potenza', 0, 100, 5, 5, () => g.power * 100, (v) => g.setPower(v / 100), (v) => `${Math.round(v)} per cento${v > 80 ? ', poco preciso' : ''}`],
      ['effetto', 'Effetto', -100, 100, 10, 20, () => g.curl * 100, (v) => g.setCurl(v / 100), (v) => (Math.round(v) ? `${Math.abs(Math.round(v))} per cento a ${v < 0 ? 'sinistra' : 'destra'}` : 'nessuno')],
    ].map(([id, label, min, max, step, jump, get, set, text]) => {
      const input = el('input', { type: 'range', id: `c-${id}`, min, max, step });
      const s = { input, get, text };
      const go = (v) => { if (g.phase !== 'mira') return; set(clamp(v, min, max)); this.syncSliders(); };
      input.addEventListener('input', () => go(+input.value));
      const btn = (sign, name) => el('button', { type: 'button', 'aria-label': `${name}: ${label.toLowerCase()}`, onclick: () => go(get() + sign * jump) }, sign < 0 ? '−' : '+');
      const names = { direzione: ['Più a sinistra', 'Più a destra'], altezza: ['Più basso', 'Più alto'], potenza: ['Meno', 'Più'], effetto: ['Più a sinistra', 'Più a destra'] }[id];
      s.row = el('div', { class: 'comando' }, el('label', { htmlFor: input.id }, label), btn(-1, names[0]), input, btn(1, names[1]));
      return s;
    });
    const form = $('comandi');
    this.fire = el('button', { type: 'submit', class: 'b primario' }, 'Tira');
    form.append(...this.sliders.map((s) => s.row), this.fire);
    form.addEventListener('submit', (e) => { e.preventDefault(); if (g.phase === 'esito') g.skip(); else g.shoot(); });
  }
  syncSliders() { for (const s of this.sliders) { const v = s.get(); s.input.value = v; s.input.setAttribute('aria-valuetext', s.text(v)); } }

  panels() {
    const m = data.opt.mode, save = this.game.turn === 'para';
    $('comandi').hidden = m !== 'pulsanti' || save;
    $('untasto').hidden = m !== 'untasto';
    this.steps = null;
  }

  turn() { this.held = {}; this.drag = null; this.keyCharge = false; this.panels(); this.syncSliders(); this.placeZones(); this.steps = null; }

  // ---------- Zone di parata ----------
  buildZones() {
    // dal punto di vista del portiere la sinistra dello schermo è x positiva
    this.zones = [];
    for (const row of [1, 0]) for (const col of [1, 0, -1]) {
      const label = `${row ? 'Alto' : 'Basso'} ${col === 1 ? 'a sinistra' : col ? 'a destra' : 'al centro'}`;
      const b = el('button', { type: 'button', onclick: () => this.pick(b) }, label);
      b.zone = [col, row]; b.setAttribute('aria-pressed', 'false');
      this.zones.push(b);
    }
    $('zone').append(...this.zones);
  }
  pick(b) { this.game.choose(b.zone); this.zones.forEach((z) => z.setAttribute('aria-pressed', String(z === b))); }
  zoneMove(dir) {
    if (this.game.phase === 'esito') return;
    let i = this.zones.findIndex((z) => z.getAttribute('aria-pressed') === 'true');
    if (i < 0) i = 4; else i = { sx: i % 3 ? i - 1 : i, dx: i % 3 < 2 ? i + 1 : i, su: i > 2 ? i - 3 : i, giu: i < 3 ? i + 3 : i }[dir];
    if (i === 4 && dir !== 'giu' && this.zones.every((z) => z.getAttribute('aria-pressed') !== 'true')) i = { sx: 3, dx: 5, su: 1 }[dir];
    this.pick(this.zones[i]); this.zones[i].focus({ preventScroll: true });
  }
  placeZones() {
    const on = this.game.turn === 'para' && this.game.playing;
    $('zone').hidden = !on;
    if (!on) return;
    this.zones.forEach((z) => z.setAttribute('aria-pressed', 'false'));
    $('zone').classList.remove('via');
    const a = this.stage.project(3.66, 2.44, 0), b = this.stage.project(-3.66, 0, 0), s = $('zone').style;
    s.left = `${a[0]}px`; s.top = `${a[1]}px`; s.width = `${b[0] - a[0]}px`; s.height = `${b[1] - a[1]}px`;
    if (data.opt.mode === 'pulsanti') this.zones[4].focus({ preventScroll: true });
  }

  // ---------- Un tasto solo ----------
  switchPress(e) { if (data.opt.mode !== 'untasto') return; e.preventDefault(); e.stopPropagation(); this.press(); }

  gameItems() {
    const g = this.game;
    if (g.phase === 'esito') return { title: 'Tocca per continuare', items: [{ label: 'Continua', act: () => g.skip() }] };
    if (g.turn === 'para') return g.phase === 'attesa' ? { title: 'Dove ti tuffi?', items: this.zones.map((z) => ({ label: z.textContent, act: () => this.pick(z) })) } : null;
    if (g.phase !== 'mira') return null;
    this.steps ??= { n: 0 };
    const next = (f) => () => { f(); this.steps.n++; this.scanI = 0; this.scanT = 0; this.syncSliders(); };
    const list = [
      ['Direzione', [[-3.1, 'Angolo sinistro'], [-1.8, 'Sinistra'], [0, 'Centro'], [1.8, 'Destra'], [3.1, 'Angolo destro']].map(([v, l]) => ({ label: l, act: next(() => g.setAim(v * g.cfg.goalScale, g.aim[1])) })).concat({ label: 'Pausa', act: () => this.ui.pause() })],
      ['Altezza', [[0.4, 'Bassa'], [1.1, 'Media'], [1.9, 'Alta']].map(([v, l]) => ({ label: l, act: next(() => g.setAim(g.aim[0], v * g.cfg.goalScale)) }))],
      ['Potenza', [[0.15, 'Piano'], [0.5, 'Media'], [0.75, 'Forte']].map(([v, l]) => ({ label: l, act: next(() => g.setPower(v)) }))],
      ['Effetto', [[-0.9, 'Gira a sinistra'], [0, 'Nessuno'], [0.9, 'Gira a destra']].map(([v, l]) => ({ label: l, act: next(() => g.setCurl(v)) }))],
      ['Pronti?', [{ label: 'Tira', act: () => g.shoot() }, { label: 'Ricomincia la mira', act: () => { this.steps = null; this.scanI = 0; } }]],
    ];
    if (g.cfg.type === 'rigore') list.splice(3, 1);
    const [title, items] = list[Math.min(this.steps.n, list.length - 1)];
    return { title, items };
  }

  menuItems() {
    const root = document.querySelector('dialog[open]') ?? $(`s-${document.body.dataset.schermo}`);
    return [...root.querySelectorAll('button, select, input')].filter((b) => !b.disabled && b.offsetParent !== null).map((node) => ({ node, label: node.labels?.[0]?.textContent ?? node.ariaLabel ?? node.textContent, act: () => this.activate(node) }));
  }
  activate(n) {
    if (n.tagName === 'SELECT') { n.selectedIndex = (n.selectedIndex + 1) % n.options.length; n.dispatchEvent(new Event('change')); this.ui.say(n.options[n.selectedIndex].text); } else if (n.type === 'range') { n.value = +n.value >= 100 ? 0 : +n.value + 25; n.dispatchEvent(new Event('input')); } else n.click();
  }

  scan(dt) {
    document.querySelectorAll('.scan').forEach((n) => { if (n !== this.lit) n.classList.remove('scan'); });
    if (data.opt.mode !== 'untasto') { if (this.lit) { this.lit.classList.remove('scan'); this.lit = null; } return; }
    const inGame = this.game.playing && !this.game.paused && !document.querySelector('dialog[open]');
    const now = inGame ? this.gameItems() : { items: this.menuItems() };
    this.current = now;
    if (!now?.items.length) { $('untasto').hidden = true; return; }
    $('untasto').hidden = !inGame;
    const key = (now.title ?? '') + (inGame ? '' : document.querySelector('dialog[open]')?.id ?? document.body.dataset.schermo);
    if (key !== this.scanKey) { this.scanKey = key; this.scanI = 0; this.scanT = 0; this.scanDrawn = -1; }
    this.scanT += dt;
    if (this.scanT > data.opt.scan) { this.scanT = 0; this.scanI = (this.scanI + 1) % now.items.length; }
    if (this.scanI >= now.items.length) this.scanI = 0;
    if (this.scanDrawn === this.scanI) return;
    this.scanDrawn = this.scanI;
    const it = now.items[this.scanI];
    this.lit?.classList.remove('scan'); this.lit = null;
    if (inGame) {
      $('u-passo').textContent = now.title;
      $('u-voci').replaceChildren(...now.items.map((x, i) => el('li', { class: i === this.scanI ? 'ora' : '' }, x.label)));
      this.ui.sayLater(() => `${now.title}: ${it.label}`);
    } else { it.node.classList.add('scan'); it.node.scrollIntoView({ block: 'nearest' }); this.lit = it.node; this.ui.sayLater(() => it.label); }
  }
  press() {
    const t = performance.now();
    if (t - (this.lastPress ?? 0) < 300) return;
    this.lastPress = t;
    const it = this.current?.items[this.scanI];
    if (it) { this.scanDrawn = -1; this.scanT = 0; it.act(); }
  }
}
