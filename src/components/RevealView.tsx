import { useEffect, useState, type CSSProperties } from 'react';
import { Eye, EyeOff, LogOut, RotateCcw, Shuffle } from 'lucide-react';
import type { SessionSnapshot } from '../shared/types';
import { playRevealChime } from '../utils/festiveAudio';
import {
  ChristmasStickerBackdrop,
  HollyDoodle,
  SparkleDoodle,
  STICKER_IMAGES,
} from './DoodleStickers';

const CONFETTI_PIECES = [
  { tx: '-130px', ty: '170px', rot: '420deg', dur: '1.35s', color: '#C42430', left: '50%' },
  { tx: '-85px', ty: '195px', rot: '-380deg', dur: '1.25s', color: '#D9A434', left: '48%' },
  { tx: '-45px', ty: '150px', rot: '500deg', dur: '1.45s', color: '#1F543D', left: '52%' },
  { tx: '0px', ty: '210px', rot: '-420deg', dur: '1.3s', color: '#C42430', left: '49%' },
  { tx: '45px', ty: '200px', rot: '390deg', dur: '1.4s', color: '#D9A434', left: '51%' },
  { tx: '90px', ty: '160px', rot: '-480deg', dur: '1.3s', color: '#1F543D', left: '50%' },
  { tx: '130px', ty: '180px', rot: '440deg', dur: '1.5s', color: '#C42430', left: '52%' },
  { tx: '-105px', ty: '110px', rot: '290deg', dur: '1.2s', color: '#D9A434', left: '46%' },
  { tx: '105px', ty: '115px', rot: '-310deg', dur: '1.25s', color: '#C42430', left: '54%' },
];

interface RevealViewProps {
  snapshot: SessionSnapshot;
  autoOpenEnvelope: boolean;
  soundEnabled: boolean;
  busy: boolean;
  onRevealAck: () => Promise<void>;
  onReshuffle: () => Promise<void>;
  onResetLobby: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
}

export function RevealView({
  snapshot,
  autoOpenEnvelope,
  soundEnabled,
  busy,
  onRevealAck,
  onReshuffle,
  onResetLobby,
  onLeaveRoom,
}: RevealViewProps) {
  const { room, me } = snapshot;
  const assignment = me.assignment;
  const [isOpen, setIsOpen] = useState(autoOpenEnvelope);
  const [showConfetti, setShowConfetti] = useState(autoOpenEnvelope);

  useEffect(() => {
    if (autoOpenEnvelope) {
      setIsOpen(true);
      setShowConfetti(true);
      if (soundEnabled) playRevealChime();
      onRevealAck().catch(() => {});
      const t = setTimeout(() => setShowConfetti(false), 1600);
      return () => clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenEnvelope, room.roundNumber]);

  async function handleOpen() {
    setIsOpen(true);
    setShowConfetti(true);
    if (soundEnabled) playRevealChime();
    if (!me.hasRevealed) {
      await onRevealAck().catch(() => {});
    }
    setTimeout(() => setShowConfetti(false), 1600);
  }

  if (!assignment) return null;

  return (
    <div className="paper-bg relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-12">
      <ChristmasStickerBackdrop />

      <div className="relative z-10 w-full max-w-md">
        {showConfetti && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-10 z-30 h-56 overflow-visible">
            {CONFETTI_PIECES.map((c, idx) => {
              const style = {
                left: c.left,
                backgroundColor: c.color,
                '--tx': c.tx,
                '--ty': c.ty,
                '--rot': c.rot,
                '--dur': c.dur,
              } as CSSProperties;
              return (
                <span
                  key={idx}
                  className="animate-confetti absolute top-0 h-3 w-3 rounded-[3px]"
                  style={style}
                />
              );
            })}
          </div>
        )}

        <div className="animate-pop-in rounded-3xl border-2 border-[#1C2E26] bg-white p-8 text-center shadow-[0_16px_38px_-14px_rgba(28,46,38,0.22)]">
          {!isOpen ? (
            <>
              <img
                src={STICKER_IMAGES.gift}
                alt="Wrapped Christmas present doodle"
                referrerPolicy="no-referrer"
                className="mx-auto h-36 w-36 object-contain"
              />
              <p className="font-hand mt-2 text-2xl font-semibold text-[#C42430]">
                psst, {me.name}! don&apos;t let anyone peek
              </p>
              <button
                type="button"
                onClick={handleOpen}
                className="sticker-btn mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1C2E26] bg-[#C42430] px-6 py-4 font-display text-lg font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#AE1E29]"
              >
                <Eye className="h-5 w-5" />
                See Who You Got
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-center gap-2">
                <SparkleDoodle className="h-5 w-5" />
                <HollyDoodle className="h-8 w-12" />
                <SparkleDoodle className="h-5 w-5" />
              </div>

              <p className="font-hand mt-3 text-2xl sm:text-3xl font-semibold text-[#1F543D]">
                You are Secret Santa for
              </p>

              <div className="mt-3 rounded-2xl border-2 border-dashed border-[#D9A434] bg-[#FFFBF2] px-4 py-6">
                <h2
                  data-testid="recipient-name"
                  className="font-display text-[clamp(2.5rem,7vw,3.75rem)] font-bold leading-tight text-[#C42430]"
                >
                  {assignment.recipientName}
                </h2>
              </div>

              <p className="font-hand mt-3 text-xl text-[#5C6F65]">
                keep it a secret until christmas!
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  disabled={busy}
                  className="sticker-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1C2E26] bg-[#1F543D] px-6 py-3.5 font-display text-lg font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#174230] disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  Leave Room
                </button>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5C6F65] cursor-pointer hover:text-[#1C2E26]"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  Hide name
                </button>
              </div>
            </>
          )}

          {me.isHost && (
            <div className="mt-6 flex items-center justify-center gap-4 border-t-2 border-dashed border-[#ECE2CE] pt-4 text-xs font-semibold text-[#5C6F65]">
              <button
                type="button"
                onClick={onReshuffle}
                disabled={busy}
                className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1C2E26]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Shuffle again
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onResetLobby}
                disabled={busy}
                className="inline-flex items-center gap-1 cursor-pointer hover:text-[#1C2E26]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Back to room
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
