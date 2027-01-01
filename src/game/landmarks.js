// The famous buildings. Each function builds one city's sights out of boxes, domes and arches.
// x runs left to right, y up, z towards you; the player's eye is at (0, 14.7, 24.5) looking towards -z.
import * as THREE from 'three';
import { rgb, cyl, ball } from './mesh.js';

const TAU = Math.PI * 2;
const lathe = (pts, seg = 24) =>
  new THREE.LatheGeometry(
    pts.map((p) => new THREE.Vector2(...p)),
    seg,
  );
const ONION = lathe([
  [0.42, 0],
  [0.48, 0.1],
  [0.5, 0.22],
  [0.485, 0.36],
  [0.42, 0.52],
  [0.31, 0.67],
  [0.18, 0.8],
  [0.07, 0.91],
  [0.02, 1],
  [0, 1],
]);
const SPIRE = lathe(
  [
    [0.5, 0],
    [0.5, 0.16],
    [0.47, 0.32],
    [0.4, 0.5],
    [0.29, 0.67],
    [0.17, 0.8],
    [0.2, 0.83],
    [0.13, 0.88],
    [0.03, 0.91],
    [0.015, 1],
    [0, 1],
  ],
  14,
);
const ROUND = new THREE.SphereGeometry(0.5, 24, 12, 0, TAU, 0, Math.PI / 2);

const WHITE = '#f4f0e8',
  SHADE = '#a9a7a8',
  RED = '#b5523c',
  DARKRED = '#5e241c',
  GOLD = '#e0a52e',
  STEEL = '#8c979c';

function kit({ stone, gold, walls, sr, sp1 }) {
  const c = (h) => (Array.isArray(h) ? h : rgb(h));
  const k = {
    stone,
    sr,
    sp1,
    box: (x, y, z, w, h, d, col, m = stone) => m.box(x, y, z, w, h, d, c(col)),
    /* round or many-sided post standing on y, r0 at the foot and r1 at the top */
    post: (x, y, z, r0, r1, h, col, seg = 16, m = stone) =>
      m.add(new THREE.CylinderGeometry(r1, r0, h, seg, 1), x, y + h / 2, z, 1, 1, 1, c(col), 0.9),
    onion: (x, y, z, d, h, col, m = stone) => m.add(ONION, x, y, z, d, h, d, c(col), 0.7),
    dome: (x, y, z, d, h, col, m = stone) => m.add(ROUND, x, y, z, d, h * 2, d, c(col), 0.72),
    spire: (x, y, z, d, h, col) => stone.add(SPIRE, x, y, z, d, h, d, c(col), 0.8),
    pin: (x, y, z, h) => gold.add(cyl, x, y + h / 2, z, h * 0.09, h, h * 0.09, c(GOLD), 1),
    /* pointed opening lying on a wall; turn is the way the wall faces, 0 = towards the player */
    arch(x, y, z, w, h, col, turn = 0, round = false) {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0);
      s.lineTo(w / 2, 0);
      if (round) {
        s.lineTo(w / 2, h - w / 2);
        s.absarc(0, h - w / 2, w / 2, 0, Math.PI);
      } else {
        s.lineTo(w / 2, h * 0.64);
        s.quadraticCurveTo(w * 0.46, h * 0.86, 0, h);
        s.quadraticCurveTo(-w * 0.46, h * 0.86, -w / 2, h * 0.64);
      }
      const g = new THREE.ShapeGeometry(s, 10);
      g.rotateY(turn);
      const shade = c(col);
      stone.add(g, x, y, z, 1, 1, 1, shade, 1);
    },
    /* straight bar between two points */
    beam(p, q, t, col, m = stone) {
      const a = new THREE.Vector3(...p),
        b = new THREE.Vector3(...q),
        g = new THREE.BoxGeometry(t, a.distanceTo(b), t);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      a.add(b).multiplyScalar(0.5);
      m.add(g, a.x, a.y, a.z, 1, 1, 1, c(col), 1);
    },
    /* wall of a given outline, seen from above */
    prism(x, y, z, pts, h, col) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], -p[1]))), {
        depth: h,
        bevelEnabled: false,
      });
      g.rotateX(-Math.PI / 2);
      stone.add(g, x, y, z, 1, 1, 1, c(col), 1);
    },
    /* little domed pavilion, s wide */
    chhatri(x, y, z, s, col, top = col, n = 6) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + TAU / n / 2;
        stone.add(
          cyl,
          x + Math.cos(a) * s * 0.4,
          y + s * 0.35,
          z + Math.sin(a) * s * 0.4,
          s * 0.1,
          s * 0.7,
          s * 0.1,
          c(col),
          0.85,
        );
      }
      k.post(x, y + s * 0.68, z, s * 0.6, s * 0.6, s * 0.09, col, 12);
      k.onion(x, y + s * 0.76, z, s * 0.95, s * 0.8, top);
      k.pin(x, y + s * 1.5, z, s * 0.35);
    },
    /* ordinary tall building with windows that light up at night */
    tower(x, z, w, d, h, col) {
      const cc = c(col),
        lo = cc.map((q) => q * 0.7),
        a = x - w / 2,
        b = x + w / 2,
        e = z - d / 2,
        f = z + d / 2,
        uv = (l) => [0, 0, l / 12, 0, l / 12, h / 12, 0, h / 12];
      walls.quad([a, 0, f], [b, 0, f], [b, h, f], [a, h, f], [0, 0, 1], uv(w), cc, lo);
      walls.quad([b, 0, f], [b, 0, e], [b, h, e], [b, h, f], [1, 0, 0], uv(d), cc, lo);
      walls.quad([a, 0, e], [a, 0, f], [a, h, f], [a, h, e], [-1, 0, 0], uv(d), cc, lo);
      stone.box(x, h - 0.1, z, w, 0.9, d, cc);
    },
    palm(x, z, h, y = 0) {
      const lean = sr(-0.14, 0.14) * h,
        g = c(sp1(['#7fb04e', '#8fbf55', '#6ea046'])),
        tx = x + lean,
        ty = y + h;
      k.beam([x, y, z], [x + lean * 0.4, y + h * 0.55, z], 0.42, '#7a6248');
      k.beam([x + lean * 0.4, y + h * 0.53, z], [tx, ty, z], 0.34, '#866c50');
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + sr(-0.2, 0.2),
          l = h * sr(0.34, 0.42),
          dx = Math.cos(a),
          dz = Math.sin(a),
          at = (t, up, side) => [tx + dx * l * t - dz * side, ty + up * l, z + dz * l * t + dx * side];
        const n = [0, 1, 0];
        stone.quad(at(0, 0, -0.12), at(0, 0, 0.12), at(0.5, 0.16, 0.5), at(0.5, 0.16, -0.5), n, [0, 0, 1, 0, 1, 1, 0, 1], g);
        stone.quad(
          at(0.5, 0.16, -0.5),
          at(0.5, 0.16, 0.5),
          at(1, -0.28, 0.08),
          at(1, -0.28, -0.08),
          n,
          [0, 0, 1, 0, 1, 1, 0, 1],
          g.map((q) => q * 0.8),
        );
      }
    },
    cypress: (x, z, h) => stone.add(ball, x, h * 0.5, z, h * 0.24, h, h * 0.24, c('#2f4f2b'), 0.45),
    tree(x, z, s) {
      stone.add(cyl, x, s * 0.25, z, s * 0.07, s * 0.5, s * 0.07, c('#5a4230'));
      const l = c(sp1(['#4f6b2c', '#5d7a35', '#3f5a28']));
      for (let i = 0; i < 4; i++)
        stone.add(ball, x + sr(-0.3, 0.3) * s, s * sr(0.6, 0.9), z + sr(-0.3, 0.3) * s, s * 0.7, s * 0.55, s * 0.7, l, 0.4);
    },
    lawn: (x, z, w, d, col = '#6f8a3e') => k.box(x, 0, z, w, 0.22, d, col),
    boat(x, z, l, col, roof) {
      const y = 0.45,
        dark = c(col).map((q) => q * 0.6);
      k.prism(
        x,
        y,
        z,
        [
          [-l / 2, 0],
          [-l * 0.32, -l * 0.12],
          [l * 0.32, -l * 0.12],
          [l / 2, 0],
          [l * 0.32, l * 0.12],
          [-l * 0.32, l * 0.12],
        ],
        l * 0.11,
        col,
      );
      k.box(x, y + l * 0.09, z, l * 0.56, 0.06, l * 0.16, dark);
      if (roof) {
        for (const s of [-1, 1])
          for (const t of [-1, 1]) k.box(x + s * l * 0.2, y + l * 0.1, z + t * l * 0.07, 0.1, l * 0.17, 0.1, '#e8e0d0');
        k.box(x, y + l * 0.27, z, l * 0.5, 0.14, l * 0.22, roof);
      }
    },
    /* gentle hill */
    hill: (x, z, w, h, d, col) =>
      stone.add(new THREE.SphereGeometry(0.5, 28, 14, 0, TAU, 0, Math.PI / 2), x, 0, z, w, h * 2, d, c(col), 0.85),
  };
  return k;
}

const SIGHTS = {
  /* ---------- Taj Mahal ---------- */
  agra(k) {
    const Z = -172,
      base = 6.5;
    k.lawn(0, -92, 120, 64);
    k.box(0, 0.2, -90, 12, 0.14, 62, '#d8b494');
    k.box(0, 0.2, -90, 118, 0.14, 7, '#d8b494');
    for (const s of [-1, 1]) {
      for (let i = 0; i < 10; i++) k.cypress(s * 9, -66 - i * 5.2, 6.4);
      for (let i = 0; i < 7; i++) k.tree(s * k.sr(24, 58), -64 - i * 8, k.sr(6, 9));
    }
    k.box(0, 0, Z + 4, 190, 2.4, 124, '#b0614a');
    k.box(0, 2.4, Z, 104, base - 2.4, 104, WHITE);
    for (let i = -8; i <= 8; i++) k.arch(i * 6, 2.9, Z + 52.1, 3.6, 3, '#cfcac4');
    const b = 29,
      q = 9;
    k.prism(
      0,
      base,
      Z,
      [
        [-b, -b + q],
        [-b + q, -b],
        [b - q, -b],
        [b, -b + q],
        [b, b - q],
        [b - q, b],
        [-b + q, b],
        [-b, b - q],
      ],
      23,
      WHITE,
    );
    k.prism(
      0,
      base + 23,
      Z,
      [
        [-b, -b + q],
        [-b + q, -b],
        [b - q, -b],
        [b, -b + q],
        [b, b - q],
        [b - q, b],
        [-b + q, b],
        [-b, b - q],
      ].map((p) => [p[0] * 1.015, p[1] * 1.015]),
      1,
      '#e6e0d6',
    );
    for (const [dx, dz, t] of [
      [0, 1, 0],
      [1, 0, Math.PI / 2],
      [-1, 0, -Math.PI / 2],
    ]) {
      const px = dx * b,
        pz = Z + dz * b,
        w = dz ? 21 : 2.4,
        d = dz ? 2.4 : 21;
      k.box(px, base, pz, w, 30, d, WHITE);
      k.box(px, base + 30, pz, w + 0.5, 0.8, d + 0.5, '#e6e0d6');
      const o = 1.28;
      k.arch(px + dx * o, base, pz + dz * o, 15.4, 25.6, '#dcd6cb', t);
      k.arch(px + dx * (o + 0.06), base, pz + dz * (o + 0.06), 13, 23, '#8d8a90', t);
      k.arch(px + dx * (o + 0.12), base, pz + dz * (o + 0.12), 5.4, 9, '#3d3a40', t);
      k.arch(px + dx * (o + 0.12), base + 11, pz + dz * (o + 0.12), 4.6, 6.4, '#5a565e', t);
      for (const s of [-1, 1]) {
        const ex = dz ? s * 10.4 : px,
          ez = dz ? pz : pz + s * 10.4;
        k.post(ex, base, ez, 0.75, 0.65, 33, WHITE, 8);
        k.onion(ex, base + 33, ez, 1.9, 2.6, WHITE);
        for (const y of [1.4, 12.4]) {
          const ax = dz ? s * 15.2 : px + dx * 0.02,
            az = dz ? pz + 0.02 : pz + s * 15.2;
          k.arch(ax + dx * 0.1, base + y, az + dz * 0.1, 6.8, 9.6, '#d8d2c8', t);
          k.arch(ax + dx * 0.16, base + y, az + dz * 0.16, 5.4, 8.2, '#85828a', t);
        }
      }
    }
    for (const s of [-1, 1])
      for (const y of [1.4, 12.4]) {
        const n = 0.12;
        k.arch(s * (b - q / 2 + n), base + y, Z + b - q / 2 + n, 7.6, 9.6, '#d8d2c8', (s * Math.PI) / 4);
        k.arch(s * (b - q / 2 + n * 1.6), base + y, Z + b - q / 2 + n * 1.6, 6, 8.2, '#7f7c84', (s * Math.PI) / 4);
      }
    k.post(0, base + 24, Z, 13.4, 13.4, 9, WHITE, 32);
    k.post(0, base + 32, Z, 13.9, 13.9, 1, '#d9d3c9', 32);
    k.onion(0, base + 33, Z, 32, 33, WHITE);
    k.pin(0, base + 64, Z, 10);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.chhatri(sx * 18, base + 24, Z + sz * 18, 10.5, WHITE, WHITE, 8);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = sx * 47,
          z = Z + sz * 47;
        k.post(x, base, z, 3.4, 3.1, 2, WHITE, 12);
        k.post(x, base + 2, z, 2.9, 2.1, 37, WHITE, 18);
        for (const y of [14, 26.5, 38]) k.post(x, base + y, z, 3.5, 3.5, 0.9, '#dcd6cc', 18);
        k.chhatri(x, base + 39, z, 5, WHITE, WHITE, 8);
      }
    for (const s of [-1, 1]) {
      const x = s * 80;
      k.box(x, 2.4, Z, 26, 17, 46, RED);
      k.box(x, 19.4, Z, 27, 0.8, 47, '#e2d3c0');
      k.box(x - s * 13.4, 2.4, Z, 2, 21, 15, RED);
      k.arch(x, 2.4, Z + 23.2, 9, 13, DARKRED);
      for (const t of [-1, 1]) k.arch(x + t * 8.4, 2.4, Z + 23.2, 4.6, 8, DARKRED);
      for (const t of [-1, 0, 1]) k.onion(x, 20, Z + t * 14, t ? 11 : 14, t ? 12 : 16, WHITE);
    }
  },

  /* ---------- Goa ---------- */
  goa(k) {
    k.box(0, 0, -74, 1400, 0.3, 46, '#ecd6a4');
    for (let i = 0; i < 3; i++) k.box(0, 0.4 - i * 0.02, -93 - i * 5.5, 1400, 0.12, i ? 0.5 : 1.5, '#f6fbfa');
    // white hilltop church with its zigzag stairs
    const x = -27,
      z = -70;
    k.box(x, 0, z + 2, 36, 7, 20, '#f0ece2');
    for (let i = 0; i < 3; i++)
      for (const s of [-1, 1]) {
        k.beam(
          [x + s * 15, 0.4 + i * 2.3, z + 12.6 + (2 - i) * 1.2],
          [x + s * 2, 2.4 + i * 2.3, z + 12.6 + (2 - i) * 1.2],
          0.75,
          '#ffffff',
        );
        k.beam(
          [x + s * 15, 1.5 + i * 2.3, z + 13.1 + (2 - i) * 1.2],
          [x + s * 2, 3.5 + i * 2.3, z + 13.1 + (2 - i) * 1.2],
          0.22,
          '#5d8fb0',
        );
      }
    k.box(x, 7, z, 13, 17, 15, '#fbf9f3');
    for (const s of [-1, 1]) {
      const t = x + s * 8.6;
      k.box(t, 7, z + 4, 6, 20, 6, '#fbf9f3');
      k.box(t, 27, z + 4, 6.6, 0.6, 6.6, '#dfe6e8');
      k.post(t, 27.6, z + 4, 4, 0.1, 6, '#c8d2d6', 4);
      k.arch(t, 9, z + 7.06, 2.2, 4.4, '#4d6f8c', 0, true);
      k.arch(t, 16, z + 7.06, 2, 3.6, '#4d6f8c', 0, true);
      k.arch(t, 22, z + 7.06, 2, 3.4, '#39424c', 0, true);
      k.arch(x + s * 4, 14.6, z + 7.56, 1.7, 3.6, '#4d6f8c', 0, true);
    }
    k.prism(
      x,
      24,
      z + 5.6,
      [
        [-6.5, -2],
        [6.5, -2],
        [6.5, 2],
        [-6.5, 2],
      ],
      1,
      '#fbf9f3',
    );
    k.box(x, 25, z + 5.6, 7, 6.4, 3, '#fbf9f3');
    k.post(x, 31.4, z + 5.6, 3.4, 0.1, 3.4, '#fbf9f3', 4);
    k.arch(x, 26, z + 7.16, 2.8, 4.4, '#39424c', 0, true);
    k.arch(x, 7, z + 7.56, 3.4, 6, '#3f5f7a', 0, true);
    k.box(x, 34.4, z + 5.6, 0.3, 3.2, 0.3, '#ffffff');
    k.box(x, 36.2, z + 5.6, 1.7, 0.3, 0.3, '#ffffff');
    // shacks, parasols and fishing boats
    for (let i = 0; i < 7; i++) {
      const sx = 2 + i * 15 + k.sr(-3, 3),
        sz = k.sr(-66, -60);
      if (i % 2) {
        k.box(sx, 0.3, sz, 7, 2.8, 5, k.sp1(['#3f9fb5', '#e8704f', '#f0c24a']));
        k.post(sx, 3.1, sz, 6.2, 0.6, 2.6, '#a98650', 4);
      }
    }
    for (let i = 0; i < 26; i++) {
      const sx = k.sr(-8, 130) * (i % 3 ? 1 : -1.2),
        sz = k.sr(-86, -72);
      if (sx < -10 && sx > -48) continue;
      k.post(sx, 0.3, sz, 0.08, 0.08, 2.4, '#ffffff', 5);
      k.post(sx, 2.4, sz, 1.9, 0.05, 0.9, k.sp1(['#e0403a', '#f2b632', '#2f86d6', '#f4f0e6', '#2fa37a']), 10);
      k.box(sx + 1.6, 0.35, sz + 0.5, 0.8, 0.35, 2, '#f4f0e6');
    }
    for (let i = 0; i < 46; i++) {
      const sx = k.sr(-150, 150);
      if (sx < -6 && sx > -50) continue;
      k.palm(sx, k.sr(-76, -46), k.sr(10, 17));
    }
    for (const s of [-47, -44, -9, -6]) k.palm(s, -60, k.sr(13, 17));
    for (let i = 0; i < 12; i++)
      k.boat(
        k.sr(-120, 130),
        k.sr(-240, -106),
        k.sr(7, 11),
        k.sp1(['#2f6fb0', '#d8433a', '#f0b62e', '#f4efe2', '#1f8f7a']),
        i % 3 ? null : '#f4efe2',
      );
    // headland with a lighthouse and the old sea fort
    k.hill(112, -250, 190, 22, 90, '#6e7f3c');
    k.hill(190, -270, 220, 34, 120, '#62743a');
    k.box(92, 12, -236, 62, 8, 20, '#a5573c');
    for (let i = 0; i < 12; i++) k.box(64 + i * 5.1, 20, -226.5, 2.6, 1.4, 1, '#a5573c');
    k.post(96, 18, -240, 4.2, 2.8, 24, '#f6f3ea', 18);
    k.post(96, 27, -240, 3.9, 3.6, 4, '#d8433a', 18);
    k.post(96, 42, -240, 4, 4, 0.8, '#d8433a', 18);
    k.post(96, 42.8, -240, 2, 2, 3.6, '#39424c', 12);
    k.dome(96, 46.4, -240, 4.8, 2.4, '#d8433a');
    for (let i = 0; i < 20; i++) k.palm(k.sr(60, 170), k.sr(-226, -208), k.sr(9, 14), k.sr(2, 9));
  },

  /* ---------- Mumbai ---------- */
  mumbai(k) {
    const st = '#c9a566',
      dk = '#a5844e',
      Z = -84;
    k.box(0, 0, -74, 1400, 1.2, 46, '#a79f90');
    k.box(0, 0, -92, 62, 1.4, 26, '#b3ab9a');
    k.box(0, 1.2, Z, 36, 2, 20, dk);
    for (const s of [-1, 1]) {
      k.box(s * 7.8, 3.2, Z, 4.4, 25, 14, st);
      k.box(s * 14.4, 3.2, Z, 9, 17, 13, st);
      k.box(s * 14.4, 20.2, Z, 9.8, 1, 14, dk);
      k.arch(s * 14.4, 3.2, Z + 6.56, 5.6, 11.6, '#57442c');
      for (let i = 0; i < 4; i++) k.arch(s * 14.4 - 2.7 + i * 1.8, 16, Z + 6.58, 1.1, 2.8, '#57442c');
      for (const e of [-1, 1]) {
        k.post(s * 9.4, 3.2, Z + e * 6.6, 1.5, 1.3, 29, st, 8);
        k.post(s * 9.4, 30.4, Z + e * 6.6, 1.9, 1.9, 0.7, dk, 8);
        k.onion(s * 9.4, 32, Z + e * 6.6, 3, 4.4, st);
      }
    }
    k.box(0, 23.2, Z, 20, 6, 14, st);
    k.box(0, 28.2, Z, 21, 1, 15, dk);
    k.box(0, 21.4, Z + 0.6, 11.2, 2.4, 13.4, st);
    k.arch(0, 3.2, Z + 7.06, 11, 20.4, '#8fa3a8');
    k.arch(0, 3.2, Z + 7.12, 9.2, 18, '#6b7f86');
    for (let i = -3; i <= 3; i++) k.arch(i * 2.2, 24.4, Z + 7.08, 1.3, 3, '#57442c');
    k.dome(0, 29, Z, 15, 5.6, st);
    k.pin(0, 34, Z, 3);
    // the grand old hotel beside it
    const hx = -62,
      hz = -82,
      h1 = '#cdb9a0';
    k.box(hx, 1.2, hz, 58, 25, 18, h1);
    for (let f = 0; f < 5; f++) {
      for (let i = 0; i < 17; i++) k.arch(hx - 27 + i * 3.4, 2.6 + f * 4.9, hz + 9.08, 1.9, 3.5, f % 2 ? '#4c4640' : '#5f564c');
      k.box(hx, 6 + f * 4.9, hz + 0.4, 58.6, 0.35, 18.6, '#efe6d6');
    }
    k.post(hx, 26, hz, 8, 8, 5, h1, 8);
    k.onion(hx, 31, hz, 17, 17, '#a8483a');
    k.pin(hx, 47, hz, 5);
    for (const s of [-1, 1]) {
      k.post(hx + s * 28, 1.2, hz + 7, 4, 4, 30, h1, 12);
      k.onion(hx + s * 28, 31.2, hz + 7, 8.4, 9, '#a8483a');
      k.pin(hx + s * 28, 39.6, hz + 7, 2.5);
    }
    k.tower(-112, -84, 24, 20, 74, '#cfc8ba');
    k.tower(64, -76, 30, 18, 24, '#d8c3a0');
    k.tower(104, -78, 26, 20, 34, '#c4b294');
    for (let i = 0; i < 20; i++) k.palm(k.sr(22, 150) * (i % 2 ? 1 : -1), -62 + k.sr(-3, 5), k.sr(8, 12), 1.2);
    // skyline across the bay
    for (let i = 0; i < 54; i++) {
      const x = -430 + i * 16 + k.sr(-5, 5),
        h = k.sr(38, 92) * (Math.abs(Math.sin(i * 0.37)) * 0.9 + 0.5);
      k.tower(
        x,
        -345 - k.sr(0, 70),
        k.sr(11, 19),
        k.sr(11, 17),
        h,
        k.sp1(['#aebcc4', '#c8c2b4', '#93a7b4', '#d6cdbd', '#8c9aa4', '#b7a993']),
      );
    }
    // cable-stayed sea link
    const by = 11,
      bz = -262;
    k.box(150, by, bz, 420, 1.5, 8, '#d9dcda');
    for (let i = -6; i <= 14; i++) k.box(i * 20, 0, bz, 2.4, by, 5, '#b9bdbb');
    for (const tx of [60, 150]) {
      for (const s of [-1, 1]) k.beam([tx, 0, bz + s * 11], [tx, 76, bz + s * 1.2], 2.6, '#e6e8e4');
      k.box(tx, 62, bz, 2.4, 15, 3.4, '#e6e8e4');
      for (let i = 1; i <= 9; i++)
        for (const s of [-1, 1])
          for (const e of [-1, 1])
            k.beam([tx, 73 - i * 2.2, bz + e * 1.4], [tx + s * i * 4.8, by + 1.5, bz + e * 4], 0.22, '#f4f5f2');
    }
    for (let i = 0; i < 16; i++)
      k.boat(
        k.sr(-130, 130),
        k.sr(-220, -112),
        k.sr(8, 13),
        k.sp1(['#f4f0e6', '#2f6fb0', '#d8433a', '#e8b02e']),
        i % 2 ? '#f4f0e6' : '#c9513c',
      );
  },

  /* ---------- Delhi ---------- */
  delhi(k) {
    const s1 = '#dcb98c',
      s2 = '#c49c6e',
      Z = -128;
    k.lawn(0, -104, 190, 96);
    k.box(0, 0.2, -104, 13, 0.16, 96, '#b9a58a');
    k.box(0, 0.2, -112, 190, 0.16, 8, '#b9a58a');
    for (let i = 0; i < 26; i++) k.tree(k.sr(40, 92) * (i % 2 ? 1 : -1), k.sr(-150, -60), k.sr(7, 11));
    k.box(0, 0, Z, 40, 2, 24, '#b0614a');
    for (const s of [-1, 1]) {
      k.box(s * 11, 2, Z, 10.6, 33, 15, s1);
      k.box(s * 11, 2, Z, 11.6, 4, 16, s2);
      k.box(s * 11, 24, Z, 11.3, 0.9, 15.7, s2);
      k.arch(s * 11, 5.4, Z + 7.56, 4, 10.5, '#7d6142', 0, true);
      k.box(s * 11, 18, Z + 7.6, 4.6, 4.2, 0.3, s2);
    }
    k.box(0, 27.5, Z, 32, 7.5, 15, s1);
    k.box(0, 35, Z, 34, 1.4, 17, s2);
    k.box(0, 36.4, Z, 29, 4, 13, s1);
    k.box(0, 40.4, Z, 24, 1.6, 10, s2);
    k.box(0, 42, Z, 15, 1.6, 8, s1);
    k.dome(0, 43.6, Z, 9, 1.6, s2);
    // the arch is a real opening; this rounds off its top
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI,
        b = ((i + 1) / 12) * Math.PI;
      if (i < 12)
        k.beam(
          [Math.cos(a) * 6.2, 21.6 + Math.sin(a) * 6.2, Z + 7.3],
          [Math.cos(b) * 6.2, 21.6 + Math.sin(b) * 6.2, Z + 7.3],
          1.3,
          s2,
        );
    }
    for (let i = 0; i < 6; i++) k.box(-5 + i * 2, 30.5, Z + 7.56, 1.3, 1.9, 0.14, '#8a6c48');
    // Qutub Minar
    const qx = -66,
      qz = -150;
    k.lawn(qx, qz, 50, 40, '#7d8f48');
    let y = 0,
      r = 7;
    [
      [30, 5.7, '#b5573c'],
      [15, 4.9, '#bd6044'],
      [12.5, 4.2, '#b5573c'],
      [8.5, 3.6, '#e0cbb0'],
      [8, 2.9, '#c96f4c'],
    ].forEach(([h, r1, col]) => {
      k.post(qx, y, qz, r, r1, h, col, 24);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        k.beam([qx + Math.cos(a) * r, y, qz + Math.sin(a) * r], [qx + Math.cos(a) * r1, y + h, qz + Math.sin(a) * r1], 0.9, col);
      }
      for (const t of [0.35, 0.65]) k.post(qx, y + h * t, qz, r + (r1 - r) * t + 0.5, r + (r1 - r) * t + 0.5, 0.9, '#d9a98a', 24);
      y += h;
      k.post(qx, y - 1.4, qz, r1 + 0.3, r1 + 1.9, 1.5, '#d9b596', 24);
      k.post(qx, y + 0.1, qz, r1 + 1.9, r1 + 1.9, 0.9, '#a04c36', 24);
      r = r1 - 0.25;
    });
    k.dome(qx, y, qz, 5, 2.4, '#e0cbb0');
    for (let i = 0; i < 4; i++) k.box(qx + 14 + i * 7, 0, qz - 4, 2, 10 - i * 1.8, 3, '#a8583f');
    // Red Fort
    const fx = 76,
      fz = -150,
      red = '#b3462f';
    k.box(fx, 0, fz, 84, 15, 10, red);
    for (let i = 0; i < 28; i++) k.box(fx - 40.5 + i * 3, 15, fz + 4, 1.8, 1.7, 1.2, red);
    for (let i = 0; i < 9; i++) k.arch(fx - 38 + i * 9.5, 4, fz + 5.08, 4.4, 7, '#8a3222');
    for (const s of [-1, 1]) {
      k.post(fx + s * 12, 0, fz + 4, 5, 4.6, 24, red, 8);
      k.chhatri(fx + s * 12, 24, fz + 4, 7.4, red, WHITE, 8);
      k.post(fx + s * 41, 0, fz + 2, 5, 4.6, 19, red, 8);
      k.chhatri(fx + s * 41, 19, fz + 2, 7, red, WHITE, 8);
    }
    k.box(fx, 0, fz + 5, 18, 21, 5, red);
    k.arch(fx, 0, fz + 7.58, 9, 15, DARKRED);
    for (let i = -3; i <= 3; i++) {
      k.onion(fx + i * 2.3, 22.4, fz + 5, 1.9, 2.2, WHITE);
      k.box(fx + i * 2.3, 21, fz + 5, 0.5, 1.5, 0.5, red);
    }
    k.box(fx, 21, fz + 3, 0.16, 15, 0.16, '#dddddd');
    for (const [i, col] of ['#138808', '#ffffff', '#ff9933'].entries()) k.box(fx + 2.6, 32 + i * 1.1, fz + 3, 5, 1.1, 0.06, col);
  },

  /* ---------- Jaipur ---------- */
  jaipur(k) {
    const p = '#d4705a',
      p2 = '#c05c48',
      w = '#f6e3d4',
      Z = -82;
    k.box(0, 0, Z + 14, 90, 0.2, 12, '#9a8a78');
    const row = (y, n, x0, step, h, z) => {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * step;
        k.post(x, y, z, step * 0.36, step * 0.36, h * 0.72, p, 6);
        k.post(x, y + h * 0.1, z, step * 0.41, step * 0.41, h * 0.05, w, 6);
        k.post(x, y + h * 0.66, z, step * 0.44, step * 0.44, h * 0.07, w, 6);
        k.dome(x, y + h * 0.72, z, step * 0.72, h * 0.2, p2);
        k.pin(x, y + h * 0.92, z, h * 0.16);
        for (const t of [-1, 0, 1])
          k.arch(x + t * step * 0.2, y + h * 0.2, z + step * (t ? 0.3 : 0.37), step * 0.15, h * 0.4, '#5a241c', t * 0.7);
      }
    };
    const tiers = [
      [56, 9],
      [56, 7],
      [47, 6.2],
      [33, 5.6],
      [19, 5.2],
    ];
    let y = 0;
    tiers.forEach(([wd, h], i) => {
      k.box(0, y, Z - i * 0.7, wd, h, 11, p);
      k.box(0, y + h - 0.5, Z - i * 0.7 + 0.3, wd + 0.8, 0.5, 11.6, w);
      const n = Math.round(wd / 4.4),
        st = wd / n;
      if (i) row(y + 0.3, n, -wd / 2 + st / 2, st, h * 0.98, Z - i * 0.7 + 5.6);
      else
        for (let j = 0; j < n; j++) {
          k.arch(-wd / 2 + st / 2 + j * st, 0.4, Z + 5.56, st * 0.62, 6.4, w);
          k.arch(-wd / 2 + st / 2 + j * st, 0.4, Z + 5.62, st * 0.5, 5.9, '#5a241c');
        }
      y += h;
      if (i > 0 && i < 4)
        for (const s of [-1, 1]) {
          const e = (s * (wd + tiers[i + 1][0])) / 4;
          k.chhatri(e, y, Z - i * 0.7 + 2, 3.4, p, p2, 6);
        }
    });
    for (let i = -2; i <= 2; i++) k.onion(i * 3.6, y, Z - 1, 3.2, 4.4 - Math.abs(i) * 0.5, p2);
    for (let i = -2; i <= 2; i++) k.pin(i * 3.6, y + 4, Z - 1, 1.8);
    for (const s of [-1, 1]) {
      k.box(s * 36, 0, Z + 1, 15, 15, 12, p2);
      k.box(s * 36, 15, Z + 1, 15.8, 0.7, 12.8, w);
      for (let i = -1; i <= 1; i++) {
        k.arch(s * 36 + i * 4.4, 8, Z + 7.08, 2.5, 5, w);
        k.arch(s * 36 + i * 4.4, 8, Z + 7.12, 1.9, 4.5, '#5a241c');
        k.arch(s * 36 + i * 4.4, 0.3, Z + 7.1, 3, 5.6, '#4a2a22');
      }
      k.chhatri(s * 36, 15.7, Z + 1, 6, p, p2, 8);
    }
    // hill fort behind the city
    k.hill(-70, -420, 420, 78, 170, '#8c7a4e');
    k.hill(150, -460, 460, 96, 190, '#7f7048');
    const f = '#d9b070';
    k.box(-60, 66, -400, 120, 17, 22, f);
    k.box(-40, 83, -404, 60, 9, 18, f);
    for (let i = 0; i < 30; i++) k.box(-118 + i * 4, 83, -389.6, 2.2, 1.8, 1.4, f);
    for (let i = 0; i < 9; i++) k.arch(-112 + i * 13, 70, -388.9, 5, 8, '#8f6a3a');
    for (const x of [-120, -76, -28, 0]) {
      k.post(x, 60, -392, 7, 6, 28, f, 14);
      k.dome(x, 88, -392, 11, 5, '#c99a58');
    }
    for (let i = 0; i < 24; i++)
      k.beam(
        [12 + i * 9, 74 + Math.sin(i * 0.35) * 7, -388],
        [21 + i * 9, 74 + Math.sin((i + 1) * 0.35) * 7, -388],
        5,
        '#b9945c',
      );
  },

  /* ---------- Kolkata ---------- */
  kolkata(k) {
    const Z = -148,
      H = 74,
      dk = 15,
      tx = 72;
    // near bank with steps down to the river, far bank
    for (let i = 0; i < 5; i++) k.box(0, 0, -60 - i * 1.9, 1400, 2.4 - i * 0.45, 2, '#a59a86');
    k.box(0, 0, -212, 1400, 2, 14, '#8f8a6c');
    // Howrah Bridge: two towers, hanging truss, no pillars in the river
    const top = (x) => {
      const a = Math.abs(x);
      if (a <= tx) return H - (H - 42) * (1 - Math.pow(a / tx, 1.8));
      return H - (H - dk - 5) * Math.min(1, (a - tx) / 92);
    };
    for (const e of [-1, 1]) {
      const z = Z + e * 9;
      const N = 36,
        L = 164;
      for (let i = 0; i < N; i++) {
        const a = -L + (i * 2 * L) / N,
          b = -L + ((i + 1) * 2 * L) / N;
        k.beam([a, top(a), z], [b, top(b), z], 2, STEEL);
        k.beam([a, dk + 4, z], [b, dk + 4, z], 1.5, STEEL);
        k.beam([a, dk + 4, z], [a, top(a), z], 0.9, STEEL);
        const m = (top(a) + dk + 4) / 2,
          n = (top(b) + dk + 4) / 2;
        if (top(a) - dk > 16 && top(b) - dk > 16) {
          k.beam([a, m, z], [b, a < 0 ? dk + 4 : top(b), z], 0.75, STEEL);
          k.beam([a, a < 0 ? top(a) : dk + 4, z], [b, n, z], 0.75, STEEL);
        } else k.beam([a, a < 0 ? dk + 4 : top(a), z], [b, a < 0 ? top(b) : dk + 4, z], 0.75, STEEL);
      }
      for (const s of [-1, 1]) {
        k.beam([s * (tx + 3), 0, z], [s * tx, H, z], 3.2, '#7d888d');
        k.beam([s * (tx - 3), 0, z], [s * tx, H, z], 3.2, '#7d888d');
      }
    }
    for (const s of [-1, 1]) {
      for (let y = 8; y < H - 12; y += 13) {
        k.beam([s * tx, y, Z - 9], [s * tx, y + 12, Z + 9], 1.1, STEEL);
        k.beam([s * tx, y + 12, Z - 9], [s * tx, y, Z + 9], 1.1, STEEL);
      }
      k.box(s * tx, H - 1, Z, 4, 2.4, 22, '#7d888d');
      k.box(s * tx, 0, Z, 15, 5, 28, '#b0a48e');
    }
    k.box(0, dk, Z, 360, 1.6, 20, '#6f7a80');
    for (let i = 0; i < 24; i++) {
      const x = -150 + i * 12.8;
      k.box(
        x,
        dk + 1.6,
        Z + (i % 2 ? 4 : -4),
        i % 5 ? 4 : 9,
        i % 5 ? 1.6 : 3.2,
        2.3,
        i % 5 ? '#f0b71f' : k.sp1(['#c9302c', '#2f6fb0']),
      );
    }
    // Victoria Memorial on the far bank
    const vx = -112,
      vz = -268,
      m = '#f3efe6';
    k.lawn(vx, vz + 18, 106, 60);
    k.box(vx, 0, vz, 84, 4, 42, m);
    k.box(vx, 4, vz, 70, 17, 30, m);
    k.box(vx, 21, vz, 72, 1.2, 32, '#ddd6c8');
    k.box(vx, 4, vz + 15, 20, 24, 7, m);
    k.arch(vx, 4, vz + 18.6, 10, 18, SHADE, 0, true);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.arch(vx + s * (14 + i * 5.6), 6, vz + 15.1, 3.2, 11, SHADE, 0, true);
    k.post(vx, 22, vz, 13, 13, 11, m, 24);
    for (let i = 0; i < 16; i++)
      k.post(vx + Math.cos((i / 16) * TAU) * 13.6, 22, vz + Math.sin((i / 16) * TAU) * 13.6, 0.8, 0.8, 10, m, 8);
    k.post(vx, 33, vz, 14.6, 14.6, 1.2, '#ddd6c8', 24);
    k.dome(vx, 34, vz, 26, 15, m);
    k.post(vx, 48, vz, 2.6, 2.4, 4, m, 12);
    k.dome(vx, 52, vz, 4.8, 2.6, m);
    k.pin(vx, 54, vz, 5);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        k.post(vx + sx * 34, 4, vz + sz * 14, 5, 5, 23, m, 12);
        k.dome(vx + sx * 34, 27, vz + sz * 14, 9.4, 5.4, m);
      }
    for (let i = 0; i < 18; i++)
      k.boat(
        k.sr(-150, 150),
        k.sr(-196, -80),
        k.sr(9, 14),
        k.sp1(['#5a3f2c', '#3f5f4c', '#7a4a30']),
        i % 3 ? '#8a6f4a' : '#e8e2d2',
      );
    for (let i = 0; i < 26; i++) k.tree(k.sr(-200, 200), k.sr(-226, -214), k.sr(7, 12));
  },

  /* ---------- Hyderabad ---------- */
  hyderabad(k) {
    const s = '#e6d3ac',
      d = '#cdb588',
      Z = -98,
      a = 14.5;
    k.box(0, 0, Z, 74, 0.3, 74, '#a89a86');
    k.box(0, 0.3, Z, 38, 1.2, 38, d);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        k.box(sx * (a - 3.4), 1.5, Z + sz * (a - 3.4), 8, 25, 8, s);
        const x = sx * a,
          z = Z + sz * a;
        k.post(x, 0.3, z, 3.3, 3, 4, d, 12);
        k.post(x, 4, z, 2.7, 2.1, 50, s, 16);
        for (const [y, r] of [
          [17, 3.3],
          [27, 3.6],
          [37.5, 3.5],
          [47, 3.4],
        ]) {
          k.post(x, y, z, r - 0.9, r, 1, d, 16);
          k.post(x, y + 1, z, r, r, 1, s, 16);
        }
        for (const y of [28.8, 39.4])
          for (let i = 0; i < 6; i++) {
            const t = (i / 6) * TAU;
            k.arch(x + Math.sin(t) * 2.5, y, z + Math.cos(t) * 2.5, 1.5, 5, '#6b5638', t);
          }
        k.chhatri(x, 54, z, 4.6, s, s, 8);
      }
    }
    k.box(0, 20, Z, 21, 6.5, 22, s);
    for (const [dx, dz, t] of [
      [0, 1, 0],
      [1, 0, Math.PI / 2],
      [-1, 0, -Math.PI / 2],
    ]) {
      const o = 11.12;
      k.box(dx * 11, 20, Z + dz * 11, dz ? 14 : 0.2, 0.1, dz ? 0.2 : 14, s);
      k.arch(dx * o, 1.5, Z + dz * o, 13.4, 22.4, d, t);
      k.arch(dx * (o + 0.08), 1.5, Z + dz * (o + 0.08), 11.6, 20.2, '#9b8460', t);
      k.arch(dx * (o + 0.14), 1.5, Z + dz * (o + 0.14), 8.6, 15.5, '#4b3c28', t);
    }
    k.post(0, 20.6, Z + 11.3, 1.3, 1.3, 0.3, '#ffffff', 16);
    k.box(0, 26.5, Z, 31, 1, 31, d);
    k.box(0, 27.5, Z, 27, 6.4, 27, s);
    for (let i = -4; i <= 4; i++) {
      k.arch(i * 2.9, 27.9, Z + 13.58, 2, 5, '#5e4b30');
      k.arch(i * 1.9, 35.2, Z + 12.58, 1.3, 2.8, '#5e4b30');
    }
    k.box(0, 33.9, Z, 28.6, 0.8, 28.6, d);
    k.box(0, 34.7, Z, 25, 3.8, 25, s);
    k.box(0, 38.5, Z, 26.4, 0.7, 26.4, d);
    for (let i = -6; i <= 6; i++) k.post(i * 2, 39.2, Z + 12.6, 0.55, 0.05, 1.5, s, 4);
    // bazaar awnings round the square
    for (let i = 0; i < 9; i++)
      for (const e of [-1, 1]) {
        const z = Z - 30 + i * 7.6,
          x = e * 33;
        k.box(x, 0.3, z, 6, 4.4, 6.4, k.sp1(['#e6c9b0', '#b9d0c4', '#efe2c8']));
        k.box(x - e * 3.8, 3.4, z, 2.6, 0.2, 6, k.sp1(['#d8433a', '#2f8f6a', '#f0b62e', '#2f6fb0', '#e6217a']));
      }
    // mosque with two tall minarets
    const mx = -74,
      mz = -150;
    k.box(mx, 0, mz, 46, 16, 22, '#e9e1cf');
    k.box(mx, 16, mz, 47, 0.9, 23, d);
    for (let i = -2; i <= 2; i++) k.arch(mx + i * 8.6, 0.4, mz + 11.1, 6, 12.4, '#7a6b55');
    for (const e of [-1, 1]) {
      k.post(mx + e * 21, 16, mz + 9, 2.4, 1.9, 22, '#e9e1cf', 14);
      k.post(mx + e * 21, 27, mz + 9, 2.9, 2.9, 0.9, d, 14);
      k.chhatri(mx + e * 21, 38, mz + 9, 4.4, '#e9e1cf', '#e9e1cf', 8);
    }
    // Golconda on its hill, and the new glass city far off
    k.hill(-190, -420, 330, 62, 170, '#8b8058');
    k.box(-190, 54, -410, 92, 13, 22, '#b9a27c');
    k.box(-176, 67, -412, 34, 11, 16, '#b9a27c');
    for (let i = 0; i < 20; i++) k.box(-234 + i * 4.6, 67, -399.6, 2.4, 1.8, 1.4, '#b9a27c');
    for (let i = 0; i < 16; i++)
      k.tower(
        120 + i * 15 + k.sr(-4, 4),
        -430 - k.sr(0, 60),
        12,
        12,
        k.sr(50, 110),
        k.sp1(['#8fb0c4', '#9fb6bf', '#b9c9cf', '#7f9bb0']),
      );
  },

  /* ---------- Varanasi ---------- */
  varanasi(k) {
    for (let i = 0; i < 4; i++) k.box(0, 0, -58 - i * 2, 1400, 2.2 - i * 0.5, 2.1, '#b89a72');
    // stepped ghats all along the far bank
    const bay = 30;
    for (let b = -9; b <= 9; b++) {
      const x = b * bay,
        col = k.sp1(['#d8a468', '#c98a58', '#e2c08a', '#c97a5a', '#d9b27a']),
        n = 9 + ((b + 20) % 3);
      for (let i = 0; i < n; i++) k.box(x, 0, -150 - i * 1.9, bay - (b % 2 ? 0.2 : 3), 1 + i * 1.15, 2, i % 2 ? col : '#e0c79c');
      for (const s of [-1, 1]) {
        k.post(x + (s * bay) / 2, 0, -152, 2.6, 2.3, 7, '#c9925e', 8);
        k.dome(x + (s * bay) / 2, 7, -152, 4.4, 1.6, '#d9ab78');
      }
      const y = 1 + (n - 1) * 1.15,
        bz = -150 - n * 1.9 - 8;
      const wall = k.sp1(['#d9915a', '#c9684c', '#e6c890', '#b9785a', '#e8a860', '#d8c4a0']);
      const h = k.sr(13, 23);
      k.box(x, 0, bz, bay - 1, y + h, 15, wall);
      k.box(x, y + h, bz, bay, 0.8, 16, '#efe0c0');
      for (let f = 0; f < Math.floor(h / 5); f++)
        for (let j = -2; j <= 2; j++) k.arch(x + j * 5.3, y + 1 + f * 5, bz + 7.58, 2.5, 3.8, '#5f3a28');
      for (const s of [-1, 1]) k.chhatri(x + (s * bay) / 2.5, y + h + 0.8, bz + 5, 4.2, wall, '#efd9b0', 6);
    }
    // temples of many heights
    for (const [x, h, col] of [
      [-12, 46, '#e9d9b8'],
      [9, 36, '#d8603c'],
      [26, 28, '#f1e6cf'],
      [-34, 32, '#e8a84c'],
      [-58, 42, '#f3ead8'],
      [52, 48, '#e3b27a'],
      [76, 30, '#d8704c'],
      [-92, 34, '#efd9a8'],
      [112, 42, '#f1e6cf'],
      [-130, 46, '#e0a05c'],
      [150, 34, '#e9d9b8'],
    ]) {
      const z = -170 - (h % 5),
        w = h * 0.3;
      k.box(x, 0, z, w * 1.5, 17, w * 1.5, col);
      k.spire(x, 17, z, w * 1.2, h, col);
      for (const sx of [-1, 1]) {
        k.spire(x + sx * w * 0.62, 17, z + w * 0.5, w * 0.5, h * 0.5, col);
        k.spire(x + sx * w * 0.42, 17, z + w * 0.72, w * 0.36, h * 0.32, col);
      }
      k.arch(x, 8, z + w * 0.76, w * 0.5, 7.5, '#5a3324');
      k.box(x, 17 + h, z, 0.14, 5, 0.14, '#c9a24a');
      k.box(x + 1.3, 17 + h + 3, z, 2.5, 1.5, 0.05, '#ff7a1a');
    }
    // round bamboo parasols on the steps
    for (let i = 0; i < 44; i++) {
      const x = k.sr(-170, 170),
        r = k.sr(1.5, 2.3),
        s = (k.sr(0, 4) | 0) * 1.9;
      k.post(x, 1 + (s / 1.9) * 1.15, -150.5 - s, 0.1, 0.1, 2.6, '#7a5a34', 5);
      k.post(x, 3.4 + (s / 1.9) * 1.15, -150.5 - s, r, 0.1, 0.7, k.sp1(['#d9b25a', '#c99a44', '#e6c878', '#d8703c']), 12);
    }
    for (let i = 0; i < 34; i++)
      k.boat(
        k.sr(-150, 150),
        i < 22 ? k.sr(-146, -128) : k.sr(-122, -74),
        k.sr(8, 13),
        k.sp1(['#2f6fb0', '#d8433a', '#1f8f6a', '#f0b62e', '#e6217a', '#6b4a30']),
        i % 4 ? null : '#f2e3bf',
      );
    // little lamps floating on the river
    for (let i = 0; i < 90; i++) k.lamp(k.sr(-90, 90), 0.62, k.sr(-144, -70));
  },

  /* ---------- Amritsar ---------- */
  amritsar(k) {
    const Z = -128,
      w = '#f6f2e9',
      g = GOLD;
    const G = (...a) => k.box(...a, k.gold);
    // marble walk round the pool
    for (const s of [-1, 1]) k.box(s * 82, 0, -125, 12, 1.2, 128, w);
    k.box(0, 0, -62, 176, 1.2, 12, w);
    k.box(0, 0, -188, 176, 1.2, 12, w);
    for (let i = -7; i <= 7; i++) k.box(i * 11, 1.2, -62, 1.6, 0.1, 11, '#8a6a54');
    // white arcades with domes around it
    for (const s of [-1, 1]) {
      k.box(s * 94, 0, -125, 12, 14, 128, w);
      for (let i = 0; i < 11; i++) k.arch(s * 87.9, 1.4, -182 + i * 11.4, 7, 9.6, '#9a9690', (-s * Math.PI) / 2);
      for (let i = 0; i < 4; i++) k.chhatri(s * 92, 14, -176 + i * 33, 6, w, w, 8);
    }
    k.box(0, 0, -202, 176, 15, 14, w);
    for (let i = -7; i <= 7; i++) k.arch(i * 11.4, 1.4, -194.9, 7.4, 10.4, '#9a9690');
    for (let i = -3; i <= 3; i++) if (i) k.chhatri(i * 24, 15, -198, 7, w, w, 8);
    // clock tower gate
    k.box(0, 0, -204, 24, 30, 16, w);
    k.arch(0, 1.4, -195.9, 10, 16, '#85817c');
    k.box(0, 30, -204, 13, 12, 13, w);
    k.post(0, 36, -197.4, 3.4, 3.4, 0.4, '#3d3a36', 20);
    k.onion(0, 42, -204, 12, 12, w);
    k.pin(0, 53, -204, 5);
    for (const s of [-1, 1]) k.chhatri(s * 9, 30, -200, 5.6, w, w, 8);
    // the temple: marble below, gold above
    const from = [k.stone.p.length, k.gold.p.length];
    k.box(0, 0, Z, 34, 1.8, 34, w);
    k.box(0, 1.8, Z, 23, 8, 23, w);
    for (let i = -2; i <= 2; i++) k.arch(i * 4.4, 2, Z + 11.58, i ? 2.9 : 3.7, i ? 5.6 : 7, i ? '#b9a47a' : '#6a4f24');
    G(0, 9.8, Z, 25, 0.9, 25, g);
    G(0, 10.7, Z, 23, 8.6, 23, g);
    for (let i = -3; i <= 3; i++) k.arch(i * 3.1, 11.3, Z + 11.6, 2, 5.6, '#7a5312');
    for (let i = -3; i <= 3; i++)
      for (const s of [-1, 1]) k.arch(s * 11.6, 11.3, Z + i * 3.1, 2, 5.6, '#7a5312', (s * Math.PI) / 2);
    G(0, 19.3, Z, 25.4, 0.9, 25.4, g);
    G(0, 20.2, Z, 11.5, 5.4, 11.5, g);
    for (let i = -1; i <= 1; i++) k.arch(i * 3.3, 20.7, Z + 5.82, 1.9, 3.9, '#7a5312');
    G(0, 25.6, Z, 13, 0.7, 13, g);
    k.onion(0, 26.2, Z, 13.5, 11.5, g, k.gold);
    k.pin(0, 37, Z, 5.5);
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = sx * 10.2,
          z = Z + sz * 10.2;
        for (const a of [-1, 1]) for (const b of [-1, 1]) G(x + a * 1.5, 20.2, z + b * 1.5, 0.45, 3.4, 0.45, g);
        G(x, 23.5, z, 4.6, 0.5, 4.6, g);
        k.onion(x, 24, z, 4.6, 4.2, g, k.gold);
        k.pin(x, 28, z, 2);
      }
    for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) k.onion(i * 1.9, 20.2, Z + s * 12.2, 1, 1.3, g, k.gold);
    [k.stone, k.gold].forEach((m, j) => {
      for (let i = from[j]; i < m.p.length; i += 3) {
        m.p[i] *= 1.55;
        m.p[i + 1] *= 1.55;
        m.p[i + 2] = Z + (m.p[i + 2] - Z) * 1.55;
      }
    });
    // causeway with lamps
    k.box(0, 0, -162, 7.5, 1.7, 40, w);
    for (let i = 0; i < 9; i++)
      for (const s of [-1, 1]) {
        k.post(s * 3.4, 1.7, -146 - i * 4, 0.12, 0.12, 2.6, g, 6);
        k.lamp(s * 3.4, 4.5, -146 - i * 4, 0.7);
      }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.tree(s * k.sr(98, 110), -60 - i * 30, k.sr(7, 10));
    for (const s of [-1, 1]) {
      k.box(s * 58, 0, -206, 0.5, 38, 0.5, '#e07a1f');
      k.box(s * 58 + 2.6, 32, -206, 5, 5, 0.06, '#ff8a1f');
    }
  },

  /* ---------- Udaipur ---------- */
  udaipur(k) {
    const w = '#f7f3ea',
      sh = '#a6a29c',
      Z = -158;
    k.box(0, 0, -60, 1400, 1.4, 12, '#cbbb9c');
    // Lake Palace on its island
    k.box(0, 0, Z, 112, 3.6, 46, '#d8cdb8');
    k.box(0, 3.6, Z, 106, 9, 40, w);
    k.box(0, 12.6, Z, 107, 0.7, 41, '#e2dac9');
    for (let i = -12; i <= 12; i++) k.arch(i * 4.2, 4.8, Z + 20.1, 2.5, 5.6, sh);
    for (const [x, wd, h, d] of [
      [-36, 24, 8, 26],
      [0, 36, 10, 28],
      [37, 22, 8.5, 26],
    ]) {
      k.box(x, 13.3, Z - 2, wd, h, d, w);
      k.box(x, 13.3 + h, Z - 2, wd + 1, 0.7, d + 1, '#e2dac9');
      for (let i = 0; i < Math.floor(wd / 4); i++) k.arch(x - wd / 2 + 2.4 + i * 4, 14.6, Z - 2 + d / 2 + 0.08, 2.3, 5.4, sh);
      for (const s of [-1, 1]) k.chhatri(x + s * (wd / 2 - 3), 14 + h, Z + 6, 5.4, w, w, 8);
    }
    k.box(0, 24, Z - 4, 16, 7, 14, w);
    for (let i = -1; i <= 1; i++) k.arch(i * 4.4, 24.8, Z + 3.08, 2.6, 5, sh);
    k.chhatri(0, 31, Z - 4, 9.5, w, w, 8);
    for (const s of [-1, 1]) {
      k.chhatri(s * 51, 13.3, Z + 16, 6, w, w, 8);
      k.chhatri(s * 20, 13.3, Z + 16.5, 4.8, w, w, 6);
    }
    for (let i = 0; i < 12; i++) k.palm(k.sr(-50, 50), Z + k.sr(-16, 16), k.sr(8, 12), 11);
    // City Palace rising from the shore
    const c = '#ecd9b4',
      px = -104,
      pz = -128;
    k.box(px, 0, pz, 92, 3, 50, '#c9b48c');
    for (const [dx, wd, h, dz] of [
      [-34, 24, 34, -2],
      [-12, 22, 42, 0],
      [10, 24, 36, 2],
      [34, 24, 28, 4],
    ]) {
      k.box(px + dx, 3, pz + dz, wd, h, 32, c);
      k.box(px + dx, 3 + h, pz + dz, wd + 1, 0.9, 33, '#f6ead0');
      for (let f = 0; f < Math.floor(h / 6.4); f++)
        for (let i = 0; i < 4; i++) k.arch(px + dx - wd / 2 + 3.2 + i * 5.8, 5 + f * 6.2, pz + dz + 16.08, 2.5, 4.4, '#7d6748');
      for (let f = 0; f < Math.floor(h / 6.4); f++)
        for (let i = 0; i < 5; i++)
          k.arch(px + dx + wd / 2 + 0.08, 5 + f * 6.2, pz + dz - 12 + i * 6, 2.5, 4.4, '#7d6748', Math.PI / 2);
      for (const s of [-1, 1]) {
        k.post(px + dx + s * (wd / 2 - 1), 3, pz + dz + 15, 2.7, 2.5, h + 2, c, 8);
        k.chhatri(px + dx + s * (wd / 2 - 1), 5 + h, pz + dz + 15, 5.6, c, '#f6ead0', 8);
      }
    }
    // Aravalli hills closing the far shore, with the monsoon palace on top
    for (const [x, z, a, h] of [
      [-260, -520, 420, 74],
      [20, -560, 460, 92],
      [300, -520, 420, 82],
      [150, -470, 260, 48],
      [-120, -480, 260, 44],
    ])
      k.hill(x, z, a, h, 190, k.sp1(['#74733f', '#6a6c3c', '#7d7746']));
    k.box(28, 86, -556, 34, 15, 12, '#f0e6d0');
    for (const s of [-1, 0, 1]) k.chhatri(28 + s * 13, 101, -553, 8, '#f0e6d0', '#f0e6d0', 8);
    // small garden island
    k.box(92, 0, -236, 48, 2.6, 34, '#cbbb9c');
    k.box(92, 2.6, -240, 26, 9, 14, c);
    k.onion(92, 11.6, -240, 11, 11, c);
    for (let i = 0; i < 10; i++) k.palm(92 + k.sr(-22, 22), -232 + k.sr(-10, 10), k.sr(8, 12), 2.6);
    for (let i = 0; i < 16; i++)
      k.boat(
        k.sr(-110, 140),
        k.sr(-300, -78),
        k.sr(8, 12),
        k.sp1(['#f4efe2', '#c9513c', '#2f6fb0', '#7a4a30']),
        i % 2 ? '#f6ead0' : '#d8433a',
      );
  },

  /* ---------- Ahmedabad ---------- */
  ahmedabad(k) {
    const s = '#dcae6e',
      d = '#bf8f52',
      dk = '#5e4020',
      Z = -84;
    k.box(0, 0, Z, 1400, 0.9, 44, '#cbb890');
    // mosque with the two shaking minarets
    k.box(0, 0.9, Z, 64, 1.6, 26, d);
    k.box(0, 2.5, Z - 2, 58, 13, 18, s);
    k.box(0, 15.5, Z - 2, 60, 1, 20, d);
    for (const x of [-21, 21]) {
      k.arch(x, 2.5, Z + 7.08, 9, 10.6, d);
      k.arch(x, 2.5, Z + 7.14, 7.2, 9.4, dk);
    }
    k.box(0, 2.5, Z - 1, 24, 20, 18, s);
    k.box(0, 22.5, Z - 1, 25, 1.2, 19, d);
    k.arch(0, 2.5, Z + 8.08, 11.4, 17, d);
    k.arch(0, 2.5, Z + 8.14, 9.2, 15, dk);
    for (const e of [-1, 1]) {
      const x = e * 13.6,
        z = Z + 6.6;
      let y = 0.9,
        r = 3.5;
      for (const h of [22, 9, 8, 7]) {
        k.post(x, y, z, r, r - 0.35, h, s, 16);
        for (let i = 0; i < 3; i++) k.post(x, y + h * (0.25 + i * 0.25), z, r + 0.2, r + 0.2, 0.5, d, 16);
        y += h;
        k.post(x, y - 1.6, z, r - 0.3, r + 1.1, 1.7, d, 16);
        k.post(x, y + 0.1, z, r + 1.1, r + 1.1, 0.9, s, 16);
        r -= 0.45;
      }
      k.post(x, y, z, r, 0.2, 5.5, s, 12);
      k.pin(x, y + 5, z, 3);
    }
    for (const x of [-21, 0, 21]) {
      k.dome(x, x ? 16.4 : 23.6, Z - 3, x ? 12 : 15, x ? 5.6 : 7, s);
      k.pin(x, x ? 21.8 : 30.4, Z - 3, 2.6);
    }
    // riverfront walk and the bright footbridge shaped like a kite's tail
    k.box(0, 0, -200, 1400, 3.4, 9, '#b9b2a2');
    const bx = 58,
      hue = ['#e6217a', '#ff7a1a', '#ffc21a', '#12a05c', '#1f8fd6', '#7a2bb8'];
    k.box(bx, 4, -152, 9, 1, 96, '#e8e6e0');
    for (let i = 0; i < 24; i++) {
      const z0 = -106 - i * 3.9,
        z1 = z0 - 3.9,
        h = (q) => 7 + 7.5 * Math.sin(((-106 - q) / 94) * Math.PI),
        col = hue[i % 6];
      for (const e of [-1, 1]) {
        k.beam([bx + e * 4.6, 5, z0], [bx + e * 2.6, 5 + h(z1), z1], 0.55, '#f4f4f0');
        k.beam([bx + e * 4.6, 5, z1], [bx + e * 2.6, 5 + h(z0), z0], 0.55, '#f4f4f0');
        const a = [bx + e * 4.6, 5, z0],
          b = [bx + e * 4.6, 5, z1],
          t = [bx + e * 2.6, 5 + h(z1), z1],
          u = [bx + e * 2.6, 5 + h(z0), z0];
        k.stone.quad(a, b, t, u, [e, 0.3, 0], [0, 0, 1, 0, 1, 1, 0, 1], rgb(col));
      }
    }
    for (const z of [-124, -152, -180]) k.box(bx, 0, z, 3, 4, 3, '#b9b2a2');
    for (let i = 0; i < 34; i++) {
      const x = k.sr(-330, 330);
      k.tower(
        x,
        -222 - k.sr(0, 40),
        k.sr(13, 20),
        k.sr(12, 16),
        k.sr(18, 54),
        k.sp1(['#e3c8a0', '#d9d0bf', '#c7b79a', '#b9c4c4', '#e6bfa0']),
      );
    }
    for (let i = 0; i < 30; i++) k.tree(k.sr(40, 200) * (i % 2 ? 1 : -1), k.sr(-100, -66), k.sr(6, 9));
    for (let i = 0; i < 8; i++)
      k.boat(k.sr(-120, 50), k.sr(-188, -116), k.sr(7, 11), k.sp1(['#f4efe2', '#d8433a', '#2f6fb0']), '#f0b62e');
  },
};

/* Builds the sights of one city into the given meshes. lamp(x, y, z, size) adds a small light seen at night. */
export function buildSights(id, tools) {
  if (!SIGHTS[id]) return;
  const k = kit(tools);
  k.gold = tools.gold;
  k.lamp = tools.lamp;
  SIGHTS[id](k);
}
