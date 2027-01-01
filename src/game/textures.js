import * as THREE from 'three';
import { drawPatangArt } from './kites.js';

/** Soft dreamy pastel afternoon/sunset sky with painted wispy peach & blue clouds */
export function makeSkyTexture(city) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0.0, city.skyTop);
  grad.addColorStop(0.32, city.skyMid);
  grad.addColorStop(0.54, city.skyLow);
  grad.addColorStop(0.68, city.horizon);
  grad.addColorStop(1.0, city.fog);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Broad soft wispy painterly cloud streaks
  for (let i = 0; i < 28; i++) {
    const cx = (i * 137) % canvas.width;
    const cy = 60 + ((i * 53) % 210);
    const rx = 65 + (i % 5) * 32;
    const ry = 14 + (i % 4) * 11;
    const g = ctx.createRadialGradient(cx, cy, ry * 0.2, cx, cy, rx);
    const warm = i % 2 === 0;
    g.addColorStop(0, warm ? 'rgba(255, 240, 224, 0.42)' : 'rgba(222, 232, 246, 0.34)');
    g.addColorStop(0.6, warm ? 'rgba(240, 212, 198, 0.16)' : 'rgba(205, 212, 228, 0.12)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePatangTexture(style) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  drawPatangArt(ctx, 256, 256, style);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Weathered plastered concrete & cracks for authentic Indian rooftop walls */
export function makeConcreteTexture(baseColor, crackSeed = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle plaster blotches & grime
  let s = crackSeed * 9176 + 13;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 45; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 18 + rand() * 44;
    const dark = rand() > 0.45;
    ctx.fillStyle = dark ? 'rgba(42, 30, 24, 0.065)' : 'rgba(255, 248, 238, 0.075)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline plaster cracks
  ctx.strokeStyle = 'rgba(46, 34, 28, 0.34)';
  ctx.lineWidth = 1.6;
  for (let c = 0; c < 4; c++) {
    let x = rand() * 220 + 18;
    let y = rand() * 190 + 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 4 + Math.floor(rand() * 4);
    for (let st = 0; st < steps; st++) {
      x += (rand() - 0.5) * 38;
      y += 12 + rand() * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Realistic plastered building facade with cracks, barred windows, ledges & grime */
export function makeBuildingTexture(baseColor, windowColor, seed = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical weathering wash
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(30, 22, 18, 0.14)');
  grad.addColorStop(0.12, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.05)');
  grad.addColorStop(1, 'rgba(25, 18, 15, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Random plaster patches & hairline cracks
  let s = seed * 48271 + 7;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(28,18,16,0.07)';
    ctx.fillRect(rand() * 230, rand() * 230, 18 + rand() * 42, 14 + rand() * 38);
  }
  ctx.strokeStyle = 'rgba(35, 25, 22, 0.28)';
  ctx.lineWidth = 1.4;
  for (let c = 0; c < 3; c++) {
    let x = 20 + rand() * 210;
    let y = 10 + rand() * 140;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let st = 0; st < 4; st++) {
      x += (rand() - 0.5) * 32;
      y += 14 + rand() * 28;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Horizontal ledge lines
  ctx.fillStyle = 'rgba(255,250,240,0.22)';
  ctx.fillRect(0, 82, 256, 6);
  ctx.fillRect(0, 168, 256, 6);

  // Recessed barred windows (2-3 rows)
  const rows = [26, 108, 190];
  for (let r = 0; r < rows.length; r++) {
    const wy = rows[r];
    for (let col = 0; col < 3; col++) {
      const wx = 26 + col * 80;
      const isLit = (r * 5 + col * 11 + seed) % 7 === 0;
      const ww = 42;
      const wh = 42;
      ctx.fillStyle = isLit ? '#f7d894' : windowColor;
      ctx.globalAlpha = isLit ? 0.65 : 0.78;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.globalAlpha = 1;

      // Window metal grill bars
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx, wy, ww, wh);
      for (let bx = 10; bx < ww; bx += 11) {
        ctx.beginPath();
        ctx.moveTo(wx + bx, wy);
        ctx.lineTo(wx + bx, wy + wh);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(wx, wy + wh * 0.5);
      ctx.lineTo(wx + ww, wy + wh * 0.5);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Metal rooftop railing texture (transparent alpha bars) */
export function makeRailingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 128, 64);

  ctx.fillStyle = '#333642';
  ctx.fillRect(0, 4, 128, 5);
  ctx.fillRect(0, 54, 128, 5);
  for (let x = 0; x < 128; x += 12) {
    ctx.fillRect(x, 4, 3, 55);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCloudTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);

  const puffs = [
    [60, 74, 36],
    [104, 56, 44],
    [152, 60, 38],
    [196, 76, 30],
    [128, 78, 36],
  ];
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x, y - 6, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(255, 246, 234, 0.72)');
    g.addColorStop(0.65, 'rgba(242, 224, 212, 0.34)');
    g.addColorStop(1, 'rgba(242, 216, 200, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255, 255, 244, 0.95)');
  g.addColorStop(0.35, 'rgba(255, 232, 178, 0.52)');
  g.addColorStop(0.7, 'rgba(246, 186, 134, 0.16)');
  g.addColorStop(1, 'rgba(246, 160, 120, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeSparkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.35, 'rgba(255, 238, 130, 0.95)');
  g.addColorStop(0.75, 'rgba(255, 148, 52, 0.35)');
  g.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCharkhiThreadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e6217a';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(110,8,55,0.28)';
    ctx.fillRect(0, y, 128, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
