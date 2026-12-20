import { Home, RotateCcw } from 'lucide-react';
import { ChristmasStickerBackdrop, STICKER_IMAGES } from './DoodleStickers';

interface LeftRoomViewProps {
  afterDraw: boolean;
  onGoHome: () => void;
  onPeekAgain: () => void;
}

export function LeftRoomView({
  afterDraw,
  onGoHome,
  onPeekAgain,
}: LeftRoomViewProps) {
  return (
    <div className="paper-bg relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-12">
      <ChristmasStickerBackdrop />

      <div className="relative z-10 w-full max-w-sm animate-pop-in rounded-3xl border-2 border-[#1C2E26] bg-white p-8 text-center shadow-[0_14px_32px_-12px_rgba(28,46,38,0.2)]">
        <img
          src={afterDraw ? STICKER_IMAGES.santa : STICKER_IMAGES.snowman}
          alt=""
          referrerPolicy="no-referrer"
          className="mx-auto h-32 w-32 object-contain"
        />

        <h1 className="mt-2 font-display text-3xl font-bold text-[#1C2E26]">
          {afterDraw ? 'All done!' : 'See you soon!'}
        </h1>
        <p className="font-hand mt-1 text-2xl font-semibold text-[#C42430]">
          {afterDraw
            ? 'go get them a great gift!'
            : 'you left the room.'}
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="sticker-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1C2E26] bg-[#C42430] px-6 py-3.5 font-display text-lg font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#AE1E29]"
          >
            <Home className="h-4 w-4" />
            Home
          </button>

          {afterDraw && (
            <button
              type="button"
              onClick={onPeekAgain}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[#5C6F65] cursor-pointer hover:text-[#1C2E26]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Peek at my name again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
