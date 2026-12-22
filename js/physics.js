// Fisica e regole del tiro. Nessuna dipendenza da grafica o browser: si può testare con Node.
// Metri e secondi. Porta sulla linea z=0, pallone a z positiva, x verso la destra di chi tira, y in alto.

export const BALL_R = 0.11;
export const GOAL_W = 7.32;
export const GOAL_H = 2.44;
export const POST_R = 0.06;
export const STEP = 1 / 240;
export const RUNUP = 0.4;         // durata della rincorsa prima del calcio (t = 0)
export const KEEPER_Z = 0.35;
export const AIM_LIMIT = { x: 4.2, yMin: 0.15, yMax: 2.9 };
export const WALL_DISTANCE = 9.15;

const DRAG = 0.010;
const MAGNUS = 0.022;
const WIND = 0.30;
const TAU = Math.PI * 2;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function makeRng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Gaussiana troncata a ±2: niente tiri assurdi per pura sfortuna.
export function gauss(rng) {
  let g;
  do g = Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(TAU * rng()); while (Math.abs(g) > 2);
  return g;
}

export const shotDistance = (cfg) => Math.hypot(cfg.ball[0], cfg.ball[1]);

export function shotSpeed(cfg, power) {
  if (cfg.type === 'rigore') return 14 + 15 * power;
  const min = 18 + 0.6 * Math.max(0, shotDistance(cfg) - 18);
  return min + (32 - min) * power;
}

// Raggio dell'errore: è lo stesso valore mostrato dal cerchio del mirino.
export function aimError(cfg, power, curl) {
  const over = Math.max(0, (power - 0.7) / 0.3);
  const base = 0.11 + 0.05 * Math.abs(curl) + 0.42 * over * over;
  return base * (0.6 + (0.4 * shotDistance(cfg)) / 11) * (cfg.assist ? 0.5 : 1);
}

function accelerate(p, v, curl, g, wind, dt) {
  const sp = Math.hypot(v[0], v[1], v[2]);
  const k = MAGNUS * curl * sp;
  const ax = -DRAG * sp * v[0] - k * v[2] + WIND * wind;
  const az = -DRAG * sp * v[2] + k * v[0];
  const ay = -g - DRAG * sp * v[1];
  v[0] += ax * dt; v[1] += ay * dt; v[2] += az * dt;
  p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
}

// Volo libero fino alla linea di porta.
export function fly(cfg, v0, curl, wind = 0, path = null, dt = 1 / 120) {
  const p = [cfg.ball[0], BALL_R, cfg.ball[1]];
  const v = [...v0];
  let t = 0;
  while (p[2] > 0 && t < 5) {
    accelerate(p, v, curl, cfg.g, wind, dt);
    t += dt;
    if (p[2] < 0) {
      const u = p[2] / v[2];
      p[0] -= v[0] * u; p[1] -= v[1] * u; t -= u; p[2] = 0;
    }
    if (path) path.push([p[0], Math.max(BALL_R, p[1]), p[2], t]);
  }
  return { x: p[0], y: p[1], t };
}

// Velocità iniziale che porta il pallone sulla mira, effetto compreso e vento escluso.
export function solveKick(cfg, aim, power, curl) {
  const sp = shotSpeed(cfg, power);
  let ax = aim[0], ay = aim[1], v, r;
  for (let i = 0; i < 14; i++) {
    const dx = ax - cfg.ball[0], dy = ay - BALL_R, dz = -cfg.ball[1];
    const L = Math.hypot(dx, dy, dz);
    v = [(sp * dx) / L, (sp * dy) / L, (sp * dz) / L];
    r = fly(cfg, v, curl);
    const ex = aim[0] - r.x, ey = aim[1] - r.y;
    if (Math.hypot(ex, ey) < 0.01) break;
    ax += ex; ay += ey;
  }
  return v;
}

export function previewPath(cfg, aim, power, curl) {
  const path = [];
  fly(cfg, solveKick(cfg, aim, power, curl), curl, cfg.wind, path, 1 / 60);
  return path;
}

// ---------- Barriera ----------

export function wallFrame(cfg) {
  const w = cfg.wall;
  if (!w) return null;
  const cover = (w.side ?? 0) * 2.9;
  const ux0 = cover - cfg.ball[0], uz0 = -cfg.ball[1];
  const L = Math.hypot(ux0, uz0);
  const ux = ux0 / L, uz = uz0 / L;
  return {
    ux, uz, px: -uz, pz: ux,
    x: cfg.ball[0] + ux * WALL_DISTANCE,
    z: cfg.ball[1] + uz * WALL_DISTANCE,
    half: w.n * 0.26 + 0.08,
    height: w.height ?? 1.85,
  };
}

export function wallJump(w, t) {
  if (!w?.jump) return 0;
  const peak = w.jumpPeak ?? 0.38, half = w.jumpHalf ?? 0.33;
  return Math.max(0, w.jump * (1 - ((t - peak) / half) ** 2));
}

export const wallShift = (w, clock) => (w?.sway ? w.sway * Math.sin((TAU * clock) / (w.period ?? 3)) : 0);

// ---------- Oggetti mobili ----------

export function moverX(o, clock, frozen = false) {
  if (!o.amp) return o.x ?? 0;
  if (frozen) return (o.x ?? 0) + o.amp * (o.phase ? -0.7 : 0.7);
  return (o.x ?? 0) + o.amp * Math.sin((TAU * clock) / o.period + (o.phase ?? 0));
}

// ---------- Portiere ----------
// livello di bravura k: 0 facile, 0.5 medio, 1 difficile (si può uscire dall'intervallo)

export function keeperStats(k, over = {}) {
  const mix = (a, b, c) => (k <= 0.5 ? a + (b - a) * k * 2 : b + (c - b) * (k - 0.5) * 2);
  return {
    R: mix(0.40, 0.32, 0.25), V: mix(6.4, 7.0, 7.6), A: mix(2.95, 3.0, 3.15), G: mix(0.40, 0.50, 0.57),
    s: mix(0.30, 0.22, 0.18), B: mix(0.70, 0.55, 0.45), F: mix(0.85, 0.85, 0.75),
    scale: 1, sway: 0, period: 2.4, ...over,
  };
}

const diveDistance = (V, t) => (t <= 0 ? 0 : t < 0.12 ? (V * t * t) / 0.24 : V * (t - 0.06));
export const sector = (x) => (x < -1.1 ? -1 : x > 1.1 ? 1 : 0);
export const swayX = (k, clock, frozen = false) =>
  k?.sway ? (frozen ? k.sway * 0.7 : k.sway * Math.sin((TAU * clock) / k.period)) : 0;

// Posizione di mani e bacino: la usano sia la parata sia l'animazione.
export function keeperPose(kp, t) {
  const S = kp.scale;
  const cx = kp.x0, cy = 1.0 * S;
  const D = Math.hypot(kp.tgt[0] - cx, kp.tgt[1] - cy) || 1e-6;
  const ux = (kp.tgt[0] - cx) / D, uy = (kp.tgt[1] - cy) / D;
  const d = Math.min(D, kp.reach, diveDistance(kp.V, t - kp.t0));
  const f = Math.min(1, d / (1.2 * S));
  const back = Math.max(0, d - 1.5 * S);
  return {
    d, f, ux, uy,
    hand: [cx + ux * d, cy + uy * d],
    tail: [cx + ux * back, Math.max(0.25, (cy + uy * back) * (1 - 0.35 * f)) - (1 - f) * 0.6 * S],
  };
}

function segmentDistance(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const u = clamp(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1e-9), 0, 1);
  return Math.hypot(px - a[0] - u * dx, py - a[1] - u * dy);
}

function planKeeper(cfg, arrival, curl, ctx, rng) {
  const k = cfg.keeper;
  const S = k.scale;
  const base = { scale: S, V: k.V, reach: k.A };
  if (ctx.scripted) {
    const D = Math.hypot(ctx.scripted.tgt[0], ctx.scripted.tgt[1] - 1);
    const t0 = 0.08;
    return { ...base, x0: 0, tgt: ctx.scripted.tgt, t0, reach: 9, V: Math.max(5, D / Math.max(0.1, arrival.t - t0 - 0.07)) };
  }
  if (cfg.type === 'rigore') {
    const x0 = swayX(k, ctx.clock ?? 0, ctx.frozen);
    const own = sector(arrival.x);
    const rep = Math.min(2, ctx.repeat ?? 0);
    const G = clamp(k.G + 0.10 * rep + 1.6 * Math.max(0, arrival.t - 0.5), 0.05, k.Gmax ?? 0.95);
    let tgt;
    if (rng() < G) {
      tgt = [arrival.x + gauss(rng) * k.s, Math.max(0.15, arrival.y + gauss(rng) * k.s)];
    } else {
      const others = [-1, 0, 1].filter((q) => q !== own);
      const weight = (q) => (q === 0 ? 0.2 : 0.4);
      const pick = rng() * (weight(others[0]) + weight(others[1])) < weight(others[0]) ? others[0] : others[1];
      tgt = [pick * 2.4, 0.5 + rng()];
    }
    return { ...base, x0, tgt, t0: k.R - 0.40 };
  }
  const side = cfg.wall?.side ?? 0;
  const memory = clamp((ctx.lastSide ?? 0) * 0.35 * Math.min(2, (ctx.repeat ?? 0) + 1), -0.7, 0.7);
  const S15 = k.s * 1.5;
  const lag = curl * k.B * rng();
  return {
    ...base, V: k.V * k.F, reach: k.A + 0.6,
    x0: -side * 0.5 + memory + swayX(k, ctx.clock ?? 0, ctx.frozen),
    tgt: [arrival.x - lag + gauss(rng) * S15, Math.max(0.15, arrival.y + gauss(rng) * S15)],
    t0: k.R + 0.05,
  };
}

// ---------- Il tiro ----------
// ctx: { clock, repeat, lastSide, frozen, doneTargets, scripted }
// Esiti: gol, parata, palo, fuori, barriera, ostacolo

export class Shot {
  constructor(cfg, input, rng = Math.random, ctx = {}) {
    this.cfg = cfg; this.input = input; this.ctx = ctx; this.rng = rng;
    this.W = GOAL_W * (cfg.goalScale ?? 1);
    this.H = GOAL_H * (cfg.goalScale ?? 1);
    const sg = ctx.exact ? 0 : aimError(cfg, input.power, input.curl);
    this.realAim = [input.aim[0] + gauss(rng) * sg, Math.max(BALL_R, input.aim[1] + gauss(rng) * sg * 0.75)];
    this.v = solveKick(cfg, this.realAim, input.power, input.curl);
    this.arrival = fly(cfg, this.v, input.curl, cfg.wind);
    this.p = [cfg.ball[0], BALL_R, cfg.ball[1]];
    this.curl = input.curl;
    this.t = -RUNUP;
    this.keeper = cfg.keeper ? planKeeper(cfg, this.arrival, input.curl, ctx, rng) : null;
    this.wall = wallFrame(cfg);
    this.outcome = null;
    this.contact = null;       // ultimo oggetto toccato
    this.touchedPost = false;
    this.target = -1;
    this.held = false;
    this.inNet = false;
    this.crossed = null;       // dove ha passato la linea di porta
    this.kicked = false;
    this.nearMiss = this._closeCall();
  }

  // Cambia idea al portiere guidato dal giocatore, finché il pallone non parte.
  script(scripted) {
    this.ctx.scripted = scripted;
    this.keeper = planKeeper(this.cfg, this.arrival, this.curl, this.ctx, this.rng);
  }

  _closeCall() {
    const { x, y } = this.arrival;
    const dx = Math.abs(Math.abs(x) - this.W / 2), dy = Math.abs(y - this.H);
    return (dx < 0.4 && y < this.H + 0.4) || (dy < 0.4 && Math.abs(x) < this.W / 2 + 0.4);
  }

  clock() { return (this.ctx.clock ?? 0) + this.t + RUNUP; }

  _finish(kind, events) {
    if (this.outcome) return;
    this.outcome = kind;
    events.push({ type: 'esito', kind, p: [...this.p] });
  }

  // Avanza di dt e restituisce gli eventi accaduti.
  step(dt = STEP) {
    const ev = [];
    const before = this.t;
    this.t += dt;
    if (this.t < 0) return ev;
    if (before < 0) { this.kicked = true; ev.push({ type: 'calcio', p: [...this.p] }); }

    const { p, v, cfg } = this;
    if (this.held) {
      const h = keeperPose(this.keeper, this.t).hand;
      p[0] = h[0]; p[1] = Math.max(BALL_R, h[1]); p[2] = KEEPER_Z + 0.12;
      return ev;
    }
    const prev = [...p];
    const free = !this.contact && !this.inNet;
    accelerate(p, v, free ? this.curl : 0, cfg.g, free ? cfg.wind : 0, dt);

    this._ground(ev, dt);
    if (this.wall && !this.outcome) this._wallHit(prev, ev);
    if (cfg.obstacles?.length && !this.outcome) this._obstacles(ev);
    if (this.keeper && !this.outcome && !this.keeperTested && prev[2] > KEEPER_Z && p[2] <= KEEPER_Z) this._keeperTest(ev);
    if (p[2] < 0.4 && p[2] > -0.4 && !this.inNet) this._posts(ev);
    if (!this.crossed && prev[2] > 0 && p[2] <= 0) this._targets(ev);
    this._line(ev);
    if (this.inNet) this._net(ev);
    else if (p[2] < -7 + BALL_R && v[2] < 0) { p[2] = -7 + BALL_R; v[2] *= -0.3; v[0] *= 0.6; }

    if (!this.outcome) {
      const slow = Math.hypot(v[0], v[2]) < 0.6;
      const back = v[2] > 0 && this.contact;
      if (this.t > 5 || slow || (back && this.t - this.contactTime > 0.35)) this._finish(this._failKind(), ev);
    }
    return ev;
  }

  _failKind() {
    return { barriera: 'barriera', palo: 'palo', ostacolo: 'ostacolo', parata: 'parata' }[this.contact] ?? 'fuori';
  }

  _touch(kind) { this.contact = kind; this.contactTime = this.t; }

  _ground(ev, dt) {
    const { p, v } = this;
    if (p[1] >= BALL_R) return;
    p[1] = BALL_R;
    if (v[1] < -0.8) { v[1] *= -0.62; v[0] *= 0.85; v[2] *= 0.85; ev.push({ type: 'terra', p: [...p] }); }
    else { v[1] = 0; const f = Math.exp(-0.9 * dt); v[0] *= f; v[2] *= f; }
  }

  _wallHit(prev, ev) {
    const w = this.wall, { p, v } = this;
    const s0 = (prev[0] - w.x) * w.ux + (prev[2] - w.z) * w.uz;
    const s1 = (p[0] - w.x) * w.ux + (p[2] - w.z) * w.uz;
    if (!(s0 < 0 && s1 >= 0)) return;
    const shift = this.ctx.frozen ? 0 : wallShift(this.cfg.wall, this.clock());
    const l = (p[0] - w.x) * w.px + (p[2] - w.z) * w.pz - shift;
    const jump = wallJump(this.cfg.wall, this.t);
    if (Math.abs(l) >= w.half || p[1] <= jump - 0.05 || p[1] >= jump + w.height + 0.08) return;
    const vn = v[0] * w.ux + v[2] * w.uz;
    v[0] -= 1.35 * vn * w.ux; v[2] -= 1.35 * vn * w.uz;
    v[0] *= 0.7; v[1] = Math.abs(v[1]) * 0.4 + 1.2;
    p[0] -= w.ux * 0.15; p[2] -= w.uz * 0.15;
    this._touch('barriera');
    ev.push({ type: 'barriera', p: [...p], man: clamp(Math.floor((l + w.half) / (2 * w.half) * this.cfg.wall.n), 0, this.cfg.wall.n - 1) });
  }

  _obstacles(ev) {
    const { p, v } = this;
    this.cfg.obstacles.forEach((o, i) => {
      const x = moverX(o, this.clock(), this.ctx.frozen);
      const hd = 0.35 + BALL_R;
      if (Math.abs(p[2] - o.z) > hd || Math.hypot(p[0] - x, p[1] - o.h / 2) > o.w / 2 + BALL_R) return;
      if (v[2] < 0) { p[2] = o.z + hd; v[2] *= -0.5; v[0] *= 0.7; v[1] = Math.abs(v[1]) * 0.5 + 1; }
      else return;
      this._touch('ostacolo');
      ev.push({ type: 'ostacolo', i, p: [...p] });
    });
  }

  _keeperTest(ev) {
    this.keeperTested = true;
    const { p, v } = this;
    const S = this.keeper.scale;
    const pose = keeperPose(this.keeper, this.t);
    const gap = segmentDistance(p[0], p[1], pose.tail, pose.hand);
    const forced = this.ctx.scripted?.save;
    const saved = forced ?? gap < 0.25 * S + BALL_R;
    if (!saved) { if (gap < 0.25 * S + BALL_R + 0.3) this.keeperBrush = true; return; }
    const handGap = Math.hypot(p[0] - pose.hand[0], p[1] - pose.hand[1]);
    this._touch('parata');
    if (handGap < 0.2 * S) {
      this.held = true;
      v[0] = v[1] = v[2] = 0;
    } else {
      const out = Math.sign(p[0] - pose.tail[0]) || 1;
      v[2] = Math.abs(v[2]) * 0.35; v[0] = v[0] * 0.35 + out * 2.5; v[1] = Math.abs(v[1]) * 0.35 + 1.5;
    }
    ev.push({ type: 'parata', held: this.held, p: [...p] });
    this._finish('parata', ev);
  }

  _posts(ev) {
    const { p, v, W, H } = this;
    const R = BALL_R + POST_R;
    const hit = (nx, ny, nz, depth) => {
      const vn = v[0] * nx + v[1] * ny + v[2] * nz;
      p[0] += nx * depth; p[1] += ny * depth; p[2] += nz * depth;
      if (vn >= 0) return;
      v[0] -= 1.72 * vn * nx; v[1] -= 1.72 * vn * ny; v[2] -= 1.72 * vn * nz;
      this.touchedPost = true;
      if (!this.outcome) this._touch('palo');
      ev.push({ type: 'palo', p: [...p] });
    };
    for (const s of [-1, 1]) {
      const dx = p[0] - s * (W / 2 + POST_R), d = Math.hypot(dx, p[2]);
      if (d < R && p[1] < H + 2 * POST_R) hit(dx / (d || 1), 0, p[2] / (d || 1), R - d);
    }
    const dy = p[1] - (H + POST_R), d = Math.hypot(dy, p[2]);
    if (d < R && Math.abs(p[0]) < W / 2 + POST_R) hit(0, dy / (d || 1), p[2] / (d || 1), R - d);
  }

  _targets(ev) {
    const { p, cfg } = this;
    this.crossed = [p[0], p[1]];
    (cfg.targets ?? []).forEach((tg, i) => {
      if (this.target >= 0 || this.ctx.doneTargets?.has(i)) return;
      const x = moverX(tg, this.clock(), this.ctx.frozen);
      if (Math.hypot(p[0] - x, p[1] - tg.y) < tg.r + 0.06) {
        this.target = i;
        ev.push({ type: 'bersaglio', i, p: [...p] });
      }
    });
  }

  _line(ev) {
    const { p, v } = this;
    if (this.outcome || p[2] > -BALL_R) return;
    if (Math.abs(p[0]) < this.W / 2 && p[1] < this.H) {
      this.inNet = true;
      this._finish('gol', ev);
    } else if (v[2] < 0) {
      this._finish(this.contact ? this._failKind() : 'fuori', ev);
    }
  }

  _net(ev) {
    const { p, v, W, H } = this;
    const back = -(2.0 - 1.1 * clamp(p[1] / H, 0, 1)) * (W / GOAL_W) + BALL_R;
    if (p[2] < back) {
      p[2] = back;
      if (v[2] < -1.5) ev.push({ type: 'rete', p: [...p], speed: -v[2] });
      v[2] *= -0.1; v[0] *= 0.4; v[1] *= 0.4;
    }
    const lim = W / 2 - BALL_R;
    if (Math.abs(p[0]) > lim) { p[0] = Math.sign(p[0]) * lim; v[0] *= -0.1; }
    if (p[1] > H - BALL_R) { p[1] = H - BALL_R; v[1] = Math.min(0, v[1]); }
    if (p[2] > -0.15 && v[2] > 0) v[2] = 0;
  }
}

// Esegue un tiro completo senza grafica: per test e bilanciamento.
export function simulate(cfg, input, rng, ctx) {
  const shot = new Shot(cfg, input, rng, ctx);
  while (!shot.outcome) shot.step();
  return shot;
}

// ---------- Parate del giocatore (sfida ai rigori) ----------
// zona: colonna -1/0/1 (coordinate di campo) e riga 0 bassa / 1 alta

export const zonePoint = ([col, row]) => [col * 2.45, row ? 1.75 : 0.45];

export function saveRule(choice, zone, power) {
  const dc = Math.abs(choice[0] - zone[0]), dr = Math.abs(choice[1] - zone[1]);
  if (dc + dr === 0) return true;
  return dc + dr === 1 && power < 0.55;
}
