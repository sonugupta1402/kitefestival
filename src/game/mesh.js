// Simple shapes that are merged into large meshes, so that a whole city takes only a few draw calls.
import * as THREE from 'three';

const TAU = Math.PI * 2,
  hyp = Math.hypot,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Mesh3 {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.c = [];
    this.i = [];
  }
  quad(a, b, c, d, n, uv, col, lo = col) {
    const k = this.p.length / 3;
    for (const v of [a, b, c, d]) {
      this.p.push(...v);
      this.n.push(...n);
    }
    this.u.push(...uv);
    this.c.push(...lo, ...lo, ...col, ...col);
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  box(x, y, z, w, h, d, col, top = 1) {
    const a = x - w / 2,
      b = x + w / 2,
      e = z - d / 2,
      f = z + d / 2,
      t = y + h,
      l = col.map((v) => v * 0.72),
      U0 = (m, n) => [0, 0, m / 6, 0, m / 6, n / 6, 0, n / 6];
    this.quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], [0, 0, 1], U0(w, h), col, l);
    this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], [0, 0, -1], U0(w, h), col, l);
    this.quad([b, y, f], [b, y, e], [b, t, e], [b, t, f], [1, 0, 0], U0(d, h), col, l);
    this.quad([a, y, e], [a, y, f], [a, t, f], [a, t, e], [-1, 0, 0], U0(d, h), col, l);
    if (top) this.quad([a, t, f], [b, t, f], [b, t, e], [a, t, e], [0, 1, 0], U0(w, d), col);
  }
  add(geo, x, y, z, sx, sy, sz, col, lo = 0.6) {
    geo.computeVertexNormals && !geo.attributes.normal && geo.computeVertexNormals();
    const k = this.p.length / 3,
      P = geo.attributes.position,
      N = geo.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      const py = P.getY(i);
      this.p.push(x + P.getX(i) * sx, y + py * sy, z + P.getZ(i) * sz);
      this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      this.u.push(P.getX(i) * sx * 0.2, py * sy * 0.2 + P.getZ(i) * sz * 0.2);
      const f = lo + (1 - lo) * clamp(py + 0.5, 0, 1);
      this.c.push(col[0] * f, col[1] * f, col[2] * f);
    }
    if (geo.index) for (const q of geo.index.array) this.i.push(k + q);
    else for (let i = 0; i < P.count; i++) this.i.push(k + i);
  }
  geo() {
    const g = new THREE.BufferGeometry(),
      f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3);
    f('normal', this.n, 3);
    f('uv', this.u, 2);
    f('color', this.c, 3);
    g.setIndex(this.i);
    return g;
  }
}

export const rgb = (h) => {
  const c = new THREE.Color(h);
  return [c.r, c.g, c.b];
};

const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 9),
  ball_ = new THREE.IcosahedronGeometry(0.5, 1),
  ball = ball_,
  ball0 = new THREE.IcosahedronGeometry(0.5, 0),
  dome = new THREE.SphereGeometry(0.5, 14, 7, 0, TAU, 0, Math.PI / 2),
  cap = new THREE.CapsuleGeometry(0.5, 1, 3, 8);
for (const ball of [ball_, ball0]) {
  const P = ball.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      k = 1 + 0.28 * Math.sin(x * 19 + y * 7) * Math.sin(z * 17 + y * 11);
    P.setXYZ(i, x * k, y * k, z * k);
  }
  for (let i = 0; i < P.count; i++) {
    const l = hyp(P.getX(i), P.getY(i), P.getZ(i));
    ball.attributes.normal.setXYZ(i, P.getX(i) / l, P.getY(i) / l, P.getZ(i) / l);
  }
}

export { cyl, ball, ball0, dome, cap };
