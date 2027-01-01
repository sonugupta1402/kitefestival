import { useEffect, useRef } from 'react';
import { drawPatangArt } from '../game/kites.js';

export default function PatangCanvas({ kite, size = 78 }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPatangArt(ctx, size, size, kite);
  }, [kite, size]);

  return (
    <canvas
      ref={ref}
      className="patang-preview"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
