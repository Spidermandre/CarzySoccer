import test from 'node:test';
import assert from 'node:assert/strict';
import { Shot, simulate, solveKick, fly, makeRng, previewPath, saveRule, zonePoint, aimError, GOAL_W } from '../js/physics.js';
import { LEVELS, RIVALS, REWARDS, PAGES, levelShot, buildShot, endlessShot } from '../js/levels.js';

const empty = buildShot({ type: 'rigore', ball: [0, 11] });
const exact = { exact: true };
const kick = (cfg, aim, power = 0.6, curl = 0, ctx = exact) => simulate(cfg, { aim, power, curl }, makeRng(1), ctx);

test('il pallone arriva dove si mira, con qualsiasi potenza ed effetto', () => {
  for (const l of LEVELS) {
    const cfg = { ...levelShot(l, 0), wind: 0 };
    for (const p of [0, 0.5, 1]) for (const e of [-1, 0, 1]) for (const aim of [[-3, 0.4], [0, 1.2], [3, 2]]) {
      const r = fly(cfg, solveKick(cfg, aim, p, e), e);
      assert.ok(Math.hypot(r.x - aim[0], r.y - aim[1]) < 0.12, `livello ${l.id} p${p} e${e} ${aim} -> ${r.x},${r.y}`);
    }
  }
});

test('porta vuota: gol dentro, fuori fuori, palo sul palo', () => {
  assert.equal(kick(empty, [0, 1]).outcome, 'gol');
  assert.equal(kick(empty, [3.4, 2.2]).outcome, 'gol');
  assert.equal(kick(empty, [4.2, 1]).outcome, 'fuori');
  assert.equal(kick(empty, [0, 2.9]).outcome, 'fuori');
  assert.ok(kick(empty, [GOAL_W / 2 + 0.06, 1]).touchedPost);
});

test('dopo un gol il pallone resta in rete', () => {
  const s = new Shot(empty, { aim: [2, 1.5], power: 1, curl: 0 }, makeRng(2), exact);
  for (let i = 0; i < 240 * 4; i++) s.step();
  assert.equal(s.outcome, 'gol');
  assert.ok(s.p[2] < 0 && s.p[2] > -2.1 && Math.abs(s.p[0]) < 3.66 && s.p[1] < 0.3, String(s.p));
});

test('il vento sposta il pallone e l’anteprima lo mostra', () => {
  const a = previewPath({ ...empty, wind: 6 }, [0, 1], 0.4, 0).at(-1);
  assert.ok(a[0] > 0.3);
  assert.ok(previewPath({ ...empty, wind: -6 }, [0, 1], 0.4, 0).at(-1)[0] < -0.3);
});

test('la barriera ferma il tiro dritto, l’effetto la aggira', () => {
  const cfg = { ...levelShot(LEVELS[4], 0), keeper: null };
  assert.equal(kick(cfg, [2.6, 0.9], 0.6, 0).outcome, 'barriera');
  const s = kick(cfg, [2.6, 0.9], 0.6, 1);
  assert.equal(s.outcome, 'gol');
  assert.equal(s.target, 0);
});

test('livello 4: il tocco morbido scavalca, il tiro forte no', () => {
  const cfg = { ...levelShot(LEVELS[3], 0), keeper: null };
  assert.equal(kick(cfg, [0, 1.9], 0.2).outcome, 'gol');
  assert.equal(kick(cfg, [0, 1], 0.9).outcome, 'barriera');
});

test('luna: rasoterra si passa sotto la barriera', () => {
  const cfg = { ...levelShot(LEVELS[9], 0), keeper: null };
  assert.equal(kick(cfg, [0, 0.4], 0.6).outcome, 'gol');
});

test('ogni tiro finisce sempre con un esito valido', () => {
  const ok = new Set(['gol', 'parata', 'palo', 'fuori', 'barriera', 'ostacolo']);
  const rng = makeRng(9);
  for (let i = 0; i < 1500; i++) {
    const cfg = i % 3 ? levelShot(LEVELS[i % 12], i % 5) : endlessShot(i % 40, i, rng).cfg;
    const s = simulate(cfg, { aim: [rng() * 8.4 - 4.2, 0.15 + rng() * 2.75], power: rng(), curl: rng() * 2 - 1 }, rng, { clock: rng() * 9 });
    assert.ok(ok.has(s.outcome), s.outcome);
    assert.ok(s.p.every(Number.isFinite));
  }
});

test('un bersaglio già colpito non conta due volte', () => {
  const cfg = levelShot(LEVELS[1], 0);
  assert.equal(kick(cfg, [2.9, 0.6]).target, 3);
  assert.equal(kick(cfg, [2.9, 0.6], 0.6, 0, { exact: true, doneTargets: new Set([3]) }).target, -1);
});

test('l’aiuto al tiro dimezza l’errore', () => {
  assert.equal(aimError({ ...empty, assist: true }, 0.9, 0.5), aimError(empty, 0.9, 0.5) / 2);
});

test('sfida ai rigori: la zona giusta para, quella opposta no', () => {
  assert.ok(saveRule([1, 0], [1, 0], 1));
  assert.ok(saveRule([1, 0], [1, 1], 0.4));
  assert.ok(!saveRule([1, 0], [1, 1], 0.8));
  assert.ok(!saveRule([-1, 0], [1, 0], 0));
  for (const save of [true, false]) {
    const s = simulate(empty.keeper ? empty : buildShot({ ...empty, keeper: [0.5, {}] }), { aim: zonePoint([1, 1]), power: 0.7, curl: 0 }, makeRng(3), { exact: true, scripted: { save, tgt: zonePoint([save ? 1 : -1, 1]) } });
    assert.equal(s.outcome, save ? 'parata' : 'gol');
  }
});

test('i dati della campagna sono coerenti', () => {
  assert.equal(LEVELS.length, 12);
  for (const l of LEVELS) {
    assert.ok(l.goal <= l.perfect && l.perfect <= l.shotsTotal);
    assert.ok(PAGES[l.page] && l.brief && l.keeperName);
  }
  assert.equal(new Set([...RIVALS, ...REWARDS].map((r) => r.id)).size, RIVALS.length + REWARDS.length);
});
