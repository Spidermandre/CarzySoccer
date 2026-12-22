// Attrezzi comuni per costruire oggetti di "cartapesta": facce piatte, colori per vertice, carta strappata.
import * as THREE from '../../vendor/three/three.min.js';

export const INK = '#14213D', CHALK = '#F7FAFC', KEEPER = '#FF6A1A', TARGET = '#FFC928', WALL = '#2456C5';
export const PINK = '#FF9EBB', LACQUER = '#D92B3A', WATER = '#6FD0D6', SKIN = '#F2B68C';

const tmp = new THREE.Color();

function hash(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s) - 0.5;
}

// Dà una tinta unica (o una funzione faccia -> colore) e ammacca un po' la superficie.
export function part(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], dent = 0, uv = null } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (uv && g.attributes.uv) for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, g.attributes.uv.getX(i) * uv[0], g.attributes.uv.getY(i) * uv[1]);
  const pos = g.attributes.position;
  if (dent) {
    for (let i = 0; i < pos.count; i++) {
      const x = +pos.getX(i).toFixed(3), y = +pos.getY(i).toFixed(3), z = +pos.getZ(i).toFixed(3);
      pos.setXYZ(i, x + hash(x, y, z) * dent, y + hash(y, z, x) * dent, z + hash(z, x, y) * dent);
    }
  }
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...(Array.isArray(scale) ? scale : [scale, scale, scale])));
  g.applyMatrix4(m);
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 3) {
    const c = typeof color === 'function'
      ? color((pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3, i / 3)
      : color;
    tmp.set(c);
    for (let k = 0; k < 3; k++) tmp.toArray(col, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function merge(parts) {
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['uv', 2], ['color', 3]]) {
    const total = parts.reduce((s, p) => s + p.attributes.position.count, 0);
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const p of parts) {
      if (p.attributes[name]) arr.set(p.attributes[name].array, o);
      o += p.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  out.computeVertexNormals();
  return out;
}

let paper;
function paperTexture() {
  if (paper) return paper;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512);
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) {
    g.save(); g.translate(r() * 512, r() * 512); g.rotate(r() * 3.1);
    g.fillStyle = `rgba(20,33,61,${0.015 + r() * 0.05})`;
    g.beginPath(); const w = 50 + r() * 140, h = 14 + r() * 26;
    g.moveTo(-w, -h); for (let x = -w; x <= w; x += 12) g.lineTo(x, -h + r() * 7);
    for (let x = w; x >= -w; x -= 12) g.lineTo(x, h + r() * 7);
    g.fill(); g.restore();
  }
  paper = new THREE.CanvasTexture(c);
  paper.colorSpace = THREE.SRGBColorSpace;
  paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
  return paper;
}

let shared;
export const paperMaterial = () => (shared ??= new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: paperTexture() }));
export const mesh = (parts, material = paperMaterial()) => new THREE.Mesh(merge(parts), material);

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const ball = (r, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const tube = (r1, r2, h, sides = 8) => new THREE.CylinderGeometry(r1, r2, h, sides);
export const cone = (r, h, sides = 7) => new THREE.ConeGeometry(r, h, sides);
export const torus = (R, r, a = 6, b = 14, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, a, b, arc);

export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) if (m !== shared) { m.map?.dispose(); m.dispose(); }
  });
}
