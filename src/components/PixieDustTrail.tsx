import { memo, useEffect, useRef } from 'react';

interface ParticleSlot {
  active: boolean;
  bornAt: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
}

const PIXIE_COLORS = ['#F4D89A', '#80C9D4', '#A9A3D8'] as const;
const POOL_SIZE = 35;
const LIFETIME_MS = 600;
const SPAWN_INTERVAL_MS = 26;

/**
 * Pooled DOM-ref pixie-dust cursor trail driven purely via requestAnimationFrame.
 * Avoids React state updates on mousemove and idles rAF when all particles fade out.
 */
export const PixieDustTrail = memo(function PixieDustTrail() {
  const spanRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const poolRef = useRef<ParticleSlot[]>(
    Array.from({ length: POOL_SIZE }, (_, idx) => ({
      active: false,
      bornAt: 0,
      x: 0,
      y: 0,
      dx: 0,
      dy: 0,
      size: idx % 3 === 0 ? 7 : 5,
      color: PIXIE_COLORS[idx % PIXIE_COLORS.length],
    }))
  );
  const cursorRef = useRef(0);
  const lastSpawnRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    const tick = (now: number) => {
      let anyActive = false;
      const pool = poolRef.current;

      for (let i = 0; i < POOL_SIZE; i++) {
        const slot = pool[i];
        const el = spanRefs.current[i];
        if (!slot.active || !el) continue;

        const progress = (now - slot.bornAt) / LIFETIME_MS;
        if (progress >= 1) {
          slot.active = false;
          el.style.opacity = '0';
          continue;
        }

        anyActive = true;
        const tx = slot.x + slot.dx * progress;
        const ty = slot.y + slot.dy * progress;
        const scale = 1 - progress * 0.55;
        el.style.opacity = String((1 - progress).toFixed(3));
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale.toFixed(3)})`;
      }

      if (anyActive) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      } else {
        rafIdRef.current = null;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      const now = performance.now();
      if (now - lastSpawnRef.current < SPAWN_INTERVAL_MS) return;
      lastSpawnRef.current = now;

      const idx = cursorRef.current;
      cursorRef.current = (idx + 1) % POOL_SIZE;

      const slot = poolRef.current[idx];
      slot.active = true;
      slot.bornAt = now;
      slot.x = e.clientX + (Math.random() - 0.5) * 8;
      slot.y = e.clientY + (Math.random() - 0.5) * 8;
      slot.dx = (Math.random() - 0.5) * 14;
      slot.dy = -8 - Math.random() * 10;

      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {Array.from({ length: POOL_SIZE }, (_, idx) => {
        const color = PIXIE_COLORS[idx % PIXIE_COLORS.length];
        const size = idx % 3 === 0 ? 7 : 5;
        return (
          <span
            key={idx}
            ref={(node) => {
              spanRefs.current[idx] = node;
            }}
            style={{
              left: 0,
              top: 0,
              width: `${size}px`,
              height: `${size}px`,
              backgroundColor: color,
              boxShadow: `0 0 8px ${color}`,
              opacity: 0,
              willChange: 'transform, opacity',
            }}
            className="pointer-events-none absolute rounded-full"
          />
        );
      })}
    </div>
  );
});
