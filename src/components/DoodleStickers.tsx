import type { CSSProperties } from 'react';

export const STICKER_IMAGES = {
  santa: '/src/assets/images/doodle_santa_1797783219262.jpg',
  tree: '/src/assets/images/doodle_tree_1797783219406.jpg',
  gift: '/src/assets/images/doodle_gift_1797783219778.jpg',
  snowman: '/src/assets/images/doodle_snowman_1797783224580.jpg',
  reindeer: '/src/assets/images/doodle_reindeer_1797783220146.jpg',
};

interface StickerCardProps {
  src: string;
  alt: string;
  className?: string;
  rotate?: string;
  tapeColor?: 'red' | 'green' | 'gold';
  floatDelay?: string;
  floatDuration?: string;
}

const TAPE_STYLES = {
  red: 'bg-[#E9989E]/70',
  green: 'bg-[#8FB8A2]/70',
  gold: 'bg-[#EDD088]/75',
};

export function StickerCard({
  src,
  alt,
  className = '',
  rotate = '-4deg',
  tapeColor = 'gold',
  floatDelay = '0s',
  floatDuration = '6s',
}: StickerCardProps) {
  const style = {
    '--r': rotate,
    '--delay': floatDelay,
    '--dur': floatDuration,
    transform: `rotate(${rotate})`,
  } as CSSProperties;

  return (
    <div
      className={`sticker-card animate-sticker-float select-none p-1.5 sm:p-2 hover:scale-105 ${className}`}
      style={style}
    >
      {/* Cute washi tape strip at top */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -top-2.5 left-1/2 h-4 w-12 -translate-x-1/2 -rotate-2 rounded-[2px] ${TAPE_STYLES[tapeColor]}`}
      />
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        className="h-full w-full rounded-[16px] object-contain"
      />
    </div>
  );
}

/* Hand-drawn SVG doodle accents */
export function StarDoodle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <path
        d="M18 3l3.6 9.8L32 16l-8.2 6.2L26.4 33 18 26.8 9.6 33l2.6-10.8L4 16l10.4-3.2L18 3z"
        fill="#F2C85B"
        stroke="#1C2E26"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CandyCaneDoodle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 52" fill="none" className={className} aria-hidden="true">
      <path
        d="M27 16c0-6-4.5-10-10-10S7 10 7 16v3"
        stroke="#1C2E26"
        strokeWidth="9.5"
        strokeLinecap="round"
      />
      <path
        d="M27 16v28"
        stroke="#1C2E26"
        strokeWidth="9.5"
        strokeLinecap="round"
      />
      <path
        d="M27 44V16c0-6-4.5-10-10-10S7 10 7 16v3"
        stroke="#FFFDF6"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M24 22l6 3M24 30l6 3M24 38l6 3M11 7l3 5M19 6l2 5M6 15l5 2"
        stroke="#C42430"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HollyDoodle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 30" fill="none" className={className} aria-hidden="true">
      <path
        d="M22 15C16 6 8 7 3 14c5 3 8 8 19 4z"
        fill="#2C6E4F"
        stroke="#1C2E26"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M26 15C32 6 40 7 45 14c-5 3-8 8-19 4z"
        fill="#39825E"
        stroke="#1C2E26"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="14" r="3.6" fill="#C42430" stroke="#1C2E26" strokeWidth="1.8" />
      <circle cx="20.5" cy="19" r="3.2" fill="#D9323E" stroke="#1C2E26" strokeWidth="1.8" />
      <circle cx="27.5" cy="19" r="3.2" fill="#C42430" stroke="#1C2E26" strokeWidth="1.8" />
    </svg>
  );
}

export function SparkleDoodle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path
        d="M14 2v24M2 14h24M6.5 6.5l15 15M21.5 6.5l-15 15"
        stroke="#D9A434"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function OrnamentDoodle({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 46" fill="none" className={className} aria-hidden="true">
      <path d="M18 1v8" stroke="#1C2E26" strokeWidth="2" strokeLinecap="round" />
      <rect x="13" y="8" width="10" height="5" rx="1.5" fill="#D9A434" stroke="#1C2E26" strokeWidth="1.8" />
      <circle cx="18" cy="27" r="14" fill="#C42430" stroke="#1C2E26" strokeWidth="2.2" />
      <path d="M6 25c5 4 19 4 24 0M7 31c5 3 17 3 22 0" stroke="#F2C85B" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="12" cy="20" r="2.2" fill="#FAF5EB" opacity="0.7" />
    </svg>
  );
}

/**
 * Full-page ambient layer placing the 5 generated Christmas doodle stickers
 * and hand-drawn SVG doodles around the viewport margins so the whole site
 * feels like a cozy sticker notebook without blocking the centered UI.
 */
export function ChristmasStickerBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {/* Top-Left: Christmas Tree Sticker */}
      <StickerCard
        src={STICKER_IMAGES.tree}
        alt=""
        rotate="-7deg"
        tapeColor="gold"
        floatDuration="6.5s"
        className="pointer-events-auto absolute -left-3 top-4 w-24 sm:left-8 sm:top-8 sm:w-32 lg:left-14 lg:top-10 lg:w-44"
      />

      {/* Top-Right: Winking Santa Sticker */}
      <StickerCard
        src={STICKER_IMAGES.santa}
        alt=""
        rotate="6deg"
        tapeColor="green"
        floatDelay="-1.5s"
        floatDuration="5.8s"
        className="pointer-events-auto absolute -right-3 top-4 w-24 sm:right-8 sm:top-8 sm:w-32 lg:right-14 lg:top-10 lg:w-44"
      />

      {/* Bottom-Left: Snowman Sticker */}
      <StickerCard
        src={STICKER_IMAGES.snowman}
        alt=""
        rotate="5deg"
        tapeColor="red"
        floatDelay="-2.4s"
        floatDuration="6.2s"
        className="pointer-events-auto absolute -left-2 bottom-4 w-24 sm:left-10 sm:bottom-8 sm:w-32 lg:left-16 lg:bottom-10 lg:w-40"
      />

      {/* Bottom-Right: Reindeer Sticker */}
      <StickerCard
        src={STICKER_IMAGES.reindeer}
        alt=""
        rotate="-6deg"
        tapeColor="gold"
        floatDelay="-0.8s"
        floatDuration="5.4s"
        className="pointer-events-auto absolute -right-2 bottom-4 w-24 sm:right-10 sm:bottom-8 sm:w-32 lg:right-16 lg:bottom-10 lg:w-40"
      />

      {/* Mid-Left (Desktop): Wrapped Gift Sticker */}
      <StickerCard
        src={STICKER_IMAGES.gift}
        alt=""
        rotate="-9deg"
        tapeColor="green"
        floatDelay="-3.1s"
        floatDuration="6.8s"
        className="pointer-events-auto hidden lg:block absolute left-48 top-[38%] w-32 xl:left-60 xl:w-36"
      />

      {/* Mid-Right (Desktop): Candy Cane & SVG Doodles */}
      <CandyCaneDoodle className="hidden lg:block absolute right-52 top-[39%] w-12 rotate-12 xl:right-64 xl:w-14 opacity-95" />
      <OrnamentDoodle className="hidden md:block absolute left-[24%] top-8 w-9 -rotate-6 opacity-90" />
      <StarDoodle className="hidden md:block absolute right-[25%] top-12 w-8 rotate-12" />
      <SparkleDoodle className="absolute left-[23%] bottom-20 w-6 opacity-80" />
      <StarDoodle className="hidden sm:block absolute right-[24%] bottom-20 w-7 -rotate-12" />
      <SparkleDoodle className="hidden lg:block absolute right-40 top-[29%] w-5 opacity-75" />
      <HollyDoodle className="hidden lg:block absolute left-[27%] bottom-14 w-14 rotate-6" />
    </div>
  );
}
