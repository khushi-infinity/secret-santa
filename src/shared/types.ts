export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'INR';

export type RoomStatus = 'lobby' | 'shuffling' | 'revealed';

export interface WishlistItem {
  id: string;
  title: string;
  note?: string;
  link?: string;
}

export interface ExclusionPair {
  aId: string;
  bId: string;
}

export interface ParticipantPublic {
  id: string;
  name: string;
  isHost: boolean;
  isManual: boolean;
  wishlistCount: number;
  wishlist: WishlistItem[];
  joinedAt: number;
  hasLeftAfterDraw: boolean;
  hasRevealed: boolean;
  avatarColor: string;
  connected: boolean;
}

export interface AssignmentView {
  recipientId: string;
  recipientName: string;
  recipientWishlist: WishlistItem[];
  budgetLimit: number;
  currency: CurrencyCode;
  exchangeDate: string;
  drawnAt: number;
}

export interface RoomPublicState {
  code: string;
  title: string;
  budgetLimit: number;
  currency: CurrencyCode;
  exchangeDate: string;
  notes: string;
  status: RoomStatus;
  hostId: string;
  participants: ParticipantPublic[];
  exclusions: ExclusionPair[];
  shuffledAt: number | null;
  roundNumber: number;
}

export interface SessionSnapshot {
  room: RoomPublicState;
  me: {
    id: string;
    name: string;
    isHost: boolean;
    hasLeftAfterDraw: boolean;
    hasRevealed: boolean;
    wishlist: WishlistItem[];
    assignment: AssignmentView | null;
  };
}

export interface SavedRoomTicket {
  roomCode: string;
  roomTitle: string;
  participantId: string;
  participantName: string;
  token: string;
  isHost: boolean;
  leftAt?: number;
  savedAt: number;
}

export type ServerWsEvent =
  | { type: 'room:state'; payload: SessionSnapshot }
  | { type: 'room:shuffle_started'; payload: { names: string[]; startedAt: number; roundNumber: number; durationMs: number } }
  | { type: 'room:revealed'; payload: SessionSnapshot }
  | { type: 'room:participant_joined'; payload: { name: string } }
  | { type: 'room:participant_left'; payload: { name: string; afterDraw: boolean } }
  | { type: 'room:error'; payload: { message: string } };
