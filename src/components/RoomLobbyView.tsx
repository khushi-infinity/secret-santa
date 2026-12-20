import { useState, type FormEvent } from 'react';
import { Check, Copy, Link2, LogOut, Plus, Shuffle, Trash2 } from 'lucide-react';
import type { SessionSnapshot } from '../shared/types';
import { ChristmasStickerBackdrop, HollyDoodle } from './DoodleStickers';

interface RoomLobbyViewProps {
  snapshot: SessionSnapshot;
  busy: boolean;
  onAddManualParticipant: (name: string) => Promise<void>;
  onRemoveParticipant: (participantId: string) => Promise<void>;
  onShuffle: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onCopyFeedback: (message: string) => void;
}

export function RoomLobbyView({
  snapshot,
  busy,
  onAddManualParticipant,
  onRemoveParticipant,
  onShuffle,
  onLeaveRoom,
  onCopyFeedback,
}: RoomLobbyViewProps) {
  const { room, me } = snapshot;
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestError, setGuestError] = useState('');

  const needMore = Math.max(0, 3 - room.participants.length);
  const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(room.code)}`;

  async function copyText(text: string, label: string, setFlag: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setFlag(true);
    onCopyFeedback(label);
    setTimeout(() => setFlag(false), 1800);
  }

  async function handleAddGuest(e: FormEvent) {
    e.preventDefault();
    setGuestError('');
    if (!guestName.trim()) {
      setGuestError('Type a name first.');
      return;
    }
    try {
      await onAddManualParticipant(guestName.trim());
      setGuestName('');
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : 'Could not add name.');
    }
  }

  return (
    <div className="paper-bg relative flex min-h-screen items-center justify-center overflow-hidden px-6 py-12">
      <ChristmasStickerBackdrop />

      <div className="relative z-10 w-full max-w-md animate-pop-in rounded-3xl border-2 border-[#1C2E26] bg-white p-6 sm:p-7 shadow-[0_14px_32px_-12px_rgba(28,46,38,0.2)]">
        {/* Room Code Header */}
        <div className="text-center">
          <div className="flex justify-center">
            <HollyDoodle className="h-7 w-11" />
          </div>
          <p className="font-hand mt-1 text-xl font-semibold text-[#C42430]">
            share this code with friends!
          </p>
          <p
            data-testid="room-code-display"
            className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] text-[#1C2E26] tabular-nums"
          >
            {room.code}
          </p>

          <div className="mt-4 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => copyText(room.code, 'Code copied!', setCopiedCode)}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1C2E26] bg-[#FFFDF6] px-4 py-2 text-xs font-semibold text-[#1C2E26] cursor-pointer hover:bg-[#F5EBD7]"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={() => copyText(inviteUrl, 'Link copied!', setCopiedLink)}
              className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#1C2E26] bg-[#FFFDF6] px-4 py-2 text-xs font-semibold text-[#1C2E26] cursor-pointer hover:bg-[#F5EBD7]"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              {copiedLink ? 'Copied' : 'Copy Link'}
            </button>
          </div>
        </div>

        {/* Simple Participant List */}
        <div className="mt-6 border-t-2 border-dashed border-[#E5D8BF] pt-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-semibold text-[#1C2E26]">
              Who&apos;s in
            </h2>
            <span className="font-mono text-xs font-semibold text-[#5C6F65] tabular-nums">
              {room.participants.length} {room.participants.length === 1 ? 'person' : 'people'}
            </span>
          </div>

          <ul data-testid="participant-list" className="mt-3 space-y-2">
            {room.participants.map((p) => {
              const initial = p.name.trim().charAt(0).toUpperCase() || '?';
              return (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#FFFBF2] px-3 py-2 border border-[#ECE2CE]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#1C2E26] text-xs font-bold text-[#FFFDF6]"
                      style={{ backgroundColor: p.avatarColor }}
                      aria-hidden="true"
                    >
                      {initial}
                    </span>
                    <span className="truncate text-sm font-semibold text-[#1C2E26]">
                      {p.name}
                      {p.id === me.id && (
                        <span className="ml-1.5 text-xs font-normal text-[#6B7D73]">(you)</span>
                      )}
                    </span>
                  </div>

                  {me.isHost && !p.isHost && (
                    <button
                      type="button"
                      onClick={() => onRemoveParticipant(p.id)}
                      disabled={busy}
                      aria-label={`Remove ${p.name}`}
                      className="rounded-lg p-1.5 text-[#75857C] hover:bg-[#FDEEEF] hover:text-[#C42430] cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Host quick add person */}
          {me.isHost && (
            <form onSubmit={handleAddGuest} className="mt-4 flex gap-2">
              <label className="sr-only" htmlFor="add-person-input">
                Add a friend&apos;s name
              </label>
              <input
                id="add-person-input"
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Add a name…"
                maxLength={40}
                className="min-w-0 flex-1 rounded-xl border-2 border-[#D6C9B0] bg-[#FFFDF6] px-3.5 py-2 text-sm text-[#1C2E26] placeholder:text-[#96A29B] focus:border-[#1C2E26] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-[#1C2E26] bg-[#FFFDF6] px-3.5 py-2 text-xs font-semibold text-[#1C2E26] whitespace-nowrap cursor-pointer hover:bg-[#F5EBD7]"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>
          )}
          {guestError && (
            <p className="mt-1.5 text-xs font-medium text-[#C42430]">{guestError}</p>
          )}
        </div>

        {/* Shuffle Button or Waiting State */}
        <div className="mt-6">
          {me.isHost ? (
            <>
              <button
                type="button"
                onClick={onShuffle}
                disabled={busy || needMore > 0}
                className="sticker-btn flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1C2E26] bg-[#C42430] px-6 py-4 font-display text-lg font-semibold text-[#FFFDF6] cursor-pointer hover:bg-[#AE1E29] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Shuffle className="h-5 w-5" />
                Shuffle Names
              </button>
              {needMore > 0 && (
                <p className="font-hand mt-2 text-center text-xl font-semibold text-[#5C6F65]">
                  add {needMore} more {needMore === 1 ? 'person' : 'people'} to draw!
                </p>
              )}
            </>
          ) : (
            <p className="font-hand rounded-2xl bg-[#FFFBF2] border-2 border-dashed border-[#DFD2B8] px-4 py-3 text-center text-2xl font-semibold text-[#1F543D]">
              waiting for the shuffle…
            </p>
          )}
        </div>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onLeaveRoom}
            disabled={busy}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7D73] cursor-pointer hover:text-[#C42430]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Leave room
          </button>
        </div>
      </div>
    </div>
  );
}
