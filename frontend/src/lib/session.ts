import type { RecentBookingEntry, SignedSession } from '@/types';
import { createSignedSession } from './api';

const SESSION_STORAGE_KEY = 'chihuahuenos_signed_session_v2';
const ADMIN_TOKEN_KEY = 'chihuahuenos_admin_jwt';
const RECENT_BOOKINGS_KEY = 'chihuahuenos_recent_bookings_v2';

export async function getOrIssueSignedSession(): Promise<SignedSession> {
  if (typeof window === 'undefined') {
    return { sessionId: 'ssr', sessionToken: '' };
  }

  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SignedSession;
      if (parsed?.sessionId && parsed?.sessionToken?.includes('.')) {
        return parsed;
      }
    }
  } catch {
    // Issue a fresh signed session below
  }

  const issued = await createSignedSession();
  window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(issued));
  return issued;
}

export function clearSignedSession(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
}

export function clearAdminToken(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

export function saveRecentBooking(code: string, email: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(RECENT_BOOKINGS_KEY);
    const list: RecentBookingEntry[] = raw ? JSON.parse(raw) : [];
    const entry: RecentBookingEntry = {
      code: code.toUpperCase(),
      email: email.trim().toLowerCase(),
    };
    const updated = [
      entry,
      ...list.filter((item) => item.code !== entry.code),
    ].slice(0, 8);
    window.localStorage.setItem(RECENT_BOOKINGS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRecentBookings(): RecentBookingEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_BOOKINGS_KEY);
    return raw ? (JSON.parse(raw) as RecentBookingEntry[]) : [];
  } catch {
    return [];
  }
}
