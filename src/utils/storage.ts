import type { SavedRoomTicket } from '../shared/types';

const TICKETS_KEY = 'holly_ribbon_tickets_v1';
const ACTIVE_ROOM_KEY = 'holly_ribbon_active_room_v1';
const SOUND_KEY = 'holly_ribbon_sound_v1';

export function loadSavedTickets(): SavedRoomTicket[] {
  try {
    const raw = window.localStorage.getItem(TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedRoomTicket[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && typeof t.roomCode === 'string' && typeof t.token === 'string')
      .sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

export function upsertSavedTicket(ticket: SavedRoomTicket): SavedRoomTicket[] {
  const existing = loadSavedTickets().filter(
    (t) => !(t.roomCode === ticket.roomCode && t.participantId === ticket.participantId),
  );
  const next = [ticket, ...existing].slice(0, 10);
  try {
    window.localStorage.setItem(TICKETS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function markTicketLeft(roomCode: string, participantId: string): SavedRoomTicket[] {
  const next = loadSavedTickets().map((t) =>
    t.roomCode === roomCode && t.participantId === participantId
      ? { ...t, leftAt: Date.now() }
      : t,
  );
  try {
    window.localStorage.setItem(TICKETS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function removeSavedTicket(roomCode: string, participantId?: string): SavedRoomTicket[] {
  const next = loadSavedTickets().filter((t) => {
    if (participantId) {
      return !(t.roomCode === roomCode && t.participantId === participantId);
    }
    return t.roomCode !== roomCode;
  });
  try {
    window.localStorage.setItem(TICKETS_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}

export function loadActiveRoomCode(): { roomCode: string; token: string } | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_ROOM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { roomCode?: string; token?: string };
    if (parsed.roomCode && parsed.token) {
      return { roomCode: parsed.roomCode, token: parsed.token };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveRoomCode(roomCode: string, token: string): void {
  try {
    window.localStorage.setItem(ACTIVE_ROOM_KEY, JSON.stringify({ roomCode, token }));
  } catch {
    // Ignore
  }
}

export function clearActiveRoomCode(): void {
  try {
    window.localStorage.removeItem(ACTIVE_ROOM_KEY);
  } catch {
    // Ignore
  }
}

export function loadSoundEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SOUND_KEY);
    if (raw === null) return true;
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, String(enabled));
  } catch {
    // Ignore
  }
}
