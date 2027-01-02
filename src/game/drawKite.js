// Paints the paper kite patterns on a 2D canvas. Used for the shop and for the 3D kites' paper.
const INK = '#1a1730',
  TAU = Math.PI * 2;

export function drawKite(c, x, y, r, a, pat, c1, c2, al = 1, spar = INK) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.globalAlpha = al;
  c.fillStyle = c2;
  c.beginPath();
  c.moveTo(0, r * 0.8);
  c.lineTo(-r * 0.3, r * 1.32);
  c.lineTo(r * 0.3, r * 1.32);
  c.fill();
  c.beginPath();
  c.moveTo(0, -r * 1.05);
  c.lineTo(r * 1.12, -r * 0.02);
  c.lineTo(0, r);
  c.lineTo(-r * 1.12, -r * 0.02);
  c.closePath();
  c.fillStyle = c1;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = c2;
  if (pat === 0) {
    c.fillRect(0, -r * 1.1, r * 1.2, r * 2.2);
    c.fillStyle = c1;
    c.beginPath();
    c.arc(0, -r * 0.02, r * 0.34, -TAU / 4, TAU / 4);
    c.fill();
    c.fillStyle = c2;
    c.beginPath();
    c.arc(0, -r * 0.02, r * 0.34, TAU / 4, TAU * 0.75);
    c.fill();
  } else if (pat === 1) {
    c.beginPath();
    c.arc(0, -r * 0.05, r * 0.5, 0, TAU);
    c.fill();
    c.fillStyle = c1;
    c.beginPath();
    c.arc(r * 0.16, -r * 0.18, r * 0.42, 0, TAU);
    c.fill();
    c.fillStyle = c2;
    c.beginPath();
    c.arc(r * 0.2, -r * 0.22, r * 0.13, 0, TAU);
    c.fill();
  } else if (pat === 2) {
    for (let i = -2; i < 3; i++) c.fillRect(-r * 1.2, i * r * 0.42 - r * 0.1, r * 2.4, r * 0.2);
  } else if (pat === 3) {
    c.beginPath();
    c.moveTo(-r * 1.2, r * 0.0);
    c.lineTo(0, r * 0.42);
    c.lineTo(r * 1.2, 0);
    c.lineTo(r, r);
    c.lineTo(-r, r);
    c.fill();
    c.beginPath();
    c.arc(-r * 0.36, -r * 0.16, r * 0.17, 0, TAU);
    c.arc(r * 0.36, -r * 0.16, r * 0.17, 0, TAU);
    c.fill();
  } else if (pat === 4) {
    for (const q of [0.8, 0.42]) {
      c.fillStyle = q > 0.5 ? c2 : c1;
      c.beginPath();
      c.arc(0, -r * 0.02, r * q, 0, TAU);
      c.fill();
    }
    c.fillStyle = c2;
    c.beginPath();
    c.arc(0, 0, r * 0.18, 0, TAU);
    c.fill();
  } else if (pat === 6) {
    c.fillStyle = c2;
    c.beginPath();
    c.moveTo(-r * 0.95, r * 0.18);
    c.quadraticCurveTo(-r * 0.45, -r * 0.55, 0, r * 0.05);
    c.quadraticCurveTo(r * 0.45, -r * 0.55, r * 0.95, r * 0.18);
    c.quadraticCurveTo(r * 0.72, r * 0.72, 0, r * 0.62);
    c.quadraticCurveTo(-r * 0.72, r * 0.72, -r * 0.95, r * 0.18);
    c.fill();
    c.fillStyle = '#ffc21a';
    for (const dx of [-0.58, 0, 0.58]) {
      c.beginPath();
      c.arc(r * dx, r * 0.18, r * 0.13, 0, TAU);
      c.fill();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(r * dx, r * 0.18, r * 0.055, 0, TAU);
      c.fill();
      c.fillStyle = '#ffc21a';
    }
  } else if (pat === 7) {
    const bands = [
      [-r * 1.2, r * 0.55, '#ff9933'],
      [-r * 1.2, r * 0.18, '#fff6e0'],
      [-r * 1.2, -r * 0.19, '#138808'],
    ];
    for (const [left, top, color] of bands) {
      c.fillStyle = color;
      c.fillRect(left, top, r * 2.4, r * 0.37);
    }
    c.fillStyle = '#1f5fd6';
    c.beginPath();
    c.arc(0, r * 0.18, r * 0.16, 0, TAU);
    c.fill();
  } else if (pat === 8) {
    c.fillStyle = c2;
    c.beginPath();
    c.arc(0, r * 0.02, r * 0.7, 0, TAU);
    c.fill();
    c.fillStyle = c1;
    c.beginPath();
    c.arc(0, r * 0.02, r * 0.48, 0, TAU);
    c.fill();
    c.fillStyle = '#ffc21a';
    c.beginPath();
    c.arc(0, r * 0.02, r * 0.26, 0, TAU);
    c.fill();
    c.fillStyle = '#fff6e0';
    c.beginPath();
    c.arc(0, r * 0.02, r * 0.1, 0, TAU);
    c.fill();
  } else {
    c.fillRect(-r * 1.2, -r * 0.05, r * 2.4, r * 1.2);
    c.beginPath();
    c.moveTo(-r * 0.5, 0);
    c.lineTo(-r * 0.5, -r * 0.5);
    c.lineTo(-r * 0.22, -r * 0.2);
    c.lineTo(0, -r * 0.7);
    c.lineTo(r * 0.22, -r * 0.2);
    c.lineTo(r * 0.5, -r * 0.5);
    c.lineTo(r * 0.5, 0);
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,.16)';
  c.fillRect(-r * 1.2, -r * 1.1, r * 1.2, r * 2.2);
  c.restore();
  c.strokeStyle = spar;
  c.lineJoin = 'round';
  c.lineWidth = Math.max(1.6, r * 0.075);
  c.stroke();
  c.lineWidth = Math.max(1, r * 0.05);
  c.beginPath();
  c.moveTo(0, -r);
  c.lineTo(0, r);
  c.moveTo(-r * 1.1, 0);
  c.quadraticCurveTo(0, -r * 0.85, r * 1.1, 0);
  c.stroke();
  c.restore();
}
