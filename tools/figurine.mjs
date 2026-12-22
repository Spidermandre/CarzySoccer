// Fotografa le 12 figurine e l'icona dentro il mondo 3D del gioco. Serve Playwright: node tools/figurine.mjs <cartella>
import { createRequire } from 'node:module';
import { serve } from '../tests/server.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] ?? '.';
const s = await serve(0), url = `http://localhost:${s.address().port}/`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 720, height: 960 } });
page.on('pageerror', (e) => console.log(e.message));
await page.route('**/posa', (r) => r.fulfill({ contentType: 'text/html', body: '<style>body{margin:0}#p{width:100vw;height:100vh}canvas{display:block;width:100%;height:100%}</style><div id=p><canvas id=c></canvas></div>' }));
await page.goto(`${url}posa`);
await page.evaluate(async () => {
  const { Stage } = await import('/js/gfx/stage.js');
  const { LEVELS, PAGES, levelShot, buildShot } = await import('/js/levels.js');
  const S = new Stage(document.getElementById('c'));
  S.reduced = true;
  window.pose = (id, o) => {
    const l = LEVELS[id - 1], cfg = buildShot(levelShot(l, 0), o.cfg ?? {});
    S.setWorld(o.scene ?? PAGES[l.page].scene); S.resize();
    S.setup({ ...cfg, keeper: o.noKeeper ? null : cfg.keeper ?? { scale: 1 } }, { mode: 'vetrina', hat: o.hat ?? l.hat, slippers: o.slippers, skin: o.skin });
    S.time = o.t ?? 2; S.update(0, { clock: 0 }); S.world.tick(o.t ?? 2);
    S.goal.visible = !!o.goal; S.flags.forEach((f) => { f.visible = false; });
    S.targets.forEach((t) => { t.visible = false; });
    S.ball.visible = !!o.ball; if (o.ball) S.ball.position.set(...o.ball);
    if (S.keeper) {
      const k = S.keeper;
      k.idle(0, { scale: o.scale ?? 1, tell: o.tell ?? 0, armsUp: o.arms ?? 0, look: [0, 1.6] });
      k.root.position.y = o.y ?? 0; k.root.rotation.set(0, o.turn ?? 0, o.lean ?? 0);
      if (o.kick) { k.legs[0].rotation.z = -0.7; k.legs[1].rotation.z = 0.7; }
    }
    if (S.men) {
      const O = S.men.matrix.constructor, m = new O(), r = new O();
      for (let i = 0; i < cfg.wall.n; i++) { const c = i - (cfg.wall.n - 1) / 2; m.makeTranslation(c * 0.56, o.menY ? o.menY(i) : 0, Math.abs(c) * -0.25).multiply(r.makeRotationZ(o.menTilt ? o.menTilt(i) : 0)).multiply(r.makeScale(1.08, (cfg.wall.height ?? 1.85) / 1.85, 1)); S.men.setMatrixAt(i, m); }
      S.men.instanceMatrix.needsUpdate = true;
    }
    S.movers.forEach((m, i) => { m.visible = i === 0; m.position.set(o.meat?.[0] ?? 0, o.meat?.[1] ?? 0.75, o.meat?.[2] ?? 0); });
    S.shadows.visible = false; S.ballShadow.visible = false;
    S.camera.fov = o.fov ?? 40; S.camera.position.set(...o.cam); S.camera.lookAt(...o.look); S.camera.updateProjectionMatrix();
    S.render();
  };
});
const P = {
  1: { cam: [0.5, 0.75, 2.5], look: [0, 1.5, 0], tell: 0.3 },
  2: { cam: [-0.6, 0.6, 2.9], look: [0, 1.4, 0], slippers: true, arms: 0.75, ball: [0.62, 2.35, 0.1] },
  3: { cam: [0.7, 0.5, 4.1], look: [0.55, 1.65, 0], lean: -0.6, y: 0.5, kick: true, arms: 0.5 },
  4: { cam: [0.4, 0.8, 3], look: [0, 1.45, 0], noKeeper: true, cfg: { wall: { n: 4, side: 0 } } },
  5: { cam: [-0.7, 0.4, 3.3], look: [0, 1.95, 0], noKeeper: true, cfg: { wall: { n: 3, side: 0, height: 2.8 } } },
  6: { cam: [-0.5, 0.65, 2.7], look: [0.05, 1.5, 0], lean: 0.28, arms: 0.4, ball: [-0.75, 2.1, 0.2] },
  7: { cam: [0.3, 0.7, 4], look: [0.1, 1.45, 0], meat: [0.6, 0.75, 0.5], arms: 0.8, tell: -0.6 },
  8: { cam: [0.3, 0.5, 3.4], look: [0, 1.75, 0], noKeeper: true, cfg: { wall: { n: 3, side: 0, jump: 0.4 } }, },
  9: { cam: [-0.7, 0.6, 2.5], look: [0, 1.55, 0], arms: 1, tell: -0.4 },
  10: { cam: [0.3, 0.3, 3.7], look: [0, 2.05, 0], y: 0.75, lean: 0.35, kick: true, arms: 0.6, ball: [0.9, 1.3, 0.3], skin: 'pianeta' },
  11: { cam: [0.7, 0.25, 3.7], look: [0, 2.0, 0], scale: 1.65, tell: 0.2 },
  12: { cam: [0.35, 0.55, 2.9], look: [0, 1.65, 0], arms: 1, skin: 'oro', ball: [0, 2.55, 0], tell: 0.1 },
};
for (const [id, o] of Object.entries(P)) {
  if (id === '8') await page.evaluate(([i, q]) => pose(i, { ...q, menY: (k) => [0.35, 0.7, 0.25][k], menTilt: (k) => [0.2, -0.08, -0.22][k] }), [+id, o]);
  else await page.evaluate(([i, q]) => pose(i, q), [+id, o]);
  await page.screenshot({ path: `${out}/${id.padStart(2, '0')}.png` });
}
await page.setViewportSize({ width: 1024, height: 1024 });
await page.evaluate(() => pose(1, { cam: [0.25, 1.35, 1.75], look: [0, 1.6, 0], fov: 36 }));
await page.screenshot({ path: `${out}/icona.png` });
await b.close(); s.close();
