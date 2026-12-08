import { getAuthSession } from './auth';

export interface UserProfile {
  displayName: string;
  defaultCurrency: string;
  upiId: string;
  avatarUrl?: string;
  phone?: string;
  contactEmail?: string;
  whatsapp?: string;
}

const PROFILE_STORAGE_KEY = 'tripsplit_user_profile_v1';
const PROFILE_DIRECTORY_KEY = 'tripsplit_profile_directory_v1';
export const PROFILE_CHANGE_EVENT = 'tripsplit_profile_change';

function getProfileStorageKey(email?: string | null): string {
  const clean = email?.trim().toLowerCase();
  return clean ? `${PROFILE_STORAGE_KEY}_${clean}` : PROFILE_STORAGE_KEY;
}

export function getUserProfile(email?: string | null): UserProfile {
  if (typeof window === 'undefined') {
    return {
      displayName: '',
      defaultCurrency: 'INR',
      upiId: '',
      avatarUrl: '',
      phone: '',
      contactEmail: '',
      whatsapp: '',
    };
  }
  try {
    const activeEmail = email ?? getAuthSession()?.email;
    const raw =
      window.localStorage.getItem(getProfileStorageKey(activeEmail)) ??
      window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) {
      return {
        displayName: '',
        defaultCurrency: 'INR',
        upiId: '',
        avatarUrl: '',
        phone: '',
        contactEmail: activeEmail ?? '',
        whatsapp: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      displayName: parsed.displayName ?? '',
      defaultCurrency: parsed.defaultCurrency ?? 'INR',
      upiId: parsed.upiId ?? '',
      avatarUrl: parsed.avatarUrl ?? '',
      phone: parsed.phone ?? '',
      contactEmail: parsed.contactEmail ?? activeEmail ?? '',
      whatsapp: parsed.whatsapp ?? '',
    };
  } catch {
    return {
      displayName: '',
      defaultCurrency: 'INR',
      upiId: '',
      avatarUrl: '',
      phone: '',
      contactEmail: '',
      whatsapp: '',
    };
  }
}

export function getProfileDirectory(): Record<string, UserProfile> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PROFILE_DIRECTORY_KEY);
    return raw ? (JSON.parse(raw) as Record<string, UserProfile>) : {};
  } catch {
    return {};
  }
}

export function getAvatarForMember(
  email?: string | null,
  displayName?: string | null
): string | undefined {
  const dir = getProfileDirectory();
  const cleanEmail = email?.trim().toLowerCase();
  if (cleanEmail && dir[cleanEmail]?.avatarUrl) {
    return dir[cleanEmail].avatarUrl;
  }
  const cleanName = displayName?.trim().toLowerCase();
  if (cleanName) {
    const byName = Object.values(dir).find(
      (p) => p.displayName?.trim().toLowerCase() === cleanName && p.avatarUrl
    );
    if (byName?.avatarUrl) return byName.avatarUrl;
  }
  return undefined;
}

export function saveUserProfile(profile: UserProfile, email?: string | null) {
  if (typeof window === 'undefined') return;
  const activeEmail = (email ?? getAuthSession()?.email)?.trim().toLowerCase();
  window.localStorage.setItem(
    getProfileStorageKey(activeEmail),
    JSON.stringify(profile)
  );
  if (activeEmail) {
    const dir = getProfileDirectory();
    dir[activeEmail] = profile;
    window.localStorage.setItem(PROFILE_DIRECTORY_KEY, JSON.stringify(dir));
  }
  window.dispatchEvent(new Event(PROFILE_CHANGE_EVENT));
}
