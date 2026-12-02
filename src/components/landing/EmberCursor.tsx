import { useEffect, useRef } from 'react';

/**
 * Mouse follower for the landing page: a soft glow that trails the cursor
 * and sheds small embers as it moves. Off for touch screens and reduced motion.
 */
export const EmberCursor = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canvas || !finePointer || calm) return;

    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mouse = { x: -100, y: -100 };
    const glow = { x: -100, y: -100 };
    let embers: { x: number; y: number; vx: number; vy: number; life: number; size: number }[] = [];
    let frame = 0;

    const resize = () => {
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMove = (e: MouseEvent) => {
      const dx = e.clientX - mouse.x;
      const dy = e.clientY - mouse.y;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      // More movement, more embers (capped so it stays subtle).
      const count = Math.min(3, Math.floor(Math.hypot(dx, dy) / 12));
      for (let i = 0; i < count; i++) {
        embers.push({
          x: mouse.x,
          y: mouse.y,
          vx: (Math.random() - 0.5) * 1.2,
          vy: -Math.random() * 1.4 - 0.3, // embers drift upward
          life: 1,
          size: Math.random() * 2 + 1.5,
        });
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);

      // The glow eases toward the cursor instead of snapping to it.
      glow.x += (mouse.x - glow.x) * 0.15;
      glow.y += (mouse.y - glow.y) * 0.15;
      const halo = ctx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, 28);
      halo.addColorStop(0, 'rgba(255, 170, 60, 0.35)');
      halo.addColorStop(1, 'rgba(255, 106, 31, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(glow.x, glow.y, 28, 0, Math.PI * 2);
      ctx.fill();

      embers = embers.filter((p) => p.life > 0).slice(-80);
      for (const p of embers) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.015;
        p.life -= 0.022;
        if (p.life <= 0) continue;
        ctx.fillStyle = `rgba(255, ${Math.round(120 + 90 * p.life)}, 40, ${p.life})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };

    resize();
    addEventListener('resize', resize);
    addEventListener('mousemove', onMove);
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
      removeEventListener('mousemove', onMove);
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-50 h-full w-full" aria-hidden="true" />;
};
