import type { FullTripData } from './demo-data';

export const LOCAL_STORAGE_KEY = 'tripsplit_local_trips_v1';
const DEMO_STORAGE_KEY = 'tripsplit_demo_trips_v1';

export function readDemoStore(): Record<string, FullTripData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(DEMO_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function writeDemoStore(data: Record<string, FullTripData>, tripId?: string) {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(data));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.postMessage({ tripId });
    ch.close();
  }
}

export function isDemoTrip(tripId: string): boolean {
  if (tripId.startsWith('demo-')) return true;
  const demoStore = readDemoStore();
  return Boolean(demoStore[tripId]);
}

export function isGuestSession(): boolean {
  if (typeof window === 'undefined') return false;
  return !window.localStorage.getItem('tripsplit_auth_session_v1');
}

export function readLocalStore(): Record<string, FullTripData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function writeLocalStore(data: Record<string, FullTripData>, tripId?: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.postMessage({ tripId });
    ch.close();
  }
}

export function getStoredMemberId(tripId: string): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(`tripsplit_member_${tripId}`);
}

export function setStoredMemberId(tripId: string, memberId: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(`tripsplit_member_${tripId}`, memberId);
}
