// Personaggi, pallone, porta, bersagli: tutto costruito a codice.
import * as THREE from '../../vendor/three/three.min.js';
import { part, merge, mesh, paperMaterial, box, ball, tube, cone, torus, INK, CHALK, KEEPER, TARGET, WALL, PINK, LACQUER, WATER, SKIN } from './kit.js';

const V = THREE.Vector3;
const PI = Math.PI;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

// ---------- Cappelli ----------
const HATS = {
  paglia: () => mesh([
    part(tube(0.44, 0.46, 0.04, 10), '#E9C46A', { at: [0, 0.2, 0], dent: 0.03 }),
    part(tube(0.2, 0.26, 0.2, 9), '#E9C46A', { at: [0, 0.3, 0] }),
    part(tube(0.265, 0.27, 0.06, 9), LACQUER, { at: [0, 0.24, 0] }),
    part(box(0.2, 0.13, 0.05), INK, { at: [-0.12, 0.04, 0.27] }),
    part(box(0.2, 0.13, 0.05), INK, { at: [0.12, 0.04, 0.27] }),
    part(box(0.12, 0.03, 0.05), INK, { at: [0, 0.07, 0.27] }),
  ]),
  cilindro: () => mesh([
    part(tube(0.36, 0.36, 0.035, 10), INK, { at: [0, 0.2, 0] }),
    part(tube(0.25, 0.21, 0.42, 9), INK, { at: [0, 0.42, 0], dent: 0.03 }),
    part(tube(0.225, 0.22, 0.07, 9), PINK, { at: [0, 0.26, 0] }),
  ]),
  capitano: () => mesh([
    part(tube(0.34, 0.25, 0.14, 9), CHALK, { at: [0, 0.3, 0], dent: 0.02 }),
    part(tube(0.26, 0.26, 0.09, 9), INK, { at: [0, 0.21, 0] }),
    part(box(0.34, 0.03, 0.2), INK, { at: [0, 0.18, 0.28], rot: [0.25, 0, 0] }),
    part(ball(0.05, 0), LACQUER, { at: [0, 0.29, 0.31] }),
  ]),
  cuoco: () => mesh([
    part(tube(0.25, 0.23, 0.22, 9), CHALK, { at: [0, 0.28, 0] }),
    part(ball(0.21), CHALK, { at: [-0.13, 0.47, 0], dent: 0.04 }),
    part(ball(0.21), CHALK, { at: [0.13, 0.47, 0.03], dent: 0.04 }),
    part(ball(0.2), CHALK, { at: [0, 0.53, -0.08], dent: 0.04 }),
  ]),
  corona: () => mesh([
    part(tube(0.27, 0.25, 0.14, 8), '#E9A800', { at: [0, 0.25, 0] }),
    ...Array.from({ length: 8 }, (_, i) => part(cone(0.075, 0.2, 4), '#E9A800', { at: [Math.sin(i * PI / 4) * 0.24, 0.4, Math.cos(i * PI / 4) * 0.24] })),
    ...Array.from({ length: 8 }, (_, i) => part(ball(0.035, 0), LACQUER, { at: [Math.sin(i * PI / 4) * 0.24, 0.52, Math.cos(i * PI / 4) * 0.24] })),
  ]),
  casco: () => {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 2), new THREE.MeshLambertMaterial({ color: WATER, transparent: true, opacity: 0.28, flatShading: true, depthWrite: false }));
    g.add(glass, mesh([
      part(torus(0.3, 0.05, 5, 12), CHALK, { at: [0, -0.26, 0], rot: [PI / 2, 0, 0] }),
      part(tube(0.015, 0.015, 0.22, 5), INK, { at: [0.2, 0.44, 0] }), part(ball(0.05, 0), LACQUER, { at: [0.2, 0.57, 0] }),
    ]));
    return g;
  },
};

// ---------- Pupazzo articolato (portiere e tiratore) ----------
export class Puppet {
  constructor({ shirt = KEEPER, shorts = INK, gloves = CHALK, slippers = false, hat = null, moustache = true } = {}) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);

    this.torso = mesh([
      part(tube(0.25, 0.21, 0.6, 8), shirt, { at: [0, 0.3, 0], scale: [1.06, 1, 0.78], dent: 0.035 }),
      part(tube(0.225, 0.24, 0.2, 8), shorts, { at: [0, 0.03, 0], scale: [1.06, 1, 0.82] }),
      part(box(0.05, 0.2, 0.03), CHALK, { at: [0.03, 0.38, 0.185] }), part(box(0.08, 0.05, 0.03), CHALK, { at: [0, 0.45, 0.185] }),
    ]);
    this.torso.position.y = 0.82;

    this.head = new THREE.Group();
    this.head.position.y = 1.63;
    const face = [
      part(ball(0.255), SKIN, { dent: 0.03, scale: [1, 1.06, 1] }),
      part(ball(0.085), CHALK, { at: [-0.1, 0.06, 0.2] }), part(ball(0.085), CHALK, { at: [0.1, 0.06, 0.2] }),
      part(ball(0.06, 0), '#E8876A', { at: [0, -0.02, 0.27] }),
      part(ball(0.06, 0), SKIN, { at: [-0.26, 0, 0] }), part(ball(0.06, 0), SKIN, { at: [0.26, 0, 0] }),
    ];
    if (moustache) face.push(part(cone(0.055, 0.2, 5), INK, { at: [-0.09, -0.1, 0.25], rot: [0, 0, 1.9] }), part(cone(0.055, 0.2, 5), INK, { at: [0.09, -0.1, 0.25], rot: [0, 0, -1.9] }));
    if (!hat || hat === 'casco') face.push(part(ball(0.17), INK, { at: [0, 0.2, -0.05], scale: [1.3, 0.6, 1.2], dent: 0.05 }));
    this.head.add(mesh(face));
    this.pupils = mesh([part(ball(0.036, 0), INK, { at: [-0.1, 0.06, 0.275] }), part(ball(0.036, 0), INK, { at: [0.1, 0.06, 0.275] })]);
    this.brows = mesh([part(box(0.13, 0.03, 0.04), INK, { at: [-0.1, 0.17, 0.24], rot: [0, 0, -0.18] }), part(box(0.13, 0.03, 0.04), INK, { at: [0.1, 0.17, 0.24], rot: [0, 0, 0.18] })]);
    this.head.add(this.pupils, this.brows);
    if (hat && HATS[hat]) this.head.add(HATS[hat]());

    const leg = () => mesh([
      part(tube(0.1, 0.085, 0.36, 7), SKIN, { at: [0, -0.2, 0] }),
      part(tube(0.09, 0.07, 0.36, 7), shirt, { at: [0, -0.54, 0] }),
      part(box(0.14, 0.1, 0.28), INK, { at: [0, -0.77, 0.06], dent: 0.02 }),
    ]);
    this.legs = [leg(), leg()];
    this.legs.forEach((l, i) => l.position.set(i ? 0.12 : -0.12, 0.82, 0));

    const arm = () => {
      const glove = slippers
        ? [part(box(0.2, 0.36, 0.07), PINK, { at: [0, -0.74, 0], dent: 0.02 }), part(box(0.22, 0.1, 0.13), LACQUER, { at: [0, -0.68, 0.04] })]
        : [part(ball(0.135), gloves, { at: [0, -0.7, 0], scale: [1, 1.1, 0.75], dent: 0.03 }), part(ball(0.05, 0), gloves, { at: [0.11, -0.64, 0.02] }), part(tube(0.085, 0.085, 0.07, 7), INK, { at: [0, -0.56, 0] })];
      return mesh([part(tube(0.09, 0.075, 0.54, 7), shirt, { at: [0, -0.27, 0], dent: 0.015 }), ...glove]);
    };
    this.arms = [arm(), arm()];
    this.arms.forEach((a, i) => a.position.set(i ? 0.29 : -0.29, 1.34, 0));
    this.body.add(this.torso, this.head, ...this.legs, ...this.arms);
    this.time = Math.random() * 6;
    this.up = new V(); this.hand = new V();
  }

  // Attesa: molleggio sulle gambe, braccia larghe. tell = lato verso cui sposta il peso (-1..1)
  idle(dt, { x = 0, z = 0, scale = 1, tell = 0, still = false, look = null, armsUp = 0 } = {}) {
    this.time += still ? 0 : dt;
    const b = Math.sin(this.time * 10) * 0.04;
    this.root.scale.setScalar(scale);
    this.root.position.set(x, 0, z);
    this.root.rotation.set(0, 0, 0);
    this.body.position.set(tell * 0.1, 0, 0);
    this.body.rotation.set(0.1, 0, -tell * 0.16);
    this.torso.position.y = 0.76 + b; this.head.position.y = 1.57 + b;
    this.head.rotation.set(0, tell * 0.4, 0);
    this.head.position.x = 0;
    this.legs.forEach((l, i) => { l.position.y = 0.8; l.rotation.set(0, 0, i ? 0.16 : -0.16); l.scale.y = 0.97 + b * 0.5; });
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.position.y = 1.28 + b; a.scale.y = 1;
      a.rotation.set(-0.3 * (1 - armsUp), 0, s * (0.85 + Math.sin(this.time * 5 + i) * 0.08 + armsUp * 1.8));
    });
    if (look) this.pupils.position.set(clamp(look[0] - x, -3, 3) * 0.008, clamp(look[1] - 1.5, -2, 2) * 0.01, 0);
  }

  // Tuffo: pose arriva dalla fisica, così mani visibili e area di parata coincidono.
  dive(pose, { x0, z, scale: S, fall = 0 }) {
    const k = clamp(pose.d / (1.9 * S), 0, 1);
    const lean = clamp(Math.atan2(pose.ux, pose.uy), -1.6, 1.6) * k;
    const hx = pose.hand[0], hy = pose.hand[1];
    const rx = x0 + pose.ux * Math.max(0, pose.d - 1.9 * S);
    const lie = 0.22 * S * Math.abs(Math.sin(lean));
    let ry = k * Math.max(0, hy - Math.cos(lean) * 2.0 * S - 0.1);
    ry = Math.max(lie * k, ry - fall);
    this.root.scale.setScalar(S);
    this.root.position.set(rx, ry, z);
    this.root.rotation.set(0, 0, -lean);
    this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0);
    this.torso.position.y = 0.82; this.head.position.y = 1.63;
    this.legs.forEach((l, i) => { l.position.y = 0.82; l.scale.y = 1; l.rotation.set(k * (i ? 0.5 : -0.3), 0, (i ? 0.16 : -0.16) + k * Math.sign(lean || 1) * (i ? 0.25 : 0.1)); });
    this.hand.set(hx, Math.max(0.14, hy - fall), z);
    this.root.updateMatrixWorld(true);
    const local = this.root.worldToLocal(this.hand.clone());
    const w = clamp(pose.d / (0.25 * S), 0, 1);
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.position.y = 1.34;
      const dx = local.x + s * 0.09 - a.position.x, dy = local.y - a.position.y;
      const len = Math.hypot(dx, dy);
      let ang = Math.atan2(dx, -dy);
      const rest = s * 0.85;
      if (ang - rest > PI) ang -= 2 * PI; if (rest - ang > PI) ang += 2 * PI;
      a.rotation.set(-0.3 * (1 - w), 0, lerp(rest, ang, w));
      a.scale.y = lerp(1, clamp(len / 0.7, 0.75, 1.45), w);
    });
  }

  // Punto fra i guanti, in coordinate di scena: il pallone parato si appoggia qui.
  gloves(out = new V()) {
    const a = new V(0, -0.72, 0.1), b = a.clone();
    this.root.updateMatrixWorld(true);
    this.arms[0].localToWorld(a); this.arms[1].localToWorld(b);
    return out.copy(a).add(b).multiplyScalar(0.5);
  }

  // Rincorsa del tiratore. u: 0 fermo, 1 impatto; hint: verso dove guarda e pende.
  run(u, { x, z, hint = 0, facing = PI, dt = 0.016 }) {
    this.time += dt;
    const back = 2.4 * (1 - u);
    this.root.scale.setScalar(1);
    this.root.position.set(x + 0.3 + back * 0.25, 0, z + back + 0.25);
    this.root.rotation.set(0, facing, 0);
    const running = u > 0 && u < 1;
    const c = running ? Math.sin(u * PI * 5) : 0;
    const s = facing === 0 ? 1 : -1;
    this.body.position.set(0, Math.abs(c) * 0.06, 0);
    this.body.rotation.set(running ? 0.22 : 0.04, 0, -hint * s * 0.24);
    this.torso.position.y = 0.82; this.head.position.y = 1.63;
    this.head.rotation.set(0, hint * s * 0.75, 0);
    this.legs.forEach((l, i) => { l.position.y = 0.82; l.rotation.set((i ? 1 : -1) * c * 0.9 + (u >= 1 && i ? -1.3 : 0), 0, 0); });
    this.arms.forEach((a, i) => { a.position.y = 1.34; a.scale.y = 1; a.rotation.set((i ? -1 : 1) * c * 0.8, 0, (i ? 1 : -1) * (hint * s * (i ? 1 : -1) > 0 ? 1.25 : 0.35)); });
  }
}

// ---------- Barriera ----------
export function wallManGeometry(hat) {
  const lathe = new THREE.LatheGeometry([[0.001, 0], [0.2, 0], [0.24, 0.35], [0.25, 0.8], [0.17, 1.28], [0.001, 1.34]].map((p) => new THREE.Vector2(...p)), 8);
  const parts = [
    part(lathe, (x, y) => (y < 0.5 ? INK : y < 0.62 ? CHALK : WALL), { dent: 0.03 }),
    part(ball(0.235), SKIN, { at: [0, 1.55, 0], dent: 0.03 }),
    part(ball(0.075), CHALK, { at: [-0.09, 1.6, 0.18] }), part(ball(0.075), CHALK, { at: [0.09, 1.6, 0.18] }),
    part(ball(0.034, 0), INK, { at: [-0.09, 1.6, 0.25] }), part(ball(0.034, 0), INK, { at: [0.09, 1.6, 0.25] }),
    part(ball(0.05, 0), '#E8876A', { at: [0, 1.53, 0.24] }),
    part(ball(0.05, 0), INK, { at: [0, 1.44, 0.2], scale: [1.3, 0.8, 0.6] }),
    part(ball(0.11), SKIN, { at: [-0.07, 0.72, 0.25], scale: [1.2, 0.9, 0.8] }), part(ball(0.11), SKIN, { at: [0.07, 0.7, 0.27], scale: [1.2, 0.9, 0.8] }),
    part(tube(0.05, 0.06, 0.4, 6), WALL, { at: [-0.18, 0.88, 0.14], rot: [0.5, 0, 0.35] }), part(tube(0.05, 0.06, 0.4, 6), WALL, { at: [0.18, 0.88, 0.14], rot: [0.5, 0, -0.35] }),
  ];
  if (hat === 'popcorn') for (let i = 0; i < 6; i++) parts.push(part(ball(0.1, 0), i % 2 ? '#FFF3C4' : CHALK, { at: [Math.sin(i * 1.05) * 0.13, 1.76, Math.cos(i * 1.05) * 0.13], dent: 0.06 }));
  else parts.push(part(ball(0.16), INK, { at: [0, 1.74, -0.04], scale: [1.25, 0.5, 1.2], dent: 0.04 }));
  return merge(parts);
}

// ---------- Polpetta con gli occhi ----------
export function polpettaMesh(o) {
  const r = o.w / 2;
  const g = new THREE.Group();
  const body = mesh([part(ball(r, 2), (x, y, z, i) => (y > r * 0.45 ? LACQUER : i % 5 ? '#8A4F32' : '#6E3C25'), { dent: 0.09 })]);
  const face = mesh([
    part(ball(0.17), CHALK, { at: [-0.22, 0.16, r - 0.08] }), part(ball(0.17), CHALK, { at: [0.22, 0.16, r - 0.08] }),
    part(ball(0.075, 0), INK, { at: [-0.2, 0.15, r + 0.08] }), part(ball(0.075, 0), INK, { at: [0.2, 0.15, r + 0.08] }),
    part(torus(0.17, 0.035, 5, 8, PI), INK, { at: [0, -0.12, r - 0.03], rot: [0, 0, PI] }),
    part(ball(0.12, 0), '#4F8F3F', { at: [0, r - 0.02, 0], scale: [1.8, 0.4, 1] }),
  ]);
  g.add(body, face);
  g.userData.body = body;
  g.position.set(0, r, o.z);
  return g;
}

// ---------- Pallone ----------
const icoDirs = (() => { const p = new THREE.IcosahedronGeometry(1, 0).attributes.position, d = []; for (let i = 0; i < p.count; i++) { const v = new V().fromBufferAttribute(p, i); if (!d.some((q) => q.distanceTo(v) < 0.1)) d.push(v); } return d; })();
const v0 = new V();
const PARTY = [PINK, WATER, TARGET, CHALK, LACQUER, '#8ED081'];

const BALL_PAINT = {
  classico: (x, y, z) => (icoDirs.some((d) => d.dot(v0.set(x, y, z).normalize()) > 0.93) ? INK : CHALK),
  anguria: (x, y, z) => (Math.sin(Math.atan2(z, x) * 7 + Math.sin(y * 40)) > 0.25 ? '#1F6B3A' : '#7CC46A'),
  discoteca: (x, y, z, i) => PARTY[(i * 7 + (i >> 2)) % PARTY.length],
  pianeta: (x, y, z) => (Math.sin(x * 34 + 1) + Math.cos(y * 27) + Math.sin(z * 31) > 0.6 ? '#8ED081' : '#2F7FD1'),
  oro: (x, y, z, i) => (i % 3 ? '#F2B705' : '#FFDD57'),
};

export function ballMesh(skin = 'classico', r = 0.14) {
  const parts = [part(ball(r, 3), BALL_PAINT[skin] ?? BALL_PAINT.classico)];
  if (skin === 'pianeta') parts.push(part(torus(r * 1.5, r * 0.1, 4, 18), PINK, { rot: [1.2, 0.3, 0] }));
  if (skin === 'oro') parts.push(...Array.from({ length: 5 }, (_, i) => part(cone(0.03, 0.08, 4), LACQUER, { at: [Math.sin(i * 1.257) * 0.07, r + 0.01, Math.cos(i * 1.257) * 0.07] })));
  const m = mesh(parts);
  if (skin === 'discoteca') m.material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#444444' });
  return m;
}

// ---------- Porta e rete ----------
export function goalGroup(W, H, scale) {
  const g = new THREE.Group();
  const r = 0.06;
  const posts = mesh([
    part(tube(r, r, H + 2 * r, 12), CHALK, { at: [-W / 2 - r, H / 2 + r, 0] }),
    part(tube(r, r, H + 2 * r, 12), CHALK, { at: [W / 2 + r, H / 2 + r, 0] }),
    part(tube(r, r, W + 4 * r, 12), CHALK, { at: [0, H + r, 0], rot: [0, 0, PI / 2] }),
    part(tube(0.03, 0.03, W, 6), CHALK, { at: [0, 0.03, -2 * scale], rot: [0, 0, PI / 2] }),
  ]);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 7; x.strokeRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
  const d0 = 2 * scale, d1 = 0.9 * scale, pos = [], uv = [], nor = [], idx = [];
  const sheet = (nu, nv, f, n, su, sv) => {
    const base = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push((i / nu) * su / 0.16, (j / nv) * sv / 0.16); nor.push(...n); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  };
  sheet(26, 9, (u, v) => [(u - 0.5) * W, v * H, -lerp(d0, d1, v)], [0, 0.2, -1], W, H);
  for (const s of [-1, 1]) sheet(7, 9, (u, v) => [s * W / 2, v * H, -u * lerp(d0, d1, v)], [s, 0, 0], d0, H);
  sheet(26, 3, (u, v) => [(u - 0.5) * W, H, -v * d1], [0, 1, 0], W, d1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const u = { uHit: { value: new V() }, uT: { value: 9 } };
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform vec3 uHit; uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 q = position - uHit;
      transformed += normal * 0.6 * exp(-dot(q, q) / 0.8) * exp(-4.0 * uT) * cos(12.0 * uT);`);
  };
  const net = new THREE.Mesh(geo, mat);
  net.renderOrder = 1;
  g.add(posts, net);
  g.userData = { posts, net, u };
  return g;
}

// ---------- Bersaglio ----------
export function targetMesh(n, r) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  const disc = (rad, col) => { x.fillStyle = col; x.beginPath(); x.arc(128, 128, rad, 0, 7); x.fill(); };
  disc(127, INK); disc(114, TARGET); disc(84, INK); disc(76, CHALK); disc(48, INK); disc(44, TARGET);
  if (n) { x.fillStyle = INK; x.font = '700 64px "Familjen Grotesk", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 128, 132); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  m.position.z = -0.06;
  return m;
}

// ---------- Scarpone che calcia ----------
export function bootMesh() {
  const g = new THREE.Group();
  const m = mesh([
    part(box(0.24, 0.2, 0.62), LACQUER, { at: [0, 0.12, -0.1], dent: 0.04 }),
    part(box(0.23, 0.34, 0.26), LACQUER, { at: [0, 0.3, 0.12], dent: 0.04 }),
    part(box(0.26, 0.05, 0.66), INK, { at: [0, 0, -0.1] }),
    part(tube(0.13, 0.12, 0.3, 8), CHALK, { at: [0, 0.58, 0.12] }),
    part(box(0.25, 0.04, 0.06), CHALK, { at: [0, 0.24, -0.1] }), part(box(0.25, 0.04, 0.06), CHALK, { at: [0, 0.24, -0.22] }),
  ]);
  m.position.y = -1.1;
  g.add(m);
  return g;
}

export { paperMaterial };
