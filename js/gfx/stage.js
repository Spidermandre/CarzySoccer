// Il palco: mette in scena lo stato della fisica. Non decide mai nulla sul gioco.
import * as THREE from '../../vendor/three/three.min.js';
import { GOAL_W, GOAL_H, KEEPER_Z, BALL_R, keeperPose, wallFrame, wallJump, wallShift, moverX, swayX, RUNUP } from '../physics.js';
import { paperMaterial, disposeTree, part, merge, INK, CHALK, PINK, LACQUER, WATER } from './kit.js';
import { Puppet, wallManGeometry, polpettaMesh, ballMesh, goalGroup, targetMesh, bootMesh } from './puppets.js';
import { buildWorld } from './worlds.js';

const V = THREE.Vector3;
const { clamp, lerp } = THREE.MathUtils;
const ease = (u) => 1 - (1 - clamp(u, 0, 1)) ** 3;
const PARTY = [PINK, WATER, LACQUER, CHALK, '#5B7BE0'];
const BITS = 200, TRAIL = 26;

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  r.addColorStop(0, 'rgba(10,18,45,.62)'); r.addColorStop(0.55, 'rgba(10,18,45,.4)'); r.addColorStop(1, 'rgba(10,18,45,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 260);
    this.quality = 1; this.crowdSize = 260; this.reduced = false;
    this.time = 0; this.hype = 0; this.shake = 0; this.netT = 9;
    this.set = new THREE.Group(); this.scene.add(this.set);

    const shGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    this.shadows = new THREE.InstancedMesh(shGeo, this.shadowMat, 14); this.shadows.frustumCulled = false; this.shadows.renderOrder = 0;
    this.ballShadow = new THREE.Mesh(shGeo, this.shadowMat.clone()); this.ballShadow.renderOrder = 1;

    this.bits = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), BITS);
    this.bits.frustumCulled = false; this.bits.count = 0;
    this.bitData = [];
    this.dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true, opacity: 0.95, fog: false }), 40);
    this.dots.renderOrder = 5; this.dots.frustumCulled = false; this.dots.count = 0;

    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
    const ix = []; for (let i = 0; i < TRAIL - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } tg.setIndex(ix);
    this.trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false }));
    this.trail.frustumCulled = false; this.trail.visible = false; this.trailPts = [];

    this.boot = bootMesh(); this.boot.visible = false;
    this.scene.add(this.shadows, this.ballShadow, this.bits, this.dots, this.trail, this.boot);
    this.ballPos = new V(0, BALL_R, 11); this.spin = new THREE.Quaternion();
    this.camPos = new V(); this.camLook = new V();
    this.mode = 'tiro';
    this.frames = [];
  }

  // ---------- Allestimento ----------
  setWorld(name) {
    if (this.world?.name === name && this.world.size === this.crowdSize) return;
    if (this.world) { this.scene.remove(this.world.group); disposeTree(this.world.group); }
    this.world = buildWorld(name, this.crowdSize);
    this.world.size = this.crowdSize;
    this.scene.add(this.world.group);
    this.scene.fog = this.world.fog;
  }

  // mode: tiro (dietro al pallone), difesa (dietro la nostra porta), vetrina (ritratto)
  setup(cfg, { mode = 'tiro', skin = 'classico', trail = null, slippers = false, hat = null, kicker = null, keeperShirt } = {}) {
    this.cfg = cfg; this.mode = mode; this.trailSkin = trail;
    this.scene.remove(this.set); disposeTree(this.set);
    this.set = new THREE.Group(); this.scene.add(this.set);
    this.world.flip(mode === 'difesa');
    const s = cfg.goalScale;
    this.W = GOAL_W * s; this.H = GOAL_H * s;
    this.goal = goalGroup(this.W, this.H, s); this.set.add(this.goal);
    this.netT = 9; this.goal.userData.u.uT.value = 9;
    if (mode === 'difesa') this.goal.userData.net.material.opacity = 0.32;

    const flagGeo = merge([part(new THREE.PlaneGeometry(0.75, 0.4, 3, 1).translate(0.375, 0, 0), PINK)]);
    const flagMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.flags = [-1, 1].map((k) => {
      const g = new THREE.Group(); g.position.set(k * (this.W / 2 + 0.06), this.H + 0.12, 0);
      const pole = new THREE.Mesh(merge([part(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), INK, { at: [0, 0.35, 0] })]), paperMaterial());
      const f = new THREE.Mesh(flagGeo, flagMat); f.position.y = 0.52; g.add(pole, f); g.userData.f = f; this.set.add(g); return g;
    });

    this.ball = ballMesh(skin); this.set.add(this.ball);
    this.keeper = null;
    if (cfg.keeper) { this.keeper = new Puppet({ hat, slippers, shirt: keeperShirt }); this.set.add(this.keeper.root); }
    this.kicker = null;
    if (kicker) { this.kicker = new Puppet({ shirt: LACQUER, gloves: '#F2B68C', hat: kicker.hat, moustache: false }); this.set.add(this.kicker.root); }

    this.men = null; this.wallF = wallFrame(cfg);
    if (cfg.wall) {
      this.men = new THREE.InstancedMesh(wallManGeometry(cfg.wall.jump && this.world.name === 'cucina' ? 'popcorn' : null), paperMaterial(), cfg.wall.n);
      this.men.frustumCulled = false; this.set.add(this.men);
      this.hitMan = -1; this.hitT = 0;
    }
    this.movers = cfg.obstacles.map((o) => { const m = polpettaMesh(o); this.set.add(m); return m; });
    this.targets = cfg.targets.map((t, i) => { const m = targetMesh(cfg.targets.length > 1 ? i + 1 : 0, t.r); m.position.y = t.y; this.set.add(m); return m; });
    this.trailPts = []; this.trail.visible = false; this.boot.visible = false; this.dots.count = 0;
    this.ballPos.set(cfg.ball[0], BALL_R, cfg.ball[1]);
    this.lastBall = this.ballPos.clone();
    this.cel = 0; this.shotOver = 0;
    this.placeCamera(true);
  }

  // ---------- Camera ----------
  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(1, Math.round(this.canvas.parentElement.clientWidth || r.width)), h = Math.max(1, Math.round(this.canvas.parentElement.clientHeight || r.height));
    if (w === this.w && h === this.h && this.qApplied === this.quality) return;
    this.w = w; this.h = h; this.qApplied = this.quality;
    const pr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.5e6 / (w * h))) * this.quality;
    this.renderer.setPixelRatio(Math.max(0.5, pr));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.cfg) this.placeCamera(true);
  }

  placeCamera(reset) {
    const c = this.camera, a = c.aspect;
    c.near = 0.1;
    if (this.mode === 'vetrina') {
      c.fov = 36; this.camPos.set(0.75, 1.45, a > 0.7 ? 4.7 : 5.4); this.camLook.set(0, 1.22, 0);
    } else if (this.mode === 'difesa') {
      const D = clamp((this.W / 2 + 0.35) / (a * Math.tan(0.5)), 7, 16);
      c.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan((this.W / 2 + 0.35) / (a * D))), 30, 62);
      this.camPos.set(0, 3.4 + D * 0.12, -D); this.camLook.set(0, 1.0, 2);
    } else {
      const b = this.cfg.ball, L = Math.hypot(b[0], b[1]);
      const fk = this.cfg.type === 'punizione';
      const back = fk ? 5.5 : 4.5;
      const dx = b[0] / L, dz = b[1] / L;
      this.camPos.set(b[0] + dx * back, fk ? 3.3 : 2.2, b[1] + dz * back);
      const D = Math.hypot(this.camPos.x, this.camPos.z);
      const tanH = this.W / 2 / (0.84 * D);
      c.fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(tanH / a)), 45, 64);
      // inquadra insieme pallone e traversa
      const y = this.camPos.y;
      const down = Math.atan2(y - 0.1, back), half = THREE.MathUtils.degToRad(c.fov / 2);
      const pitch = down - half * (a > 1 ? 0.7 : fk ? 0.74 : 0.56);
      this.camLook.set(this.camPos.x - dx * 10, y - Math.tan(pitch) * 10, this.camPos.z - dz * 10);
    }
    if (reset) { this.cp = this.camPos.clone(); this.cl = this.camLook.clone(); }
    c.position.copy(this.cp); c.lookAt(this.cl); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }

  project(x, y, z) {
    const v = new V(x, y, z).project(this.camera);
    return [(v.x * 0.5 + 0.5) * this.w, (-v.y * 0.5 + 0.5) * this.h];
  }

  // Pixel -> punto sul piano della porta
  toGoalPlane(px, py) {
    const o = this.camera.position, d = new V((px / this.w) * 2 - 1, -(py / this.h) * 2 + 1, 0.5).unproject(this.camera).sub(o);
    const t = -o.z / d.z;
    return [o.x + d.x * t, o.y + d.y * t];
  }

  pixelsPerMeter() { const a = this.project(0, 1, 0), b = this.project(1, 1, 0); return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  // ---------- Effetti ----------
  burst(p, n, { colors = PARTY, speed = 5, up = 4, spread = 0.2, life = 1.8, dir = null, size = 1 } = {}) {
    if (this.reduced) return;
    n = Math.round(n * (this.quality < 0.7 ? 0.5 : 1));
    for (let i = 0; i < n && this.bitData.length < BITS; i++) {
      const a = Math.random() * 6.283, s = speed * (0.3 + Math.random() * 0.7);
      this.bitData.push({
        p: new V(p[0] + (Math.random() - 0.5) * spread, p[1] + (Math.random() - 0.5) * spread, p[2] + (Math.random() - 0.5) * spread),
        v: new V(Math.cos(a) * s * (dir ? 0.4 : 1) + (dir?.[0] ?? 0), up * (0.4 + Math.random()), Math.sin(a) * s * (dir ? 0.4 : 1) + (dir?.[2] ?? 0)),
        r: new V(Math.random() * 6, Math.random() * 6, Math.random() * 6), w: (Math.random() - 0.5) * 14,
        t: life * (0.6 + Math.random() * 0.4), life, size, c: new THREE.Color(colors[(Math.random() * colors.length) | 0]),
      });
    }
  }

  onEvent(e) {
    if (e.type === 'calcio') this.burst(e.p, 10, { colors: ['#3F7A3A', '#6B4A2B'], speed: 1.5, up: 2.2, life: 0.7, size: 0.7 });
    if (e.type === 'palo') { this.burst(e.p, 18, { colors: [CHALK], speed: 2.5, up: 2, life: 0.8, size: 0.6 }); this.postT = 0; this.kickShake(0.035); }
    if (e.type === 'rete') { this.netT = 0; this.goal.userData.u.uHit.value.set(...e.p); }
    if (e.type === 'bersaglio') { this.burst(e.p, 24, { colors: ['#FFC928', CHALK], speed: 3, up: 3, life: 1 }); this.popTarget = { i: e.i, t: 0 }; }
    if (e.type === 'barriera') { this.hitMan = e.man; this.hitT = 0; }
    if (e.type === 'parata') this.kickShake(0.02);
    if (e.type === 'esito' && e.kind === 'gol') {
      this.hype = 1; this.kickShake(0.04);
      const s = this.camera.aspect < 0.8 ? 2.6 : this.W / 2 + 0.3;
      this.burst([-s, 0.4, 0.4], 75, { speed: 2.4, up: 6.5, dir: [-0.6, 0, 1] });
      this.burst([s, 0.4, 0.4], 75, { speed: 2.4, up: 6.5, dir: [0.6, 0, 1] });
    }
  }

  kickShake(a) { if (!this.reduced) this.shake = Math.max(this.shake, a); }

  showPreview(path, fraction) {
    if (!path) { this.dots.count = 0; return; }
    const n = Math.min(36, Math.max(4, Math.round(path.length * 0.45)));
    const end = (path.length - 1) * fraction, m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const f = ((i + 1) / n) * end, a = path[Math.floor(f)], b = path[Math.min(path.length - 1, Math.ceil(f))], u = f % 1;
      const s = 0.7 + (i / n) * 0.8;
      m.makeScale(s, s, s).setPosition(lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u));
      this.dots.setMatrixAt(i, m);
    }
    this.dots.count = n; this.dots.instanceMatrix.needsUpdate = true;
  }

  // ---------- Fotogramma ----------
  // s: { shot, clock, frozen, doneTargets, scripted... }
  update(dt, s) {
    this.time += dt;
    const { cfg, reduced } = this;
    const shot = s.shot, t = shot ? shot.t : -RUNUP;
    const clock = shot ? shot.clock() : s.clock;
    const live = shot && shot.kicked;
    if (!cfg) return;

    // pallone
    const showcase = this.mode === 'vetrina';
    if (showcase) this.ballPos.set(0.02, 2.12 + (reduced ? 0 : Math.abs(Math.sin(this.time * 3.2)) * 0.5), 0);
    else if (live) this.ballPos.set(...shot.p);
    else this.ballPos.set(cfg.ball[0], BALL_R, cfg.ball[1]);

    // portiere
    if (this.keeper) {
      const k = this.keeper, S = cfg.keeper.scale, kp = shot?.keeper;
      if (showcase) k.idle(dt, { still: reduced, look: [0, 4], tell: Math.sin(this.time * 1.6) * 0.3 * (reduced ? 0 : 1) });
      else if (!shot || t < kp.t0) {
        const x = shot ? kp.x0 : swayX(cfg.keeper, s.clock, s.frozen);
        const warn = shot ? clamp((t - (kp.t0 - 0.12)) / 0.12, 0, 1) : 0;
        k.idle(dt, { x, z: KEEPER_Z, scale: S, tell: warn * Math.sign(kp ? kp.tgt[0] - kp.x0 : 0), still: reduced, look: [this.ballPos.x * 0.3, 1] });
        this.saveX = x;
      } else {
        const pose = keeperPose(kp, t);
        const D = Math.min(kp.reach, Math.hypot(kp.tgt[0] - kp.x0, kp.tgt[1] - S));
        const done = kp.t0 + 0.1 + D / kp.V;
        const air = Math.max(0, t - done - 0.12);
        if (shot.outcome === 'gol') this.cel += dt;
        const upright = pose.d < 0.7 * S;
        if (this.cel > 0.7 && upright) k.idle(dt, { x: kp.x0, z: KEEPER_Z, scale: S, still: true });
        else k.dive(pose, { x0: kp.x0, z: KEEPER_Z, scale: S, fall: 0.5 * cfg.g * air * air });
        if (this.cel > 0.5 && !reduced) k.head.rotation.y = Math.min(6.283, (this.cel - 0.5) * 9);
        if (shot.held) k.gloves(this.ballPos);
      }
    }

    // tiratore (solo quando in porta ci siamo noi)
    if (this.kicker) this.kicker.run(shot ? clamp((t + RUNUP) / RUNUP, 0, 1) : 0, { x: cfg.ball[0], z: cfg.ball[1], hint: s.hint ?? 0, dt: reduced ? 0 : dt });

    // rotazione del pallone
    const mv = this.ballPos.clone().sub(this.lastBall); const dist = mv.length();
    if (dist > 1e-4 && dist < 3) {
      const ax = new V(mv.z, (shot?.curl ?? 0) * -dist * 1.4, -mv.x).normalize();
      this.spin.premultiply(new THREE.Quaternion().setFromAxisAngle(ax, Math.min(0.9, dist / 0.3)));
    }
    this.lastBall.copy(this.ballPos);
    this.ball.position.copy(this.ballPos); this.ball.position.y += 0.03; this.ball.quaternion.copy(this.spin);

    // barriera
    if (this.men) {
      const o = new THREE.Object3D(), w = cfg.wall, F = this.wallF;
      const jump = live ? wallJump(w, t) : 0, crouch = shot && w.jump && t < 0.1 && t > -0.15 ? 0.93 : 1;
      const shift = s.frozen ? 0 : wallShift(w, clock);
      this.wallShift = shift; this.wallJumpY = jump;
      this.hitT += dt;
      for (let i = 0; i < w.n; i++) {
        const l = (i - (w.n - 1) / 2) * 0.52 + shift;
        o.position.set(F.x + F.px * l, jump, F.z + F.pz * l);
        const wob = i === this.hitMan ? Math.sin(this.hitT * 14) * Math.exp(-this.hitT * 3) * 0.35 : 0;
        const breathe = reduced ? 0 : Math.sin(this.time * 3 + i) * 0.012;
        o.rotation.set(-wob, Math.atan2(-F.ux, -F.uz), breathe + (jump ? Math.sin(i * 9) * 0.08 : 0));
        o.scale.set(1.08, (F.height / 1.85) * crouch, 1);
        o.updateMatrix(); this.men.setMatrixAt(i, o.matrix);
      }
      this.men.instanceMatrix.needsUpdate = true;
    }

    // polpette e bersagli
    this.movers.forEach((m, i) => { const x = moverX(cfg.obstacles[i], clock, s.frozen); m.userData.body.rotation.z = -x / (cfg.obstacles[i].w / 2); m.position.x = x; });
    this.targets.forEach((m, i) => {
      m.position.x = moverX(cfg.targets[i], clock, s.frozen);
      let sc = s.doneTargets?.has(i) ? 0 : 1;
      if (this.popTarget?.i === i) { this.popTarget.t += dt; sc = reduced ? 1 : 1 + Math.sin(Math.min(1, this.popTarget.t * 3) * Math.PI) * 0.5; if (this.popTarget.t > 1.5) this.popTarget = null; }
      m.scale.setScalar(Math.max(0.001, sc));
    });

    // porta, rete, bandierine
    this.netT += dt; this.goal.userData.u.uT.value = reduced ? 9 : this.netT;
    this.postT = (this.postT ?? 9) + dt;
    this.goal.userData.posts.position.x = reduced ? 0 : Math.sin(this.postT * 90) * 0.03 * Math.exp(-this.postT * 9);
    const wind = cfg.wind;
    this.flags.forEach((g, i) => {
      const f = g.userData.f, sw = reduced ? 0 : Math.sin(this.time * (4 + Math.abs(wind)) + i * 2);
      f.rotation.set(0, (wind < 0 ? Math.PI : 0) + sw * 0.25, wind ? 0 : -1.25);
      if (wind) f.rotation.z = -Math.max(0, 0.9 - Math.abs(wind) * 0.14);
      f.scale.x = 0.7 + Math.min(0.6, Math.abs(wind) * 0.08);
    });

    this._boot(shot, t);
    this._trail(dt, live && !shot.held && !(shot.outcome && shot.t > 3), shot);
    this._bits(dt);
    this._shadows();

    // pubblico e mondo
    this.hype = Math.max(0, this.hype - dt * 0.4);
    const u = this.world.people.userData.u;
    u.uTime.value = reduced ? 0 : this.time * (1 + this.hype); u.uAmp.value = reduced ? 0 : 0.06 + this.hype * 0.4;
    if (!reduced && this.quality > 0.65) this.world.tick(this.time);

    this._camera(dt, shot, t);
  }

  _boot(shot, t) {
    const b = this.boot, on = shot && !this.kicker && t > -0.24 && t < 0.3 && this.mode === 'tiro';
    b.visible = !!on;
    if (!on) return;
    const [x, z] = this.cfg.ball;
    b.position.set(x + 0.12, 1.25, z + 0.42);
    const u = (t + 0.24) / 0.24;
    b.rotation.set(t < 0 ? lerp(-1.25, 0, u * u) : Math.min(0.9, t * 6), 0, 0);
    b.scale.setScalar(t < 0.05 ? 1 : Math.max(0.001, 1 - (t - 0.05) / 0.25));
  }

  _trail(dt, live, shot) {
    const T = this.trailPts;
    if (live) { T.unshift(this.ballPos.clone()); if (T.length > TRAIL) T.length = TRAIL; } else if (T.length) T.pop();
    this.trail.visible = T.length > 2;
    if (!this.trail.visible) return;
    const pos = this.trail.geometry.attributes.position, col = this.trail.geometry.attributes.color, side = new V(), view = new V(), c = new THREE.Color(), c2 = new THREE.Color(LACQUER);
    const fire = this.trailSkin === 'fuoco';
    c.set(fire ? '#FFC928' : Math.abs(shot?.input.curl ?? 0) > 0.4 ? PINK : CHALK);
    for (let i = 0; i < TRAIL; i++) {
      const p = T[Math.min(i, T.length - 1)], q = T[Math.min(i + 1, T.length - 1)], r = T[Math.max(0, Math.min(i, T.length - 1) - 1)];
      side.copy(r).sub(q).cross(view.copy(this.camera.position).sub(p)).normalize().multiplyScalar((fire ? 0.14 : 0.09) * (1 - i / TRAIL) * (i < T.length ? 1 : 0));
      pos.setXYZ(i * 2, p.x + side.x, p.y + side.y + 0.03, p.z + side.z); pos.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y + 0.03, p.z - side.z);
      const k = c.clone().lerp(c2, fire ? i / TRAIL : 0); k.toArray(col.array, i * 6); k.toArray(col.array, i * 6 + 3);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }

  _bits(dt) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V();
    this.bitData = this.bitData.filter((b) => (b.t -= dt) > 0);
    this.bitData.forEach((b, i) => {
      b.v.y -= 6.5 * dt; b.v.multiplyScalar(Math.exp(-1.1 * dt)); b.p.addScaledVector(b.v, dt); if (b.p.y < 0.02) { b.p.y = 0.02; b.v.set(0, 0, 0); b.w = 0; }
      b.r.x += b.w * dt; b.r.y += b.w * 0.7 * dt;
      q.setFromEuler(e.set(b.r.x, b.r.y, b.r.z)); s.setScalar(b.size * Math.min(1, b.t * 4));
      this.bits.setMatrixAt(i, m.compose(b.p, q, s)); this.bits.setColorAt(i, b.c);
    });
    this.bits.count = this.bitData.length;
    if (this.bitData.length) { this.bits.instanceMatrix.needsUpdate = true; this.bits.instanceColor.needsUpdate = true; }
  }

  _shadows() {
    const m = new THREE.Matrix4(); let n = 0;
    const put = (x, z, w, d = w) => { this.shadows.setMatrixAt(n++, m.makeScale(w, 1, d).setPosition(x, 0.02, z)); };
    if (this.keeper) { const r = this.keeper.root, S = r.scale.x, l = Math.sin(-r.rotation.z); put(r.position.x + l * 0.95 * S, r.position.z, (1.1 + Math.abs(l) * 1.4) * S, 0.8 * S); }
    if (this.kicker) put(this.kicker.root.position.x, this.kicker.root.position.z, 1.1);
    this.movers.forEach((o) => put(o.position.x, o.position.z, 1.9, 1.2));
    if (this.men) for (let i = 0; i < this.cfg.wall.n; i++) { const F = this.wallF, l = (i - (this.cfg.wall.n - 1) / 2) * 0.52 + this.wallShift; put(F.x + F.px * l, F.z + F.pz * l, 0.85 * (1 - this.wallJumpY * 0.25)); }
    this.shadows.count = n; this.shadows.instanceMatrix.needsUpdate = true;
    const h = Math.max(0, this.ballPos.y), k = 0.42 + h * 0.22;
    this.ballShadow.position.set(this.ballPos.x, 0.03, this.ballPos.z); this.ballShadow.scale.set(k, 1, k);
    this.ballShadow.material.opacity = clamp(1 - h * 0.18, 0.35, 1);
  }

  _camera(dt, shot, t) {
    const c = this.camera, pos = this.camPos.clone(), look = this.camLook.clone();
    if (!this.reduced && this.mode === 'tiro' && shot?.kicked) {
      const push = ease(t / 0.9) * 0.2;
      pos.lerp(new V(0, pos.y, 0), push);
      if (shot.outcome === 'gol') {
        this.shotOver += dt;
        const u = ease(this.shotOver / 0.8), side = Math.sign(shot.crossed?.[0] || 1);
        const wide = c.aspect < 0.8 ? 12 : 8;
        pos.lerp(new V(side * 1.6, 1.8, wide), u);
        look.lerp(new V(this.ballPos.x * 0.5, 1.15, -0.5), u);
      }
    }
    if (!shot) this.shotOver = 0;
    this.cp.copy(pos); this.cl.copy(look);
    if (this.shake > 0.001) { pos.x += (Math.random() - 0.5) * this.shake * 2; pos.y += (Math.random() - 0.5) * this.shake * 2; this.shake *= Math.exp(-dt * 11); }
    c.position.copy(pos); c.lookAt(look);
  }

  render() { this.renderer.render(this.scene, this.camera); }

  // Se il computer fatica, si abbassa la risoluzione. Da chiamare tra un tiro e l'altro.
  measure(ms) { if (ms < 200) this.frames.push(ms); if (this.frames.length > 120) this.frames.shift(); }
  adapt() {
    if (this.frames.length < 80) return false;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.frames = [];
    if (avg < 21) return false;
    if (this.beforeDrop && avg > this.beforeDrop * 0.92) { this.quality = this.savedQuality; this.stopAdapt = true; this.resize(); return false; }
    if (this.stopAdapt || this.quality < 0.5) return false;
    this.beforeDrop = avg; this.savedQuality = this.quality;
    this.quality *= 0.8; this.resize();
    return true;
  }
}
