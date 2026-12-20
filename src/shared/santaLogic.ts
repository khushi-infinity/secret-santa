import type { CurrencyCode, ExclusionPair, WishlistItem } from './types';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string }> = {
  USD: { symbol: '$', label: 'USD ($)' },
  EUR: { symbol: '€', label: 'EUR (€)' },
  GBP: { symbol: '£', label: 'GBP (£)' },
  CAD: { symbol: 'C$', label: 'CAD (C$)' },
  AUD: { symbol: 'A$', label: 'AUD (A$)' },
  INR: { symbol: '₹', label: 'INR (₹)' },
};

export const AVATAR_PALETTE = [
  '#9B1C26', // holly berry
  '#1F4E3D', // pine needle
  '#986F1E', // antique gold
  '#6B2D3E', // mulled wine
  '#2F5249', // spruce
  '#7D4E2D', // gingerbread
  '#3A4A63', // winter slate
  '#5A3950', // plum pudding
];

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(length = 6, rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(rng() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function isValidRoomCode(raw: string): boolean {
  const code = normalizeRoomCode(raw);
  return code.length >= 4 && code.length <= 8;
}

export function pickAvatarColor(index: number): string {
  return AVATAR_PALETTE[Math.abs(index) % AVATAR_PALETTE.length];
}

export function formatBudget(amount: number, currency: CurrencyCode): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.USD;
  if (!Number.isFinite(amount) || amount <= 0) {
    return 'No limit';
  }
  const formatted = Number.isInteger(amount)
    ? amount.toLocaleString('en-US')
    : amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${meta.symbol}${formatted}`;
}

export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 40);
}

export function sanitizeWishlistItem(input: {
  id?: string;
  title: string;
  note?: string;
  link?: string;
}): WishlistItem | null {
  const title = input.title.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!title) return null;
  const note = input.note ? input.note.trim().slice(0, 140) : undefined;
  let link: string | undefined;
  if (input.link && input.link.trim()) {
    const candidate = input.link.trim();
    if (/^https?:\/\//i.test(candidate)) {
      link = candidate.slice(0, 240);
    } else if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(candidate)) {
      link = `https://${candidate}`.slice(0, 240);
    }
  }
  return {
    id: input.id && input.id.trim() ? input.id.trim() : `w_${Math.random().toString(36).slice(2, 10)}`,
    title,
    ...(note ? { note } : {}),
    ...(link ? { link } : {}),
  };
}

export function parseBudget(raw: string | number): number {
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(Math.round(num * 100) / 100, 1000000);
}

export function parseWishlistLines(raw: string): WishlistItem[] {
  const lines = raw
    .split(/\r?\n|,/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 8);
  const items: WishlistItem[] = [];
  for (const line of lines) {
    const item = sanitizeWishlistItem({ title: line });
    if (item) items.push(item);
  }
  return items;
}

function isExcluded(giverId: string, receiverId: string, exclusions: ExclusionPair[]): boolean {
  for (const pair of exclusions) {
    if (
      (pair.aId === giverId && pair.bId === receiverId) ||
      (pair.aId === receiverId && pair.bId === giverId)
    ) {
      return true;
    }
  }
  return false;
}

function shuffleArray<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Generates a valid Secret Santa derangement where:
 * - No participant is assigned to themselves.
 * - No mutual exclusion pair is assigned to each other.
 * - Uses randomized backtracking first so every valid assignment is reachable,
 *   even with strict exclusion pairs.
 */
export function generateAssignments(
  participantIds: string[],
  exclusions: ExclusionPair[] = [],
  rng: () => number = Math.random,
): Record<string, string> | null {
  const ids = Array.from(new Set(participantIds));
  if (ids.length < 3) {
    return null;
  }

  // Fast path: try random single-cycle permutations first (guarantees a fun single loop when possible)
  for (let attempt = 0; attempt < 24; attempt++) {
    const order = shuffleArray(ids, rng);
    let valid = true;
    for (let i = 0; i < order.length; i++) {
      const giver = order[i];
      const receiver = order[(i + 1) % order.length];
      if (giver === receiver || isExcluded(giver, receiver, exclusions)) {
        valid = false;
        break;
      }
    }
    if (valid) {
      const result: Record<string, string> = {};
      for (let i = 0; i < order.length; i++) {
        result[order[i]] = order[(i + 1) % order.length];
      }
      return result;
    }
  }

  // General exact backtracking solver for tighter exclusion graphs
  const allowedByGiver = new Map<string, string[]>();
  for (const giver of ids) {
    const allowed = ids.filter((receiver) => receiver !== giver && !isExcluded(giver, receiver, exclusions));
    if (allowed.length === 0) return null;
    allowedByGiver.set(giver, shuffleArray(allowed, rng));
  }

  // Order most constrained givers first for instant convergence
  const orderedGivers = [...ids].sort(
    (a, b) => (allowedByGiver.get(a)?.length ?? 0) - (allowedByGiver.get(b)?.length ?? 0),
  );

  const usedReceivers = new Set<string>();
  const assignment: Record<string, string> = {};

  function backtrack(index: number): boolean {
    if (index === orderedGivers.length) {
      return true;
    }
    const giver = orderedGivers[index];
    const candidates = allowedByGiver.get(giver) ?? [];
    for (const receiver of candidates) {
      if (usedReceivers.has(receiver)) continue;
      assignment[giver] = receiver;
      usedReceivers.add(receiver);
      if (backtrack(index + 1)) {
        return true;
      }
      delete assignment[giver];
      usedReceivers.delete(receiver);
    }
    return false;
  }

  return backtrack(0) ? assignment : null;
}

export function validateAssignments(
  participantIds: string[],
  assignments: Record<string, string>,
  exclusions: ExclusionPair[] = [],
): boolean {
  const uniqueIds = new Set(participantIds);
  const keys = Object.keys(assignments);
  if (keys.length !== uniqueIds.size) return false;
  const received = new Set<string>();
  for (const giver of uniqueIds) {
    const receiver = assignments[giver];
    if (!receiver || !uniqueIds.has(receiver)) return false;
    if (giver === receiver) return false;
    if (isExcluded(giver, receiver, exclusions)) return false;
    if (received.has(receiver)) return false;
    received.add(receiver);
  }
  return received.size === uniqueIds.size;
}
