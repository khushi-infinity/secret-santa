import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  CURRENCY_META,
  generateAssignments,
  generateRoomCode,
  normalizeName,
  normalizeRoomCode,
  parseBudget,
  pickAvatarColor,
  sanitizeWishlistItem,
} from './src/shared/santaLogic.ts';
import type {
  AssignmentView,
  CurrencyCode,
  ExclusionPair,
  ParticipantPublic,
  RoomPublicState,
  RoomStatus,
  ServerWsEvent,
  SessionSnapshot,
  WishlistItem,
} from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'rooms.json');
const SHUFFLE_DURATION_MS = 2800;

interface StoredParticipant {
  id: string;
  name: string;
  token: string;
  isHost: boolean;
  isManual: boolean;
  wishlist: WishlistItem[];
  joinedAt: number;
  hasLeftAfterDraw: boolean;
  hasRevealed: boolean;
  avatarColor: string;
}

interface StoredRoom {
  code: string;
  title: string;
  budgetLimit: number;
  currency: CurrencyCode;
  exchangeDate: string;
  notes: string;
  status: RoomStatus;
  hostId: string;
  participants: StoredParticipant[];
  exclusions: ExclusionPair[];
  assignments: Record<string, string>;
  shuffledAt: number | null;
  roundNumber: number;
  createdAt: number;
  updatedAt: number;
}

interface SocketClient {
  ws: WebSocket;
  roomCode: string;
  participantId: string;
}

const rooms = new Map<string, StoredRoom>();
const shuffleTimers = new Map<string, ReturnType<typeof setTimeout>>();
const roomClients = new Map<string, Set<SocketClient>>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function secureRandom(): number {
  return crypto.randomInt(0, 0x10000000) / 0x10000000;
}

function makeToken(): string {
  return crypto.randomBytes(18).toString('hex');
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function isValidCurrency(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && value in CURRENCY_META;
}

function loadRooms(): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoredRoom[];
    if (!Array.isArray(parsed)) return;
    for (const room of parsed) {
      if (room && typeof room.code === 'string' && Array.isArray(room.participants)) {
        // Recover any interrupted shuffle cleanly
        if (room.status === 'shuffling') {
          room.status = Object.keys(room.assignments || {}).length > 0 ? 'revealed' : 'lobby';
        }
        rooms.set(room.code, room);
      }
    }
  } catch (err) {
    console.warn('Could not load saved rooms:', err);
  }
}

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const tmp = `${DATA_FILE}.tmp`;
      const payload = JSON.stringify(Array.from(rooms.values()));
      fs.writeFileSync(tmp, payload, 'utf-8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.warn('Could not persist rooms:', err);
    }
  }, 150);
}

function getConnectedSet(roomCode: string): Set<string> {
  const connected = new Set<string>();
  const clients = roomClients.get(roomCode);
  if (!clients) return connected;
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      connected.add(client.participantId);
    }
  }
  return connected;
}

function sanitizeRoomPublic(room: StoredRoom): RoomPublicState {
  const connectedIds = getConnectedSet(room.code);
  const participants: ParticipantPublic[] = room.participants.map((p) => ({
    id: p.id,
    name: p.name,
    isHost: p.isHost,
    isManual: p.isManual,
    wishlistCount: p.wishlist.length,
    wishlist: p.wishlist,
    joinedAt: p.joinedAt,
    hasLeftAfterDraw: p.hasLeftAfterDraw,
    hasRevealed: p.hasRevealed,
    avatarColor: p.avatarColor,
    connected: connectedIds.has(p.id),
  }));

  return {
    code: room.code,
    title: room.title,
    budgetLimit: room.budgetLimit,
    currency: room.currency,
    exchangeDate: room.exchangeDate,
    notes: room.notes,
    status: room.status,
    hostId: room.hostId,
    participants,
    exclusions: room.exclusions,
    shuffledAt: room.shuffledAt,
    roundNumber: room.roundNumber,
  };
}

function buildAssignmentView(room: StoredRoom, participantId: string): AssignmentView | null {
  if (room.status !== 'revealed') return null;
  const recipientId = room.assignments[participantId];
  if (!recipientId) return null;
  const recipient = room.participants.find((p) => p.id === recipientId);
  if (!recipient) return null;
  return {
    recipientId: recipient.id,
    recipientName: recipient.name,
    recipientWishlist: recipient.wishlist,
    budgetLimit: room.budgetLimit,
    currency: room.currency,
    exchangeDate: room.exchangeDate,
    drawnAt: room.shuffledAt ?? Date.now(),
  };
}

function buildSnapshot(room: StoredRoom, participant: StoredParticipant): SessionSnapshot {
  return {
    room: sanitizeRoomPublic(room),
    me: {
      id: participant.id,
      name: participant.name,
      isHost: participant.isHost,
      hasLeftAfterDraw: participant.hasLeftAfterDraw,
      hasRevealed: participant.hasRevealed,
      wishlist: participant.wishlist,
      assignment: buildAssignmentView(room, participant.id),
    },
  };
}

function sendJson(ws: WebSocket, event: ServerWsEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcastState(room: StoredRoom, eventType: 'room:state' | 'room:revealed' = 'room:state'): void {
  const clients = roomClients.get(room.code);
  if (!clients) return;
  for (const client of clients) {
    const participant = room.participants.find((p) => p.id === client.participantId);
    if (!participant) continue;
    sendJson(client.ws, {
      type: eventType,
      payload: buildSnapshot(room, participant),
    });
  }
}

function broadcastEvent(roomCode: string, event: ServerWsEvent, excludeParticipantId?: string): void {
  const clients = roomClients.get(roomCode);
  if (!clients) return;
  for (const client of clients) {
    if (excludeParticipantId && client.participantId === excludeParticipantId) continue;
    sendJson(client.ws, event);
  }
}

function extractToken(req: express.Request): string {
  const headerToken = req.headers['x-participant-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return '';
}

function getAuthParticipant(req: express.Request, res: express.Response): { room: StoredRoom; participant: StoredParticipant } | null {
  const code = normalizeRoomCode(String(req.params.code || ''));
  const room = rooms.get(code);
  if (!room) {
    res.status(404).json({ error: 'We could not find a Secret Santa room with that code.' });
    return null;
  }
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Missing room pass. Please rejoin this room.' });
    return null;
  }
  const participant = room.participants.find((p) => p.token === token);
  if (!participant) {
    res.status(403).json({ error: 'Your room pass is no longer valid for this room.' });
    return null;
  }
  return { room, participant };
}

function sanitizeWishlistArray(raw: unknown): WishlistItem[] {
  if (!Array.isArray(raw)) return [];
  const clean: WishlistItem[] = [];
  for (const entry of raw.slice(0, 10)) {
    if (entry && typeof entry === 'object') {
      const obj = entry as { id?: unknown; title?: unknown; note?: unknown; link?: unknown };
      if (typeof obj.title === 'string') {
        const sanitized = sanitizeWishlistItem({
          id: typeof obj.id === 'string' ? obj.id : undefined,
          title: obj.title,
          note: typeof obj.note === 'string' ? obj.note : undefined,
          link: typeof obj.link === 'string' ? obj.link : undefined,
        });
        if (sanitized) clean.push(sanitized);
      }
    }
  }
  return clean;
}

function generateUniqueCode(): string {
  for (let i = 0; i < 40; i++) {
    const code = generateRoomCode(6, secureRandom);
    if (!rooms.has(code)) return code;
  }
  return generateRoomCode(8, secureRandom);
}

loadRooms();

const app = express();
app.use(express.json({ limit: '200kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, roomsCount: rooms.size });
});

app.post('/api/rooms', (req, res) => {
  const hostName = normalizeName(String(req.body?.hostName || ''));
  if (!hostName) {
    res.status(400).json({ error: 'Please enter your name to host the room.' });
    return;
  }

  const rawTitle = String(req.body?.title || '').trim().slice(0, 60);
  const title = rawTitle || `${hostName}'s Secret Santa`;
  const currency: CurrencyCode = isValidCurrency(req.body?.currency) ? req.body.currency : 'USD';
  const budgetLimit = parseBudget(req.body?.budgetLimit ?? 35);
  const exchangeDate = String(req.body?.exchangeDate || '').trim().slice(0, 40);
  const notes = String(req.body?.notes || '').trim().slice(0, 260);
  const wishlist = sanitizeWishlistArray(req.body?.wishlist);

  const code = generateUniqueCode();
  const hostId = makeId('p');
  const token = makeToken();
  const now = Date.now();

  const host: StoredParticipant = {
    id: hostId,
    name: hostName,
    token,
    isHost: true,
    isManual: false,
    wishlist,
    joinedAt: now,
    hasLeftAfterDraw: false,
    hasRevealed: false,
    avatarColor: pickAvatarColor(0),
  };

  const room: StoredRoom = {
    code,
    title,
    budgetLimit,
    currency,
    exchangeDate,
    notes,
    status: 'lobby',
    hostId,
    participants: [host],
    exclusions: [],
    assignments: {},
    shuffledAt: null,
    roundNumber: 0,
    createdAt: now,
    updatedAt: now,
  };

  rooms.set(code, room);
  schedulePersist();

  res.status(201).json({
    token,
    snapshot: buildSnapshot(room, host),
  });
});

app.get('/api/rooms/:code/preview', (req, res) => {
  const code = normalizeRoomCode(String(req.params.code || ''));
  const room = rooms.get(code);
  if (!room) {
    res.status(404).json({ error: 'No room found with that code. Double-check the spelling with your host.' });
    return;
  }
  res.json({
    code: room.code,
    title: room.title,
    budgetLimit: room.budgetLimit,
    currency: room.currency,
    exchangeDate: room.exchangeDate,
    status: room.status,
    participantCount: room.participants.length,
    participantNames: room.participants.map((p) => p.name),
  });
});

app.post('/api/rooms/:code/join', (req, res) => {
  const code = normalizeRoomCode(String(req.params.code || ''));
  const room = rooms.get(code);
  if (!room) {
    res.status(404).json({ error: 'We could not find a Secret Santa room with that code.' });
    return;
  }
  if (room.status !== 'lobby') {
    res.status(409).json({
      error: 'Names have already been drawn in this room. Ask the host to reopen the lobby if you need to join.',
    });
    return;
  }
  if (room.participants.length >= 40) {
    res.status(400).json({ error: 'This room has reached the maximum of 40 participants.' });
    return;
  }

  const name = normalizeName(String(req.body?.name || ''));
  if (!name) {
    res.status(400).json({ error: 'Please enter your name before joining.' });
    return;
  }

  const duplicate = room.participants.some((p) => p.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    res.status(409).json({
      error: `Someone named "${name}" is already in this room. Try adding a last initial so everyone can tell you apart.`,
    });
    return;
  }

  const wishlist = sanitizeWishlistArray(req.body?.wishlist);
  const participant: StoredParticipant = {
    id: makeId('p'),
    name,
    token: makeToken(),
    isHost: false,
    isManual: false,
    wishlist,
    joinedAt: Date.now(),
    hasLeftAfterDraw: false,
    hasRevealed: false,
    avatarColor: pickAvatarColor(room.participants.length),
  };

  room.participants.push(participant);
  room.updatedAt = Date.now();
  schedulePersist();

  broadcastEvent(room.code, { type: 'room:participant_joined', payload: { name: participant.name } });
  broadcastState(room);

  res.status(201).json({
    token: participant.token,
    snapshot: buildSnapshot(room, participant),
  });
});

app.get('/api/rooms/:code/state', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  res.json({ snapshot: buildSnapshot(auth.room, auth.participant) });
});

app.patch('/api/rooms/:code/settings', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  if (!auth.participant.isHost) {
    res.status(403).json({ error: 'Only the room host can update the room settings and budget.' });
    return;
  }

  if (typeof req.body?.title === 'string') {
    const cleanTitle = req.body.title.trim().slice(0, 60);
    if (cleanTitle) auth.room.title = cleanTitle;
  }
  if (req.body?.budgetLimit !== undefined) {
    auth.room.budgetLimit = parseBudget(req.body.budgetLimit);
  }
  if (isValidCurrency(req.body?.currency)) {
    auth.room.currency = req.body.currency;
  }
  if (typeof req.body?.exchangeDate === 'string') {
    auth.room.exchangeDate = req.body.exchangeDate.trim().slice(0, 40);
  }
  if (typeof req.body?.notes === 'string') {
    auth.room.notes = req.body.notes.trim().slice(0, 260);
  }

  auth.room.updatedAt = Date.now();
  schedulePersist();
  broadcastState(auth.room);

  res.json({ snapshot: buildSnapshot(auth.room, auth.participant) });
});

app.put('/api/rooms/:code/wishlist', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  auth.participant.wishlist = sanitizeWishlistArray(req.body?.wishlist);
  auth.room.updatedAt = Date.now();
  schedulePersist();
  broadcastState(auth.room);

  res.json({ snapshot: buildSnapshot(auth.room, auth.participant) });
});

app.post('/api/rooms/:code/participants', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  if (!auth.participant.isHost) {
    res.status(403).json({ error: 'Only the host can add guests manually.' });
    return;
  }
  if (auth.room.status !== 'lobby') {
    res.status(409).json({ error: 'Reset to lobby before adding new participants.' });
    return;
  }
  if (auth.room.participants.length >= 40) {
    res.status(400).json({ error: 'This room has reached the maximum of 40 participants.' });
    return;
  }

  const name = normalizeName(String(req.body?.name || ''));
  if (!name) {
    res.status(400).json({ error: 'Please enter the participant name.' });
    return;
  }
  if (auth.room.participants.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    res.status(409).json({ error: `"${name}" is already on the list.` });
    return;
  }

  const wishlist = sanitizeWishlistArray(req.body?.wishlist);
  const member: StoredParticipant = {
    id: makeId('p'),
    name,
    token: makeToken(),
    isHost: false,
    isManual: true,
    wishlist,
    joinedAt: Date.now(),
    hasLeftAfterDraw: false,
    hasRevealed: false,
    avatarColor: pickAvatarColor(auth.room.participants.length),
  };

  auth.room.participants.push(member);
  auth.room.updatedAt = Date.now();
  schedulePersist();

  broadcastEvent(auth.room.code, { type: 'room:participant_joined', payload: { name: member.name } });
  broadcastState(auth.room);

  res.status(201).json({
    snapshot: buildSnapshot(auth.room, auth.participant),
    guestTicket: {
      participantId: member.id,
      participantName: member.name,
      token: member.token,
    },
  });
});

app.delete('/api/rooms/:code/participants/:participantId', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  if (!auth.participant.isHost) {
    res.status(403).json({ error: 'Only the host can remove participants.' });
    return;
  }
  if (auth.room.status !== 'lobby') {
    res.status(409).json({ error: 'Reset the draw before removing participants.' });
    return;
  }

  const targetId = String(req.params.participantId || '');
  if (targetId === auth.room.hostId) {
    res.status(400).json({ error: 'The room host cannot be removed.' });
    return;
  }

  const index = auth.room.participants.findIndex((p) => p.id === targetId);
  if (index === -1) {
    res.status(404).json({ error: 'Participant not found.' });
    return;
  }

  auth.room.participants.splice(index, 1);
  auth.room.exclusions = auth.room.exclusions.filter((ex) => ex.aId !== targetId && ex.bId !== targetId);
  auth.room.updatedAt = Date.now();
  schedulePersist();
  broadcastState(auth.room);

  res.json({ snapshot: buildSnapshot(auth.room, auth.participant) });
});

app.post('/api/rooms/:code/exclusions', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  if (!auth.participant.isHost) {
    res.status(403).json({ error: 'Only the host can manage exclusion pairs.' });
    return;
  }
  if (auth.room.status !== 'lobby') {
    res.status(409).json({ error: 'Reset the draw before changing exclusions.' });
    return;
  }

  const aId = String(req.body?.aId || '');
  const bId = String(req.body?.bId || '');
  if (!aId || !bId || aId === bId) {
    res.status(400).json({ error: 'Choose two different people for an exclusion rule.' });
    return;
  }

  const exists = (id: string) => auth.room.participants.some((p) => p.id === id);
  if (!exists(aId) || !exists(bId)) {
    res.status(404).json({ error: 'One of those participants is no longer in the room.' });
    return;
  }

  const pairIndex = auth.room.exclusions.findIndex(
    (ex) => (ex.aId === aId && ex.bId === bId) || (ex.aId === bId && ex.bId === aId),
  );
  if (pairIndex >= 0) {
    auth.room.exclusions.splice(pairIndex, 1);
  } else {
    auth.room.exclusions.push({ aId, bId });
  }

  auth.room.updatedAt = Date.now();
  schedulePersist();
  broadcastState(auth.room);

  res.json({ snapshot: buildSnapshot(auth.room, auth.participant) });
});

app.post('/api/rooms/:code/shuffle', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  const { room, participant } = auth;

  if (!participant.isHost) {
    res.status(403).json({ error: 'Only the host can start the Secret Santa shuffle.' });
    return;
  }
  if (room.status === 'shuffling') {
    res.status(409).json({ error: 'The names are already being shuffled.' });
    return;
  }
  if (room.participants.length < 3) {
    res.status(400).json({ error: 'You need at least 3 participants to shuffle Secret Santa names.' });
    return;
  }

  const ids = room.participants.map((p) => p.id);
  const assignments = generateAssignments(ids, room.exclusions, secureRandom);
  if (!assignments) {
    res.status(400).json({
      error: 'Those exclusion rules make a valid draw impossible. Remove one exclusion and try again.',
    });
    return;
  }

  const existingTimer = shuffleTimers.get(room.code);
  if (existingTimer) clearTimeout(existingTimer);

  room.assignments = assignments;
  room.status = 'shuffling';
  room.roundNumber += 1;
  room.shuffledAt = Date.now();
  room.updatedAt = Date.now();
  for (const p of room.participants) {
    p.hasLeftAfterDraw = false;
    p.hasRevealed = false;
  }

  schedulePersist();

  const startedAt = Date.now();
  broadcastEvent(room.code, {
    type: 'room:shuffle_started',
    payload: {
      names: room.participants.map((p) => p.name),
      startedAt,
      roundNumber: room.roundNumber,
      durationMs: SHUFFLE_DURATION_MS,
    },
  });
  broadcastState(room);

  const timer = setTimeout(() => {
    shuffleTimers.delete(room.code);
    const currentRoom = rooms.get(room.code);
    if (!currentRoom || currentRoom.status !== 'shuffling') return;
    currentRoom.status = 'revealed';
    currentRoom.shuffledAt = Date.now();
    currentRoom.updatedAt = Date.now();
    schedulePersist();
    broadcastState(currentRoom, 'room:revealed');
  }, SHUFFLE_DURATION_MS);

  shuffleTimers.set(room.code, timer);

  res.json({
    snapshot: buildSnapshot(room, participant),
    durationMs: SHUFFLE_DURATION_MS,
  });
});

app.post('/api/rooms/:code/reset', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  if (!auth.participant.isHost) {
    res.status(403).json({ error: 'Only the host can reopen the room lobby.' });
    return;
  }

  const existingTimer = shuffleTimers.get(auth.room.code);
  if (existingTimer) {
    clearTimeout(existingTimer);
    shuffleTimers.delete(auth.room.code);
  }

  auth.room.status = 'lobby';
  auth.room.assignments = {};
  auth.room.shuffledAt = null;
  for (const p of auth.room.participants) {
    p.hasLeftAfterDraw = false;
    p.hasRevealed = false;
  }
  auth.room.updatedAt = Date.now();
  schedulePersist();
  broadcastState(auth.room);

  res.json({ snapshot: buildSnapshot(auth.room, auth.participant) });
});

app.post('/api/rooms/:code/revealed-ack', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  if (!auth.participant.hasRevealed) {
    auth.participant.hasRevealed = true;
    auth.room.updatedAt = Date.now();
    schedulePersist();
    broadcastState(auth.room);
  }
  res.json({ snapshot: buildSnapshot(auth.room, auth.participant) });
});

app.post('/api/rooms/:code/leave', (req, res) => {
  const auth = getAuthParticipant(req, res);
  if (!auth) return;
  const { room, participant } = auth;

  if (room.status === 'revealed' || room.status === 'shuffling') {
    participant.hasLeftAfterDraw = true;
    room.updatedAt = Date.now();
    schedulePersist();
    broadcastEvent(
      room.code,
      {
        type: 'room:participant_left',
        payload: { name: participant.name, afterDraw: true },
      },
      participant.id,
    );
    broadcastState(room);
    res.json({ ok: true, afterDraw: true });
    return;
  }

  // Lobby leave: remove participant cleanly
  room.participants = room.participants.filter((p) => p.id !== participant.id);
  room.exclusions = room.exclusions.filter((ex) => ex.aId !== participant.id && ex.bId !== participant.id);

  if (room.participants.length === 0) {
    rooms.delete(room.code);
  } else if (participant.isHost) {
    const nextHost = room.participants.find((p) => !p.isManual) ?? room.participants[0];
    nextHost.isHost = true;
    room.hostId = nextHost.id;
  }

  room.updatedAt = Date.now();
  schedulePersist();

  if (rooms.has(room.code)) {
    broadcastEvent(
      room.code,
      {
        type: 'room:participant_left',
        payload: { name: participant.name, afterDraw: false },
      },
      participant.id,
    );
    broadcastState(room);
  }

  res.json({ ok: true, afterDraw: false });
});

// Create HTTP server & attach WebSocket server
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
  if (reqUrl.pathname !== '/ws') {
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, reqUrl);
  });
});

wss.on('connection', (ws: WebSocket, reqUrl: URL) => {
  const roomCode = normalizeRoomCode(reqUrl.searchParams.get('code') || '');
  const token = (reqUrl.searchParams.get('token') || '').trim();
  const room = rooms.get(roomCode);
  const participant = room?.participants.find((p) => p.token === token);

  if (!room || !participant) {
    sendJson(ws, { type: 'room:error', payload: { message: 'Room session not found.' } });
    ws.close(1008, 'Unauthorized');
    return;
  }

  const client: SocketClient = { ws, roomCode, participantId: participant.id };
  let clients = roomClients.get(roomCode);
  if (!clients) {
    clients = new Set<SocketClient>();
    roomClients.set(roomCode, clients);
  }
  clients.add(client);

  // Send immediate snapshot and notify others that this player is online
  sendJson(ws, { type: 'room:state', payload: buildSnapshot(room, participant) });
  broadcastState(room);

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(String(data)) as { type?: string };
      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
      }
    } catch {
      // Ignore malformed client frames
    }
  });

  ws.on('close', () => {
    const currentSet = roomClients.get(roomCode);
    if (currentSet) {
      currentSet.delete(client);
      if (currentSet.size === 0) {
        roomClients.delete(roomCode);
      }
    }
    const activeRoom = rooms.get(roomCode);
    if (activeRoom) {
      broadcastState(activeRoom);
    }
  });
});

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Holly & Ribbon server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
