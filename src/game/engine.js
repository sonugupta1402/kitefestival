import * as THREE from 'three';
import KITES, { RIVAL_STYLES } from './kites.js';
import { getCity, getDensity } from './cities.js';
import { createAudio } from './audio.js';
import {
  makeSkyTexture,
  makePatangTexture,
  makeBuildingTexture,
  makeCloudTexture,
  makeGlowTexture,
  makeSparkTexture,
  makeCharkhiThreadTexture,
} from './textures.js';

const MAX_LEVEL = 5;
const STRING_SEGMENTS = 12;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** 2D segment-segment intersection test returning { t, u, x, y } or null */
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
  if (t >= 0.04 && t <= 0.96 && u >= 0.04 && u <= 0.96) {
    return { t, u, x: ax + t * rX, y: ay + t * rY };
  }
  return null;
}

/** Creates a slightly cambered Indian diamond patang mesh with fluttering tail ribbon */
function createPatangMesh(style, scale = 1, textureCache = null) {
  const group = new THREE.Group();

  const key = `${style.color}-${style.accent}-${style.stripe}-${style.pattern}`;
  let tex = textureCache?.get(key);
  if (!tex) {
    tex = makePatangTexture(style);
    textureCache?.set(key, tex);
  }

  // Bowed plane mapped to the square CanvasTexture so the painted diamond shines cleanly
  const geo = new THREE.PlaneGeometry(1.7 * scale, 1.85 * scale, 6, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Subtle wind billow curvature
    const bulge = Math.cos((x / (0.85 * scale)) * (Math.PI * 0.45)) * Math.cos((y / (0.95 * scale)) * (Math.PI * 0.35)) * 0.14 * scale;
    pos.setZ(i, bulge);
  }
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    roughness: 0.58,
    metalness: 0.04,
  });

  const body = new THREE.Mesh(geo, mat);
  group.add(body);

  // Flowing ribbon tail segments beneath the pooch
  const tailSegments = [];
  const tailMat = new THREE.MeshBasicMaterial({
    color: style.accent,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(0.11 * scale * (1 - i * 0.16), 0.38 * scale), tailMat);
    seg.position.set(0, -0.98 * scale - i * 0.34 * scale, -0.02);
    group.add(seg);
    tailSegments.push(seg);
  }

  group.userData = { body, mat, tailSegments, scale };
  return group;
}

/** Creates a curved string line mesh with reusable Float32Array positions */
function createStringLine(color, opacity = 0.9) {
  const positions = new Float32Array((STRING_SEGMENTS + 1) * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
  });
  const line = new THREE.Line(geo, mat);
  line.frustumCulled = false;
  return line;
}

function updateQuadraticString(line, start, end, sagAmount, waveTime, waveAmp) {
  const attr = line.geometry.attributes.position;
  const arr = attr.array;
  const midX = (start.x + end.x) * 0.5;
  const midY = (start.y + end.y) * 0.5 - sagAmount;
  const midZ = (start.z + end.z) * 0.5 + sagAmount * 0.25;

  for (let i = 0; i <= STRING_SEGMENTS; i++) {
    const t = i / STRING_SEGMENTS;
    const inv = 1 - t;
    const flutter = Math.sin(waveTime * 8 + t * 9) * waveAmp * Math.sin(t * Math.PI);
    const x = inv * inv * start.x + 2 * inv * t * midX + t * t * end.x + flutter;
    const y = inv * inv * start.y + 2 * inv * t * midY + t * t * end.y + flutter * 0.35;
    const z = inv * inv * start.z + 2 * inv * t * midZ + t * t * end.z;
    const idx = i * 3;
    arr[idx] = x;
    arr[idx + 1] = y;
    arr[idx + 2] = z;
  }
  attr.needsUpdate = true;
}

/** Updates tail segments gently waving in the wind */
function animateTail(group, time, phase, windX, speed = 1) {
  const { tailSegments, scale } = group.userData;
  if (!tailSegments) return;
  let prevX = 0;
  for (let i = 0; i < tailSegments.length; i++) {
    const seg = tailSegments[i];
    const wave = Math.sin(time * (6.5 + speed * 2) + phase + i * 1.15) * (0.09 + i * 0.045) * scale;
    const drift = windX * 0.08 * (i + 1) * scale;
    const targetX = prevX * 0.72 + wave + drift;
    seg.position.x = targetX;
    seg.rotation.z = (targetX - prevX) * 2.2 + Math.sin(time * 8 + i) * 0.12;
    prevX = targetX;
  }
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

  // Persistent state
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

  // Runtime game state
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
  let stringAmount = 100;
  let maxString = 100;
  let kiteDist = 11.5; // depth out over city (6.5 to 30)
  let windDir = 0.6;
  let windTarget = 0.6;
  let windTimer = 4;
  let respawnTimer = 0;
  let invulnTimer = 0;
  let shakeMag = 0;
  let thumkaBoost = 0;
  let thumkaCooldown = 0;
  let firstCutDone = false;
  let lastHudPush = 0;
  let calloutSeq = 1;
  let callouts = [];

  // Input flags
  const pointer = { x: 0, y: 0.15, active: false, downTime: 0 };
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

  // Active pech duel state
  let activePech = null; // { rival, meter (0..100), point3D, point2D }

  // Three.js Setup
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 220);
  camera.position.set(0, 6.2, 10.6);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.appendChild(renderer.domElement);

  const textureCache = new Map();
  const sparkTex = makeSparkTexture();
  const glowTex = makeGlowTexture();
  const cloudTex = makeCloudTexture();

  // Lights
  const hemiLight = new THREE.HemisphereLight(0xfff1cf, 0x805a5c, 1.85);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffe6b3, 2.2);
  sunLight.position.set(-14, 18, -12);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0xa8d5ff, 0.65);
  fillLight.position.set(10, 12, 16);
  scene.add(fillLight);

  // Environment groups (rebuilt per city)
  const envGroup = new THREE.Group();
  scene.add(envGroup);

  let skyMesh = null;
  let sunSprite = null;
  const buntingFlags = [];
  const clouds = [];
  const birds = [];
  const windMotes = [];

  // Create drifting clouds
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.SpriteMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.55 + Math.random() * 0.25,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const scale = 8 + Math.random() * 9;
    sprite.scale.set(scale * 1.9, scale * 0.85, 1);
    sprite.position.set(-36 + i * 11 + Math.random() * 5, 14 + Math.random() * 11, -38 - Math.random() * 24);
    sprite.userData = { speed: 0.4 + Math.random() * 0.45 };
    scene.add(sprite);
    clouds.push(sprite);
  }

  // Create distant pigeon flock
  const birdWingGeo = new THREE.BufferGeometry();
  const wingVerts = new Float32Array([
    0, 0, 0, -0.35, 0.14, 0.08, -0.15, 0, -0.18,
    0, 0, 0, 0.15, 0, -0.18, 0.35, 0.14, 0.08,
  ]);
  birdWingGeo.setAttribute('position', new THREE.BufferAttribute(wingVerts, 3));
  birdWingGeo.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x261d2e, side: THREE.DoubleSide });
  for (let i = 0; i < 14; i++) {
    const bird = new THREE.Mesh(birdWingGeo, birdMat);
    bird.position.set(-22 + Math.random() * 44, 10 + Math.random() * 12, -22 - Math.random() * 20);
    bird.userData = {
      angle: Math.random() * Math.PI * 2,
      radiusX: 12 + Math.random() * 14,
      radiusZ: 5 + Math.random() * 8,
      baseY: 11 + Math.random() * 10,
      baseZ: -20 - Math.random() * 22,
      speed: 0.25 + Math.random() * 0.22,
      flap: Math.random() * Math.PI * 2,
    };
    scene.add(bird);
    birds.push(bird);
  }

  // Wind dust / cotton motes for tactile wind feeling
  const moteGeo = new THREE.BufferGeometry();
  const moteCount = 42;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 32;
    motePos[i * 3 + 1] = 2 + Math.random() * 15;
    motePos[i * 3 + 2] = -24 + Math.random() * 30;
  }
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motePoints = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xfff3d6, size: 0.14, transparent: true, opacity: 0.55 }),
  );
  scene.add(motePoints);
  windMotes.push(motePoints);

  function addLandmark(city, x, z, h, mat) {
    const g = new THREE.Group();
    if (city.landmark === 'chhatri') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(2.8, h * 0.35, 2.8), mat);
      base.position.y = h * 0.175;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
      dome.position.y = h * 0.35 + 0.55;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.9, 6), new THREE.MeshStandardMaterial({ color: 0xf7d07a }));
      spire.position.y = h * 0.35 + 1.8;
      g.add(base, dome, spire);
      // Corner pillars
      const pGeo = new THREE.CylinderGeometry(0.12, 0.14, 0.8, 6);
      for (const px of [-0.95, 0.95]) {
        for (const pz of [-0.95, 0.95]) {
          const p = new THREE.Mesh(pGeo, mat);
          p.position.set(px, h * 0.35 + 0.35, pz);
          g.add(p);
        }
      }
    } else if (city.landmark === 'dome') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(4.8, h * 0.55, 3.6), mat);
      body.position.y = h * 0.275;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.9, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshStandardMaterial({ color: 0xf2e8d9, roughness: 0.7 }),
      );
      dome.position.y = h * 0.55;
      g.add(body, dome);
      // Twin minarets
      for (const mx of [-2.9, 2.9]) {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, h * 0.95, 8), mat);
        min.position.set(mx, h * 0.475, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf2e8d9 }));
        cap.position.set(mx, h * 0.95 + 0.18, 0);
        g.add(min, cap);
      }
    } else if (city.landmark === 'shikhara') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.1, h * 0.45, 3.1), mat);
      base.position.y = h * 0.225;
      const tower = new THREE.Mesh(new THREE.ConeGeometry(1.55, h * 0.7, 6), mat);
      tower.position.y = h * 0.45 + h * 0.35;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffc21a }));
      finial.position.y = h * 1.15 + 0.1;
      g.add(base, tower, finial);
    } else {
      // Ahmedabad pol tower with colorful roof terrace & banner pole
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, h, 3.0), mat);
      base.position.y = h * 0.5;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0x264653 }));
      tank.position.set(-0.7, h + 0.45, 0);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6), new THREE.MeshStandardMaterial({ color: 0x4a3728 }));
      pole.position.set(0.9, h + 1.1, 0);
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(0.9, 0.5),
        new THREE.MeshBasicMaterial({ color: 0xe6217a, side: THREE.DoubleSide }),
      );
      flag.position.set(1.35, h + 1.8, 0);
      g.add(base, tank, pole, flag);
    }
    g.position.set(x, -1.5, z);
    envGroup.add(g);
  }

  function buildCity(id) {
    const city = getCity(id);
    while (envGroup.children.length) {
      const child = envGroup.children.pop();
      if (child.geometry) child.geometry.dispose();
    }
    buntingFlags.length = 0;

    // Sky Dome
    const skyTex = makeSkyTexture(city);
    skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(120, 24, 18),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
    );
    envGroup.add(skyMesh);

    scene.fog = new THREE.Fog(city.fog, city.fogNear, city.fogFar);
    scene.background = new THREE.Color(city.fog);
    sunLight.color.set(city.sunColor);
    sunLight.position.set(city.sunPos[0], city.sunPos[1] * 0.8, city.sunPos[2] * 0.3);

    // Sun glow sprite
    sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: city.sunColor, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    sunSprite.position.set(city.sunPos[0], city.sunPos[1], city.sunPos[2]);
    sunSprite.scale.set(22, 22, 1);
    envGroup.add(sunSprite);

    // City ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 140),
      new THREE.MeshStandardMaterial({ color: city.groundColor, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -1.5, -28);
    envGroup.add(ground);

    // Building facades cache
    const facadeMats = city.buildingColors.map(
      (col) =>
        new THREE.MeshStandardMaterial({
          map: makeBuildingTexture(col, city.windowColor, city.landmark === 'chhatri' || city.landmark === 'shikhara'),
          roughness: 0.92,
        }),
    );

    // Dense layered Indian rooftops across 4 depth rows
    const rows = [
      { z: -6, count: 11, spread: 4.5, minH: 3.0, maxH: 5.2 },
      { z: -15, count: 13, spread: 4.8, minH: 3.8, maxH: 7.4 },
      { z: -26, count: 15, spread: 5.2, minH: 4.8, maxH: 9.8 },
      { z: -39, count: 17, spread: 5.6, minH: 6.0, maxH: 12.2 },
    ];
    let idx = 0;
    for (const r of rows) {
      for (let i = 0; i < r.count; i++) {
        idx++;
        const x = (i - (r.count - 1) / 2) * r.spread + ((idx * 17) % 10) * 0.14 - 0.7;
        const w = 3.2 + ((idx * 13) % 18) * 0.1;
        const d = 3.0 + ((idx * 7) % 12) * 0.12;
        const h = r.minH + (((idx * 29) % 100) / 100) * (r.maxH - r.minH);
        const mat = facadeMats[idx % facadeMats.length];
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        b.position.set(x, h / 2 - 1.5, r.z + ((idx * 11) % 6) * 0.35 - 1);
        envGroup.add(b);

        // Occasional rooftop parapet lip & water tank
        if (idx % 3 === 0) {
          const tank = new THREE.Mesh(
            new THREE.CylinderGeometry(0.38, 0.38, 0.7, 8),
            new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0x262934 : 0xdbe2ef, roughness: 0.7 }),
          );
          tank.position.set(b.position.x + w * 0.22, h - 1.15, b.position.z);
          envGroup.add(tank);
        }
      }
    }

    // Iconic city landmarks along horizon
    const landmarkMat = facadeMats[0];
    addLandmark(city, -14, -34, 13, landmarkMat);
    addLandmark(city, 12, -37, 15, facadeMats[2 % facadeMats.length]);
    addLandmark(city, -2, -46, 17, facadeMats[1 % facadeMats.length]);

    // Player's own rooftop parapet wall right in the foreground
    const parapetMat = new THREE.MeshStandardMaterial({ color: city.parapetColor, roughness: 0.9 });
    const trimMat = new THREE.MeshStandardMaterial({ color: city.parapetTrim, roughness: 0.85 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 6), parapetMat);
    floor.position.set(0, 2.75, 9.2);
    envGroup.add(floor);

    const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 1.25, 0.65), parapetMat);
    wall.position.set(0, 3.65, 6.4);
    envGroup.add(wall);

    const lip = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.18, 0.86), trimMat);
    lip.position.set(0, 4.32, 6.4);
    envGroup.add(lip);

    // Side corner pillars
    for (const sx of [-5.2, 5.2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.75, 0.9), parapetMat);
      pillar.position.set(sx, 4.1, 6.4);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.18, 1.05), trimMat);
      cap.position.set(sx, 5.02, 6.4);
      envGroup.add(pillar, cap);
    }

    // Corner potted marigold/leaf plant on left side of parapet
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.18, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xb84a2d, roughness: 0.85 }),
    );
    pot.position.set(-3.3, 4.6, 6.4);
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: 0x3b8c47, roughness: 0.9 }),
    );
    bush.position.set(-3.3, 4.98, 6.4);
    envGroup.add(pot, bush);

    // Festive rooftop bunting (toran) strung slightly overhead at left/right edges
    const flagGeo = new THREE.ConeGeometry(0.18, 0.34, 3);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const t = i / 5;
        const fx = side * (5.0 - t * 2.7);
        const fy = 5.18 - Math.sin(t * Math.PI) * 0.35;
        const fz = 6.4 + t * 0.6;
        const fMat = new THREE.MeshBasicMaterial({
          color: city.buntingColors[i % city.buntingColors.length],
          side: THREE.DoubleSide,
        });
        const flag = new THREE.Mesh(flagGeo, fMat);
        flag.rotation.z = Math.PI;
        flag.position.set(fx, fy, fz);
        flag.userData = { phase: i * 0.7 + side, baseRotX: 0 };
        envGroup.add(flag);
        buntingFlags.push(flag);
      }
    }
  }

  // First-person foreground Charkhi (wooden kite spool) & Right Hand
  const rigGroup = new THREE.Group();
  camera.add(rigGroup);
  scene.add(camera);

  const charkhiGroup = new THREE.Group();
  charkhiGroup.position.set(-0.98, -0.78, -1.75);
  charkhiGroup.rotation.set(0.18, 0.35, -0.2);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b4d24, roughness: 0.72 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3014, roughness: 0.8 });
  const threadMat = new THREE.MeshStandardMaterial({ map: makeCharkhiThreadTexture(), roughness: 0.65 });

  const spoolCore = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.44, 18), threadMat);
  spoolCore.rotation.z = Math.PI / 2;
  charkhiGroup.add(spoolCore);

  const flangeGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.045, 20);
  const flangeL = new THREE.Mesh(flangeGeo, woodMat);
  flangeL.rotation.z = Math.PI / 2;
  flangeL.position.x = -0.23;
  const flangeR = new THREE.Mesh(flangeGeo, woodMat);
  flangeR.rotation.z = Math.PI / 2;
  flangeR.position.x = 0.23;
  charkhiGroup.add(flangeL, flangeR);

  // Decorative brass-ish spoke lines on flanges
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.4, metalness: 0.3 });
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.52, 0.03), spokeMat);
    spoke.position.x = 0.24;
    spoke.rotation.x = (i * Math.PI) / 4;
    charkhiGroup.add(spoke);
  }

  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.85, 8), darkWoodMat);
  axle.rotation.z = Math.PI / 2;
  charkhiGroup.add(axle);

  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.16, 10), woodMat);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0.34, 0.17, 0);
  charkhiGroup.add(handle);

  const charkhiWheel = new THREE.Group();
  charkhiWheel.add(spoolCore, flangeL, flangeR);
  // Move spokes & handle inside spinning wheel group
  while (charkhiGroup.children.length > 0) {
    charkhiWheel.add(charkhiGroup.children[0]);
  }
  charkhiGroup.add(charkhiWheel);
  rigGroup.add(charkhiGroup);

  // Stylized pulling right hand gripping the manjha string
  const handGroup = new THREE.Group();
  handGroup.position.set(0.68, -0.58, -1.55);
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd09266, roughness: 0.72 });
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.14), skinMat);
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.07), skinMat);
  thumb.position.set(-0.1, 0.06, -0.02);
  thumb.rotation.z = 0.45;
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.13, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.9 }),
  );
  sleeve.position.set(0.18, -0.22, 0.16);
  sleeve.rotation.set(0.65, 0, -0.55);
  handGroup.add(palm, thumb, sleeve);
  rigGroup.add(handGroup);

  // Player Kite + String
  let playerKite = createPatangMesh(KITES[selectedKite], 1.15, textureCache);
  playerKite.position.set(0, 7.6, -2.5);
  scene.add(playerKite);
  const playerString = createStringLine(0xfffaf0, 0.96);
  scene.add(playerString);

  // Pech friction spark ring sprite
  const pechGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sparkTex,
      color: 0xffe45e,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0,
    }),
  );
  pechGlow.scale.set(1.8, 1.8, 1);
  scene.add(pechGlow);

  // Particle system (sparks, confetti, cut bursts)
  const particles = [];
  const particleGeo = new THREE.PlaneGeometry(0.22, 0.22);
  function spawnBurst(pos, colors, count = 20, speed = 5.5, life = 0.9, gravity = -6.5) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.2) * Math.PI;
      const s = speed * (0.4 + Math.random() * 0.85);
      mesh.userData = {
        vx: Math.cos(a) * Math.cos(elev) * s,
        vy: Math.sin(elev) * s + 1.4,
        vz: Math.sin(a) * Math.cos(elev) * s * 0.5,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
        rz: (Math.random() - 0.5) * 10,
        life,
        maxLife: life * (0.7 + Math.random() * 0.5),
        gravity,
      };
      scene.add(mesh);
      particles.push(mesh);
    }
  }

  // Rivals + Falling Cut Kites (Kati Patang!)
  const rivals = [];
  const fallingKites = [];

  function spawnRival() {
    const style = RIVAL_STYLES[Math.floor(Math.random() * RIVAL_STYLES.length)];
    const mesh = createPatangMesh(style, 0.92 + Math.random() * 0.22, textureCache);
    const side = Math.random() < 0.5 ? -1 : 1;
    const baseZ = -4.5 - Math.random() * 14.5;
    const baseY = 6.2 + Math.random() * 7.8;
    const startX = side * (9.5 + Math.random() * 6);
    mesh.position.set(startX, baseY, baseZ);
    scene.add(mesh);

    const anchorX = side * (4 + Math.random() * 10);
    const anchor = new THREE.Vector3(anchorX, 1.5, baseZ + 6.5);
    const line = createStringLine(0xfefefe, 0.62);
    scene.add(line);

    rivals.push({
      id: Math.random().toString(36).slice(2),
      style,
      mesh,
      line,
      anchor,
      baseX: (Math.random() - 0.5) * 11,
      baseY,
      baseZ,
      ampX: 3.5 + Math.random() * 4.5,
      ampY: 1.0 + Math.random() * 2.1,
      freq: 0.42 + Math.random() * 0.42,
      phase: Math.random() * Math.PI * 2,
      aggression: 0.35 + Math.random() * 0.4 + level * 0.08,
      state: Math.random() < 0.45 ? 'pull' : 'drift',
      stateTimer: 1.8 + Math.random() * 2.8,
      strength: 0.8 + level * 0.14 + Math.random() * 0.25,
      pechCooldown: 0,
      entering: true,
    });
  }

  function clearRivals() {
    while (rivals.length) {
      const r = rivals.pop();
      scene.remove(r.mesh, r.line);
      r.line.geometry.dispose();
    }
    while (fallingKites.length) {
      const f = fallingKites.pop();
      scene.remove(f.mesh, f.cutLine);
      f.cutLine.geometry.dispose();
    }
  }

  function rebuildPlayerKite() {
    const prevPos = playerKite.position.clone();
    scene.remove(playerKite);
    playerKite = createPatangMesh(KITES[selectedKite], 1.15, textureCache);
    playerKite.position.copy(prevPos);
    scene.add(playerKite);
    // Tint charkhi thread to match kite color
    threadMat.color.set(KITES[selectedKite].color);
  }

  // Callout helper (floating festive shouts in React overlay)
  function pushCallout(textKey, x = 0.5, y = 0.34, color = '#ffc21a', customText = null) {
    const item = { id: calloutSeq++, key: textKey, text: customText, x: clamp(x, 0.18, 0.82), y: clamp(y, 0.18, 0.72), color, born: performance.now() };
    callouts = [...callouts.slice(-3), item];
    publish();
    setTimeout(() => {
      if (destroyed) return;
      callouts = callouts.filter((c) => c.id !== item.id);
      publish();
    }, 1250);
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
      pech: activePech
        ? {
            meter: Math.round(activePech.meter),
            rivalState: activePech.rival.state,
            x: (activePech.point2D.x * 0.5 + 0.5),
            y: (-activePech.point2D.y * 0.5 + 0.5),
          }
        : null,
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
    camera.updateProjectionMatrix();
  }

  function ensureRivalCount() {
    const density = getDensity(densityId);
    const target = Math.min(density.rivalCount + Math.floor((level - 1) * 0.8), 14);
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
    stringAmount = 100;
    kiteDist = 11.5;
    respawnTimer = 0;
    invulnTimer = 0.8;
    activePech = null;
    callouts = [];
    pechGlow.material.opacity = 0;
    playerKite.visible = true;
    playerString.visible = true;
    playerKite.position.set(0, 7.6, -2.5);
    clearRivals();
    ensureRivalCount();
    publish({ screen: 'play', won: false, newBest: false });
  }

  function finish(won) {
    running = false;
    activePech = null;
    pechGlow.material.opacity = 0;
    screen = 'over';
    const cityBonus = getCity(cityId).coinBonus;
    const densityBonus = getDensity(densityId).bonus;
    const victoryBonus = won ? Math.round((30 + level * 10) * cityBonus * densityBonus) : 0;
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

  function handleCutRival(rival, hitPoint3D, hitPoint2D) {
    audio.playCut();
    cuts += 1;
    levelCuts += 1;
    firstCutDone = true;
    const city = getCity(cityId);
    const density = getDensity(densityId);
    const cutCoins = Math.round(6 * city.coinBonus * density.bonus);
    coinsRun += cutCoins;
    score += 45 + Math.round(kiteDist * 2.2) + level * 10;
    stringAmount = Math.min(maxString, stringAmount + 10);
    shakeMag = 0.16;

    // Festive confetti burst!
    spawnBurst(hitPoint3D, [rival.style.color, rival.style.accent, '#ffc21a', '#fff3d6'], 26, 6.8, 1.05, -5.2);
    spawnBurst(rival.mesh.position.clone(), [rival.style.color, '#ffffff', '#ffc21a'], 18, 4.8, 0.9, -4.2);

    // Move rival into falling kati patang state!
    scene.remove(rival.line);
    rival.line.geometry.dispose();
    const cutLine = createStringLine(0xffffff, 0.65);
    scene.add(cutLine);
    fallingKites.push({
      mesh: rival.mesh,
      cutLine,
      vx: windDir * 2.4 + (Math.random() - 0.5) * 1.4,
      vy: 1.8 + Math.random() * 1.2,
      vz: 0.4 + (Math.random() - 0.5) * 0.6,
      spin: (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * 2.2),
      style: rival.style,
      life: 6.5,
    });

    const idx = rivals.indexOf(rival);
    if (idx !== -1) rivals.splice(idx, 1);
    activePech = null;
    pechGlow.material.opacity = 0;

    // Random festive shout
    const keys = ['callCut1', 'callCut2', 'callCut3', 'callCut4'];
    pushCallout(keys[Math.floor(Math.random() * keys.length)], hitPoint2D.x * 0.5 + 0.5, -hitPoint2D.y * 0.5 + 0.5, '#ffc21a');

    // Check level clear
    const need = Math.min(3 + level, 9);
    if (levelCuts >= need) {
      if (level >= MAX_LEVEL) {
        finish(true);
        return;
      }
      level += 1;
      levelCuts = 0;
      score += 100;
      stringAmount = maxString;
      audio.playLevelUp();
      pushCallout('callLevel', 0.5, 0.28, '#2ec4b6');
    }

    ensureRivalCount();
    publish();
  }

  function handlePlayerSnapped() {
    audio.playSnap();
    shakeMag = 0.28;
    lives -= 1;
    activePech = null;
    pechGlow.material.opacity = 0;
    spawnBurst(playerKite.position.clone(), [KITES[selectedKite].color, '#ffffff', '#e6217a'], 22, 6.2, 0.95, -5.8);
    pushCallout('callSnap', 0.5, 0.4, '#ff4d6d');

    if (lives <= 0) {
      finish(false);
      return;
    }

    playerKite.visible = false;
    playerString.visible = false;
    respawnTimer = 1.1;
    stringAmount = Math.max(55, stringAmount);
    publish();
  }

  function triggerThumka() {
    if (!running || respawnTimer > 0) return;
    audio.ensure();
    if (thumkaCooldown > 0) return;
    thumkaBoost = 1.0;
    thumkaCooldown = 0.34;
    shakeMag = Math.max(shakeMag, 0.08);
    audio.playThumka();
    if (activePech) {
      activePech.meter = Math.min(100, activePech.meter + 15 * KITES[selectedKite].sharpness);
      spawnBurst(activePech.point3D, ['#ffe66d', '#ffffff', '#ff6b1a'], 10, 4.5, 0.45, -3.5);
    }
  }

  function tryCatchFallingAtPointer(ndcX, ndcY) {
    if (!running) return false;
    for (let i = fallingKites.length - 1; i >= 0; i--) {
      const f = fallingKites[i];
      const p = projectToNDC(f.mesh.position);
      const dist = Math.hypot(p.x - ndcX, p.y - ndcY);
      if (dist < 0.22) {
        audio.playCoin();
        caughtCount += 1;
        coinsRun += 8;
        score += 30;
        spawnBurst(f.mesh.position.clone(), ['#ffc21a', '#fff3d6', f.style.color], 14, 4.2, 0.65, -2.5);
        pushCallout('callCatch', p.x * 0.5 + 0.5, -p.y * 0.5 + 0.5, '#72efdd', '+8');
        scene.remove(f.mesh, f.cutLine);
        f.cutLine.geometry.dispose();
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
    if (running) {
      // Allow catching drifting kati patang simply by sweeping your pointer over them!
      tryCatchFallingAtPointer(pointer.x, pointer.y);
    }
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
      pointer.downTime = performance.now();
      triggerThumka();
    }
  }

  function onPointerUp(e) {
    if (e.button === 2) {
      input.mouseSlack = false;
    } else {
      input.mousePull = false;
    }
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
    } else if (e.code === 'KeyZ') {
      if (running) toggleZoom();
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
    activePech = null;
    pechGlow.material.opacity = 0;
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

  // Initialize world
  buildCity(cityId);
  rebuildPlayerKite();
  ensureRivalCount();
  resize();
  publish({ screen: 'menu' });

  // Animation helpers
  const handWorldPos = new THREE.Vector3();
  const tempVec = new THREE.Vector3();
  const playerStringPts = new Array(STRING_SEGMENTS + 1).fill(null).map(() => ({ x: 0, y: 0 }));
  const rivalStringPts = new Array(STRING_SEGMENTS + 1).fill(null).map(() => ({ x: 0, y: 0 }));

  function extractProjectedPoints(line, outArray) {
    const arr = line.geometry.attributes.position.array;
    for (let i = 0; i <= STRING_SEGMENTS; i++) {
      tempVec.set(arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]).project(camera);
      outArray[i].x = tempVec.x;
      outArray[i].y = tempVec.y;
    }
  }

  function samplePointOnCurve(line, t, outVec) {
    const arr = line.geometry.attributes.position.array;
    const fIdx = clamp(t, 0, 1) * STRING_SEGMENTS;
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(STRING_SEGMENTS, i0 + 1);
    const frac = fIdx - i0;
    outVec.set(
      lerp(arr[i0 * 3], arr[i1 * 3], frac),
      lerp(arr[i0 * 3 + 1], arr[i1 * 3 + 1], frac),
      lerp(arr[i0 * 3 + 2], arr[i1 * 3 + 2], frac),
    );
    return outVec;
  }

  function animate(now) {
    if (destroyed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (screen !== 'paused') {
      worldTime += dt;
    }

    const city = getCity(cityId);
    const pulling = running && isPulling();
    const slacking = running && isSlacking();
    const kiteSpec = KITES[selectedKite];

    // Wind gust system
    windTimer -= dt;
    if (windTimer <= 0) {
      windTimer = 3.5 + Math.random() * 4.5;
      windTarget = (Math.random() * 2 - 1) * city.windBase * (1 + level * 0.08);
    }
    windDir = lerp(windDir, windTarget, dt * 0.8);
    audio.updateWind(Math.abs(windDir), running);

    // Clouds & birds & bunting & wind motes
    for (const c of clouds) {
      c.position.x += (c.userData.speed + windDir * 0.65) * dt;
      if (c.position.x > 46) c.position.x = -46;
      if (c.position.x < -46) c.position.x = 46;
    }

    for (const b of birds) {
      const u = b.userData;
      u.angle += u.speed * dt;
      u.flap += dt * 11;
      b.position.set(Math.cos(u.angle) * u.radiusX, u.baseY + Math.sin(u.angle * 2) * 1.1, u.baseZ + Math.sin(u.angle) * u.radiusZ);
      b.scale.y = 0.35 + Math.abs(Math.sin(u.flap)) * 0.85;
      b.rotation.y = -u.angle;
    }

    for (const flag of buntingFlags) {
      flag.rotation.x = Math.sin(worldTime * 4.5 + flag.userData.phase) * (0.28 + Math.abs(windDir) * 0.16);
      flag.rotation.z = Math.PI + windDir * 0.14;
    }

    const moteAttr = motePoints.geometry.attributes.position;
    for (let i = 0; i < moteCount; i++) {
      let mx = moteAttr.getX(i) + (windDir * 2.2 + 0.4) * dt;
      let my = moteAttr.getY(i) + Math.sin(worldTime * 1.5 + i) * 0.3 * dt;
      if (mx > 16) mx = -16;
      if (mx < -16) mx = 16;
      if (my > 17) my = 2;
      moteAttr.setXY(i, mx, my);
    }
    moteAttr.needsUpdate = true;

    // Smooth camera zoom
    const targetFov = zoomed ? 37 : 56;
    if (Math.abs(camera.fov - targetFov) > 0.1) {
      camera.fov = lerp(camera.fov, targetFov, dt * 8);
      camera.updateProjectionMatrix();
    }

    // Cooldowns & timers
    if (thumkaCooldown > 0) thumkaCooldown -= dt;
    if (thumkaBoost > 0) thumkaBoost = Math.max(0, thumkaBoost - dt * 2.6);
    if (invulnTimer > 0) invulnTimer = Math.max(0, invulnTimer - dt);
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 1.2);

    // Respawn after getting snapped
    if (running && respawnTimer > 0) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) {
        playerKite.visible = true;
        playerString.visible = true;
        kiteDist = 11.0;
        playerKite.position.set(0, 7.6, -2.5);
        invulnTimer = 1.6;
      }
    }

    // Animate foreground charkhi & hand
    const wheelSpeed = slacking ? -10.5 : pulling ? 8.5 : 0.4;
    charkhiWheel.rotation.x += wheelSpeed * dt;
    charkhiGroup.rotation.z = lerp(charkhiGroup.rotation.z, -0.2 + (pulling ? 0.14 : slacking ? -0.1 : 0), dt * 8);
    const handPump = pulling ? Math.sin(worldTime * 22) * 0.08 + thumkaBoost * 0.14 : slacking ? -0.05 : Math.sin(worldTime * 2.5) * 0.015;
    handGroup.position.set(0.66 - handPump * 0.5, -0.58 - handPump, -1.55 + handPump * 0.4);
    if (pulling || slacking) audio.playCharkhiClick(pulling);

    // Move player kite
    if (running && respawnTimer <= 0) {
      if (slacking) {
        kiteDist = Math.min(26, kiteDist + dt * 5.2);
        stringAmount = Math.max(0, stringAmount - dt * 2.1);
        score += dt * 4.5;
      } else if (pulling) {
        kiteDist = Math.max(7.2, kiteDist - dt * 3.8);
        stringAmount = Math.min(maxString, stringAmount + dt * 0.9);
      } else {
        // Gentle wind push out
        stringAmount = Math.max(0, stringAmount - dt * 0.18);
      }

      const targetX = pointer.x * (6.8 + kiteDist * 0.28) + windDir * (slacking ? 1.4 : 0.45);
      const targetY = 7.2 + pointer.y * (5.2 + kiteDist * 0.14) + (pulling ? 0.9 : 0) + (slacking ? 0.65 : 0);
      const targetZ = 4.2 - kiteDist;
      const steerRate = (pulling ? 5.2 : slacking ? 2.8 : 3.9) * kiteSpec.agility;

      playerKite.position.x = lerp(playerKite.position.x, clamp(targetX, -15, 15), Math.min(1, dt * steerRate));
      playerKite.position.y = lerp(playerKite.position.y, clamp(targetY, 4.9, 17.5), Math.min(1, dt * steerRate));
      playerKite.position.z = lerp(playerKite.position.z, targetZ, Math.min(1, dt * 3.2));

      const velX = (targetX - playerKite.position.x);
      playerKite.rotation.z = lerp(playerKite.rotation.z, clamp(-velX * 0.08 + windDir * 0.08, -0.58, 0.58), dt * 6);
      playerKite.rotation.x = lerp(playerKite.rotation.x, pulling ? -0.18 : slacking ? 0.14 : -0.04, dt * 6);
      playerKite.rotation.y = Math.sin(worldTime * 3.2) * 0.08 + (pulling ? 0.06 : 0);

      if (stringAmount <= 0) {
        handlePlayerSnapped();
      }
    } else if (!running && screen !== 'paused') {
      // Idyllic live menu fly-around
      playerKite.position.set(
        Math.sin(worldTime * 0.55) * 3.6 + 0.8,
        8.1 + Math.cos(worldTime * 0.8) * 1.1,
        -6.5,
      );
      playerKite.rotation.z = Math.cos(worldTime * 0.55) * -0.18;
      playerKite.rotation.x = -0.08;
    }

    animateTail(playerKite, worldTime, 0, windDir, pulling ? 1.8 : 1);

    // Camera gentle tracking + micro-shake during pech/snaps
    const lookX = playerKite.position.x * (running ? 0.22 : 0.12);
    const lookY = 6.9 + (playerKite.position.y - 7.4) * (running ? 0.16 : 0.08);
    const shakeX = (Math.random() - 0.5) * shakeMag;
    const shakeY = (Math.random() - 0.5) * shakeMag;
    camera.position.set(shakeX, 6.2 + shakeY, 10.6);
    camera.lookAt(lookX, lookY, -6);

    // Update curved player string from right hand to player kite
    handGroup.getWorldPosition(handWorldPos);
    const sag = pulling ? 0.22 : slacking ? 2.1 : 0.95;
    updateQuadraticString(
      playerString,
      handWorldPos,
      playerKite.position,
      sag,
      worldTime,
      activePech ? 0.05 : 0.015,
    );

    // Update rival kites & strings
    for (const r of rivals) {
      if (r.pechCooldown > 0) r.pechCooldown -= dt;
      if (screen !== 'paused') {
        r.stateTimer -= dt;
        if (r.stateTimer <= 0) {
          r.stateTimer = 1.6 + Math.random() * 2.8;
          r.state = Math.random() < r.aggression ? 'pull' : 'drift';
        }
        const tx = r.baseX + Math.sin(worldTime * r.freq + r.phase) * r.ampX + windDir * 1.4;
        const ty = r.baseY + Math.cos(worldTime * r.freq * 1.25 + r.phase) * r.ampY + (r.state === 'pull' ? 0.45 : -0.2);
        const approach = r.entering ? 1.6 : 2.1;
        r.mesh.position.x = lerp(r.mesh.position.x, tx, Math.min(1, dt * approach));
        r.mesh.position.y = lerp(r.mesh.position.y, clamp(ty, 5.4, 17), Math.min(1, dt * approach));
        if (Math.abs(r.mesh.position.x - tx) < 1.2) r.entering = false;

        r.mesh.rotation.z = Math.cos(worldTime * r.freq + r.phase) * -0.22 + (r.state === 'pull' ? -0.1 : 0.08);
        r.mesh.rotation.x = r.state === 'pull' ? -0.16 : 0.08;
      }
      animateTail(r.mesh, worldTime, r.phase, windDir, r.state === 'pull' ? 1.6 : 0.9);
      updateQuadraticString(
        r.line,
        r.anchor,
        r.mesh.position,
        r.state === 'pull' ? 0.35 : 1.4,
        worldTime + r.phase,
        0.02,
      );
    }

    // Real String-Crossing (Pech!) Collision Detection & Resolution
    if (running && respawnTimer <= 0 && invulnTimer <= 0) {
      extractProjectedPoints(playerString, playerStringPts);

      if (activePech && !rivals.includes(activePech.rival)) {
        activePech = null;
      }

      if (!activePech) {
        let bestHit = null;
        for (const r of rivals) {
          if (r.pechCooldown > 0) continue;
          const depthDiff = Math.abs(r.mesh.position.z - playerKite.position.z);
          if (depthDiff > 16) continue;
          extractProjectedPoints(r.line, rivalStringPts);

          for (let i = 1; i < STRING_SEGMENTS; i++) {
            const pA = playerStringPts[i];
            const pB = playerStringPts[i + 1];
            for (let j = 1; j < STRING_SEGMENTS; j++) {
              const rA = rivalStringPts[j];
              const rB = rivalStringPts[j + 1];
              const hit = intersectSegments(pA.x, pA.y, pB.x, pB.y, rA.x, rA.y, rB.x, rB.y);
              if (hit) {
                const tPlayer = (i + hit.t) / STRING_SEGMENTS;
                const p3 = new THREE.Vector3();
                samplePointOnCurve(playerString, tPlayer, p3);
                bestHit = { rival: r, point3D: p3, point2D: { x: hit.x, y: hit.y }, meter: 52 };
                break;
              }
            }
            if (bestHit) break;
          }
          if (bestHit) break;
        }
        if (bestHit) {
          activePech = bestHit;
          spawnBurst(activePech.point3D, ['#ffe66d', '#ffffff', '#ff6b1a'], 8, 3.8, 0.4, -2.5);
          pushCallout('callPech', activePech.point2D.x * 0.5 + 0.5, -activePech.point2D.y * 0.5 + 0.5, '#ff9f1c');
        }
      } else {
        // Check if player pulled far away to escape the pech
        extractProjectedPoints(activePech.rival.line, rivalStringPts);
        let stillNear = false;
        let hit2D = activePech.point2D;
        let hit3D = activePech.point3D;
        for (let i = 1; i < STRING_SEGMENTS; i++) {
          const pA = playerStringPts[i];
          const pB = playerStringPts[i + 1];
          for (let j = 1; j < STRING_SEGMENTS; j++) {
            const rA = rivalStringPts[j];
            const rB = rivalStringPts[j + 1];
            const hit = intersectSegments(pA.x, pA.y, pB.x, pB.y, rA.x, rA.y, rB.x, rB.y);
            if (hit) {
              stillNear = true;
              hit2D = { x: hit.x, y: hit.y };
              samplePointOnCurve(playerString, (i + hit.t) / STRING_SEGMENTS, hit3D);
              break;
            }
          }
          if (stillNear) break;
        }

        // Also stay engaged briefly if player kite is close to rival kite
        if (!stillNear) {
          const pNdc = projectToNDC(playerKite.position);
          const rNdc = projectToNDC(activePech.rival.mesh.position);
          if (Math.hypot(pNdc.x - rNdc.x, pNdc.y - rNdc.y) < 0.42) {
            stillNear = true;
            hit3D.lerpVectors(playerKite.position, activePech.rival.mesh.position, 0.5);
            const midNdc = projectToNDC(hit3D);
            hit2D = { x: midNdc.x, y: midNdc.y };
          }
        }

        if (!stillNear) {
          activePech.rival.pechCooldown = 0.65;
          activePech = null;
          pechGlow.material.opacity = 0;
          audio.updateSizzle(0);
        } else {
          activePech.point2D = hit2D;
          activePech.point3D = hit3D;

          // Classic authentic Indian pech rock-paper-scissors + skill momentum!
          const r = activePech.rival;
          let delta = -14 * r.strength; // slight tension pressure if player does nothing
          if (pulling) {
            delta = (r.state === 'drift' ? 42 : 20) * kiteSpec.sharpness - r.strength * 14;
          } else if (slacking) {
            // Dheel cuts stiff pulling rivals like magic!
            delta = (r.state === 'pull' ? 40 : 12) * kiteSpec.stability - r.strength * 12;
          }
          if (thumkaBoost > 0.1) delta += 22 * kiteSpec.sharpness;
          activePech.meter = clamp(activePech.meter + delta * dt, 0, 100);

          // Spark FX & audio sizzle at exact crossing
          pechGlow.position.copy(hit3D);
          pechGlow.material.opacity = 0.65 + Math.sin(worldTime * 35) * 0.25;
          const sc = 1.4 + (activePech.meter / 100) * 1.1;
          pechGlow.scale.set(sc, sc, 1);
          shakeMag = Math.max(shakeMag, 0.03 + (pulling || slacking ? 0.025 : 0));
          audio.updateSizzle(0.45 + (activePech.meter / 100) * 0.5);

          if (Math.random() < dt * 16) {
            spawnBurst(hit3D, ['#ffe66d', '#ffffff', '#ff6b1a'], 2, 3.2, 0.32, -3.5);
          }

          if (activePech.meter >= 100) {
            handleCutRival(r, hit3D.clone(), hit2D);
          } else if (activePech.meter <= 0) {
            handlePlayerSnapped();
          }
        }
      }
    } else {
      pechGlow.material.opacity = lerp(pechGlow.material.opacity, 0, dt * 10);
      audio.updateSizzle(0);
    }

    // Update drifting fallen Kati Patang kites!
    for (let i = fallingKites.length - 1; i >= 0; i--) {
      const f = fallingKites[i];
      if (screen !== 'paused') {
        f.life -= dt;
        f.vy -= dt * 1.55;
        f.vx += (windDir * 1.1 - f.vx) * dt * 0.6;
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.mesh.rotation.z += f.spin * dt;
        f.mesh.rotation.x = Math.sin(worldTime * 5 + i) * 0.5;
        animateTail(f.mesh, worldTime, i * 2, windDir, 2.2);

        // Trailing loose cut string
        const looseEnd = f.mesh.position.clone().add(new THREE.Vector3(-windDir * 1.4, -2.6, 0.3));
        updateQuadraticString(f.cutLine, f.mesh.position, looseEnd, 0.7, worldTime + i, 0.14);

        // Catchable by player's own kite too!
        if (running && playerKite.visible && f.mesh.position.distanceTo(playerKite.position) < 2.2) {
          audio.playCoin();
          caughtCount += 1;
          coinsRun += 8;
          score += 30;
          const p = projectToNDC(f.mesh.position);
          spawnBurst(f.mesh.position.clone(), ['#ffc21a', '#fff3d6', f.style.color], 14, 4.2, 0.65, -2.5);
          pushCallout('callCatch', p.x * 0.5 + 0.5, -p.y * 0.5 + 0.5, '#72efdd', '+8');
          scene.remove(f.mesh, f.cutLine);
          f.cutLine.geometry.dispose();
          fallingKites.splice(i, 1);
          publish();
          continue;
        }

        if (f.life <= 0 || f.mesh.position.y < -1.5) {
          scene.remove(f.mesh, f.cutLine);
          f.cutLine.geometry.dispose();
          fallingKites.splice(i, 1);
        }
      }
    }

    // Update particles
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

    // Throttled HUD updates (~14 fps) so React never slows down the 60fps loop
    if (running && now - lastHudPush > 70) {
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
