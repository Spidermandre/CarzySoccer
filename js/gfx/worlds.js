// I quattro mondi di cartapesta. Ogni mondo restituisce un gruppo e una funzione di animazione.
import * as THREE from '../../vendor/three/three.min.js';
import { part, mesh, merge, box, ball, tube, cone, torus, INK, CHALK, PINK, LACQUER, WATER, SKIN } from './kit.js';

const PI = Math.PI;
const PALETTE = {
  corso: { sky: ['#3F8FE0', '#CDEBFA'], grass: ['#3F9A55', '#368A4B'], out: '#2F7A42', panel: '#1F4E79', hemi: ['#DDF1FF', '#6E9A72', 2.5], sun: ['#FFF4D6', 2.6], fog: ['#CDEBFA', 45, 95] },
  porto: { sky: ['#2B6C8F', '#FFB59E'], grass: ['#3A8C62', '#327D57'], out: '#1F7A8C', panel: '#0F4C5C', hemi: ['#FFD9CC', '#5F8F92', 2.7], sun: ['#FFD3B5', 2.6], fog: ['#F2B8A6', 35, 88] },
  cucina: { sky: ['#F2A9BC', '#FBE9EC'], grass: ['#5A9E48', '#4F8F3F'], out: '#F7FAFC', panel: '#2B4A6F', hemi: ['#FFF3F0', '#9AAC82', 2.4], sun: ['#FFFFFF', 2.1], fog: ['#FBE9EC', 40, 92] },
  luna: { sky: ['#0B1730', '#2A4A73'], grass: ['#2C6E73', '#266267'], out: '#8FA3BF', panel: '#14213D', hemi: ['#9CC4F0', '#3E6272', 2.7], sun: ['#E6F0FF', 2.9], fog: ['#1B3355', 40, 98] },
};
const CROWD = [LACQUER, PINK, WATER, CHALK, '#5B7BE0'];

const line = (w, d, x, z) => part(box(w, 0.012, d), CHALK, { at: [x, 0.006, z] });

function field(p, kitchen) {
  const parts = [];
  for (let i = -5; i < 14; i++) parts.push(part(new THREE.PlaneGeometry(44, 3), p.grass[i & 1], { at: [0, 0, -5.5 + i * 3], rot: [-PI / 2, 0, 0], uv: [7, 0.5] }));
  const L = 0.12;
  parts.push(line(44, L, 0, 0), line(40.3, L, 0, 16.5), line(L, 16.5, -20.15, 8.25), line(L, 16.5, 20.15, 8.25), line(18.3, L, 0, 5.5), line(L, 5.5, -9.15, 2.75), line(L, 5.5, 9.15, 2.75));
  parts.push(part(tube(0.12, 0.12, 0.012, 10), CHALK, { at: [0, 0.007, 11] }));
  for (let i = 0; i < 16; i++) {
    const a = -0.92 + (i + 0.5) * (1.84 / 16);
    parts.push(part(box(1.06, 0.012, L), CHALK, { at: [Math.sin(a) * 9.15, 0.006, 11 + Math.cos(a) * 9.15], rot: [0, a, 0] }));
  }
  const ground = new THREE.PlaneGeometry(180, 180, kitchen ? 60 : 1, kitchen ? 60 : 1);
  parts.push(part(ground, kitchen ? (x, y, z) => ((Math.floor(x / 3) + Math.floor(z / 3)) % 2 ? '#F4C7CE' : CHALK) : p.out, { at: [0, -0.05, 0], rot: [-PI / 2, 0, 0], uv: [22, 22] }));
  return parts;
}

function sky(p) {
  const g = new THREE.SphereGeometry(120, 16, 10);
  const a = new THREE.Color(p.sky[0]), b = new THREE.Color(p.sky[1]), c = new THREE.Color();
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) c.copy(b).lerp(a, Math.min(1, Math.max(0, pos.getY(i) / 75))).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

// Gradoni dietro la porta e ai lati; restituisce i posti a sedere.
function stands(parts, colors, round = false) {
  const seats = [];
  for (let r = 0; r < 4; r++) {
    const y = 0.9 + r * 1.15, z = -10.5 - r * 1.7;
    for (let k = -2; k <= 2; k++) {
      const col = colors[(r + k + 4) % colors.length];
      parts.push(round
        ? part(tube(4.4, 4.4, y, 9), col, { at: [k * 9, y / 2, z], scale: [1, 1, 0.22], dent: 0.08 })
        : part(box(8.6, y, 1.7), col, { at: [k * 9, y / 2, z], dent: 0.12 }));
    }
    for (let i = 0; i < 34; i++) seats.push([-21 + i * 1.27 + (r % 2) * 0.5, y, z + 0.1, 0]);
    for (const s of [-1, 1]) {
      const x = s * (23 + r * 1.7);
      parts.push(part(box(1.7, y, 26), colors[(r + 1) % colors.length], { at: [x, y / 2, 5], dent: 0.12 }));
      for (let i = 0; i < 15; i++) seats.push([x, y, -7 + i * 1.7 + (r % 2) * 0.6, -s * PI / 2]);
    }
  }
  return seats;
}

export function crowd(seats, count) {
  const geo = merge([
    part(cone(0.34, 0.95, 6), '#ffffff', { at: [0, 0.47, 0] }),
    part(ball(0.24, 0), '#ffffff', { at: [0, 1.05, 0] }),
  ]);
  const step = Math.max(1, seats.length / count);
  const n = Math.min(count, seats.length);
  const u = { uTime: { value: 0 }, uAmp: { value: 0.05 } };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'uniform float uTime; uniform float uAmp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3][0] * 3.7 + instanceMatrix[3][2] * 5.3;
      transformed.y += abs(sin(uTime * (3.0 + fract(ph) * 1.5) + ph)) * uAmp;`);
  };
  const m = new THREE.InstancedMesh(geo, mat, n);
  const o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = seats[Math.floor(i * step)];
    o.position.set(s[0], s[1], s[2]); o.rotation.y = s[3];
    const k = 0.85 + ((i * 37) % 30) / 100; o.scale.set(k, k, k);
    o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.set(CROWD[(i * 13 + (i >> 3)) % CROWD.length]));
  }
  m.userData.u = u;
  m.frustumCulled = false;
  return m;
}

function bunting(parts, y, z, x0, x1, n) {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, dip = Math.sin(t * PI * 3) ** 2 * 0.9;
    parts.push(part(cone(0.42, 0.8, 3), CROWD[i % CROWD.length], { at: [x, y - dip, z], rot: [PI, 0, 0], scale: [1, 1, 0.12] }));
  }
}

const eyes = (r, x, y, z, gap = 1) => [-1, 1].flatMap((s) => [
  part(ball(r), CHALK, { at: [x + s * gap, y, z] }), part(ball(r * 0.45, 0), INK, { at: [x + s * gap, y, z + r * 0.85] }),
]);

const BUILD = {
  corso(st, add) {
    const seats = stands(st, [LACQUER, CHALK, LACQUER, CHALK]);
    bunting(st, 7.4, -16.9, -24, 24, 34);
    // carro del re
    const king = mesh([
      part(box(7, 2, 3.5), PINK, { at: [0, 1, 0], dent: 0.15 }),
      part(ball(3, 1), SKIN, { at: [0, 5, 0], dent: 0.3 }), part(cone(0.7, 2, 6), LACQUER, { at: [0, 4.9, 3], rot: [PI / 2, 0, 0] }),
      ...eyes(0.75, 0, 5.8, 2.5, 1.1),
      part(torus(1.1, 0.22, 5, 10, PI), INK, { at: [0, 3.9, 2.6], rot: [0, 0, PI] }),
      part(tube(2.3, 2.1, 1.1, 9), '#B8860B', { at: [0, 8, 0] }),
      ...Array.from({ length: 7 }, (_, i) => part(cone(0.6, 1.7, 5), '#B8860B', { at: [Math.sin(i * 0.9) * 2, 9.2, Math.cos(i * 0.9) * 2] })),
    ]);
    king.position.set(-8, 2, -21); king.rotation.y = 0.35;
    const hen = mesh([
      part(box(7, 2, 3.5), WATER, { at: [0, 1, 0], dent: 0.15 }),
      part(ball(3, 1), CHALK, { at: [0, 4.6, 0], scale: [1.25, 1, 1], dent: 0.3 }), part(ball(1.6, 1), CHALK, { at: [-1.8, 8, 0.8], dent: 0.2 }),
      part(cone(0.55, 1.4, 5), '#C98A1B', { at: [-1.8, 7.8, 2.8], rot: [PI / 2, 0, 0] }), ...eyes(0.4, -1.8, 8.5, 2, 0.6),
      ...[0, 1, 2].map((i) => part(ball(0.55, 0), LACQUER, { at: [-2.4 + i * 0.6, 9.6 + (i === 1 ? 0.3 : 0), 0.6] })),
      part(cone(1.6, 3.2, 5), PINK, { at: [3.6, 6, 0], rot: [0, 0, -0.7] }),
    ]);
    hen.position.set(8.5, 2, -21); hen.rotation.y = -0.35;
    add(king, hen);
    return { seats, tick: (t) => { king.rotation.z = Math.sin(t * 1.1) * 0.05; hen.rotation.z = Math.sin(t * 1.3 + 1) * 0.06; hen.position.y = 2 + Math.abs(Math.sin(t * 1.3)) * 0.4; } };
  },

  porto(st, add) {
    const seats = stands(st, [LACQUER, WATER, CHALK]);
    st.push(part(tube(1.6, 2.1, 5, 9), CHALK, { at: [15, 2.5, -24] }), part(tube(1.35, 1.6, 4, 9), LACQUER, { at: [15, 7, -24] }), part(tube(1.1, 1.35, 4, 9), CHALK, { at: [15, 11, -24] }), part(cone(1.6, 1.8, 9), LACQUER, { at: [15, 13.8, -24] }));
    const octo = mesh([part(ball(4, 1), PINK, { at: [0, 4.5, 0], scale: [1, 1.15, 0.9], dent: 0.35 }), ...eyes(0.95, 0, 5.4, 3, 1.4), part(torus(0.7, 0.2, 5, 9), INK, { at: [0, 3.3, 3.5] })]);
    octo.position.set(-6.5, 3.4, -22);
    const arms = Array.from({ length: 6 }, (_, i) => {
      const s = i % 2 ? 1 : -1, k = Math.floor(i / 2);
      const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [s * 2, 1.5 + k, 0.6], [s * 3.6, 0.6 + k * 2, 0.4], [s * 4.6, 3 + k * 1.8, 0]].map((v) => new THREE.Vector3(...v)));
      const m = mesh([part(new THREE.TubeGeometry(curve, 9, 0.5 - k * 0.06, 6), PINK, { dent: 0.12 })]);
      m.position.set(-6.5 + s * 2.6, 4.4 + k * 0.6, -21.4 + k * 0.4);
      return m;
    });
    const duck = mesh([part(ball(2.4, 1), '#F2D16B', { scale: [1.3, 0.85, 1], dent: 0.2 }), part(ball(1.4, 1), '#F2D16B', { at: [1.6, 2.5, 0.6], dent: 0.1 }), part(cone(0.5, 1.2, 5), LACQUER, { at: [1.9, 2.3, 2.3], rot: [PI / 2, 0, 0] }), ...eyes(0.3, 1.7, 3.1, 1.7, 0.5)]);
    duck.position.set(6.5, 7.2, -21);
    add(octo, ...arms, duck);
    return { seats, tick: (t) => { arms.forEach((a, i) => { a.rotation.z = Math.sin(t * 1.4 + i) * 0.16; }); octo.position.y = 3.4 + Math.sin(t * 0.9) * 0.3; duck.rotation.z = Math.sin(t) * 0.09; duck.position.y = 7.2 + Math.sin(t * 1.2) * 0.25; } };
  },

  cucina(st, add) {
    const seats = stands(st, ['#7FB8C9', '#F2A07B', CHALK], true);
    // moka
    const moka = mesh([
      part(tube(2.2, 3, 4.6, 8), '#AEBBC9', { at: [0, 2.3, 0] }), part(tube(2.35, 2.35, 0.5, 8), '#7C8CA0', { at: [0, 4.8, 0] }),
      part(tube(3, 2.2, 3.8, 8), '#AEBBC9', { at: [0, 6.9, 0] }), part(cone(3.1, 1.3, 8), '#C6D1DC', { at: [0, 9.4, 0] }), part(ball(0.45, 0), INK, { at: [0, 10.3, 0] }),
      part(torus(1.6, 0.35, 6, 9, PI * 1.1), INK, { at: [2.7, 6.8, 0], rot: [0, 0, -PI * 0.55] }), ...eyes(0.6, 0, 7.3, 2.6, 0.9), part(torus(0.6, 0.14, 5, 8, PI), INK, { at: [0, 6.3, 2.5], rot: [0, 0, PI] }),
    ]);
    moka.position.set(-8.2, 2, -21);
    const pot = mesh([
      part(tube(4, 3.7, 4.2, 12), LACQUER, { at: [0, 2.1, 0] }), part(tube(4.15, 4.15, 0.4, 12), CHALK, { at: [0, 4.3, 0] }), part(tube(3.7, 3.7, 0.2, 12), '#F2D9A0', { at: [0, 4.45, 0] }),
      part(torus(0.8, 0.25, 5, 8), INK, { at: [-4.4, 3.2, 0] }), part(torus(0.8, 0.25, 5, 8), INK, { at: [4.4, 3.2, 0] }), ...eyes(0.6, 0, 2.8, 3.7, 1),
      ...[-2, -0.6, 1, 2.1].map((x, i) => part(torus(0.9, 0.16, 5, 9, PI), '#FFE9B0', { at: [x, 4.5, (i % 2) - 0.5], rot: [0, i, 0] })),
    ]);
    pot.position.set(8, 4.6, -21);
    st.push(part(box(0.5, 9, 0.3), '#C6D1DC', { at: [-17, 4.5, -18] }), part(ball(1.3, 1), '#C6D1DC', { at: [17, 9.6, -18], scale: [1, 1.4, 0.4] }), part(box(0.5, 9, 0.3), '#C6D1DC', { at: [17, 4.5, -18] }));
    for (let i = -1.5; i <= 1.5; i++) st.push(part(box(0.24, 2.4, 0.25), '#C6D1DC', { at: [-17 + i * 0.55, 10.6, -18] }));
    st.push(part(box(2, 0.5, 0.3), '#C6D1DC', { at: [-17, 9.3, -18] }));
    add(moka, pot);
    return { seats, tick: (t) => { moka.rotation.z = Math.sin(t * 7) * 0.012; moka.position.y = 2 + Math.abs(Math.sin(t * 3.5)) * 0.08; pot.rotation.z = Math.sin(t * 1.7) * 0.02; } };
  },

  luna(st, add) {
    const seats = stands(st, ['#E8D9A0', '#D9C684', '#F0E4B4']);
    for (const [x, z, r] of [[-15, 12, 2.2], [16, 9, 1.6], [-13, 3, 1], [14.5, 19, 2.4], [-17, 22, 1.4]]) st.push(part(torus(r, r * 0.28, 5, 11), '#7F93B0', { at: [x, 0, z], rot: [PI / 2, 0, 0], scale: [1, 1, 0.6], dent: 0.1 }));
    const earth = mesh([part(ball(5, 2), (x, y, z) => (Math.sin(x * 0.9) + Math.cos(y * 0.8 + 1) + Math.sin(z) > 0.5 ? PINK : WATER), { dent: 0.2 }), ...eyes(0.8, 0, 0.8, 4.6, 1.4), part(torus(1, 0.2, 5, 9, PI), INK, { at: [0, -1.1, 4.7], rot: [0, 0, PI] })]);
    earth.position.set(-11, 14, -38);
    const rocket = mesh([
      part(new THREE.LatheGeometry([[0.001, 0], [1.1, 0], [1.5, 2.5], [1.2, 5], [0.001, 7.6]].map((p) => new THREE.Vector2(...p)), 9), (x, y) => (y > 5 ? LACQUER : Math.floor(y / 1.25) % 2 ? CHALK : LACQUER)),
      ...[0, 1, 2].map((i) => part(box(0.2, 2, 1.5), INK, { at: [Math.sin(i * 2.1) * 1.7, 0.6, Math.cos(i * 2.1) * 1.7], rot: [0, i * 2.1, 0] })), part(tube(0.55, 0.55, 0.3, 9), WATER, { at: [0, 3.6, 1.3], rot: [PI / 2, 0, 0] }),
    ]);
    rocket.position.set(8, 5.8, -20); rocket.rotation.z = -0.2;
    const pts = new Float32Array(170 * 3);
    for (let i = 0; i < 170; i++) { const a = i * 2.399, h = 14 + ((i * 53) % 78); const r = Math.sqrt(Math.max(1, 110 * 110 - h * h)); pts.set([Math.cos(a) * r, h, Math.sin(a) * r], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: CHALK, size: 2.6, sizeAttenuation: false, fog: false }));
    add(earth, rocket, stars);
    return { seats, tick: (t) => { earth.rotation.y = Math.sin(t * 0.25) * 0.4; rocket.position.y = 5.8 + Math.sin(t * 0.8) * 0.5; } };
  },
};

export function buildWorld(name, crowdCount = 260) {
  const p = PALETTE[name];
  const group = new THREE.Group();
  const scenery = new THREE.Group();   // tutto ciò che sta attorno al campo: si gira quando si va in porta
  const still = [part(box(15, 3.7, 0.3), p.panel, { at: [0, 1.85, -7.2], uv: [2, 0.5] }), part(box(15.4, 0.22, 0.5), CHALK, { at: [0, 3.75, -7.2] })];
  const { seats, tick } = BUILD[name](still, (...o) => scenery.add(...o));
  const people = crowd(seats, crowdCount);
  const hemi = new THREE.HemisphereLight(...p.hemi);
  const sun = new THREE.DirectionalLight(...p.sun);
  scenery.add(mesh(still), people);
  group.add(sky(p), mesh(field(p, name === 'cucina')), scenery, hemi, sun);
  const flip = (defending) => {
    scenery.rotation.y = defending ? PI : 0;
    scenery.position.z = defending ? 18 : 0;
    sun.position.set(defending ? 7 : -7, 14, defending ? -12 : 12);
  };
  flip(false);
  return { name, group, tick, people, flip, fog: new THREE.Fog(p.fog[0], p.fog[1], p.fog[2]) };
}
