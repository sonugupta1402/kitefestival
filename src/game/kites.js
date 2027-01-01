const KITES = [
  {
    id: 0,
    name: 'Sun Bird',
    nameHi: 'सूरज पंछी',
    color: '#ffd22b',
    accent: '#d92828',
    stripe: '#fff8de',
    pattern: 'sunbird',
    price: 0,
    agility: 1.0,
    sharpness: 1.0,
    stability: 1.0,
  },
  {
    id: 1,
    name: 'Purple Eye',
    nameHi: 'बैंगनी आँख',
    color: '#ffd53d',
    accent: '#7a2fa8',
    stripe: '#ff7b29',
    pattern: 'bullseye',
    price: 40,
    agility: 1.08,
    sharpness: 1.06,
    stability: 1.04,
  },
  {
    id: 2,
    name: 'Moon Blue',
    nameHi: 'चाँद नीला',
    color: '#2c68c9',
    accent: '#ffffff',
    stripe: '#a8d0ff',
    pattern: 'crescent',
    price: 90,
    agility: 1.12,
    sharpness: 1.12,
    stability: 1.08,
  },
  {
    id: 3,
    name: 'Orange Ring',
    nameHi: 'नारंगी चक्कर',
    color: '#f78520',
    accent: '#2864b8',
    stripe: '#ffe07a',
    pattern: 'bullseye',
    price: 130,
    agility: 1.16,
    sharpness: 1.18,
    stability: 1.08,
  },
  {
    id: 4,
    name: 'Pink Flame',
    nameHi: 'गुलाबी ज्वाला',
    color: '#ff6ba3',
    accent: '#ffe047',
    stripe: '#fff0f6',
    pattern: 'glasses',
    price: 180,
    agility: 1.2,
    sharpness: 1.22,
    stability: 1.14,
  },
  {
    id: 5,
    name: 'Sky Teal',
    nameHi: 'नील फिरोज़ा',
    color: '#34b8b4',
    accent: '#fff9eb',
    stripe: '#1d4f5f',
    pattern: 'tealdiamond',
    price: 250,
    agility: 1.25,
    sharpness: 1.28,
    stability: 1.2,
  },
];

export const RIVAL_STYLES = [
  { color: '#ffd53d', accent: '#7a2fa8', stripe: '#ff7b29', pattern: 'bullseye' },
  { color: '#2c68c9', accent: '#ffffff', stripe: '#a8d0ff', pattern: 'crescent' },
  { color: '#f78520', accent: '#2864b8', stripe: '#ffe07a', pattern: 'bullseye' },
  { color: '#ffe34d', accent: '#e63b8c', stripe: '#522546', pattern: 'glasses' },
  { color: '#39b8b4', accent: '#fffdf7', stripe: '#1a4f59', pattern: 'tealdiamond' },
  { color: '#ffffff', accent: '#df2f49', stripe: '#ff7f96', pattern: 'stripes' },
  { color: '#34994f', accent: '#ffffff', stripe: '#b9f2c2', pattern: 'crescent' },
  { color: '#61c2be', accent: '#f7fbfb', stripe: '#226973', pattern: 'crescent' },
];

export function drawPatangArt(ctx, w, h, style) {
  const { color, accent, stripe, pattern } = style;
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  const cx = w / 2;
  const topY = h * 0.05;
  const midY = h * 0.44;
  const botY = h * 0.85;
  const halfW = w * 0.43;

  // Diamond patang silhouette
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

  if (pattern === 'sunbird') {
    // Classic golden yellow patang with sweeping red wing/corner panel and crisp arc
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx + halfW * 0.05, topY);
    ctx.lineTo(cx + halfW, midY);
    ctx.lineTo(cx + halfW * 0.15, botY);
    ctx.lineTo(cx - halfW * 0.12, midY + h * 0.08);
    ctx.closePath();
    ctx.fill();

    // Inner bright circle & white highlight
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + w * 0.08, midY + h * 0.02, w * 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = stripe;
    ctx.lineWidth = Math.max(2, w * 0.032);
    ctx.beginPath();
    ctx.arc(cx + w * 0.08, midY + h * 0.02, w * 0.1, Math.PI * 0.15, Math.PI * 1.45);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx - w * 0.11, midY - h * 0.02, w * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (pattern === 'bullseye') {
    // Bold purple/orange concentric bullseye with side diamonds
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, midY, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, midY, w * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx, midY, w * 0.065, 0, Math.PI * 2);
    ctx.fill();
    // Side wedges
    ctx.fillStyle = accent;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * halfW, midY);
      ctx.lineTo(cx + dir * halfW * 0.62, midY - h * 0.16);
      ctx.lineTo(cx + dir * halfW * 0.62, midY + h * 0.16);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'crescent') {
    // Crisp white crescent moon & star on vivid blue/teal/green kite
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(cx - w * 0.02, midY + h * 0.01, w * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx + w * 0.06, midY - h * 0.02, w * 0.17, 0, Math.PI * 2);
    ctx.fill();
    // Small star
    ctx.fillStyle = accent;
    ctx.beginPath();
    const sx = cx + w * 0.14;
    const sy = midY - h * 0.05;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? w * 0.065 : w * 0.026;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'glasses') {
    // Playful twin-circle owl / sunglasses motif on pink/yellow patang
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, midY + h * 0.04);
    ctx.lineTo(cx + halfW, midY + h * 0.04);
    ctx.lineTo(cx, botY);
    ctx.lineTo(cx - halfW, midY + h * 0.04);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = stripe;
    ctx.lineWidth = Math.max(2.5, w * 0.036);
    for (const dx of [-0.13, 0.13]) {
      ctx.beginPath();
      ctx.arc(cx + w * dx, midY - h * 0.02, w * 0.095, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.035, midY - h * 0.02);
    ctx.lineTo(cx + w * 0.035, midY - h * 0.02);
    ctx.stroke();
  } else if (pattern === 'tealdiamond') {
    // Cream center eye diamond with dark crisp outline inside teal frame
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx, topY + h * 0.14);
    ctx.lineTo(cx + halfW * 0.72, midY);
    ctx.lineTo(cx, botY - h * 0.14);
    ctx.lineTo(cx - halfW * 0.72, midY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = stripe;
    ctx.lineWidth = Math.max(2, w * 0.032);
    ctx.beginPath();
    ctx.arc(cx, midY, w * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, midY, w * 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Diagonal crisp candy stripes
    ctx.strokeStyle = accent;
    ctx.lineWidth = w * 0.075;
    for (let i = -3; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * h * 0.16);
      ctx.lineTo(w, i * h * 0.16 - h * 0.25);
      ctx.stroke();
    }
  }

  // Subtle paper light gradient
  const sheen = ctx.createLinearGradient(0, topY, w, botY);
  sheen.addColorStop(0, 'rgba(255,255,255,0.2)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();

  // Bamboo spine (thadda) & curved bow (kaanp)
  ctx.strokeStyle = 'rgba(72, 46, 22, 0.7)';
  ctx.lineWidth = Math.max(1.8, w * 0.022);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, topY + 2);
  ctx.lineTo(cx, botY - 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - halfW + 2, midY);
  ctx.quadraticCurveTo(cx, topY + h * 0.16, cx + halfW - 2, midY);
  ctx.stroke();

  // Crisp bright white paper edge
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(2, w * 0.026);
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + halfW, midY);
  ctx.lineTo(cx, botY);
  ctx.lineTo(cx - halfW, midY);
  ctx.closePath();
  ctx.stroke();

  // Classic triangular white/accent tail (pooch)
  ctx.fillStyle = pattern === 'sunbird' ? color : pattern === 'crescent' || pattern === 'tealdiamond' ? accent : color;
  ctx.beginPath();
  ctx.moveTo(cx, botY - 1);
  ctx.lineTo(cx - w * 0.14, h * 0.98);
  ctx.lineTo(cx + w * 0.14, h * 0.98);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(1.5, w * 0.02);
  ctx.stroke();

  ctx.restore();
}

export default KITES;
