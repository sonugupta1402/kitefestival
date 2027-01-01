import * as THREE from 'three';
import { drawPatangArt } from './kites.js';

export function makeSkyTexture(city) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0.0, city.skyTop);
  grad.addColorStop(0.38, city.skyMid);
  grad.addColorStop(0.62, city.skyLow);
  grad.addColorStop(0.75, city.horizon);
  grad.addColorStop(1.0, city.fog);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle warm atmospheric grain / hazy bands
  ctx.fillStyle = 'rgba(255,244,214,0.09)';
  for (let i = 0; i < 6; i++) {
    const y = canvas.height * (0.42 + i * 0.045);
    ctx.fillRect(0, y, canvas.width, 6 + (i % 3) * 5);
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

export function makeBuildingTexture(baseColor, windowColor, isJaipur) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 128, 256);

  // Subtle plaster weathering gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.7, 'rgba(0,0,0,0.04)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 256);

  // Horizontal cornice stripes
  ctx.fillStyle = isJaipur ? 'rgba(255,238,214,0.55)' : 'rgba(255,255,255,0.2)';
  for (let y = 16; y < 256; y += 52) {
    ctx.fillRect(0, y, 128, 4);
  }

  // Windows (arched jharokha-style for Jaipur/Varanasi, crisp rectangular otherwise)
  for (let row = 0; row < 5; row++) {
    const wy = 28 + row * 48;
    for (let col = 0; col < 3; col++) {
      const wx = 14 + col * 38;
      const lit = (row * 7 + col * 13) % 5 === 0;
      ctx.fillStyle = lit ? '#ffd97d' : windowColor;
      ctx.globalAlpha = lit ? 0.72 : 0.65;
      if (isJaipur) {
        ctx.beginPath();
        ctx.arc(wx + 10, wy + 8, 9, Math.PI, 0);
        ctx.lineTo(wx + 19, wy + 24);
        ctx.lineTo(wx + 1, wy + 24);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(wx, wy, 20, 22);
      }
      ctx.globalAlpha = 1;
      // Window frame sill
      ctx.fillStyle = isJaipur ? 'rgba(255,235,210,0.5)' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(wx - 2, wy + 22, 24, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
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
    [60, 74, 34],
    [102, 58, 42],
    [150, 62, 38],
    [194, 76, 28],
    [126, 78, 36],
  ];
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x, y - 6, r * 0.2, x, y, r);
    g.addColorStop(0, 'rgba(255, 248, 232, 0.85)');
    g.addColorStop(0.65, 'rgba(255, 228, 196, 0.45)');
    g.addColorStop(1, 'rgba(255, 210, 175, 0)');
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
  g.addColorStop(0, 'rgba(255, 255, 235, 1)');
  g.addColorStop(0.35, 'rgba(255, 224, 130, 0.65)');
  g.addColorStop(0.7, 'rgba(255, 148, 72, 0.18)');
  g.addColorStop(1, 'rgba(255, 120, 40, 0)');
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
  g.addColorStop(0.3, 'rgba(255, 230, 90, 0.95)');
  g.addColorStop(0.7, 'rgba(255, 90, 30, 0.35)');
  g.addColorStop(1, 'rgba(255, 40, 0, 0)');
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
  // Wound manjha thread grooves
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
