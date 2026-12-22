// Stima quanto è difficile ogni livello facendo tirare un "umano simulato".
import { simulate, makeRng, gauss, previewPath } from '../js/physics.js';
import { LEVELS, levelShot, RIVALS, buildShot, endlessShot } from '../js/levels.js';

import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

const N = +process.argv[2] || 100;

// candidati di tiro ragionevoli
const AIMS = []; for (const x of [-3.1, -2.6, -1.8, 0, 1.8, 2.6, 3.1]) for (const y of [0.35, 0.8, 1.5, 1.95]) AIMS.push([x, y]);
const POWERS = [0.05, 0.2, 0.4, 0.6, 0.75, 0.9], CURLS = [-1, -0.7, 0, 0.7, 1];

function rate(cfg, a, p, e, n, rng, skill, score, ctx0) {
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const inp = { aim: [a[0] + gauss(rng) * skill, Math.max(0.15, a[1] + gauss(rng) * skill)], power: Math.min(1, Math.max(0, p + gauss(rng) * skill * 0.35)), curl: Math.max(-1, Math.min(1, e + (e ? gauss(rng) * skill * 0.6 : 0))) };
    const ctx = { clock: ctx0.clock ?? rng() * 10, repeat: ctx0.repeat ?? (i % 2), lastSide: Math.sign(a[0]), doneTargets: ctx0.done };
    const s = simulate(cfg, inp, rng, ctx);
    if (score === 'bersagli' ? s.outcome === 'gol' && s.target >= 0 : s.outcome === 'gol') ok++;
  }
  return ok / n;
}

export function best(cfg, score, rng, skill = 0.15, ctx = {}) {
  // compensa il vento come farebbe chi guarda l'anteprima
  const comp = (a, p, e) => { if (!cfg.wind) return a; const q = previewPath(cfg, a, p, e).at(-1); return [a[0] - (q[0] - a[0]), a[1]]; };
  const list = [];
  const curls = cfg.type === 'rigore' ? [0] : CURLS;
  for (const a of AIMS) for (const p of POWERS) for (const e of curls) list.push({ a: comp(a, p, e), p, e, r: 0 });
  for (const c of list) c.r = rate(cfg, c.a, c.p, c.e, 10, rng, skill, score, ctx);
  list.sort((x, y) => y.r - x.r);
  const mean = list.reduce((s, c) => s + c.r, 0) / list.length;
  const top = list.slice(0, 24);
  for (const c of top) c.r = rate(cfg, c.a, c.p, c.e, N, rng, skill, score, ctx);
  top.sort((x, y) => y.r - x.r);
  return { best: top[0], good: top.reduce((s, c) => s + c.r, 0) / top.length, mean };
}

const pct = (x) => (x * 100).toFixed(0).padStart(3) + '%';
const winProb = (ps, need) => { let d = [1]; for (const p of ps) { const n = Array(d.length + 1).fill(0); d.forEach((v, i) => { n[i] += v * (1 - p); n[i + 1] += v * p; }); d = n; } return d.slice(need).reduce((a, b) => a + b, 0); };

if (isMainThread) {
  // un gruppo di livelli per ogni core del computer
  const jobs = [...LEVELS.map((l) => ['livello', l.id]), ...RIVALS.map((r, i) => ['rivale', i]), ...[0, 5, 10, 20, 30].map((n) => ['serie', n])];
  const wanted = process.argv[3]?.split(',').map(Number);
  const queue = wanted ? jobs.filter((j) => j[0] === 'livello' && wanted.includes(j[1])) : jobs;
  const out = new Map();
  console.log('livello                   casuale discreto bravo | passa(discreto) luccicante(bravo) tiro migliore');
  const order = queue.map(String);
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), queue.length) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { argv: [String(N)] });
    const next = () => { const j = queue.shift(); if (j) w.postMessage(j); else { w.terminate(); done(); } };
    w.on('message', ([job, line]) => { out.set(String(job), line); next(); });
    w.on('error', fail);
    next();
  })));
  for (const k of order) console.log(out.get(k));
} else {
  parentPort.on('message', (job) => parentPort.postMessage([job, report(job)]));
}

function report([kind, id]) {
  const rng = makeRng(42 + id);
  if (kind === 'rivale') { const r = RIVALS[id]; return `${r.name}: ${pct(best(buildShot({ type: 'rigore', ball: [0, 11], keeper: r.keeper }), null, rng).good)}`; }
  if (kind === 'serie') {
    const f = (t) => { let s = 0; for (let i = 0; i < 3; i++) s += best(endlessShot(id, t, rng).cfg, null, rng).good; return pct(s / 3); };
    return `serie da ${id} gol: rigore ${f(0)}, punizione ${f(1)}`;
  }
  const l = LEVELS[id - 1];
  const variants = l.shots ? l.shots.length : 1;
  const res = [];
  for (let i = 0; i < variants; i++) res.push(best(levelShot(l, i), l.score, rng));
  const five = Array.from({ length: 5 }, (_, i) => res[i % variants]);
  const avg = (f) => five.reduce((s, r) => s + f(r), 0) / 5;
  const b = res[0].best;
  return `${String(l.id).padStart(2)} ${l.name.padEnd(24)} ${pct(avg((r) => r.mean))}   ${pct(avg((r) => r.good))}   ${pct(avg((r) => r.best.r))} |  ${pct(winProb(five.map((r) => r.good), l.goal))}            ${pct(winProb(five.map((r) => r.best.r), l.perfect))}            x${b.a[0].toFixed(1)} y${b.a[1]} p${b.p} e${b.e}` + (variants > 1 ? '  tiri: ' + res.map((r) => pct(r.good)).join(' ') : '');
}
