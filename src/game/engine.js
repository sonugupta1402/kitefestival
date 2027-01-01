import * as THREE from 'three';
import KITES, { RIVAL_STYLES } from './kites.js';
import { getCity, getDensity } from './cities.js';
import { createAudio } from './audio.js';
import { createTwoHandRig } from './hands.js';
import {
  makeSkyTexture,
  makePatangTexture,
  makeBuildingTexture,
  makeConcreteTexture,
  makeRailingTexture,
  makeCloudTexture,
  makeGlowTexture,
  makeSparkTexture,
} from './textures.js';

const MAX_LEVEL = 6;
const STRING_SEGMENTS = 16;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** 2D segment-segment intersection returning { t, u, x, y } or null */
function intersectSegments(ax, ay, bx, by, cx, cy, dx, dy) {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-6) return null;
  const qpx = cx - ax;
  const qpy = cy - ay;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  if (t >= 0.03 && t <= 0.97 && u >= 0.03 && u <= 0.97) {
    return { t, u, x: ax + t * rX, y: ay + t * rY };
  }
  return null;
}

/** Crisp diamond Indian patang kite mesh with slight wind billow & white edges */
function createPatangMesh(style, scale = 1, textureCache = null) {
  const group = new THREE.Group();
  const key = `${style.color}-${style.accent}-${style.stripe}-${style.pattern}`;
  let tex = textureCache?.get(key);
  if (!tex) {
    tex = makePatangTexture(style);
    textureCache?.set(key, tex);
  }

  const geo = new THREE.PlaneGeometry(1.55 * scale, 1.72 * scale, 6, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const bulge =
      Math.cos((x / (0.78 * scale)) * (Math.PI * 0.46)) *
      Math.cos((y / (0.86 * scale)) * (Math.PI * 0.36)) *
      0.1 *
      scale;
    pos.setZ(i, bulge);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
  });

  const body = new THREE.Mesh(geo, mat);
  group.add(body);
  group.userData = { body, mat, scale };
  return group;
}

/**
 * Thick camera-facing white ribbon mesh so manjha strings render crisp and
 * visibly thick (unlike 1px WebGL LineBasicMaterial on Windows/ANGLE).
 */
function createRibbonString(color = 0xfefefe, halfWidth = 0.034, opacity = 0.96) {
  const vertCount = (STRING_SEGMENTS + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const indices = [];
  for (let i = 0; i < STRING_SEGMENTS; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.userData = {
    halfWidth,
    centerPoints: Array.from({ length: STRING_SEGMENTS + 1 }, () => new THREE.Vector3()),
  };
  return mesh;
}

const _segDir = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _side = new THREE.Vector3();

function updateRibbonString(ribbon, camera, start, end, sagX, sagY, waveTime, waveAmp, widthScale = 1) {
  const pts = ribbon.userData.centerPoints;
  const posArr = ribbon.geometry.attributes.position.array;
  const hw = ribbon.userData.halfWidth * widthScale;

  // Authentic graceful S-curve / sweeping belly sag
  const cp1x = lerp(start.x, end.x, 0.32) + sagX * 0.9;
  const cp1y = lerp(start.y, end.y, 0.32) - sagY * 0.85;
  const cp1z = lerp(start.z, end.z, 0.32) + sagY * 0.12;

  const cp2x = lerp(start.x, end.x, 0.68) - sagX * 0.45;
  const cp2y = lerp(start.y, end.y, 0.68) - sagY * 0.38;
  const cp2z = lerp(start.z, end.z, 0.68);

  for (let i = 0; i <= STRING_SEGMENTS; i++) {
    const t = i / STRING_SEGMENTS;
    const inv = 1 - t;
    const flutter = Math.sin(waveTime * 7.5 + t * 8.5) * waveAmp * Math.sin(t * Math.PI);
    const x =
      inv * inv * inv * start.x +
      3 * inv * inv * t * cp1x +
      3 * inv * t * t * cp2x +
      t * t * t * end.x +
      flutter;
    const y =
      inv * inv * inv * start.y +
      3 * inv * inv * t * cp1y +
      3 * inv * t * t * cp2y +
      t * t * t * end.y;
    const z =
      inv * inv * inv * start.z +
      3 * inv * inv * t * cp1z +
      3 * inv * t * t * cp2z +
      t * t * t * end.z;
    pts[i].set(x, y, z);
  }

  for (let i = 0; i <= STRING_SEGMENTS; i++) {
    const curr = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(STRING_SEGMENTS, i + 1)];
    _segDir.subVectors(next, prev).normalize();
    _toCam.subVectors(camera.position, curr);
    const dist = _toCam.length();
    _toCam.normalize();
    _side.crossVectors(_segDir, _toCam).normalize();

    // Scale slightly by camera distance so strings stay consistently legible in the distance
    const scaledHw = Math.max(hw * 0.72, hw * clamp(dist * 0.09, 0.65, 2.2));
    const idx = i * 6;
    posArr[idx] = curr.x - _side.x * scaledHw;
    posArr[idx + 1] = curr.y - _side.y * scaledHw;
    posArr[idx + 2] = curr.z - _side.z * scaledHw;
    posArr[idx + 3] = curr.x + _side.x * scaledHw;
    posArr[idx + 4] = curr.y + _side.y * scaledHw;
    posArr[idx + 5] = curr.z + _side.z * scaledHw;
  }
  ribbon.geometry.attributes.position.needsUpdate = true;
}

/** Stylized rooftop rival kid/player holding their kite string */
function createRooftopPerson(shirtColor, pantsColor, bucketColor) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xcd8f65, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x241c1a, roughness: 0.95 });

  // Legs
  const legGeo = new THREE.BoxGeometry(0.2, 0.68, 0.2);
  const legL = new THREE.Mesh(legGeo, pantsMat);
  legL.position.set(-0.13, 0.34, 0);
  const legR = new THREE.Mesh(legGeo, pantsMat);
  legR.position.set(0.13, 0.34, 0);
  g.add(legL, legR);

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.28), shirtMat);
  torso.position.y = 1.02;
  g.add(torso);

  // Head + hair
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), skinMat);
  head.position.y = 1.62;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.215, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat,
  );
  hair.position.set(0, 1.66, -0.02);
  g.add(head, hair);

  // Raised arms holding kite line
  const armGeo = new THREE.CylinderGeometry(0.06, 0.065, 0.65, 8);
  const armL = new THREE.Mesh(armGeo, skinMat);
  armL.position.set(-0.34, 1.56, 0.08);
  armL.rotation.z = 0.22;
  const armR = new THREE.Mesh(armGeo, skinMat);
  armR.position.set(0.34, 1.56, 0.08);
  armR.rotation.z = -0.22;
  g.add(armL, armR);

  // Little round charkhi/bucket on the terrace beside them
  const bucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.16, 0.3, 10),
    new THREE.MeshStandardMaterial({ color: bucketColor, roughness: 0.7 }),
  );
  bucket.position.set(0.65, 0.15, 0.15);
  g.add(bucket);

  g.userData = { armL, armR, handOffset: new THREE.Vector3(0.25, 1.9, 0.12) };
  return g;
}

export function createGame(host, setGame) {
  let destroyed = false;
  let rafId = 0;
  let lastTime = performance.now();
  let worldTime = 0;

  const storage = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw !== null ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    },
  };

  // Persistent preferences
  let best = storage.get('snip-best', 0);
  let coins = storage.get('snip-coins', 0);
  let selectedKite = clamp(storage.get('snip-kite', 0), 0, KITES.length - 1);
  let unlockedKites = storage.get('snip-unlocked', [0]);
  if (!Array.isArray(unlockedKites) || !unlockedKites.includes(0)) unlockedKites = [0];
  let langCode = storage.get('snip-lang', /^hi/i.test(navigator.language) ? 'hi' : 'en');
  let cityId = storage.get('snip-city', 'jaipur');
  let densityId = storage.get('snip-density', 'festival');
  let playerName = storage.get('snip-name', '');
  let muted = storage.get('snip-muted', false);

  const audio = createAudio();
  audio.setMuted(muted);

  // Runtime gameplay state
  let screen = 'menu';
  let running = false;
  let zoomed = false;
  let level = 1;
  let score = 0;
  let cuts = 0;
  let levelCuts = 0;
  let lives = 3;
  let coinsRun = 0;
  let caughtCount = 0;
  let combo = 0;
  let comboTimer = 0;
  let stringAmount = 100;
  let maxString = 100;
  let kiteDist = 11.2;
  let windDir = 0.45;
  let windTarget = 0.45;
  let windTimer = 4.5;
  let respawnTimer = 0;
  let invulnTimer = 0;
  let shakeMag = 0;
  let thumkaBoost = 0;
  let thumkaCooldown = 0;
  let firstCutDone = false;
  let lastHudPush = 0;
  let levelBanner = null;
  let snipBanner = null;
  let calloutSeq = 1;
  let callouts = [];
  let offscreenArrows = [];

  // Active simultaneous tangles! Each: { rival, progress (0..100), point3D, point2D, sparkTimer }
  const tangles = [];

  // Input flags
  const pointer = { x: 0, y: 0.25, active: false };
  const input = {
    mousePull: false,
    mouseSlack: false,
    keyPull: false,
    keySlack: false,
    btnPull: false,
    btnSlack: false,
  };
  const isPulling = () => input.mousePull || input.keyPull || input.btnPull;
  const isSlacking = () => (input.mouseSlack || input.keySlack || input.btnSlack) && !isPulling();

  // Three.js renderer + scene
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 240);
  camera.position.set(0, 6.2, 10.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  host.appendChild(renderer.domElement);

  const textureCache = new Map();
  const sparkTex = makeSparkTexture();
  const glowTex = makeGlowTexture();
  const cloudTex = makeCloudTexture();
  const railingTex = makeRailingTexture();

  // Soft warm pastel afternoon lighting
  const hemiLight = new THREE.HemisphereLight(0xfff4ea, 0x8f7465, 1.9);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xfff0d4, 1.65);
  sunLight.position.set(-14, 22, 10);
  scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight(0xc2d4ec, 0.55);
  rimLight.position.set(16, 14, -18);
  scene.add(rimLight);

  // Articulated TWO-HAND rig attached to camera
  const hands = createTwoHandRig();
  camera.add(hands.rig);
  scene.add(camera);

  const envGroup = new THREE.Group();
  scene.add(envGroup);

  // Rooftop rival anchor spots populated when building city
  const rooftopAnchors = [];
  const clouds = [];

  for (let i = 0; i < 8; i++) {
    const mat = new THREE.SpriteMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.42 + Math.random() * 0.25,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const scale = 11 + Math.random() * 10;
    sprite.scale.set(scale * 2.1, scale * 0.72, 1);
    sprite.position.set(-44 + i * 13, 18 + Math.random() * 12, -52 - Math.random() * 24);
    sprite.userData = { speed: 0.28 + Math.random() * 0.35 };
    scene.add(sprite);
    clouds.push(sprite);
  }

  function addMistyMountains(color) {
    const shape = new THREE.Shape();
    shape.moveTo(-110, -10);
    const peaks = [
      [-92, 18],
      [-74, 11],
      [-55, 22],
      [-32, 13],
      [-10, 20],
      [14, 12],
      [36, 21],
      [62, 14],
      [88, 20],
      [110, 10],
    ];
    for (const [px, py] of peaks) shape.lineTo(px, py);
    shape.lineTo(110, -10);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.58, fog: true });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, -1, -76);
    envGroup.add(m);
  }

  function addLandmarkDome(x, z, h, mat) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, h * 0.45, 3.8), mat);
    base.position.y = h * 0.225;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0xebd1ba, roughness: 0.8 }),
    );
    dome.position.y = h * 0.45;
    const spire = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 1.1, 6),
      new THREE.MeshStandardMaterial({ color: 0xd9a857 }),
    );
    spire.position.y = h * 0.45 + 1.9;
    g.add(base, dome, spire);
    g.position.set(x, -1.5, z);
    envGroup.add(g);
  }

  function addTreeCluster(x, y, z, scale = 1) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x45663e, roughness: 0.95 });
    const g = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25 * scale, 1), mat);
    const p2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 * scale, 1), mat);
    p2.position.set(0.85 * scale, -0.2 * scale, 0.2 * scale);
    const p3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 * scale, 1), mat);
    p3.position.set(-0.75 * scale, -0.25 * scale, -0.2 * scale);
    g.add(p1, p2, p3);
    g.position.set(x, y, z);
    envGroup.add(g);
  }

  function addUtilityPole(x, y, z, h = 5.4) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x5c524a, roughness: 0.9 });
    const g = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, h, 6), poleMat);
    mast.position.y = h / 2;
    g.add(mast);
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.06), poleMat);
      bar.position.y = h - 0.35 - i * 0.45;
      g.add(bar);
    }
    g.position.set(x, y, z);
    envGroup.add(g);
  }

  function addLaundryLine(x, y, z, colors, width = 3.8) {
    const g = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x484650 });
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6), postMat);
    postL.position.set(-width / 2, 0.67, 0);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.35, 6), postMat);
    postR.position.set(width / 2, 0.67, 0);
    const rope = new THREE.Mesh(new THREE.BoxGeometry(width, 0.025, 0.025), postMat);
    rope.position.y = 1.24;
    g.add(postL, postR, rope);

    const clothGeo = new THREE.PlaneGeometry(0.55, 0.88);
    colors.forEach((col, i) => {
      const c = new THREE.Mesh(clothGeo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
      const cx = -width * 0.38 + (i / Math.max(1, colors.length - 1)) * width * 0.76;
      c.position.set(cx, 0.8, 0.02);
      g.add(c);
    });
    g.position.set(x, y, z);
    envGroup.add(g);
  }

  function addRoofRailing(x, y, z, w) {
    const rTex = railingTex.clone();
    rTex.needsUpdate = true;
    rTex.repeat.set(Math.max(1, Math.round(w / 1.5)), 1);
    const rail = new THREE.Mesh(
      new THREE.PlaneGeometry(w, 0.88),
      new THREE.MeshBasicMaterial({ map: rTex, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide }),
    );
    rail.position.set(x, y + 0.44, z);
    envGroup.add(rail);
  }

  function disposeGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
    });
    while (group.children.length) group.remove(group.children[0]);
  }

  function buildCity(id) {
    const city = getCity(id);
    disposeGroup(envGroup);
    rooftopAnchors.length = 0;

    // Sky Dome
    const skyTex = makeSkyTexture(city);
    const skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(130, 28, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    envGroup.add(skyMesh);

    scene.fog = new THREE.Fog(city.fog, city.fogNear, city.fogFar);
    scene.background = new THREE.Color(city.fog);

    // Subtle sunlit glow halo
    const sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: city.sunColor,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sunSprite.position.set(city.sunPos[0], city.sunPos[1], city.sunPos[2]);
    sunSprite.scale.set(28, 28, 1);
    envGroup.add(sunSprite);

    // Distant misty mountains across horizon
    addMistyMountains(city.mountainColor);

    // Ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 160),
      new THREE.MeshStandardMaterial({ color: city.groundColor, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -1.5, -30);
    envGroup.add(ground);

    const facadeMats = city.buildingColors.map(
      (col, i) =>
        new THREE.MeshStandardMaterial({
          map: makeBuildingTexture(col, city.windowColor, i + 1),
          roughness: 0.92,
        }),
    );

    // Iconic foreground/midground colorful Indian rooftops just like the video!
    const heroBuildings = [
      { x: -7.5, z: -4.2, w: 6.2, h: 7.2, d: 5.5, colIdx: 2, hasRail: true, hasDoor: true }, // Dusty purple/lilac house left
      { x: -0.6, z: -5.4, w: 6.8, h: 6.5, d: 5.8, colIdx: 0, hasLaundry: true, hasTank: true }, // Warm tan middle terrace
      { x: 6.2, z: -4.8, w: 6.2, h: 6.1, d: 5.8, colIdx: 1, hasRail: true, hasDoor: true, person: 0 }, // Vivid teal house right
      { x: -14.2, z: -6.5, w: 6.4, h: 6.8, d: 5.8, colIdx: 3, hasTank: true },
      { x: 13.0, z: -6.4, w: 6.2, h: 6.6, d: 5.8, colIdx: 4, hasDoor: true, hasTank: true },
      // Second row slightly behind & higher
      { x: -10.5, z: -13.5, w: 7.2, h: 8.8, d: 6.0, colIdx: 3, person: 1, hasRail: true },
      { x: -2.4, z: -13.8, w: 7.0, h: 8.4, d: 6.2, colIdx: 4, hasDoor: true, hasTank: true, person: 2 },
      { x: 5.8, z: -13.2, w: 7.2, h: 8.2, d: 5.8, colIdx: 0, hasTank: true, hasRail: true, person: 3 },
      { x: 13.8, z: -13.8, w: 6.8, h: 8.6, d: 6.0, colIdx: 3, hasDoor: true },
      { x: -18.2, z: -13.4, w: 6.8, h: 8.0, d: 5.8, colIdx: 1 },
    ];

    const personPalettes = [
      [0x2a8f46, 0x263242, 0xe86b2c], // green shirt kid
      [0xf27d24, 0x2d303c, 0x2c68c9], // orange shirt kid
      [0x317ca3, 0x2c2e38, 0xf2b82e], // blue shirt kid
      [0xc73e5c, 0x292d38, 0x0c8f8a], // maroon shirt kid
    ];

    const darkTankMat = new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.72 });
    const blueDoorMat = new THREE.MeshStandardMaterial({ color: 0x234c70, roughness: 0.8 });

    for (const hb of heroBuildings) {
      const mat = facadeMats[hb.colIdx % facadeMats.length];
      const topY = hb.h - 1.5;
      const box = new THREE.Mesh(new THREE.BoxGeometry(hb.w, hb.h, hb.d), mat);
      box.position.set(hb.x, hb.h / 2 - 1.5, hb.z);
      envGroup.add(box);

      // Low parapet lip around roof
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(hb.w + 0.15, 0.25, hb.d + 0.15),
        new THREE.MeshStandardMaterial({ color: city.parapetColor, roughness: 0.9 }),
      );
      lip.position.set(hb.x, topY + 0.12, hb.z);
      envGroup.add(lip);

      if (hb.hasRail) addRoofRailing(hb.x, topY + 0.22, hb.z + hb.d / 2 - 0.1, hb.w * 0.92);
      if (hb.hasLaundry) addLaundryLine(hb.x + 0.2, topY + 0.18, hb.z + hb.d * 0.35, city.buntingColors, 3.6);
      if (hb.hasTank) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.05, 12), darkTankMat);
        tank.position.set(hb.x + hb.w * 0.28, topY + 0.72, hb.z - 0.8);
        envGroup.add(tank);
      }
      if (hb.hasDoor) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.35, 0.14), blueDoorMat);
        door.position.set(hb.x - hb.w * 0.18, topY - 0.65, hb.z + hb.d / 2 + 0.04);
        envGroup.add(door);
      }
      if (hb.person !== undefined) {
        const [shirt, pants, bucket] = personPalettes[hb.person % personPalettes.length];
        const person = createRooftopPerson(shirt, pants, bucket);
        const px = hb.x + (hb.person % 2 === 0 ? -0.9 : 0.7);
        const pz = hb.z + hb.d * 0.25;
        person.position.set(px, topY + 0.22, pz);
        envGroup.add(person);
        rooftopAnchors.push({
          person,
          pos: new THREE.Vector3(px + 0.25, topY + 2.15, pz + 0.12),
        });
      }
    }

    // Background city rows fading smoothly into the warm mist
    let idx = 0;
    const bgRows = [
      { z: -24, count: 14, spread: 5.8, minH: 5.8, maxH: 10.6 },
      { z: -36, count: 16, spread: 6.2, minH: 6.8, maxH: 12.6 },
      { z: -50, count: 18, spread: 6.6, minH: 7.4, maxH: 13.8 },
    ];
    for (const r of bgRows) {
      for (let i = 0; i < r.count; i++) {
        idx++;
        const x = (i - (r.count - 1) / 2) * r.spread + ((idx * 17) % 10) * 0.16 - 0.8;
        const w = 4.2 + ((idx * 11) % 20) * 0.12;
        const d = 4.0 + ((idx * 7) % 10) * 0.15;
        const h = r.minH + (((idx * 31) % 100) / 100) * (r.maxH - r.minH);
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMats[idx % facadeMats.length]);
        b.position.set(x, h / 2 - 1.5, r.z);
        envGroup.add(b);
      }
    }

    // Distant landmark domes, rounded tree canopies & utility poles
    addLandmarkDome(5.2, -40, 14.5, facadeMats[0]);
    addLandmarkDome(-16.5, -45, 13.0, facadeMats[3 % facadeMats.length]);
    addTreeCluster(-5.5, 6.2, -21, 1.35);
    addTreeCluster(2.2, 6.8, -26, 1.2);
    addTreeCluster(11.5, 6.4, -22, 1.15);
    addUtilityPole(-2.8, 5.2, -16, 4.6);
    addUtilityPole(8.2, 5.4, -18, 5.0);

    // Extra distant rooftop anchor spots for mayhem/festival rival density
    for (let i = 0; i < 6; i++) {
      rooftopAnchors.push({
        person: null,
        pos: new THREE.Vector3(-12 + i * 4.8, 5.2 + (i % 2) * 1.4, -16 - (i % 3) * 5),
      });
    }

    // Player's cracked concrete foreground rooftop terrace + low parapet wall!
    const concreteTex = makeConcreteTexture(city.parapetColor, 3);
    concreteTex.repeat.set(2.5, 1.5);
    const terraceMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.94 });
    const wallTex = makeConcreteTexture(city.parapetTrim, 7);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.92 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(20, 1.2, 8), terraceMat);
    floor.position.set(0, 2.75, 9.2);
    envGroup.add(floor);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(16, 1.35, 0.55), wallMat);
    wall.position.set(0, 3.68, 5.5);
    envGroup.add(wall);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.16, 0.72), wallMat);
    lip.position.set(0, 4.38, 5.5);
    envGroup.add(lip);

    // Side parapet wall edge giving authentic foreground depth
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.35, 6), wallMat);
    sideWall.position.set(-4.8, 3.68, 8.2);
    envGroup.add(sideWall);
  }

  // Player Kite + Thick Crisp White Ribbon String
  let playerKite = createPatangMesh(KITES[selectedKite], 1.12, textureCache);
  playerKite.position.set(0, 9.2, -3.5);
  scene.add(playerKite);
  const playerString = createRibbonString(0xffffff, 0.036, 0.98);
  scene.add(playerString);

  // Confetti / Kite Shard Particles (bright colorful spinning rectangles like the video!)
  const particles = [];
  const shardGeo = new THREE.PlaneGeometry(0.32, 0.24);
  function spawnConfetti(pos, colors, count = 24, speed = 5.8, life = 1.15, gravity = -4.8) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(shardGeo, mat);
      mesh.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * Math.PI * 0.85;
      const s = speed * (0.35 + Math.random() * 0.85);
      mesh.userData = {
        vx: Math.cos(a) * Math.cos(elev) * s,
        vy: Math.sin(elev) * s + 1.5,
        vz: Math.sin(a) * Math.cos(elev) * s * 0.4,
        rx: (Math.random() - 0.5) * 11,
        ry: (Math.random() - 0.5) * 11,
        rz: (Math.random() - 0.5) * 11,
        life,
        maxLife: life * (0.7 + Math.random() * 0.5),
        gravity,
      };
      scene.add(mesh);
      particles.push(mesh);
    }
  }

  // Rivals + Falling Cut Kites
  const rivals = [];
  const fallingKites = [];

  function spawnRival() {
    const style = RIVAL_STYLES[Math.floor(Math.random() * RIVAL_STYLES.length)];
    const mesh = createPatangMesh(style, 0.92 + Math.random() * 0.24, textureCache);
    const anchorObj = rooftopAnchors[rivals.length % Math.max(1, rooftopAnchors.length)] ?? {
      person: null,
      pos: new THREE.Vector3((Math.random() - 0.5) * 14, 5.2, -10),
    };
    const side = Math.random() < 0.5 ? -1 : 1;
    const baseZ = -4.5 - Math.random() * 14.5;
    const baseY = 9.0 + Math.random() * 7.5;
    mesh.position.set(side * (9 + Math.random() * 8), baseY, baseZ);
    scene.add(mesh);

    const ribbon = createRibbonString(0xfafafa, 0.029, 0.88);
    scene.add(ribbon);

    rivals.push({
      id: Math.random().toString(36).slice(2),
      style,
      mesh,
      ribbon,
      anchorObj,
      anchor: anchorObj.pos.clone(),
      baseX: (Math.random() - 0.5) * 13,
      baseY,
      baseZ,
      ampX: 3.4 + Math.random() * 4.8,
      ampY: 1.0 + Math.random() * 2.2,
      freq: 0.4 + Math.random() * 0.38,
      phase: Math.random() * Math.PI * 2,
      sagSeed: (Math.random() - 0.5) * 2.4,
      state: Math.random() < 0.5 ? 'pull' : 'drift',
      stateTimer: 1.8 + Math.random() * 2.8,
      strength: 0.72 + level * 0.1 + Math.random() * 0.2,
      cooldown: 0,
      entering: true,
    });
  }

  function clearRivals() {
    tangles.length = 0;
    while (rivals.length) {
      const r = rivals.pop();
      scene.remove(r.mesh, r.ribbon);
      r.ribbon.geometry.dispose();
    }
    while (fallingKites.length) {
      const f = fallingKites.pop();
      scene.remove(f.mesh, f.cutRibbon);
      f.cutRibbon.geometry.dispose();
    }
  }

  function rebuildPlayerKite() {
    const prevPos = playerKite.position.clone();
    scene.remove(playerKite);
    playerKite = createPatangMesh(KITES[selectedKite], 1.12, textureCache);
    playerKite.position.copy(prevPos);
    scene.add(playerKite);
  }

  function showLevelBanner(lvl, need) {
    levelBanner = { level: lvl, need, id: calloutSeq++ };
    publish();
    const currentId = levelBanner.id;
    setTimeout(() => {
      if (destroyed) return;
      if (levelBanner?.id === currentId) {
        levelBanner = null;
        publish();
      }
    }, 2200);
  }

  function showSnipBanner(points, streak) {
    snipBanner = { points, streak, id: calloutSeq++ };
    publish();
    const currentId = snipBanner.id;
    setTimeout(() => {
      if (destroyed) return;
      if (snipBanner?.id === currentId) {
        snipBanner = null;
        publish();
      }
    }, 1150);
  }

  function pushCallout(key, x = 0.5, y = 0.42, color = '#ffd23f', customText = null) {
    const item = { id: calloutSeq++, key, text: customText, x: clamp(x, 0.18, 0.82), y: clamp(y, 0.18, 0.72), color };
    callouts = [...callouts.slice(-2), item];
    publish();
    setTimeout(() => {
      if (destroyed) return;
      callouts = callouts.filter((c) => c.id !== item.id);
      publish();
    }, 980);
  }

  function projectToNDC(vec3) {
    const v = vec3.clone().project(camera);
    return { x: v.x, y: v.y, z: v.z };
  }

  function pushSnapshot(extra = {}) {
    const need = Math.min(3 + level, 9);
    setGame((old) => ({
      ...old,
      screen: extra.screen ?? screen,
      lang: langCode,
      city: cityId,
      density: densityId,
      playerName,
      muted,
      level,
      maxLevel: MAX_LEVEL,
      score: Math.round(score),
      cuts,
      levelCuts,
      need,
      lives,
      caught: caughtCount,
      string: Math.round(clamp(stringAmount, 0, maxString)),
      maxString,
      best,
      coins,
      coinsEarned: coinsRun,
      kite: selectedKite,
      unlocked: unlockedKites,
      wind: Number(windDir.toFixed(2)),
      pulling: isPulling(),
      slacking: isSlacking(),
      zoomed,
      firstCutDone,
      levelBanner,
      snipBanner,
      arrows: offscreenArrows,
      tangles: tangles.map((t) => ({
        id: t.rival.id,
        progress: Math.round(t.progress),
        x: clamp(t.point2D.x * 0.5 + 0.5, 0.1, 0.9),
        y: clamp(-t.point2D.y * 0.5 + 0.5, 0.12, 0.86),
        rivalState: t.rival.state,
      })),
      callouts,
      ...extra,
    }));
  }

  function publish(extra = {}) {
    pushSnapshot(extra);
  }

  function resize() {
    const w = host.clientWidth || window.innerWidth;
    const h = host.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Slightly wider vertical FOV on portrait so sky + rooftops + hands frame naturally
    camera.fov = zoomed ? 38 : w / h < 0.8 ? 64 : 55;
    camera.updateProjectionMatrix();
  }

  function ensureRivalCount() {
    const density = getDensity(densityId);
    const target = Math.min(density.rivalCount + Math.floor((level - 1) * 0.9), 16);
    while (rivals.length < target) {
      spawnRival();
    }
  }

  function startPlay() {
    audio.ensure();
    screen = 'play';
    running = true;
    level = 1;
    score = 0;
    cuts = 0;
    levelCuts = 0;
    lives = 3;
    coinsRun = 0;
    caughtCount = 0;
    combo = 0;
    comboTimer = 0;
    stringAmount = 100;
    kiteDist = 11.2;
    respawnTimer = 0;
    invulnTimer = 0.7;
    snipBanner = null;
    callouts = [];
    tangles.length = 0;
    playerKite.visible = true;
    playerString.visible = true;
    playerKite.position.set(0, 9.2, -3.5);
    clearRivals();
    ensureRivalCount();
    const need = Math.min(3 + level, 9);
    showLevelBanner(level, need);
    publish({ screen: 'play', won: false, newBest: false });
  }

  function finish(won) {
    running = false;
    tangles.length = 0;
    screen = 'over';
    const cityBonus = getCity(cityId).coinBonus;
    const densityBonus = getDensity(densityId).bonus;
    const victoryBonus = won ? Math.round((30 + level * 12) * cityBonus * densityBonus) : 0;
    coinsRun += victoryBonus;
    coins += coinsRun;
    const finalScore = Math.round(score);
    const isBest = finalScore > best;
    if (isBest) best = finalScore;
    storage.set('snip-coins', coins);
    storage.set('snip-best', best);
    if (won) audio.playLevelUp();
    else audio.playSnap();
    publish({
      screen: 'over',
      won,
      coinsEarned: coinsRun,
      newBest: isBest,
      lostIndex: Math.floor(Math.random() * 3),
    });
  }

  function handleSnipTangle(tangle) {
    const rival = tangle.rival;
    audio.playCut();
    cuts += 1;
    levelCuts += 1;
    firstCutDone = true;
    combo = comboTimer > 0 ? combo + 1 : 1;
    comboTimer = 6.5;

    const city = getCity(cityId);
    const density = getDensity(densityId);
    const pts = 100 + Math.max(0, combo - 1) * 25;
    score += pts;
    coinsRun += Math.round((6 + Math.min(combo, 4) * 2) * city.coinBonus * density.bonus);
    stringAmount = Math.min(maxString, stringAmount + 12);
    shakeMag = 0.14;

    // Crisp colorful rectangular confetti burst!
    spawnConfetti(rival.mesh.position.clone(), [rival.style.color, rival.style.accent, rival.style.stripe, '#ffffff'], 22, 6.2, 1.35, -3.8);
    spawnConfetti(tangle.point3D.clone(), ['#ffe36e', '#ffffff', rival.style.color], 12, 4.4, 0.85, -3.2);

    // Move rival into drifting fallen cut kite with long white loose string!
    scene.remove(rival.ribbon);
    rival.ribbon.geometry.dispose();
    const cutRibbon = createRibbonString(0xfafafa, 0.028, 0.85);
    scene.add(cutRibbon);
    fallingKites.push({
      mesh: rival.mesh,
      cutRibbon,
      vx: windDir * 1.9 + (Math.random() - 0.5) * 1.4,
      vy: 1.4 + Math.random() * 0.9,
      vz: 0.3,
      spin: (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 2.0),
      style: rival.style,
      life: 7.5,
    });

    const rIdx = rivals.indexOf(rival);
    if (rIdx !== -1) rivals.splice(rIdx, 1);
    const tIdx = tangles.indexOf(tangle);
    if (tIdx !== -1) tangles.splice(tIdx, 1);

    showSnipBanner(pts, combo);

    // Check level clear
    const need = Math.min(3 + level, 9);
    if (levelCuts >= need) {
      if (level >= MAX_LEVEL) {
        finish(true);
        return;
      }
      level += 1;
      levelCuts = 0;
      score += 120;
      stringAmount = maxString;
      audio.playLevelUp();
      const nextNeed = Math.min(3 + level, 9);
      setTimeout(() => {
        if (!destroyed && running) showLevelBanner(level, nextNeed);
      }, 950);
    }

    ensureRivalCount();
    publish();
  }

  function handlePlayerSnapped() {
    audio.playSnap();
    shakeMag = 0.25;
    lives -= 1;
    combo = 0;
    comboTimer = 0;
    tangles.length = 0;
    spawnConfetti(playerKite.position.clone(), [KITES[selectedKite].color, KITES[selectedKite].accent, '#ffffff'], 20, 5.5, 1.0, -4.5);
    pushCallout('callSnap', 0.5, 0.42, '#ff4d6d');

    if (lives <= 0) {
      finish(false);
      return;
    }

    playerKite.visible = false;
    playerString.visible = false;
    respawnTimer = 1.1;
    stringAmount = Math.max(60, stringAmount);
    publish();
  }

  function triggerThumka() {
    if (!running || respawnTimer > 0) return;
    audio.ensure();
    if (thumkaCooldown > 0) return;
    thumkaBoost = 1.0;
    thumkaCooldown = 0.28;
    shakeMag = Math.max(shakeMag, 0.065);
    audio.playThumka();
    for (const t of tangles) {
      t.progress = Math.min(100, t.progress + 18 * KITES[selectedKite].sharpness);
      spawnConfetti(t.point3D.clone(), ['#ffe66d', '#ffffff'], 6, 3.8, 0.42, -2.5);
    }
  }

  function tryCatchFallingAtPointer(ndcX, ndcY) {
    if (!running) return false;
    for (let i = fallingKites.length - 1; i >= 0; i--) {
      const f = fallingKites[i];
      const p = projectToNDC(f.mesh.position);
      if (Math.hypot(p.x - ndcX, p.y - ndcY) < 0.22) {
        audio.playCoin();
        caughtCount += 1;
        coinsRun += 8;
        score += 40;
        spawnConfetti(f.mesh.position.clone(), ['#ffc21a', '#ffffff', f.style.color], 14, 4.2, 0.65, -2.5);
        pushCallout('callCatch', p.x * 0.5 + 0.5, -p.y * 0.5 + 0.5, '#72efdd', '+8');
        scene.remove(f.mesh, f.cutRibbon);
        f.cutRibbon.geometry.dispose();
        fallingKites.splice(i, 1);
        publish();
        return true;
      }
    }
    return false;
  }

  // Event listeners
  function updatePointer(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    pointer.y = clamp(-(((event.clientY - rect.top) / rect.height) * 2 - 1), -1, 1);
    pointer.active = true;
  }

  function onPointerMove(e) {
    updatePointer(e);
    if (running) tryCatchFallingAtPointer(pointer.x, pointer.y);
  }

  function onPointerDown(e) {
    audio.ensure();
    updatePointer(e);
    if (!running) return;
    if (tryCatchFallingAtPointer(pointer.x, pointer.y)) return;
    if (e.button === 2) {
      input.mouseSlack = true;
    } else {
      input.mousePull = true;
      triggerThumka();
    }
  }

  function onPointerUp(e) {
    if (e.button === 2) input.mouseSlack = false;
    else input.mousePull = false;
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onKeyDown(e) {
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      if (running) {
        e.preventDefault();
        if (!input.keyPull) triggerThumka();
        input.keyPull = true;
      }
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown' || e.code === 'KeyS') {
      if (running) {
        e.preventDefault();
        input.keySlack = true;
      }
    } else if (e.code === 'KeyZ' && running) {
      toggleZoom();
    } else if (e.code === 'KeyM') {
      toggleMute();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (screen === 'play') pause();
      else if (screen === 'paused') resume();
    }
  }

  function onKeyUp(e) {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') input.keyPull = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown' || e.code === 'KeyS') input.keySlack = false;
  }

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resize);

  // Public API actions
  function pause() {
    if (screen === 'play') {
      running = false;
      screen = 'paused';
      audio.updateSizzle(0);
      publish({ screen: 'paused' });
    }
  }

  function resume() {
    if (screen === 'paused') {
      audio.ensure();
      running = true;
      screen = 'play';
      lastTime = performance.now();
      publish({ screen: 'play' });
    }
  }

  function quit() {
    running = false;
    tangles.length = 0;
    audio.updateSizzle(0);
    screen = 'menu';
    playerKite.visible = true;
    playerString.visible = true;
    clearRivals();
    ensureRivalCount();
    publish({ screen: 'menu' });
  }

  function shop() {
    running = false;
    screen = 'shop';
    audio.updateSizzle(0);
    publish({ screen: 'shop' });
  }

  function setLang(next) {
    langCode = next === 'hi' ? 'hi' : 'en';
    storage.set('snip-lang', langCode);
    publish({ lang: langCode });
  }

  function setCity(id) {
    cityId = getCity(id).id;
    storage.set('snip-city', cityId);
    buildCity(cityId);
    ensureRivalCount();
    publish({ city: cityId });
  }

  function setDensity(id) {
    densityId = getDensity(id).id;
    storage.set('snip-density', densityId);
    clearRivals();
    ensureRivalCount();
    publish({ density: densityId });
  }

  function setName(name) {
    playerName = String(name || '').slice(0, 18);
    storage.set('snip-name', playerName);
    publish({ playerName });
  }

  function buy(id) {
    const item = KITES.find((entry) => entry.id === id);
    if (!item) return;
    audio.ensure();
    if (unlockedKites.includes(id)) {
      selectedKite = id;
      storage.set('snip-kite', id);
      rebuildPlayerKite();
      publish();
      return;
    }
    if (coins >= item.price) {
      coins -= item.price;
      unlockedKites = [...unlockedKites, id];
      selectedKite = id;
      storage.set('snip-coins', coins);
      storage.set('snip-unlocked', unlockedKites);
      storage.set('snip-kite', id);
      rebuildPlayerKite();
      audio.playCoin();
      publish();
    }
  }

  function toggleZoom() {
    zoomed = !zoomed;
    resize();
    publish({ zoomed });
  }

  function toggleMute() {
    muted = !muted;
    storage.set('snip-muted', muted);
    audio.setMuted(muted);
    publish({ muted });
  }

  function setPull(val) {
    audio.ensure();
    if (val && !input.btnPull) triggerThumka();
    input.btnPull = !!val;
  }

  function setSlack(val) {
    audio.ensure();
    input.btnSlack = !!val;
  }

  // Initialize
  buildCity(cityId);
  rebuildPlayerKite();
  ensureRivalCount();
  resize();
  publish({ screen: 'menu' });

  const gripWorld = new THREE.Vector3();
  const tempVec = new THREE.Vector3();
  const pPts = Array.from({ length: STRING_SEGMENTS + 1 }, () => ({ x: 0, y: 0 }));
  const rPts = Array.from({ length: STRING_SEGMENTS + 1 }, () => ({ x: 0, y: 0 }));

  function projectRibbonPoints(ribbon, out) {
    const centers = ribbon.userData.centerPoints;
    for (let i = 0; i <= STRING_SEGMENTS; i++) {
      tempVec.copy(centers[i]).project(camera);
      out[i].x = tempVec.x;
      out[i].y = tempVec.y;
    }
  }

  function sampleRibbonPoint(ribbon, t, outVec) {
    const centers = ribbon.userData.centerPoints;
    const f = clamp(t, 0, 1) * STRING_SEGMENTS;
    const i0 = Math.floor(f);
    const i1 = Math.min(STRING_SEGMENTS, i0 + 1);
    outVec.lerpVectors(centers[i0], centers[i1], f - i0);
    return outVec;
  }

  function animate(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (screen !== 'paused') worldTime += dt;

    const city = getCity(cityId);
    const pulling = running && isPulling();
    const slacking = running && isSlacking();
    const kiteSpec = KITES[selectedKite];

    // Wind shifts
    windTimer -= dt;
    if (windTimer <= 0) {
      windTimer = 3.5 + Math.random() * 4.5;
      windTarget = (Math.random() * 2 - 1) * city.windBase * (1 + level * 0.06);
    }
    windDir = lerp(windDir, windTarget, dt * 0.7);
    audio.updateWind(Math.abs(windDir), running);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }

    // Drifting clouds
    for (const c of clouds) {
      c.position.x += (c.userData.speed + windDir * 0.45) * dt;
      if (c.position.x > 52) c.position.x = -52;
      if (c.position.x < -52) c.position.x = 52;
    }

    // Cooldowns
    if (thumkaCooldown > 0) thumkaCooldown -= dt;
    if (thumkaBoost > 0) thumkaBoost = Math.max(0, thumkaBoost - dt * 2.8);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 1.1);

    // Respawn
    if (running && respawnTimer > 0) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) {
        playerKite.visible = true;
        playerString.visible = true;
        kiteDist = 11.2;
        playerKite.position.set(0, 9.2, -3.5);
        invulnTimer = 1.5;
      }
    }

    // Update alternating TWO-HAND pulling rig!
    hands.update(dt, worldTime, pulling, slacking, thumkaBoost);
    if (pulling || slacking) audio.playCharkhiClick(pulling);

    // Move player kite
    if (running && respawnTimer <= 0) {
      if (slacking) {
        kiteDist = Math.min(25, kiteDist + dt * 5.0);
        stringAmount = Math.max(0, stringAmount - dt * 1.8);
        score += dt * 3.5;
      } else if (pulling) {
        kiteDist = Math.max(7.2, kiteDist - dt * 3.6);
        stringAmount = Math.min(maxString, stringAmount + dt * 1.0);
      } else {
        stringAmount = Math.max(0, stringAmount - dt * 0.14);
      }

      const targetX = pointer.x * (7.2 + kiteDist * 0.32) + windDir * (slacking ? 1.5 : 0.35);
      const targetY = 9.0 + pointer.y * (5.6 + kiteDist * 0.18) + (pulling ? 0.6 : 0) + (slacking ? 0.7 : 0);
      const targetZ = 4.2 - kiteDist;
      const steerRate = (pulling ? 5.2 : slacking ? 2.8 : 4.2) * kiteSpec.agility;

      playerKite.position.x = lerp(playerKite.position.x, clamp(targetX, -15, 15), Math.min(1, dt * steerRate));
      playerKite.position.y = lerp(playerKite.position.y, clamp(targetY, 5.8, 19.5), Math.min(1, dt * steerRate));
      playerKite.position.z = lerp(playerKite.position.z, targetZ, Math.min(1, dt * 3.2));

      const velX = targetX - playerKite.position.x;
      playerKite.rotation.z = lerp(playerKite.rotation.z, clamp(-velX * 0.08 + windDir * 0.06, -0.55, 0.55), dt * 6);
      playerKite.rotation.x = lerp(playerKite.rotation.x, pulling ? -0.14 : 0.05, dt * 6);

      if (stringAmount <= 0) handlePlayerSnapped();
    } else if (!running && screen !== 'paused') {
      playerKite.position.set(Math.sin(worldTime * 0.52) * 2.8, 9.6 + Math.cos(worldTime * 0.75) * 0.9, -4.5);
      playerKite.rotation.z = Math.cos(worldTime * 0.52) * -0.16;
    }

    // Dynamic camera panning + upward tilt following kite into the open sky!
    const lookX = playerKite.position.x * (running ? 0.28 : 0.12);
    const lookY = running ? lerp(7.8, 10.6, clamp((playerKite.position.y - 6.5) / 8, 0, 1)) : 8.2;
    const shakeX = (Math.random() - 0.5) * shakeMag;
    const shakeY = (Math.random() - 0.5) * shakeMag;
    camera.position.set(shakeX, 6.2 + shakeY, 10.6);
    camera.lookAt(lookX, lookY, -7);

    // Update curved white player ribbon string from hands to kite
    camera.updateMatrixWorld();
    gripWorld.copy(hands.gripPoint).applyMatrix4(camera.matrixWorld);
    const pSagX = pulling ? 0.12 : slacking ? windDir * 2.4 + 0.9 : windDir * 0.8 + Math.sin(worldTime * 1.4) * 0.35;
    const pSagY = pulling ? 0.15 : slacking ? 1.8 : 0.65;
    updateRibbonString(
      playerString,
      camera,
      gripWorld,
      playerKite.position,
      pSagX,
      pSagY,
      worldTime,
      tangles.length > 0 ? 0.055 : 0.015,
      1.05,
    );

    // Update rivals & rooftop people waving/pulling!
    const nextArrows = [];
    for (const r of rivals) {
      if (r.cooldown > 0) r.cooldown -= dt;
      if (screen !== 'paused') {
        r.stateTimer -= dt;
        if (r.stateTimer <= 0) {
          r.stateTimer = 1.6 + Math.random() * 2.8;
          r.state = Math.random() < 0.45 ? 'pull' : 'drift';
        }
        const tx = r.baseX + Math.sin(worldTime * r.freq + r.phase) * r.ampX + windDir * 1.2;
        const ty = r.baseY + Math.cos(worldTime * r.freq * 1.2 + r.phase) * r.ampY;
        const approach = r.entering ? 1.8 : 2.1;
        r.mesh.position.x = lerp(r.mesh.position.x, tx, Math.min(1, dt * approach));
        r.mesh.position.y = lerp(r.mesh.position.y, clamp(ty, 6.8, 19.2), Math.min(1, dt * approach));
        if (Math.abs(r.mesh.position.x - tx) < 1.2) r.entering = false;

        r.mesh.rotation.z = Math.cos(worldTime * r.freq + r.phase) * -0.22;
        if (r.anchorObj?.person) {
          const { armL, armR } = r.anchorObj.person.userData;
          const wave = Math.sin(worldTime * 4.5 + r.phase) * 0.18;
          armL.rotation.x = wave;
          armR.rotation.x = -wave;
        }
      }
      updateRibbonString(
        r.ribbon,
        camera,
        r.anchor,
        r.mesh.position,
        r.sagSeed + Math.sin(worldTime * 1.1 + r.phase) * 0.7,
        r.state === 'pull' ? 0.35 : 1.35,
        worldTime + r.phase,
        0.02,
        1.0,
      );

      // Track off-screen rivals for crisp red triangle edge indicators!
      if (running) {
        const ndc = projectToNDC(r.mesh.position);
        if (ndc.x < -1.03 && nextArrows.length < 2) {
          nextArrows.push({ side: 'left', y: clamp(-ndc.y * 0.5 + 0.5, 0.18, 0.65) });
        } else if (ndc.x > 1.03 && nextArrows.length < 2) {
          nextArrows.push({ side: 'right', y: clamp(-ndc.y * 0.5 + 0.5, 0.18, 0.65) });
        }
      }
    }
    offscreenArrows = nextArrows;

    // Real MULTI-TANGLE String-Crossing Detection & Resolution!
    if (running && respawnTimer <= 0 && invulnTimer <= 0) {
      projectRibbonPoints(playerString, pPts);

      // Add new crossings (up to 3 simultaneous glowing rings!)
      for (const r of rivals) {
        if (r.cooldown > 0 || tangles.some((t) => t.rival === r) || tangles.length >= 3) continue;
        projectRibbonPoints(r.ribbon, rPts);

        let hitFound = null;
        for (let i = 1; i < STRING_SEGMENTS; i++) {
          const pA = pPts[i];
          const pB = pPts[i + 1];
          for (let j = 1; j < STRING_SEGMENTS; j++) {
            const rA = rPts[j];
            const rB = rPts[j + 1];
            const hit = intersectSegments(pA.x, pA.y, pB.x, pB.y, rA.x, rA.y, rB.x, rB.y);
            if (hit) {
              const p3 = new THREE.Vector3();
              sampleRibbonPoint(playerString, (i + hit.t) / STRING_SEGMENTS, p3);
              hitFound = { rival: r, point3D: p3, point2D: { x: hit.x, y: hit.y }, progress: 18, sparkTimer: 0 };
              break;
            }
          }
          if (hitFound) break;
        }
        if (hitFound) {
          tangles.push(hitFound);
          spawnConfetti(hitFound.point3D.clone(), ['#ffe66d', '#ffffff'], 8, 3.6, 0.4, -2.0);
          if (tangles.length === 1) {
            pushCallout('callTangled', hitFound.point2D.x * 0.5 + 0.5, -hitFound.point2D.y * 0.5 + 0.5 - 0.08, '#ffd23f');
          }
        }
      }

      // Resolve all active tangles simultaneously!
      let maxProg = 0;
      for (let k = tangles.length - 1; k >= 0; k--) {
        const t = tangles[k];
        if (!rivals.includes(t.rival)) {
          tangles.splice(k, 1);
          continue;
        }
        projectRibbonPoints(t.rival.ribbon, rPts);
        let stillCrossing = false;
        for (let i = 1; i < STRING_SEGMENTS; i++) {
          const pA = pPts[i];
          const pB = pPts[i + 1];
          for (let j = 1; j < STRING_SEGMENTS; j++) {
            const rA = rPts[j];
            const rB = rPts[j + 1];
            const hit = intersectSegments(pA.x, pA.y, pB.x, pB.y, rA.x, rA.y, rB.x, rB.y);
            if (hit) {
              stillCrossing = true;
              t.point2D = { x: hit.x, y: hit.y };
              sampleRibbonPoint(playerString, (i + hit.t) / STRING_SEGMENTS, t.point3D);
              break;
            }
          }
          if (stillCrossing) break;
        }

        if (!stillCrossing && t.progress < 42) {
          t.rival.cooldown = 0.45;
          tangles.splice(k, 1);
          continue;
        }

        // Fill rate: fast & satisfying when pulling or smart slacking; slow friction even passively
        let rate = 16 * kiteSpec.sharpness;
        if (pulling) rate = (t.rival.state === 'drift' ? 76 : 58) * kiteSpec.sharpness;
        else if (slacking) rate = (t.rival.state === 'pull' ? 68 : 30) * kiteSpec.stability;
        if (thumkaBoost > 0.1) rate += 30;
        t.progress = clamp(t.progress + rate * dt, 0, 100);
        maxProg = Math.max(maxProg, t.progress);

        t.sparkTimer -= dt;
        if (t.sparkTimer <= 0) {
          t.sparkTimer = 0.11;
          spawnConfetti(t.point3D.clone(), ['#ffe66d', '#ffffff', '#ff9f1c'], 3, 2.8, 0.28, -2.2);
        }

        if (t.progress >= 100) {
          handleSnipTangle(t);
        }
      }

      audio.updateSizzle(tangles.length > 0 ? 0.35 + (maxProg / 100) * 0.65 : 0);
      if (tangles.length > 0) {
        shakeMag = Math.max(shakeMag, 0.025 + (pulling ? 0.02 : 0));
      }
    } else {
      audio.updateSizzle(0);
    }

    // Update drifting fallen cut kites (with trailing loose white string!)
    for (let i = fallingKites.length - 1; i >= 0; i--) {
      const f = fallingKites[i];
      if (screen !== 'paused') {
        f.life -= dt;
        f.vy -= dt * 1.15;
        f.vx += (windDir * 1.0 - f.vx) * dt * 0.5;
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.mesh.rotation.z += f.spin * dt;
        f.mesh.rotation.x = Math.sin(worldTime * 4.5 + i) * 0.45;

        const looseEnd = f.mesh.position.clone().add(new THREE.Vector3(-windDir * 2.2 - 1.2, -1.8, 0.2));
        updateRibbonString(f.cutRibbon, camera, f.mesh.position, looseEnd, 0.4, 0.6, worldTime + i, 0.14, 0.9);

        if (running && playerKite.visible && f.mesh.position.distanceTo(playerKite.position) < 2.2) {
          audio.playCoin();
          caughtCount += 1;
          coinsRun += 8;
          score += 40;
          const p = projectToNDC(f.mesh.position);
          spawnConfetti(f.mesh.position.clone(), ['#ffc21a', '#ffffff', f.style.color], 14, 4.2, 0.65, -2.5);
          pushCallout('callCatch', p.x * 0.5 + 0.5, -p.y * 0.5 + 0.5, '#72efdd', '+8');
          scene.remove(f.mesh, f.cutRibbon);
          f.cutRibbon.geometry.dispose();
          fallingKites.splice(i, 1);
          publish();
          continue;
        }

        if (f.life <= 0 || f.mesh.position.y < -1.5) {
          scene.remove(f.mesh, f.cutRibbon);
          f.cutRibbon.geometry.dispose();
          fallingKites.splice(i, 1);
        }
      }
    }

    // Update confetti shards
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      const u = p.userData;
      u.life -= dt;
      u.vy += u.gravity * dt;
      p.position.x += u.vx * dt;
      p.position.y += u.vy * dt;
      p.position.z += u.vz * dt;
      p.rotation.x += u.rx * dt;
      p.rotation.y += u.ry * dt;
      p.rotation.z += u.rz * dt;
      p.material.opacity = clamp(u.life / u.maxLife, 0, 1);
      if (u.life <= 0) {
        scene.remove(p);
        p.material.dispose();
        particles.splice(i, 1);
      }
    }

    // Throttled HUD updates (~20fps during active tangles so rings feel buttery smooth)
    const interval = tangles.length > 0 ? 45 : 75;
    if (running && now - lastHudPush > interval) {
      lastHudPush = now;
      pushSnapshot();
    }

    renderer.render(scene, camera);
  }

  lastTime = performance.now();
  rafId = requestAnimationFrame(animate);

  return {
    ready: Promise.resolve(),
    play: startPlay,
    pause,
    resume,
    quit,
    shop,
    lang: setLang,
    city: setCity,
    density: setDensity,
    name: setName,
    buy,
    zoom: toggleZoom,
    mute: toggleMute,
    setPull,
    setSlack,
    thumka: triggerThumka,
    destroy() {
      destroyed = true;
      cancelAnimationFrame(rafId);
      audio.destroy();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
