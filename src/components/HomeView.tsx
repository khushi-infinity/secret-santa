import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { isValidRoomCode, normalizeRoomCode } from '../shared/santaLogic';
import type { SavedRoomTicket } from '../shared/types';
import {
  ChristmasStickerBackdrop,
  HollyDoodle,
  SparkleDoodle,
} from './DoodleStickers';

interface HomeViewProps {
  initialJoinCode?: string;
  onCreateRoom: (hostName: string) => Promise<void>;
  onJoinRoom: (code: string, name: string) => Promise<void>;
  lastTicket: SavedRoomTicket | null;
  onResumeTicket: (ticket: SavedRoomTicket) => void;
  busy: boolean;
  externalError?: string;
}

export function HomeView({
  initialJoinCode = '',
  onCreateRoom,
  onJoinRoom,
  lastTicket,
  onResumeTicket,
  busy,
  externalError,
}: HomeViewProps) {
  const [step, setStep] = useState<'pick' | 'create' | 'join'>(
    initialJoinCode ? 'join' : 'pick',
  );
  const [hostName, setHostName] = useState('');
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [joinName, setJoinName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(normalizeRoomCode(initialJoinCode));
      setStep('join');
    }
  }, [initialJoinCode]);

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!hostName.trim()) {
      setError('Enter your name first.');
      return;
    }
    try {
      await onCreateRoom(hostName.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create room.');
    }
  }

  async function handleJoinSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const code = normalizeRoomCode(joinCode);
    if (!isValidRoomCode(code)) {
      setError('Enter a valid room code.');
      return;
    }
    if (!joinName.trim()) {
      setError('Enter your name first.');
      return;
    }
    try {
      await onJoinRoom(code, joinName.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join room.');
    }
  }

  const shownError = error || externalError;

  return (
    <div className="paper-bg relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-6 py-16">
      <ChristmasStickerBackdrop />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <div className="mb-2 flex items-center justify-center gap-2">
          <SparkleDoodle className="h-5 w-5" />
          <HollyDoodle className="h-8 w-12" />
          <SparkleDoodle className="h-5 w-5" />
        </div>

        <h1 className="font-display text-[clamp(2.8rem,7vw,4.35rem)] font-bold leading-none tracking-tight text-[#1C2E26]">
          Secret Santa
        </h1>
        <p className="font-hand mt-2 text-2xl sm:text-3xl font-semibold text-[#C42430] -rotate-1">
          pick a name, give a gift!
        </p>

        {shownError && (
          <p
            role="alert"
            className="mt-5 w-full rounded-xl border-2 border-[#C42430]/35 bg-[#FDEEEF] px-4 py-2.5 text-sm font-medium text-[#9C1823]"
          >
            {shownError}
          </p>
        )}

        {step === 'pick' && (
          <div className="mt-10 flex w-full max-w-xs flex-col gap-4 animate-pop-in">
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('create');
              }}
              className="sticker-btn flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-[#1C2E26] bg-[#C42430] px-7 py-4 font-display text-xl font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#AE1E29]"
            >
              Create a Room
            </button>

            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('join');
              }}
              className="sticker-btn flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-[#1C2E26] bg-[#1F543D] px-7 py-4 font-display text-xl font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#174230]"
            >
              Join with a Code
            </button>

            {lastTicket && (
              <button
                type="button"
                onClick={() => onResumeTicket(lastTicket)}
                className="mt-2 text-sm font-medium text-[#4D6157] underline decoration-[#C8B99E] underline-offset-4 cursor-pointer hover:text-[#1C2E26]"
              >
                Reopen room {lastTicket.roomCode} ({lastTicket.participantName})
              </button>
            )}
          </div>
        )}

        {step === 'create' && (
          <form
            onSubmit={handleCreateSubmit}
            className="animate-pop-in mt-8 w-full rounded-3xl border-2 border-[#1C2E26] bg-white p-6 text-left shadow-[0_12px_28px_-10px_rgba(28,46,38,0.18)]"
          >
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('pick');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B6E64] cursor-pointer hover:text-[#1C2E26]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <label
              htmlFor="create-name-input"
              className="mt-4 block font-display text-lg font-semibold text-[#1C2E26]"
            >
              Your name
            </label>
            <input
              id="create-name-input"
              type="text"
              required
              autoFocus
              value={hostName}
              onChange={(e) => setHostName(e.target.value)}
              placeholder="e.g., Maya"
              maxLength={40}
              className="mt-2 w-full rounded-xl border-2 border-[#D6C9B0] bg-[#FFFDF6] px-4 py-3 text-base text-[#1C2E26] placeholder:text-[#96A29B] focus:border-[#1C2E26] focus:outline-none"
            />

            <button
              type="submit"
              disabled={busy}
              className="sticker-btn mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1C2E26] bg-[#C42430] px-5 py-3.5 text-base font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#AE1E29] disabled:opacity-60"
            >
              <span>{busy ? 'Creating…' : 'Create Room'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}

        {step === 'join' && (
          <form
            onSubmit={handleJoinSubmit}
            className="animate-pop-in mt-8 w-full rounded-3xl border-2 border-[#1C2E26] bg-white p-6 text-left shadow-[0_12px_28px_-10px_rgba(28,46,38,0.18)]"
          >
            <button
              type="button"
              onClick={() => {
                setError('');
                setStep('pick');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B6E64] cursor-pointer hover:text-[#1C2E26]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>

            <label
              htmlFor="join-code-input"
              className="mt-4 block font-display text-lg font-semibold text-[#1C2E26]"
            >
              Room code
            </label>
            <input
              id="join-code-input"
              type="text"
              required
              autoFocus
              value={joinCode}
              onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
              placeholder="XMAS26"
              maxLength={8}
              className="mt-2 w-full rounded-xl border-2 border-[#D6C9B0] bg-[#FFFDF6] px-4 py-3 text-center font-mono text-2xl font-bold uppercase tracking-[0.22em] text-[#1C2E26] placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-[#96A29B] focus:border-[#1C2E26] focus:outline-none"
            />

            <label
              htmlFor="join-name-input"
              className="mt-4 block font-display text-lg font-semibold text-[#1C2E26]"
            >
              Your name
            </label>
            <input
              id="join-name-input"
              type="text"
              required
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="e.g., Liam"
              maxLength={40}
              className="mt-2 w-full rounded-xl border-2 border-[#D6C9B0] bg-[#FFFDF6] px-4 py-3 text-base text-[#1C2E26] placeholder:text-[#96A29B] focus:border-[#1C2E26] focus:outline-none"
            />

            <button
              type="submit"
              disabled={busy}
              className="sticker-btn mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#1C2E26] bg-[#1F543D] px-5 py-3.5 text-base font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#174230] disabled:opacity-60"
            >
              <span>{busy ? 'Joining…' : 'Join Room'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
