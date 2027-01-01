const KITES = [
  {
    id: 0,
    name: 'Sun Bird',
    nameHi: 'सूरज पंछी',
    color: '#ffc21a',
    accent: '#d8452e',
    stripe: '#fff3d6',
    pattern: 'sunburst',
    price: 0,
    agility: 1.0,
    sharpness: 1.0,
    stability: 1.0,
  },
  {
    id: 1,
    name: 'Pink Flame',
    nameHi: 'गुलाबी ज्वाला',
    color: '#e6217a',
    accent: '#ffc21a',
    stripe: '#fff0f6',
    pattern: 'chevron',
    price: 40,
    agility: 1.08,
    sharpness: 1.05,
    stability: 1.02,
  },
  {
    id: 2,
    name: 'Sky Teal',
    nameHi: 'नील फिरोज़ा',
    color: '#0c8f8a',
    accent: '#ffd166',
    stripe: '#e8fffd',
    pattern: 'diamonds',
    price: 90,
    agility: 1.12,
    sharpness: 1.12,
    stability: 1.08,
  },
  {
    id: 3,
    name: 'Saffron Blaze',
    nameHi: 'केसरिया आग',
    color: '#ff6b1a',
    accent: '#231942',
    stripe: '#ffe66d',
    pattern: 'stripes',
    price: 130,
    agility: 1.16,
    sharpness: 1.18,
    stability: 1.06,
  },
  {
    id: 4,
    name: 'Night Kite',
    nameHi: 'रात की पतंग',
    color: '#4c3599',
    accent: '#ff4d94',
    stripe: '#ffd166',
    pattern: 'star',
    price: 180,
    agility: 1.2,
    sharpness: 1.22,
    stability: 1.14,
  },
  {
    id: 5,
    name: 'Peacock Royal',
    nameHi: 'मोर शाही',
    color: '#0e6ba8',
    accent: '#2ec4b6',
    stripe: '#ffc21a',
    pattern: 'peacock',
    price: 260,
    agility: 1.24,
    sharpness: 1.28,
    stability: 1.2,
  },
];

export const RIVAL_STYLES = [
  { color: '#e6217a', accent: '#fff3d6', stripe: '#ffc21a', pattern: 'chevron' },
  { color: '#ff5d1f', accent: '#ffe66d', stripe: '#1a1730', pattern: 'sunburst' },
  { color: '#00a896', accent: '#f0f3bd', stripe: '#028090', pattern: 'diamonds' },
  { color: '#3a50e0', accent: '#ffd166', stripe: '#fff', pattern: 'star' },
  { color: '#d90429', accent: '#edf2f4', stripe: '#ffb703', pattern: 'stripes' },
  { color: '#7b2cbf', accent: '#ff9e00', stripe: '#f8edeb', pattern: 'peacock' },
  { color: '#2b9348', accent: '#ffff3f', stripe: '#fff', pattern: 'chevron' },
  { color: '#ffbe0b', accent: '#fb5607', stripe: '#3a0ca3', pattern: 'diamonds' },
];

export function drawPatangArt(ctx, w, h, style) {
  const { color, accent, stripe, pattern } = style;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  // Patang diamond silhouette
  const cx = w / 2;
  const topY = h * 0.06;
  const midY = h * 0.44;
  const botY = h * 0.86;
  const halfW = w * 0.42;

  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + halfW, midY);
  ctx.lineTo(cx, botY);
  ctx.lineTo(cx - halfW, midY);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();

  ctx.save();
  ctx.clip();

  // Traditional painted motifs
  if (pattern === 'sunburst') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, midY, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.arc(cx, midY, w * 0.13, 0, Math.PI * 2);
    ctx.fill();
    // Side triangles
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx - halfW, midY);
    ctx.lineTo(cx - halfW * 0.4, midY - h * 0.18);
    ctx.lineTo(cx - halfW * 0.4, midY + h * 0.18);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + halfW, midY);
    ctx.lineTo(cx + halfW * 0.4, midY - h * 0.18);
    ctx.lineTo(cx + halfW * 0.4, midY + h * 0.18);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'chevron') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, topY + h * 0.14);
    ctx.lineTo(cx + halfW, midY);
    ctx.lineTo(cx + halfW * 0.55, midY + h * 0.12);
    ctx.lineTo(cx, topY + h * 0.3);
    ctx.lineTo(cx - halfW * 0.55, midY + h * 0.12);
    ctx.lineTo(cx - halfW, midY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(cx, midY + h * 0.08);
    ctx.lineTo(cx + halfW * 0.65, midY + h * 0.18);
    ctx.lineTo(cx, botY - h * 0.14);
    ctx.lineTo(cx - halfW * 0.65, midY + h * 0.18);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'diamonds') {
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.moveTo(cx, topY + h * 0.18);
    ctx.lineTo(cx + halfW * 0.52, midY);
    ctx.lineTo(cx, botY - h * 0.18);
    ctx.lineTo(cx - halfW * 0.52, midY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, midY - h * 0.14);
    ctx.lineTo(cx + halfW * 0.28, midY);
    ctx.lineTo(cx, midY + h * 0.14);
    ctx.lineTo(cx - halfW * 0.28, midY);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'stripes') {
    ctx.fillStyle = stripe;
    for (let i = 0; i < 4; i++) {
      const y = topY + h * (0.14 + i * 0.18);
      ctx.fillRect(0, y, w, h * 0.07);
    }
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, midY - h * 0.18);
    ctx.lineTo(cx + halfW * 0.36, midY);
    ctx.lineTo(cx, midY + h * 0.18);
    ctx.lineTo(cx - halfW * 0.36, midY);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'star') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, midY - h * 0.22);
    ctx.lineTo(cx + halfW * 0.72, midY);
    ctx.lineTo(cx, botY - h * 0.1);
    ctx.lineTo(cx - halfW * 0.72, midY);
    ctx.closePath();
    ctx.fill();
    // 4-point star center
    ctx.fillStyle = stripe;
    ctx.beginPath();
    const rOuter = w * 0.22;
    const rInner = w * 0.08;
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? rOuter : rInner;
      const a = (i * Math.PI) / 4 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = midY + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'peacock') {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, midY + h * 0.03, w * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stripe;
    ctx.beginPath();
    ctx.arc(cx, midY + h * 0.03, w * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14213d';
    ctx.beginPath();
    ctx.arc(cx, midY + h * 0.03, w * 0.09, 0, Math.PI * 2);
    ctx.fill();
    // Corner dots
    ctx.fillStyle = stripe;
    for (const dx of [-0.52, 0.52]) {
      ctx.beginPath();
      ctx.arc(cx + halfW * dx, midY, w * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Slight upper sheen highlight
  const sheen = ctx.createLinearGradient(0, topY, w, botY);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();

  // Bamboo spine (thadda) & curved bow (kaanp)
  ctx.strokeStyle = 'rgba(72, 42, 18, 0.78)';
  ctx.lineWidth = Math.max(2, w * 0.025);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, topY + 2);
  ctx.lineTo(cx, botY - 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - halfW + 2, midY);
  ctx.quadraticCurveTo(cx, topY + h * 0.16, cx + halfW - 2, midY);
  ctx.stroke();

  // Crisp paper border
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = Math.max(1.5, w * 0.02);
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + halfW, midY);
  ctx.lineTo(cx, botY);
  ctx.lineTo(cx - halfW, midY);
  ctx.closePath();
  ctx.stroke();

  // Triangular tail (pooch)
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(cx, botY - 1);
  ctx.lineTo(cx - w * 0.13, h * 0.98);
  ctx.lineTo(cx + w * 0.13, h * 0.98);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1, w * 0.015);
  ctx.stroke();

  ctx.restore();
}

export default KITES;
