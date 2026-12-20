import type { CurrencyCode, RoomStatus, SessionSnapshot, WishlistItem } from '../shared/types';

export interface RoomPreview {
  code: string;
  title: string;
  budgetLimit: number;
  currency: CurrencyCode;
  exchangeDate: string;
  status: RoomStatus;
  participantCount: number;
  participantNames: string[];
}

export interface CreateRoomInput {
  title: string;
  hostName: string;
  budgetLimit: number;
  currency: CurrencyCode;
  exchangeDate: string;
  notes: string;
  wishlist: WishlistItem[];
}

export interface JoinRoomInput {
  code: string;
  name: string;
  wishlist: WishlistItem[];
}

export interface AuthResponse {
  token: string;
  snapshot: SessionSnapshot;
}

export interface ManualGuestResponse {
  snapshot: SessionSnapshot;
  guestTicket: {
    participantId: string;
    participantName: string;
    token: string;
  };
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

function authHeader(token: string): Record<string, string> {
  return { 'x-participant-token': token };
}

export function createRoomApi(input: CreateRoomInput): Promise<AuthResponse> {
  return requestJson<AuthResponse>('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function previewRoomApi(code: string): Promise<RoomPreview> {
  return requestJson<RoomPreview>(`/api/rooms/${encodeURIComponent(code)}/preview`);
}

export function joinRoomApi(input: JoinRoomInput): Promise<AuthResponse> {
  return requestJson<AuthResponse>(`/api/rooms/${encodeURIComponent(input.code)}/join`, {
    method: 'POST',
    body: JSON.stringify({ name: input.name, wishlist: input.wishlist }),
  });
}

export function fetchRoomStateApi(code: string, token: string): Promise<{ snapshot: SessionSnapshot }> {
  return requestJson<{ snapshot: SessionSnapshot }>(`/api/rooms/${encodeURIComponent(code)}/state`, {
    headers: authHeader(token),
  });
}

export function updateRoomSettingsApi(
  code: string,
  token: string,
  patch: Partial<{ title: string; budgetLimit: number; currency: CurrencyCode; exchangeDate: string; notes: string }>,
): Promise<{ snapshot: SessionSnapshot }> {
  return requestJson<{ snapshot: SessionSnapshot }>(`/api/rooms/${encodeURIComponent(code)}/settings`, {
    method: 'PATCH',
    headers: authHeader(token),
    body: JSON.stringify(patch),
  });
}

export function updateWishlistApi(
  code: string,
  token: string,
  wishlist: WishlistItem[],
): Promise<{ snapshot: SessionSnapshot }> {
  return requestJson<{ snapshot: SessionSnapshot }>(`/api/rooms/${encodeURIComponent(code)}/wishlist`, {
    method: 'PUT',
    headers: authHeader(token),
    body: JSON.stringify({ wishlist }),
  });
}

export function addManualParticipantApi(
  code: string,
  token: string,
  name: string,
  wishlist: WishlistItem[],
): Promise<ManualGuestResponse> {
  return requestJson<ManualGuestResponse>(`/api/rooms/${encodeURIComponent(code)}/participants`, {
    method: 'POST',
    headers: authHeader(token),
    body: JSON.stringify({ name, wishlist }),
  });
}

export function removeParticipantApi(
  code: string,
  token: string,
  participantId: string,
): Promise<{ snapshot: SessionSnapshot }> {
  return requestJson<{ snapshot: SessionSnapshot }>(
    `/api/rooms/${encodeURIComponent(code)}/participants/${encodeURIComponent(participantId)}`,
    {
      method: 'DELETE',
      headers: authHeader(token),
    },
  );
}

export function toggleExclusionApi(
  code: string,
  token: string,
  aId: string,
  bId: string,
): Promise<{ snapshot: SessionSnapshot }> {
  return requestJson<{ snapshot: SessionSnapshot }>(`/api/rooms/${encodeURIComponent(code)}/exclusions`, {
    method: 'POST',
    headers: authHeader(token),
    body: JSON.stringify({ aId, bId }),
  });
}

export function triggerShuffleApi(
  code: string,
  token: string,
): Promise<{ snapshot: SessionSnapshot; durationMs: number }> {
  return requestJson<{ snapshot: SessionSnapshot; durationMs: number }>(
    `/api/rooms/${encodeURIComponent(code)}/shuffle`,
    {
      method: 'POST',
      headers: authHeader(token),
    },
  );
}

export function resetRoomApi(code: string, token: string): Promise<{ snapshot: SessionSnapshot }> {
  return requestJson<{ snapshot: SessionSnapshot }>(`/api/rooms/${encodeURIComponent(code)}/reset`, {
    method: 'POST',
    headers: authHeader(token),
  });
}

export function markRevealedAckApi(code: string, token: string): Promise<{ snapshot: SessionSnapshot }> {
  return requestJson<{ snapshot: SessionSnapshot }>(`/api/rooms/${encodeURIComponent(code)}/revealed-ack`, {
    method: 'POST',
    headers: authHeader(token),
  });
}

export function leaveRoomApi(code: string, token: string): Promise<{ ok: boolean; afterDraw: boolean }> {
  return requestJson<{ ok: boolean; afterDraw: boolean }>(`/api/rooms/${encodeURIComponent(code)}/leave`, {
    method: 'POST',
    headers: authHeader(token),
  });
}
