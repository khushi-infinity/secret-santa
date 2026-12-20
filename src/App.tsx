import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeRoomCode } from './shared/santaLogic';
import type { SavedRoomTicket, ServerWsEvent, SessionSnapshot } from './shared/types';
import {
  addManualParticipantApi,
  createRoomApi,
  fetchRoomStateApi,
  joinRoomApi,
  leaveRoomApi,
  markRevealedAckApi,
  removeParticipantApi,
  resetRoomApi,
  triggerShuffleApi,
} from './utils/api';
import {
  clearActiveRoomCode,
  loadActiveRoomCode,
  loadSavedTickets,
  markTicketLeft,
  removeSavedTicket,
  saveActiveRoomCode,
  upsertSavedTicket,
} from './utils/storage';
import { HomeView } from './components/HomeView';
import { LeftRoomView } from './components/LeftRoomView';
import { RevealView } from './components/RevealView';
import { RoomLobbyView } from './components/RoomLobbyView';
import { ShuffleRevealOverlay } from './components/ShuffleRevealOverlay';

type ViewMode = 'home' | 'room' | 'left';

interface ShuffleOverlayState {
  names: string[];
  durationMs: number;
  roundNumber: number;
}

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [initialJoinCode, setInitialJoinCode] = useState('');
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [roomToken, setRoomToken] = useState('');
  const [savedTickets, setSavedTickets] = useState<SavedRoomTicket[]>(() => loadSavedTickets());
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [homeError, setHomeError] = useState('');
  const [shuffleOverlay, setShuffleOverlay] = useState<ShuffleOverlayState | null>(null);
  const [autoOpenEnvelope, setAutoOpenEnvelope] = useState(false);
  const [leftInfo, setLeftInfo] = useState<{ afterDraw: boolean; ticket?: SavedRoomTicket } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastShuffleRoundRef = useRef<number>(0);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const persistSnapshotTicket = useCallback((snap: SessionSnapshot, token: string) => {
    const next = upsertSavedTicket({
      roomCode: snap.room.code,
      roomTitle: snap.room.title,
      participantId: snap.me.id,
      participantName: snap.me.name,
      token,
      isHost: snap.me.isHost,
      savedAt: Date.now(),
    });
    setSavedTickets(next);
    saveActiveRoomCode(snap.room.code, token);
  }, []);

  const syncUrlParams = useCallback((roomCode: string | null) => {
    try {
      const url = new URL(window.location.href);
      if (roomCode) {
        url.searchParams.set('room', roomCode);
        url.searchParams.delete('token');
      } else {
        url.searchParams.delete('room');
        url.searchParams.delete('token');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history restrictions
    }
  }, []);

  const openSession = useCallback(
    async (code: string, token: string, silent = false) => {
      try {
        const res = await fetchRoomStateApi(code, token);
        setSnapshot(res.snapshot);
        setRoomToken(token);
        setView('room');
        setAutoOpenEnvelope(false);
        setHomeError('');
        persistSnapshotTicket(res.snapshot, token);
        syncUrlParams(res.snapshot.room.code);
      } catch (err) {
        if (!silent) {
          setHomeError(err instanceof Error ? err.message : 'Could not reopen that room.');
        }
        clearActiveRoomCode();
      }
    },
    [persistSnapshotTicket, syncUrlParams],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    const urlToken = params.get('token');

    if (urlRoom && urlToken) {
      openSession(normalizeRoomCode(urlRoom), urlToken, false);
      return;
    }

    if (urlRoom) {
      const cleanCode = normalizeRoomCode(urlRoom);
      setInitialJoinCode(cleanCode);
      const existingTicket = loadSavedTickets().find((t) => t.roomCode === cleanCode && !t.leftAt);
      if (existingTicket) {
        openSession(existingTicket.roomCode, existingTicket.token, true);
      }
      return;
    }

    const active = loadActiveRoomCode();
    if (active) {
      openSession(active.roomCode, active.token, true);
    }
  }, [openSession]);

  // Live WebSocket room sync
  useEffect(() => {
    if (view !== 'room' || !snapshot?.room.code || !roomToken) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      return;
    }

    const code = snapshot.room.code;
    let disposed = false;

    function connect() {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws?code=${encodeURIComponent(code)}&token=${encodeURIComponent(roomToken)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerWsEvent;
          if (msg.type === 'room:state') {
            setSnapshot(msg.payload);
            if (msg.payload.room.status !== 'shuffling') {
              setShuffleOverlay(null);
            }
          } else if (msg.type === 'room:shuffle_started') {
            lastShuffleRoundRef.current = msg.payload.roundNumber;
            setAutoOpenEnvelope(false);
            setShuffleOverlay({
              names: msg.payload.names,
              durationMs: msg.payload.durationMs,
              roundNumber: msg.payload.roundNumber,
            });
          } else if (msg.type === 'room:revealed') {
            setShuffleOverlay(null);
            setSnapshot(msg.payload);
            setAutoOpenEnvelope(true);
          } else if (msg.type === 'room:participant_joined') {
            showToast(`${msg.payload.name} joined!`);
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = () => {
        if (!disposed) {
          reconnectTimerRef.current = setTimeout(connect, 2200);
        }
      };
    }

    connect();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [view, snapshot?.room.code, roomToken, showToast]);

  async function handleCreateRoom(hostName: string) {
    setBusy(true);
    setHomeError('');
    try {
      const res = await createRoomApi({
        title: `${hostName}'s Secret Santa`,
        hostName,
        budgetLimit: 0,
        currency: 'USD',
        exchangeDate: '',
        notes: '',
        wishlist: [],
      });
      setSnapshot(res.snapshot);
      setRoomToken(res.token);
      setView('room');
      setAutoOpenEnvelope(false);
      persistSnapshotTicket(res.snapshot, res.token);
      syncUrlParams(res.snapshot.room.code);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinRoom(code: string, name: string) {
    setBusy(true);
    setHomeError('');
    try {
      const res = await joinRoomApi({ code, name, wishlist: [] });
      setSnapshot(res.snapshot);
      setRoomToken(res.token);
      setView('room');
      setAutoOpenEnvelope(false);
      persistSnapshotTicket(res.snapshot, res.token);
      syncUrlParams(res.snapshot.room.code);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddManualParticipant(name: string) {
    if (!snapshot || !roomToken) return;
    setBusy(true);
    try {
      const res = await addManualParticipantApi(snapshot.room.code, roomToken, name, []);
      setSnapshot(res.snapshot);
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveParticipant(participantId: string) {
    if (!snapshot || !roomToken) return;
    setBusy(true);
    try {
      const res = await removeParticipantApi(snapshot.room.code, roomToken, participantId);
      setSnapshot(res.snapshot);
    } finally {
      setBusy(false);
    }
  }

  async function handleShuffle() {
    if (!snapshot || !roomToken) return;
    setBusy(true);
    try {
      const res = await triggerShuffleApi(snapshot.room.code, roomToken);
      setSnapshot(res.snapshot);
      if (lastShuffleRoundRef.current !== res.snapshot.room.roundNumber) {
        lastShuffleRoundRef.current = res.snapshot.room.roundNumber;
        setAutoOpenEnvelope(false);
        setShuffleOverlay({
          names: res.snapshot.room.participants.map((p) => p.name),
          durationMs: res.durationMs,
          roundNumber: res.snapshot.room.roundNumber,
        });
      }
      setTimeout(async () => {
        try {
          const fresh = await fetchRoomStateApi(snapshot.room.code, roomToken);
          if (fresh.snapshot.room.status === 'revealed') {
            setShuffleOverlay(null);
            setSnapshot(fresh.snapshot);
            setAutoOpenEnvelope(true);
          }
        } catch {
          // Ignore fallback errors
        }
      }, res.durationMs + 250);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not shuffle.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResetLobby() {
    if (!snapshot || !roomToken) return;
    setBusy(true);
    try {
      const res = await resetRoomApi(snapshot.room.code, roomToken);
      setSnapshot(res.snapshot);
      setAutoOpenEnvelope(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleRevealAck() {
    if (!snapshot || !roomToken) return;
    const res = await markRevealedAckApi(snapshot.room.code, roomToken);
    setSnapshot(res.snapshot);
  }

  async function handleLeaveRoom() {
    if (!snapshot || !roomToken) return;
    setBusy(true);
    const current = snapshot;
    const currentToken = roomToken;
    try {
      const res = await leaveRoomApi(current.room.code, currentToken);
      clearActiveRoomCode();
      syncUrlParams(null);
      if (res.afterDraw) {
        const updatedTickets = markTicketLeft(current.room.code, current.me.id);
        setSavedTickets(updatedTickets);
        const ticket = updatedTickets.find(
          (t) => t.roomCode === current.room.code && t.participantId === current.me.id,
        );
        setLeftInfo({ afterDraw: true, ticket });
      } else {
        setSavedTickets(removeSavedTicket(current.room.code, current.me.id));
        setLeftInfo({ afterDraw: false });
      }
      setSnapshot(null);
      setRoomToken('');
      setShuffleOverlay(null);
      setToast(null);
      setView('left');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not leave room.');
    } finally {
      setBusy(false);
    }
  }

  const lastTicket = savedTickets[0] ?? null;

  return (
    <main className="min-h-screen">
      {view === 'home' && (
        <HomeView
          initialJoinCode={initialJoinCode}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          lastTicket={lastTicket}
          onResumeTicket={(t) => openSession(t.roomCode, t.token, false)}
          busy={busy}
          externalError={homeError}
        />
      )}

      {view === 'room' && snapshot && snapshot.room.status !== 'revealed' && (
        <RoomLobbyView
          snapshot={snapshot}
          busy={busy}
          onAddManualParticipant={handleAddManualParticipant}
          onRemoveParticipant={handleRemoveParticipant}
          onShuffle={handleShuffle}
          onLeaveRoom={handleLeaveRoom}
          onCopyFeedback={showToast}
        />
      )}

      {view === 'room' && snapshot && snapshot.room.status === 'revealed' && (
        <RevealView
          snapshot={snapshot}
          autoOpenEnvelope={autoOpenEnvelope}
          soundEnabled={true}
          busy={busy}
          onRevealAck={handleRevealAck}
          onReshuffle={handleShuffle}
          onResetLobby={handleResetLobby}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {view === 'left' && leftInfo && (
        <LeftRoomView
          afterDraw={leftInfo.afterDraw}
          onGoHome={() => {
            setLeftInfo(null);
            setInitialJoinCode('');
            setView('home');
          }}
          onPeekAgain={() => {
            if (leftInfo.ticket) {
              openSession(leftInfo.ticket.roomCode, leftInfo.ticket.token, false);
            }
          }}
        />
      )}

      {shuffleOverlay && (
        <ShuffleRevealOverlay
          names={shuffleOverlay.names}
          durationMs={shuffleOverlay.durationMs}
          soundEnabled={true}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl border-2 border-[#1C2E26] bg-[#FFFDF6] px-4 py-2 text-sm font-semibold text-[#1C2E26] shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </main>
  );
}
