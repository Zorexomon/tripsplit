'use client';

export type AuthRole = 'admin' | 'member';

export interface AuthSession {
  id: string;
  email: string;
  displayName: string;
  role: AuthRole;
  loggedInAt: string;
}

interface StoredUser {
  id: string;
  email: string;
  password: string;
  displayName: string;
  role: AuthRole;
}

const SESSION_KEY = 'tripsplit_auth_session_v1';
const USERS_KEY = 'tripsplit_auth_users_v1';
export const AUTH_CHANGE_EVENT = 'tripsplit_auth_change';

export const ADMIN_CREDENTIALS = {
  email: 'admin@tripsplit.app',
  password: 'admin123',
  displayName: 'Anurag (Admin)',
};

function notifyAuthChange() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
  }
}

function getRegisteredUsers(): StoredUser[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredUser[]) : [];
  } catch {
    return [];
  }
}

export function getAuthSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthSession) : null;
  } catch {
    return null;
  }
}

export function loginWithCredentials(
  emailOrUsername: string,
  password: string
): AuthSession {
  const normalized = emailOrUsername.trim().toLowerCase();

  // Check built-in Admin account
  if (
    (normalized === ADMIN_CREDENTIALS.email || normalized === 'admin') &&
    password === ADMIN_CREDENTIALS.password
  ) {
    const session: AuthSession = {
      id: 'admin-1',
      email: ADMIN_CREDENTIALS.email,
      displayName: ADMIN_CREDENTIALS.displayName,
      role: 'admin',
      loggedInAt: new Date().toISOString(),
    };
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    notifyAuthChange();
    return session;
  }

  // Check registered users
  const users = getRegisteredUsers();
  const matched = users.find(
    (u) => u.email.toLowerCase() === normalized && u.password === password
  );
  if (!matched) {
    throw new Error('Invalid email or password.');
  }

  const session: AuthSession = {
    id: matched.id,
    email: matched.email,
    displayName: matched.displayName,
    role: matched.role,
    loggedInAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  notifyAuthChange();
  return session;
}

export function registerAccount(
  displayName: string,
  email: string,
  password: string
): AuthSession {
  const normalizedEmail = email.trim().toLowerCase();
  if (!displayName.trim() || !normalizedEmail || !password) {
    throw new Error('All fields are required.');
  }
  if (normalizedEmail === ADMIN_CREDENTIALS.email) {
    throw new Error('This email is reserved for the Admin account.');
  }

  const users = getRegisteredUsers();
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists.');
  }

  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    email: normalizedEmail,
    password,
    displayName: displayName.trim(),
    role: 'member',
  };
  users.push(newUser);
  window.localStorage.setItem(USERS_KEY, JSON.stringify(users));

  const session: AuthSession = {
    id: newUser.id,
    email: newUser.email,
    displayName: newUser.displayName,
    role: newUser.role,
    loggedInAt: new Date().toISOString(),
  };
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  notifyAuthChange();
  return session;
}

export function logoutSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_KEY);
  notifyAuthChange();
}
