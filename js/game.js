// Regole di partita: turni, punteggi, fasi. Parla con il palco (grafica) e con l'interfaccia (ui).
import { Shot, STEP, previewPath, aimError, clamp, AIM_LIMIT, sector, zonePoint, saveRule, shotDistance, WALL_DISTANCE } from './physics.js';
import { LEVELS, PAGES, RIVALS, REWARDS, levelShot, buildShot, endlessShot, TWIST_TEXT } from './levels.js';
import { data, save, levelState, stats } from './storage.js';
import { OUTCOME, ADVICE, outcomeText, outcomeDetail, aimText, sceneText, count, place } from './texts.js';
import * as audio from './audio.js';

const CHARGE = 1.1;
const buzz = (p) => { if (data.opt.vibrate) navigator.vibrate?.(p); };

export class Game {
  constructor(stage, ui) {
    this.stage = stage; this.ui = ui;
    this.phase = 'vetrina'; this.paused = false;
    this.aim = [0, 1.2]; this.power = 0.5; this.curl = 0;
    this.clock = 0; this.acc = 0;
  }

  get opt() { return data.opt; }
  get playing() { return this.phase !== 'vetrina' && this.phase !== 'fine'; }
  get relaxed() { return this.opt.calmTime || this.opt.mode !== 'trascina'; }

  // ---------- Avvio ----------
  showcase() {
    this.phase = 'vetrina'; this.paused = false; this.shot = null; this.run = null;
    this.stage.reduced = this.opt.reduced;
    this.stage.setWorld('corso');
    this.stage.setup(buildShot({ type: 'rigore', ball: [0, 11], keeper: [0, {}] }), { mode: 'vetrina', skin: data.skin });
    audio.murmur(false); audio.music(true);
  }

  startLevel(id) {
    const level = LEVELS[id - 1];
    this.run = { mode: 'campagna', level, i: 0, results: [], hits: 0, done: new Set() };
    this._begin(PAGES[level.page].scene);
  }
  startEndless() {
    this.run = { mode: 'serie', i: 0, goals: 0, points: 0, lives: 3, streak: 0, results: [] };
    this._begin('corso');
  }
  startDuel(id) {
    const rival = RIVALS.find((r) => r.id === id);
    this.run = { mode: 'sfida', rival, i: 0, mine: [], theirs: [], results: [] };
    this._begin(rival.scene);
  }
  restart() {
    const r = this.run;
    if (r.mode === 'campagna') this.startLevel(r.level.id);
    else if (r.mode === 'serie') this.startEndless();
    else this.startDuel(r.rival.id);
  }

  _begin(scene) {
    this.paused = false; this.clock = 0;
    this.repeat = 0; this.lastSector = null; this.lastGoalSide = 0; this.fails = {};
    this.aim = [0, 1.2];
    this.stage.reduced = this.opt.reduced;
    this.stage.setWorld(scene);
    audio.murmur(true); audio.music(false);
    this.ui.openGame();
    audio.play('fischio');
    this.nextTurn(true);
  }

  // ---------- Turni ----------
  nextTurn(first = false) {
    const r = this.run;
    this.shot = null; this.curl = 0; this.charging = null; this.cancelled = false;
    this.power = 0.5; this.acc = 0; this.slow = 0; this.freeze = 0;
    this.aimed = false; this.timeLeft = null; this.dirty = true;
    this.turn = 'tira';
    let note = null;
    if (r.mode === 'campagna') this.cfg = levelShot(r.level, r.i);
    if (r.mode === 'serie') {
      const e = endlessShot(r.goals, r.i, Math.random);
      this.cfg = e.cfg; note = TWIST_TEXT[e.twist];
      if (r.i % 6 === 0) this.stage.setWorld(PAGES[(r.i / 6) % 3].scene);
    }
    if (r.mode === 'sfida') {
      this.cfg = buildShot({ type: 'rigore', ball: [0, 11], keeper: r.i % 2 ? [0.5, {}] : r.rival.keeper });
      if (r.i % 2) this.turn = 'para';
    }
    this.cfg.assist = this.opt.assist;
    const skins = { skin: data.skin, trail: data.trail };
    const hat = r.mode === 'campagna' ? r.level.hat : r.mode === 'sfida' ? r.rival.hat : null;
    if (this.turn === 'para') this._setupSave(skins);
    else {
      this.stage.setup(this.cfg, { ...skins, hat });
      this.phase = 'mira';
      if (this.cfg.timeLimit && !this.relaxed) this.timeLeft = this.cfg.timeLimit;
    }
    this.stage.adapt();
    this.ui.turn(this, { first, note });
    const label = r.mode === 'campagna' ? `Tiro ${r.i + 1} di ${r.level.shotsTotal}. ${r.level.score === 'bersagli' ? 'Bersagli' : 'Gol'}: ${r.hits}.` : r.mode === 'serie' ? `Tiro ${r.i + 1}. Gol: ${r.goals}. Vite: ${r.lives}.` : `Tu ${this.tally(r.mine)}, ${r.rival.name} ${this.tally(r.theirs)}.`;
    const intro = first && r.mode === 'campagna' ? `Figurina ${r.level.id} di ${LEVELS.length}: ${r.level.name}. ${r.level.brief} ` : '';
    this.ui.say(`${intro}${this.turn === 'para' ? 'Tocca a te parare. Scegli dove tuffarti.' : sceneText(this.cfg)} ${label}${this.turn === 'para' ? '' : ' Scegli la mira.'}`);
  }

  tally(a) { return a.filter(Boolean).length; }

  // ---------- Mira e tiro ----------
  setAim(x, y) {
    if (this.phase !== 'mira') return;
    const nx = clamp(x, -AIM_LIMIT.x, AIM_LIMIT.x), ny = clamp(y, AIM_LIMIT.yMin, AIM_LIMIT.yMax);
    if (nx === this.aim[0] && ny === this.aim[1]) return;
    this.aim = [nx, ny]; this.dirty = true;
    this._touched();
  }
  setPower(p) { this.power = clamp(p, 0, 1); this.dirty = true; this._touched(); }
  setCurl(c) { const v = Math.abs(c) < 0.06 ? 0 : clamp(c, -1, 1); if (v !== this.curl) { this.curl = v; this.dirty = true; } this._touched(); }
  _touched() {
    this.aimed = true;
    this.ui.hideBrief();
    if (this.opt.mode === 'trascina') this.ui.sayLater(() => aimText(this.cfg, this.aim, this.power, this.curl));
  }

  startCharge() {
    if (this.phase !== 'mira' || this.paused) return false;
    this.phase = 'carica'; this.charging = 0; this.cancelled = false; this.power = 0; this.dirty = true;
    this._touched();
    return true;
  }
  setCancel(on) { if (this.phase === 'carica' && on !== this.cancelled) { this.cancelled = on; this.ui.hint(on ? 'Rilascia per annullare' : this.ui.tip(this)); } }
  release() {
    if (this.phase !== 'carica') return;
    if (this.cancelled || this.charging < 0.12) { this.cancelCharge(); return; }
    this.shoot();
  }
  cancelCharge() {
    if (this.phase !== 'carica') return;
    this.phase = 'mira'; this.charging = null; this.cancelled = false; this.power = 0.5; this.curl = 0; this.dirty = true;
    this.ui.hint(this.ui.tip(this));
  }

  shoot() {
    if (this.phase !== 'mira' && this.phase !== 'carica') return;
    this.phase = 'volo'; this.charging = null; this.timeLeft = null;
    this.shot = new Shot(this.cfg, { aim: [...this.aim], power: this.power, curl: this.curl }, Math.random, {
      clock: this.clock, repeat: this.repeat, lastSide: this.lastGoalSide, frozen: this.opt.frozen, doneTargets: this.run.done,
    });
    this.stage.showPreview(null);
    this.ui.flight();
  }

  // ---------- In porta ----------
  _setupSave(skins) {
    const { rival } = this.run;
    const zone = [Math.floor(Math.random() * 3) - 1, Math.random() < 0.6 ? 0 : 1];
    const honest = Math.random() < 0.75;
    const others = [-1, 0, 1].filter((c) => c !== zone[0]);
    this.cpu = { zone, hint: honest ? zone[0] : others[Math.floor(Math.random() * 2)], power: rival.power[0] + Math.random() * (rival.power[1] - rival.power[0]), good: Math.random() < rival.accuracy };
    this.choice = null; this.wait = 0;
    this.phase = 'attesa';
    this.stage.setup(this.cfg, { ...skins, mode: 'difesa', slippers: data.slippers, kicker: { hat: rival.hat } });
  }

  choose(zone) {
    if (this.phase !== 'attesa' && !(this.phase === 'volo' && this.turn === 'para' && this.shot.t < 0)) return;
    this.choice = zone;
    audio.play('tocco');
    if (this.phase === 'volo') this.shot.script(this._script());
  }
  _script() {
    const { zone, power, good } = this.cpu, a = this.shot?.arrival;
    const choice = this.choice ?? [0, 0];
    const saved = good && saveRule(choice, zone, power);
    return { save: saved, tgt: saved && a ? [a.x, a.y] : this.choice ? zonePoint(choice) : [0, 1.02] };
  }
  _cpuKick() {
    const { zone, power, good } = this.cpu;
    const [x, y] = zonePoint(zone);
    const aim = good ? [x + (Math.random() - 0.5) * 0.7 + zone[0] * 0.2, y + (Math.random() - 0.5) * 0.4] : zone[1] || !zone[0] ? [x, 3.0] : [zone[0] * 4.4, y];
    this.phase = 'volo';
    this.shot = new Shot(this.cfg, { aim, power, curl: 0 }, Math.random, { clock: this.clock, exact: true, scripted: { save: false, tgt: [0, 1] } });
    this.shot.script(this._script());
  }

  // ---------- Fotogramma ----------
  frame(dt) {
    if (this.paused || this.phase === 'fine') return;
    if (this.phase === 'vetrina') { this.stage.update(dt, { clock: 0 }); return; }
    let sim = dt;
    if (this.phase === 'carica') {
      this.charging += dt;
      const span = this.run.level?.id === 1 || this.opt.assist ? CHARGE * 1.6 : CHARGE;
      const u = (this.charging / span) % 2;
      this.power = u < 1 ? u : 2 - u; this.dirty = true;
    }
    if (this.timeLeft !== null && this.aimed && (this.phase === 'mira' || this.phase === 'carica')) {
      const before = Math.ceil(this.timeLeft);
      this.timeLeft -= dt;
      if (Math.ceil(this.timeLeft) < before && before <= 4) audio.play('tic');
      this.ui.time(this.timeLeft);
      if (this.timeLeft <= 0) this.shoot();
    }
    if (this.phase === 'attesa') {
      this.wait += dt;
      if (this.wait > 0.7 && !this.hinted) { this.hinted = true; this.ui.say(`Il tiratore guarda ${['verso la tua destra', 'al centro', 'verso la tua sinistra'][this.cpu.hint + 1]}.`); }
      const ready = this.wait > 0.7 + this.run.rival.hint;
      if (ready && (this.choice || !this.relaxed)) { this.hinted = false; this._cpuKick(); }
    }
    if (this.shot) sim = this._advance(dt);
    this.clock += sim;
    if (this.dirty && (this.phase === 'mira' || this.phase === 'carica')) this._preview();
    this.stage.update(sim, { shot: this.shot, clock: this.clock, frozen: this.opt.frozen, doneTargets: this.run.done, hint: this.phase === 'attesa' && this.wait < 0.7 ? 0 : this.cpu?.hint });
    if (this.phase === 'esito') {
      this.after += dt;
      if (this.after > this.hold) this._advanceTurn();
    }
  }

  _advance(dt) {
    const s = this.shot, calm = this.opt.reduced;
    if (this.freeze > 0) { this.freeze -= dt; return 0; }
    let k = 1;
    if (!calm && s.nearMiss && !s.outcome && s.p[2] < 3.2 && s.p[2] > -0.1 && this.slow < 0.45) { k = 0.35; this.slow += dt; }
    this.acc += dt * k;
    while (this.acc >= STEP) {
      this.acc -= STEP;
      for (const e of s.step(STEP)) this._event(e);
    }
    return dt * k;
  }

  _event(e) {
    this.stage.onEvent(e);
    const calm = this.opt.reduced;
    if (e.type === 'calcio') { audio.play('calcio'); buzz(15); if (this.turn === 'para') this.ui.kicked(); if (!calm) this.freeze = 0.04; }
    if (e.type === 'palo') { audio.play('palo'); buzz([20, 30, 20]); if (!calm) this.freeze = 0.06; }
    if (['rete', 'parata', 'barriera', 'ostacolo', 'bersaglio', 'terra'].includes(e.type)) audio.play(e.type);
    if (e.type === 'esito') this._outcome(e.kind);
  }

  // ---------- Esito ----------
  _outcome(kind) {
    const r = this.run, s = this.shot;
    this.phase = 'esito'; this.after = 0; this.hold = 1.5;
    let ok = kind === 'gol', word = kind, extra = '';
    if (this.turn === 'para') {
      ok = kind !== 'gol';
      word = kind === 'gol' ? 'subito' : kind === 'parata' ? 'miaParata' : 'loroFuori';
      r.theirs.push(!ok);
    } else {
      const hitsTarget = s.target >= 0;
      if (r.mode === 'campagna') {
        if (r.level.score === 'bersagli') { if (ok) word = hitsTarget ? 'bersaglio' : 'mancato'; ok = ok && hitsTarget; }
        if (ok) { r.hits++; if (hitsTarget && !r.level.keepTargets) r.done.add(s.target); }
        r.results.push(ok);
      } else if (r.mode === 'serie') {
        r.results.push(ok);
        if (ok) {
          r.goals++; r.streak++;
          const [x, y] = s.crossed;
          const bonus = [];
          let p = 100;
          if (Math.abs(x) > s.W / 2 - 0.7 && (y > s.H - 0.7 || y < 0.6)) { p += 50; bonus.push('angolino'); }
          if (Math.abs(this.curl) >= 0.5) { p += 30; bonus.push('effetto'); }
          if (s.touchedPost) { p += 25; bonus.push('palo-gol'); }
          if (hitsTarget) { p += 100; bonus.push('bersaglio'); }
          if (r.streak > 1) { p += Math.min(80, 20 * (r.streak - 1)); bonus.push(`${r.streak} di fila`); }
          r.points += p;
          if (r.goals % 10 === 0 && r.lives < 3) { r.lives++; bonus.push('vita in più'); }
          extra = `${p} punti${bonus.length ? `: ${bonus.join(', ')}` : ''}`;
        } else { r.lives--; r.streak = 0; }
      } else r.mine.push(ok);
      // il portiere impara: conta quante volte di fila scegli lo stesso lato
      const sec = sector(s.arrival.x);
      this.repeat = sec === this.lastSector ? this.repeat + 1 : 0;
      this.lastSector = sec;
      if (kind === 'gol') this.lastGoalSide = Math.sign(s.arrival.x);
      if (ok) this.fails = {}; else this.fails[word] = (this.fails[word] ?? 0) + 1;
    }
    if (kind === 'gol' && this.turn === 'tira') { audio.play('boato'); buzz([30, 40, 60]); }
    else if (this.turn === 'para' && ok) { audio.play('boato'); buzz(40); }
    else { audio.play('delusione'); buzz(40); }
    const text = outcomeText(word, this.opt.reduced);
    const det = this.turn === 'para' ? '' : outcomeDetail(s, word);
    this.ui.outcome(this, text, extra, ok);
    const total = r.mode === 'campagna' ? `${r.level.score === 'bersagli' ? 'Bersagli' : 'Gol'}: ${r.hits} su ${r.i + 1}.` : r.mode === 'serie' ? `Gol: ${r.goals}. Vite: ${r.lives}.` : `Tu ${this.tally(r.mine)}, ${r.rival.name} ${this.tally(r.theirs)}.`;
    this.ui.alert(`${OUTCOME[word][0]}${det ? ` ${det[0].toUpperCase()}${det.slice(1)}.` : ''} ${extra ? `${extra}. ` : ''}${total}`);
  }

  skip() { if (this.phase === 'esito' && this.after > 0.5) this._advanceTurn(); }

  _advanceTurn() {
    const r = this.run;
    r.i++;
    if (r.mode === 'campagna') {
      const { level } = r, left = level.shotsTotal - r.i;
      const allHit = level.score === 'bersagli' && !level.keepTargets && r.hits === level.targets.length;
      if (left <= 0 || r.hits + left < level.goal || allHit) return this._endLevel();
    }
    if (r.mode === 'serie' && r.lives <= 0) return this._endEndless();
    if (r.mode === 'sfida' && this._duelOver()) return this._endDuel();
    this.nextTurn();
  }

  advice() {
    const f = Object.entries(this.fails ?? {}).find(([, n]) => n >= 2);
    return f && ADVICE[f[0]];
  }

  _newRewards(before) { const b = REWARDS.filter((w) => w.test(before)), a = stats(); return REWARDS.filter((w) => w.test(a) && !b.includes(w)); }

  _endLevel() {
    const { level, hits } = this.run, st = { ...levelState(level.id) }, before = stats();
    const won = hits >= level.goal, lucky = hits >= level.perfect;
    const isNew = (won && !st.got) || (lucky && !st.lucky);
    st.best = Math.max(st.best, hits);
    if (won) { st.got = true; st.lucky ||= lucky; st.fails = 0; } else st.fails++;
    data.levels[level.id] = st; save();
    this.phase = 'fine';
    audio.play(won ? 'attacca' : 'perso');
    this.ui.end({ kind: 'campagna', level, hits, shots: this.run.i, won, lucky, isNew, canSkip: !won && !st.got && !st.skipped && st.fails >= 3, rewards: this._newRewards(before) });
  }

  _endEndless() {
    const r = this.run, before = stats(), s = data.serie;
    const record = r.points > s.record;
    s.record = Math.max(s.record, r.points); s.goals = Math.max(s.goals, r.goals); save();
    this.phase = 'fine';
    audio.play(record ? 'attacca' : 'perso');
    this.ui.end({ kind: 'serie', points: r.points, goals: r.goals, record, best: s.record, rewards: this._newRewards(before) });
  }

  _duelOver() {
    const { mine, theirs } = this.run, a = this.tally(mine), b = this.tally(theirs);
    if (mine.length <= 5 && theirs.length <= 5 && !(mine.length === 5 && theirs.length === 5)) return a > b + (5 - theirs.length) || b > a + (5 - mine.length);
    return mine.length === theirs.length && a !== b;
  }
  _endDuel() {
    const r = this.run, a = this.tally(r.mine), b = this.tally(r.theirs), before = stats();
    if (a > b && !data.beaten.includes(r.rival.id)) { data.beaten.push(r.rival.id); save(); }
    this.phase = 'fine';
    audio.play(a > b ? 'attacca' : 'perso');
    this.ui.end({ kind: 'sfida', rival: r.rival, a, b, won: a > b, rewards: this._newRewards(before) });
  }

  // ---------- Anteprima ----------
  _preview() {
    this.dirty = false;
    const { cfg } = this;
    let f = 0.55;
    if (cfg.type === 'punizione') f = clamp((WALL_DISTANCE + 2.5) / shotDistance(cfg), 0.55, 0.9);
    if (cfg.wind) f = Math.max(f, 0.8);
    if (cfg.assist || (this.run.mode === 'campagna' && this.run.level.id <= 2)) f = 1;
    this.stage.showPreview(previewPath(cfg, this.aim, this.power, this.curl), f);
    this.errorRadius = 2 * aimError(cfg, this.power, this.curl);
  }

  state() {
    return { fase: this.phase, turno: this.turn, mira: [...this.aim], potenza: this.power, effetto: this.curl, tempo: this.timeLeft, pausa: this.paused, camera: this.stage.camera.position.toArray(), risultati: this.run ? [...this.run.results] : null, scelta: this.choice, esito: this.shot?.outcome ?? null };
  }
}
export { place, count };
