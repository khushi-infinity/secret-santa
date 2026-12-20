import type { CSSProperties } from 'react';

interface Flake {
  left: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  drift: string;
}

const FLAKES: Flake[] = [
  { left: '4%', size: 4, opacity: 0.45, duration: '15s', delay: '-2s', drift: '18px' },
  { left: '11%', size: 6, opacity: 0.35, duration: '19s', delay: '-8s', drift: '-22px' },
  { left: '19%', size: 3, opacity: 0.5, duration: '13s', delay: '-4s', drift: '14px' },
  { left: '27%', size: 5, opacity: 0.32, duration: '21s', delay: '-11s', drift: '-16px' },
  { left: '35%', size: 4, opacity: 0.4, duration: '16s', delay: '-1s', drift: '20px' },
  { left: '44%', size: 3, opacity: 0.45, duration: '14s', delay: '-6s', drift: '-18px' },
  { left: '53%', size: 5, opacity: 0.3, duration: '20s', delay: '-9s', drift: '24px' },
  { left: '61%', size: 4, opacity: 0.42, duration: '17s', delay: '-3s', drift: '-20px' },
  { left: '69%', size: 6, opacity: 0.28, duration: '23s', delay: '-14s', drift: '16px' },
  { left: '77%', size: 3, opacity: 0.48, duration: '14s', delay: '-5s', drift: '-14px' },
  { left: '84%', size: 5, opacity: 0.36, duration: '18s', delay: '-10s', drift: '22px' },
  { left: '92%', size: 4, opacity: 0.4, duration: '16s', delay: '-7s', drift: '-18px' },
  { left: '48%', size: 3, opacity: 0.38, duration: '15s', delay: '-12s', drift: '15px' },
  { left: '23%', size: 4, opacity: 0.3, duration: '19s', delay: '-15s', drift: '-16px' },
  { left: '73%', size: 3, opacity: 0.4, duration: '13s', delay: '-1s', drift: '12px' },
];

export function SnowfallOverlay({ variant = 'light' }: { variant?: 'dark' | 'light' }) {
  const color = variant === 'dark' ? 'bg-[#FAF5EB]' : 'bg-[#D6C8B0]';
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-10"
    >
      {FLAKES.map((flake, i) => {
        const style = {
          left: flake.left,
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          opacity: flake.opacity,
          '--duration': flake.duration,
          '--delay': flake.delay,
          '--drift': flake.drift,
        } as CSSProperties;
        return (
          <span
            key={i}
            className={`animate-snowfall absolute -top-4 rounded-full ${color}`}
            style={style}
          />
        );
      })}
    </div>
  );
}
