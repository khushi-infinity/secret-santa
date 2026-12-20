import { useEffect, useState } from 'react';
import { playShuffleTick } from '../utils/festiveAudio';
import { SparkleDoodle, STICKER_IMAGES } from './DoodleStickers';

interface ShuffleRevealOverlayProps {
  names: string[];
  durationMs: number;
  soundEnabled: boolean;
}

export function ShuffleRevealOverlay({
  names,
  durationMs,
  soundEnabled,
}: ShuffleRevealOverlayProps) {
  const pool = names.length > 0 ? names : ['Secret Santa'];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const start = Date.now();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    function tick() {
      if (cancelled) return;
      const elapsed = Date.now() - start;
      const ratio = Math.min(1, elapsed / durationMs);
      setActiveIndex((prev) => (pool.length <= 1 ? 0 : (prev + 1) % pool.length));
      if (soundEnabled) {
        playShuffleTick(0.9 + ratio * 0.45);
      }
      if (ratio < 1) {
        const delay = 75 + ratio * ratio * 220;
        timeoutId = setTimeout(tick, delay);
      }
    }

    tick();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [durationMs, pool.length, soundEnabled]);

  const displayedName = pool[activeIndex] ?? 'Drawing…';

  return (
    <div
      role="status"
      aria-live="polite"
      className="paper-bg fixed inset-0 z-50 flex items-center justify-center px-6"
    >
      <div className="w-full max-w-sm rounded-3xl border-2 border-[#1C2E26] bg-white p-8 text-center shadow-[0_16px_38px_-12px_rgba(28,46,38,0.25)]">
        <div className="relative mx-auto w-28">
          <img
            src={STICKER_IMAGES.gift}
            alt=""
            referrerPolicy="no-referrer"
            className="animate-gift-bounce mx-auto h-28 w-28 object-contain"
          />
          <SparkleDoodle className="absolute -right-2 -top-1 h-6 w-6" />
          <SparkleDoodle className="absolute -left-2 bottom-1 h-5 w-5" />
        </div>

        <p className="font-hand mt-3 text-2xl font-semibold text-[#C42430]">
          shuffling the names…
        </p>

        <div className="mt-3 flex h-20 items-center justify-center rounded-2xl border-2 border-dashed border-[#D9A434] bg-[#FFFBF2] px-4">
          <span
            key={activeIndex}
            className="font-display text-4xl font-bold text-[#1C2E26]"
          >
            {displayedName}
          </span>
        </div>
      </div>
    </div>
  );
}
