// Prove nel browser vero: node tests/e2e.mjs [percorso di axe.min.js]. Serve Playwright.
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { serve } from './server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const axe = process.argv[2] && await readFile(process.argv[2], 'utf8');
const server = await serve(0), url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

let lastPage;
async function open({ w = 900, h = 600, touch = false, path = '', reduced = false, seed } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, reducedMotion: reduced ? 'reduce' : 'no-preference', bypassCSP: true });
  const p = await ctx.newPage();
  p.errors = []; lastPage = p;
  p.on('pageerror', (e) => p.errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && p.errors.push(m.text()));
  if (seed) await p.addInitScript((d) => { if (!localStorage.length) localStorage.setItem('carzysoccer-v1', JSON.stringify(d)); }, seed);
  await p.goto(url + path); await p.waitForFunction('window.__gioco');
  p.st = () => p.evaluate(() => __gioco.stato());
  p.phase = (f, t = 25000) => p.waitForFunction((x) => [].concat(x).includes(__gioco.stato().fase), f, { timeout: t });
  // accelera la partita: la grafica software dei test è lenta
  p.fast = () => p.evaluate(() => { const g = __gioco.game, f = g.frame.bind(g); g.frame = (dt) => { for (let i = 0; i < 4; i++) f(dt); }; });
  p.done = async () => { assert.deepEqual(p.errors, []); await ctx.close(); };
  return p;
}
const got = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, { best: 5, got: true, lucky: i % 3 === 0, fails: 0 }]));

const tests = {
  async 'tastiera: un livello intero, dal menu al risultato'() {
    const p = await open(); await p.fast();
    await p.focus('#gioca'); await p.keyboard.press('Enter');
    for (let i = 0; i < 5; i++) {
      await p.phase(['mira', 'fine']); if ((await p.st()).fase === 'fine') break;
      for (let k = 0; k < 6; k++) await p.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight');
      const now = await p.evaluate(() => { __gioco.game._tiri = (__gioco.game._tiri ?? 0) + 1; return __gioco.stato().risultati.length; });
      await p.keyboard.down('Space'); await p.waitForFunction(() => __gioco.stato().potenza > 0.4, null, { polling: 5 }); await p.waitForTimeout(40); await p.keyboard.up('Space');
      await p.waitForFunction((n) => __gioco.stato().risultati.length > n, now, { timeout: 25000 });
      assert.match(await p.textContent('#esito'), /^$|Gol|Parata|Palo|Fuori/);
      await p.waitForFunction((n) => __gioco.stato().fase === 'fine' || (__gioco.stato().fase === 'mira'), null, { timeout: 25000 });
    }
    await p.phase('fine');
    assert.ok(await p.isVisible('#d-fine')); assert.match(await p.textContent('#f-titolo'), /Celo|Luccicante|Manca/);
    assert.equal(await p.evaluate(() => !!document.activeElement.closest('#d-fine')), true);
    await p.done();
  },
  async 'mouse: mira, effetto, tiro e annullamento'() {
    const p = await open(); await p.click('#gioca'); await p.phase('mira');
    await p.mouse.move(500, 160); const a = (await p.st()).mira; assert.ok(a[0] > 0);
    await p.mouse.down(); await p.waitForTimeout(250); await p.mouse.move(560, 160); await p.waitForTimeout(60);
    let s = await p.st(); assert.equal(s.fase, 'carica'); assert.ok(s.effetto > 0.2); assert.deepEqual(s.mira, a);
    await p.mouse.move(500, 300); await p.mouse.up(); s = await p.st(); assert.equal(s.fase, 'mira', 'annullato trascinando giù');
    await p.mouse.down(); await p.waitForTimeout(200); await p.keyboard.press('Escape'); assert.equal((await p.st()).fase, 'mira'); await p.mouse.up();
    await p.mouse.down(); await p.waitForTimeout(300); await p.mouse.up(); assert.equal((await p.st()).fase, 'volo');
    await p.done();
  },
  async 'dita: si trascina per mirare e si tiene il pallone per tirare'() {
    const p = await open({ w: 393, h: 852, touch: true }); await p.tap('#gioca'); await p.phase('mira');
    const c = await p.context().newCDPSession(p), T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await T('touchStart', 80, 700); for (let i = 1; i < 8; i++) await T('touchMove', 80 + i * 10, 700 - i * 4); await T('touchEnd');
    const s = await p.st(); assert.ok(s.mira[0] > 0.8 && s.mira[1] > 1.2, JSON.stringify(s.mira));
    const b = await p.evaluate(() => __gioco.stage.project(0, 0.11, 11));
    await T('touchStart', ...b); await p.waitForTimeout(350); await T('touchMove', b[0] + 40, b[1]); await p.waitForTimeout(50);
    assert.ok((await p.st()).effetto > 0.3); await T('touchEnd'); assert.equal((await p.st()).fase, 'volo');
    await p.done();
  },
  async 'pulsanti: si tira senza trascinare, e i comandi hanno testi'() {
    const p = await open({ w: 393, h: 852 });
    await p.keyboard.press('Tab'); await p.keyboard.press('Shift+Tab'); await p.focus('#salta'); await p.keyboard.press('Enter');
    await p.phase('mira');
    await p.click('[aria-label="Più a destra: direzione"]'); await p.click('[aria-label="Più: potenza"]');
    assert.equal(await p.getAttribute('#c-direzione', 'aria-valuetext'), '0,3 metri a destra');
    assert.equal(await p.getAttribute('#c-potenza', 'aria-valuetext'), '55 per cento');
    await p.click('#comandi button[type=submit]'); assert.equal((await p.st()).fase, 'volo');
    await p.done();
  },
  async 'un tasto: dal menu al tiro usando solo Spazio'() {
    const p = await open({ path: '?modo=untasto' });
    await p.evaluate(() => { __gioco.data.opt.scan = 0.9; });
    const until = async (f, t = 30000) => { const end = Date.now() + t; while (Date.now() < end) { if (await p.evaluate(f)) return; await p.waitForTimeout(20); } throw new Error('scansione bloccata: ' + f); };
    await until(() => document.querySelector('#gioca').classList.contains('scan')); await p.waitForTimeout(50); await p.keyboard.press('Space');
    await p.phase('mira');
    for (const want of ['Angolo destro', 'Bassa', 'Media', 'Tira']) { await until(`document.querySelector('#u-voci .ora')?.textContent === '${want}'`); await p.waitForTimeout(320); await until(`document.querySelector('#u-voci .ora')?.textContent === '${want}'`); await p.keyboard.press('Space'); }
    await p.waitForFunction(() => ['volo', 'esito'].includes(__gioco.stato().fase));
    assert.ok((await p.st()).mira[0] > 3);
    await p.done();
  },
  async 'pausa: Esc ferma tutto e restituisce il focus'() {
    const p = await open(); await p.click('#gioca'); await p.phase('mira'); await p.keyboard.press('Escape');
    assert.equal((await p.st()).pausa, true); assert.ok(await p.isVisible('#d-opzioni'));
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    assert.equal((await p.st()).pausa, false); assert.equal(await p.evaluate(() => document.activeElement.id), 'campo');
    await p.keyboard.press('Escape'); await p.click('#esci'); assert.ok(await p.isVisible('#s-album'));
    await p.done();
  },
  async 'tempo limite: parte da solo, ma non con "Senza fretta"'() {
    const p = await open({ seed: { levels: got(8) } }); await p.click('#gioca'); await p.phase('mira'); await p.fast();
    await p.waitForTimeout(400); assert.equal((await p.st()).tempo, 6, 'il conto parte dal primo comando');
    await p.keyboard.press('ArrowRight'); await p.phase(['volo', 'esito'], 15000);
    await p.done();
    const q = await open({ seed: { levels: got(8), opt: { calmTime: true } } }); await q.click('#gioca'); await q.phase('mira'); assert.equal((await q.st()).tempo, null); await q.done();
  },
  async 'sfida ai rigori fino alla fine'() {
    const p = await open(); await p.fast(); await p.click('#vai-sfida'); await p.click('#rivali button');
    let saves = 0;
    for (let i = 0; i < 60; i++) {
      await p.phase(['mira', 'attesa', 'fine'], 30000); const s = await p.st();
      if (s.fase === 'fine') break;
      if (s.fase === 'attesa') { await p.keyboard.press(i % 4 ? 'ArrowLeft' : 'ArrowRight'); saves++; assert.ok((await p.st()).scelta); }
      else await p.evaluate(() => { const g = __gioco.game; g.setAim(3, 0.6); g.setPower(0.7); g.shoot(); });
      await p.phase(['esito', 'fine'], 30000); await p.waitForFunction(() => __gioco.stato().fase !== 'esito', null, { timeout: 30000 });
    }
    await p.phase('fine'); assert.ok(saves >= 3); assert.match(await p.textContent('#f-testo'), /\d a \d contro/);
    await p.done();
  },
  async 'serie infinita: tre errori e finisce, il record resta'() {
    const p = await open(); await p.fast(); await p.click('#vai-serie');
    for (let i = 0; i < 40; i++) {
      await p.phase(['mira', 'fine'], 30000); if ((await p.st()).fase === 'fine') break;
      await p.evaluate((n) => { const g = __gioco.game; g.setAim(n === 0 ? 3 : 0, n === 0 ? 0.5 : 2.9); g.setPower(0.5); if (n === 0) { g.cfg.keeper.V = 0.01; g.cfg.wall = null; } g.shoot(); }, i);
      await p.phase(['esito'], 30000); await p.waitForFunction(() => __gioco.stato().fase !== 'esito', null, { timeout: 30000 });
    }
    await p.phase('fine'); assert.match(await p.textContent('#f-testo'), /100 punti|1\d\d punti/);
    await p.click('#f-azioni button:last-child'); await p.reload(); await p.waitForFunction('window.__gioco'); assert.match(await p.textContent('#record-serie'), /Record 1/);
    await p.done();
  },
  async 'tutti i 12 livelli si aprono e si tirano'() {
    const p = await open({ seed: { levels: got(12), beaten: ['zanzara'], serie: { record: 900, goals: 16 }, skin: 'pianeta', trail: 'fuoco', slippers: true } }); await p.fast();
    for (let id = 1; id <= 12; id++) for (let i = 0; i < (id === 12 ? 5 : 1); i++) {
      if (!i) await p.evaluate((n) => __gioco.game.startLevel(n), id);
      await p.phase('mira'); await p.evaluate(() => { const g = __gioco.game; g.setAim(2.8, 0.5); g.setPower(0.6); g.setCurl(0.7); g.shoot(); });
      await p.phase('esito', 30000); await p.waitForFunction(() => __gioco.stato().fase !== 'esito', null, { timeout: 30000 });
    }
    await p.done();
  },
  async 'movimento ridotto: la camera non si muove'() {
    const p = await open({ reduced: true }); await p.click('#gioca'); await p.phase('mira'); const a = (await p.st()).camera;
    await p.evaluate(() => { const g = __gioco.game; g.setAim(0, 2.9); g.shoot(); }); await p.phase('esito'); assert.deepEqual((await p.st()).camera, a);
    await p.done();
  },
  async 'schermi: niente scorrimento laterale, bottoni comodi'() {
    for (const [w, h] of [[320, 568], [393, 852], [852, 393], [1280, 760]]) {
      const p = await open({ w, h, seed: { levels: got(5) } });
      const check = async (where) => {
        const r = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll('button,select')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.id || b.textContent), out: [...document.querySelectorAll('.hud > *, .home button')].filter((b) => b.offsetParent && (b.getBoundingClientRect().right > innerWidth + 1 || b.getBoundingClientRect().left < 0)).map((b) => b.id) }));
        assert.ok(r.over <= 0, `${where} ${w}x${h} sborda di ${r.over}`); assert.deepEqual(r.small, [], `${where} ${w}x${h}`); assert.deepEqual(r.out, [], `${where} ${w}x${h}`);
      };
      await check('home'); await p.click('#vai-opzioni'); await check('opzioni'); await p.keyboard.press('Escape'); await p.click('#vai-album'); await check('album'); await p.click('#chiudi-album'); await p.click('#gioca'); await p.phase('mira'); await check('gioco');
      await p.done();
    }
  },
};
if (axe) tests['axe: nessuna violazione WCAG A/AA'] = async () => {
  const p = await open({ seed: { levels: got(4) } }); await p.evaluate(axe);
  const run = async (where) => { const v = await p.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r) => r.violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' | ')} ${x.nodes[0].failureSummary}`))); assert.deepEqual(v, [], where); };
  await run('home'); await p.click('#vai-opzioni'); await p.waitForTimeout(300); await run('opzioni'); await p.keyboard.press('Escape');
  await p.click('#vai-sfida'); await p.waitForTimeout(300); await run('rivali'); await p.keyboard.press('Escape');
  await p.click('#vai-album'); await run('album'); await p.click('#chiudi-album'); await p.click('#gioca'); await p.phase('mira'); await run('gioco');
  await p.evaluate(() => { __gioco.game.run.hits = 5; __gioco.game.run.i = 5; __gioco.game._endLevel(); }); await p.waitForTimeout(700); await run('risultato');
  await p.done();
};

// tre prove alla volta
const only = process.env.SOLO;
const queue = Object.entries(tests).filter(([n]) => !only || n.includes(only)); let bad = 0;
await Promise.all([0, 1, 2].map(async () => { for (let t; (t = queue.shift());) { const at = Date.now(); try { await t[1](); console.log(`ok  ${t[0]} (${((Date.now() - at) / 1000).toFixed(1)} s)`); } catch (e) { bad++; console.log(`NO  ${t[0]} ${lastPage?.errors.slice(0, 2)}\n    ${String(e.stack).split('\n').slice(0, 14).join('\n    ')}`); } } }));
await browser.close(); server.close();
console.log(bad ? `${bad} prove fallite` : 'Tutto a posto'); process.exit(bad ? 1 : 0);
