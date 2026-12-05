import { useEffect, useRef, useState } from 'react';

interface PixieParticle {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  dx: number;
}

const PIXIE_COLORS = ['#F4D89A', '#80C9D4', '#A9A3D8'] as const;
const MAX_ACTIVE_PARTICLES = 35;

export function PixieDustTrail() {
  const [particles, setParticles] = useState<PixieParticle[]>([]);
  const lastSpawnRef = useRef(0);
  const nextIdRef = useRef(1);

  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      const now = performance.now();
      if (now - lastSpawnRef.current < 26) return;
      lastSpawnRef.current = now;

      const id = nextIdRef.current++;
      const particle: PixieParticle = {
        id,
        x: e.clientX + (Math.random() - 0.5) * 8,
        y: e.clientY + (Math.random() - 0.5) * 8,
        color: PIXIE_COLORS[id % PIXIE_COLORS.length],
        size: id % 3 === 0 ? 7 : 5,
        dx: (Math.random() - 0.5) * 10,
      };

      setParticles((prev) => [...prev.slice(-(MAX_ACTIVE_PARTICLES - 1)), particle]);

      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== id));
      }, 610);
    }

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          style={{
            left: `${p.x + p.dx}px`,
            top: `${p.y}px`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            boxShadow: `0 0 8px ${p.color}`,
          }}
          className="animate-pixie absolute rounded-full"
        />
      ))}
    </div>
  );
}
