import { buildDemoSplits, buildRajasthanDemoData, FullTripData, generateJoinCode } from './demo-data';
import { getAuthSession } from './auth';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import type {
  Expense,
  ExpenseCategory,
  JoinRequest,
  JoinRequestStatus,
  MemberRole,
  RouteStop,
  SplitType,
  Trip,
  TripMember,
  TripMode,
  TripVisibility,
} from './types';

const LOCAL_STORAGE_KEY = 'tripsplit_local_trips_v1';
const DEMO_STORAGE_KEY = 'tripsplit_demo_trips_v1';

function readDemoStore(): Record<string, FullTripData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.sessionStorage.getItem(DEMO_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeDemoStore(data: Record<string, FullTripData>, tripId?: string) {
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

function isGuestSession(): boolean {
  if (typeof window === 'undefined') return false;
  return !window.localStorage.getItem('tripsplit_auth_session_v1');
}

function readLocalStore(): Record<string, FullTripData> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalStore(data: Record<string, FullTripData>, tripId?: string) {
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

export async function createTrip(input: {
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  base_currency: string;
  creator_name: string;
  creator_email?: string;
  trip_mode?: TripMode;
  visibility?: TripVisibility;
}): Promise<{ trip: Trip; member: TripMember }> {
  const join_code = generateJoinCode();
  const tripMode: TripMode = input.trip_mode ?? 'multi_city';
  const visibility: TripVisibility = input.visibility ?? 'private';
  const isSingleCity = tripMode === 'single_city';

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const tripId = crypto.randomUUID();
    const memberId = crypto.randomUUID();
    const now = new Date().toISOString();

    const hasDestination = !isSingleCity && Boolean(input.destination.trim());
    const cleanDestination = isSingleCity
      ? input.origin.trim()
      : input.destination.trim();

    const trip: Trip = {
      id: tripId,
      name: input.name,
      origin: input.origin.trim(),
      destination: cleanDestination,
      start_date: input.start_date,
      end_date: input.end_date,
      base_currency: input.base_currency || 'INR',
      join_code,
      status: 'active',
      trip_mode: tripMode,
      visibility,
      created_at: now,
    };

    const member: TripMember = {
      id: memberId,
      trip_id: tripId,
      display_name: input.creator_name,
      user_email: input.creator_email?.trim().toLowerCase() || null,
      role: 'admin',
      joined_at: now,
      left_at: null,
      is_active: true,
    };

    const stops: RouteStop[] = isSingleCity
      ? []
      : [
          {
            id: crypto.randomUUID(),
            trip_id: tripId,
            order_index: 0,
            position: 1000,
            location_name: input.origin.trim(),
            arrival_at: null,
            departure_at: `${input.start_date}T09:00:00.000Z`,
            duration_text: 'Origin',
            notes: null,
            travel_mode_to_next: hasDestination ? 'car' : null,
          },
        ];

    if (hasDestination) {
      stops.push({
        id: crypto.randomUUID(),
        trip_id: tripId,
        order_index: 1,
        position: 2000,
        location_name: cleanDestination,
        arrival_at: input.end_date ? `${input.end_date}T12:00:00.000Z` : null,
        departure_at: null,
        duration_text: 'Destination',
        notes: null,
        travel_mode_to_next: null,
      });
    }

    store[tripId] = { trip, members: [member], stops, expenses: [] };
    writeLocalStore(store, tripId);
    setStoredMemberId(tripId, memberId);
    return { trip, member };
  }

  const hasDestination = !isSingleCity && Boolean(input.destination.trim());
  const cleanDestination = isSingleCity
    ? input.origin.trim()
    : input.destination.trim();

  const supabase = getSupabaseClient();
  const { data: trip, error: tripErr } = await supabase
    .from('trips')
    .insert({
      name: input.name,
      origin: input.origin.trim(),
      destination: cleanDestination,
      start_date: input.start_date,
      end_date: input.end_date || input.start_date,
      base_currency: input.base_currency || 'INR',
      join_code,
      status: 'active',
      trip_mode: tripMode,
      visibility,
    })
    .select()
    .single();
  if (tripErr) throw tripErr;

  const { data: member, error: memErr } = await supabase
    .from('trip_members')
    .insert({
      trip_id: trip.id,
      display_name: input.creator_name,
      user_email: input.creator_email?.trim().toLowerCase() || null,
      role: 'admin',
      joined_at: new Date().toISOString(),
      is_active: true,
    })
    .select()
    .single();
  if (memErr) throw memErr;

  if (!isSingleCity) {
    const initialStops: Array<Omit<RouteStop, 'id'>> = [
      {
        trip_id: trip.id,
        order_index: 0,
        position: 1000,
        location_name: input.origin.trim(),
        arrival_at: null,
        departure_at: `${input.start_date}T09:00:00.000Z`,
        duration_text: 'Origin',
        notes: null,
        travel_mode_to_next: hasDestination ? 'car' : null,
      },
    ];
    if (hasDestination) {
      initialStops.push({
        trip_id: trip.id,
        order_index: 1,
        position: 2000,
        location_name: cleanDestination,
        arrival_at: input.end_date ? `${input.end_date}T12:00:00.000Z` : null,
        departure_at: null,
        duration_text: 'Destination',
        notes: null,
        travel_mode_to_next: null,
      });
    }

    const { error: stopErr } = await supabase.from('route_stops').insert(initialStops);
    if (stopErr) throw stopErr;
  }

  setStoredMemberId(trip.id, member.id);
  return { trip, member };
}

export async function joinTripByCode(
  joinCode: string,
  displayName: string,
  joinedAt?: string,
  userEmail?: string
): Promise<{ trip: Trip; member: TripMember }> {
  const code = joinCode.trim().toUpperCase();
  const cleanEmail = userEmail?.trim().toLowerCase() || null;

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const found = Object.values(store).find(
      (d) => d.trip.join_code.toUpperCase() === code
    );
    if (!found) throw new Error(`No trip found with code "${code}".`);

    const existing = found.members.find(
      (m) =>
        (cleanEmail && m.user_email?.toLowerCase() === cleanEmail) ||
        m.display_name.toLowerCase() === displayName.trim().toLowerCase()
    );
    if (existing) {
      setStoredMemberId(found.trip.id, existing.id);
      return { trip: found.trip, member: existing };
    }

    const member: TripMember = {
      id: crypto.randomUUID(),
      trip_id: found.trip.id,
      display_name: displayName.trim(),
      user_email: cleanEmail,
      role: 'member',
      joined_at: joinedAt || new Date().toISOString(),
      left_at: null,
      is_active: true,
    };
    found.members.push(member);
    writeLocalStore(store, found.trip.id);
    setStoredMemberId(found.trip.id, member.id);
    return { trip: found.trip, member };
  }

  const supabase = getSupabaseClient();
  const { data: trip, error: tripErr } = await supabase
    .from('trips')
    .select('*')
    .ilike('join_code', code)
    .single();
  if (tripErr || !trip) throw new Error(`No trip found with code "${code}".`);

  const { data: existing } = await supabase
    .from('trip_members')
    .select('*')
    .eq('trip_id', trip.id)
    .ilike('display_name', displayName.trim())
    .maybeSingle();

  if (existing) {
    setStoredMemberId(trip.id, existing.id);
    return { trip, member: existing };
  }

  const { data: member, error: memErr } = await supabase
    .from('trip_members')
    .insert({
      trip_id: trip.id,
      display_name: displayName.trim(),
      user_email: cleanEmail,
      role: 'member',
      joined_at: joinedAt || new Date().toISOString(),
      is_active: true,
    })
    .select()
    .single();
  if (memErr) throw memErr;

  setStoredMemberId(trip.id, member.id);
  return { trip, member };
}

function isLegacyDemoTrip(data: FullTripData): boolean {
  return (
    data.trip.name === 'Rajasthan Royal Circuit' &&
    data.trip.join_code.startsWith('RAJ')
  );
}

export function isTripAccessibleToUser(
  tripData: FullTripData,
  userEmail?: string | null
): boolean {
  const cleanEmail = userEmail?.trim().toLowerCase();
  if (!cleanEmail) return false;
  return tripData.members.some(
    (m) => m.user_email?.trim().toLowerCase() === cleanEmail
  );
}

export async function listTrips(userEmail?: string): Promise<FullTripData[]> {
  const cleanEmail = (userEmail ?? getAuthSession()?.email)?.trim().toLowerCase();
  if (!cleanEmail) return [];

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    return Object.values(store)
      .filter((t) => !isLegacyDemoTrip(t) && isTripAccessibleToUser(t, cleanEmail))
      .sort((a, b) => b.trip.created_at.localeCompare(a.trip.created_at));
  }

  const supabase = getSupabaseClient();
  const { data: memberRows, error: memErr } = await supabase
    .from('trip_members')
    .select('trip_id')
    .ilike('user_email', cleanEmail);

  if (memErr || !memberRows || memberRows.length === 0) return [];

  const tripIds = Array.from(
    new Set(memberRows.map((r) => r.trip_id as string))
  );
  const { data: trips, error } = await supabase
    .from('trips')
    .select('*')
    .in('id', tripIds)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error || !trips) return [];

  const results = await Promise.all(
    (trips as Trip[]).map((t) => fetchFullTrip(t.id))
  );
  return results.filter(
    (r): r is FullTripData => r !== null && !isLegacyDemoTrip(r)
  );
}

export async function fetchFullTrip(tripId: string): Promise<FullTripData | null> {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    const data = demoStore[tripId];
    if (!data) return null;
    return {
      ...data,
      stops: [...data.stops].sort(
        (a, b) => (a.position ?? a.order_index) - (b.position ?? b.order_index)
      ),
      expenses: [...data.expenses].sort((a, b) =>
        a.expense_date.localeCompare(b.expense_date)
      ),
    };
  }

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const data = store[tripId];
    if (!data) return null;
    return {
      ...data,
      stops: [...data.stops].sort(
        (a, b) => (a.position ?? a.order_index) - (b.position ?? b.order_index)
      ),
      expenses: [...data.expenses].sort((a, b) =>
        a.expense_date.localeCompare(b.expense_date)
      ),
    };
  }

  const supabase = getSupabaseClient();
  const [tripRes, membersRes, stopsRes, expRes] = await Promise.all([
    supabase.from('trips').select('*').eq('id', tripId).single(),
    supabase.from('trip_members').select('*').eq('trip_id', tripId).order('joined_at'),
    supabase.from('route_stops').select('*').eq('trip_id', tripId).order('order_index'),
    supabase.from('expenses').select('*, splits:expense_splits(*)').eq('trip_id', tripId).order('expense_date'),
  ]);

  if (tripRes.error || !tripRes.data) return null;
  return {
    trip: tripRes.data as Trip,
    members: (membersRes.data ?? []) as TripMember[],
    stops: (stopsRes.data ?? []) as RouteStop[],
    expenses: (expRes.data ?? []) as Expense[],
  };
}

export async function updateTripStatus(tripId: string, status: 'active' | 'closed') {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[tripId]) {
      demoStore[tripId].trip.status = status;
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;
  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[tripId]) {
      store[tripId].trip.status = status;
      writeLocalStore(store, tripId);
    }
    return;
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('trips').update({ status }).eq('id', tripId);
  if (error) throw error;
}

export async function updateTripDetails(
  tripId: string,
  updates: { destination?: string; end_date?: string }
) {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[tripId]) {
      demoStore[tripId].trip = { ...demoStore[tripId].trip, ...updates };
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;
  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[tripId]) {
      store[tripId].trip = { ...store[tripId].trip, ...updates };
      writeLocalStore(store, tripId);
    }
    return;
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('trips').update(updates).eq('id', tripId);
  if (error) throw error;
}

export async function addMemberManually(
  tripId: string,
  displayName: string,
  role: MemberRole,
  joinedAt: string
) {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[tripId]) {
      demoStore[tripId].members.push({
        id: crypto.randomUUID(),
        trip_id: tripId,
        display_name: displayName.trim(),
        role,
        joined_at: joinedAt,
        left_at: null,
        is_active: true,
      });
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;
  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[tripId]) {
      store[tripId].members.push({
        id: crypto.randomUUID(),
        trip_id: tripId,
        display_name: displayName.trim(),
        role,
        joined_at: joinedAt,
        left_at: null,
        is_active: true,
      });
      writeLocalStore(store, tripId);
    }
    return;
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('trip_members').insert({
    trip_id: tripId,
    display_name: displayName.trim(),
    role,
    joined_at: joinedAt,
    is_active: true,
  });
  if (error) throw error;
}

export async function markMemberLeft(
  tripId: string,
  memberId: string,
  leftAt: string | null
) {
  const isActive = leftAt === null;
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    const m = demoStore[tripId]?.members.find((x) => x.id === memberId);
    if (m) {
      m.left_at = leftAt;
      m.is_active = isActive;
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;
  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const m = store[tripId]?.members.find((x) => x.id === memberId);
    if (m) {
      m.left_at = leftAt;
      m.is_active = isActive;
      writeLocalStore(store, tripId);
    }
    return;
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('trip_members')
    .update({ left_at: leftAt, is_active: isActive })
    .eq('id', memberId);
  if (error) throw error;
}

export async function updateMemberRole(
  tripId: string,
  memberId: string,
  role: MemberRole
) {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    const m = demoStore[tripId]?.members.find((x) => x.id === memberId);
    if (m) {
      m.role = role;
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;
  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const m = store[tripId]?.members.find((x) => x.id === memberId);
    if (m) {
      m.role = role;
      writeLocalStore(store, tripId);
    }
    return;
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('trip_members')
    .update({ role })
    .eq('id', memberId);
  if (error) throw error;
}

export function getMidpointPosition(
  prevPosition: number | undefined,
  nextPosition: number | undefined
): number {
  if (prevPosition !== undefined && nextPosition !== undefined) {
    return (prevPosition + nextPosition) / 2;
  }
  if (prevPosition !== undefined) return prevPosition + 1000;
  if (nextPosition !== undefined) return nextPosition / 2;
  return 1000;
}

export async function saveStopsOrder(tripId: string, stops: RouteStop[]) {
  const normalized = stops.map((s, idx) => ({
    ...s,
    order_index: idx,
    position: (idx + 1) * 1000,
    travel_mode_to_next: idx === stops.length - 1 ? null : s.travel_mode_to_next ?? 'car',
  }));

  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[tripId]) {
      demoStore[tripId].stops = normalized;
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[tripId]) {
      store[tripId].stops = normalized;
      writeLocalStore(store, tripId);
    }
    return;
  }

  const supabase = getSupabaseClient();
  const { error: delErr } = await supabase.from('route_stops').delete().eq('trip_id', tripId);
  if (delErr) throw delErr;

  if (normalized.length > 0) {
    const { error: insErr } = await supabase.from('route_stops').insert(
      normalized.map((s) => ({
        id: s.id,
        trip_id: tripId,
        order_index: s.order_index,
        location_name: s.location_name,
        arrival_at: s.arrival_at,
        departure_at: s.departure_at,
        duration_text: s.duration_text,
        notes: s.notes,
        travel_mode_to_next: s.travel_mode_to_next,
        events: s.events ?? [],
      }))
    );
    if (insErr) throw insErr;
  }
}

export async function addExpense(input: {
  tripId: string;
  title: string;
  amountCents: number;
  category: ExpenseCategory;
  expenseDate: string;
  paidByMemberId: string;
  splitType: SplitType;
  isFixedCost: boolean;
  splits: Array<{ member_id: string; amount_cents: number }>;
}) {
  if (isDemoTrip(input.tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[input.tripId]) {
      const expenseId = crypto.randomUUID();
      demoStore[input.tripId].expenses.push({
        id: expenseId,
        trip_id: input.tripId,
        title: input.title,
        amount_cents: input.amountCents,
        category: input.category,
        expense_date: input.expenseDate,
        paid_by_member_id: input.paidByMemberId,
        split_type: input.splitType,
        is_fixed_cost: input.isFixedCost,
        created_at: new Date().toISOString(),
        splits: input.splits.map((s) => ({
          id: crypto.randomUUID(),
          expense_id: expenseId,
          member_id: s.member_id,
          amount_cents: s.amount_cents,
        })),
      });
      writeDemoStore(demoStore, input.tripId);
    }
    return;
  }
  if (isGuestSession()) return;

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[input.tripId]) {
      const expenseId = crypto.randomUUID();
      store[input.tripId].expenses.push({
        id: expenseId,
        trip_id: input.tripId,
        title: input.title,
        amount_cents: input.amountCents,
        category: input.category,
        expense_date: input.expenseDate,
        paid_by_member_id: input.paidByMemberId,
        split_type: input.splitType,
        is_fixed_cost: input.isFixedCost,
        created_at: new Date().toISOString(),
        splits: input.splits.map((s) => ({
          id: crypto.randomUUID(),
          expense_id: expenseId,
          member_id: s.member_id,
          amount_cents: s.amount_cents,
        })),
      });
      writeLocalStore(store, input.tripId);
    }
    return;
  }

  const supabase = getSupabaseClient();
  const { data: exp, error: expErr } = await supabase
    .from('expenses')
    .insert({
      trip_id: input.tripId,
      title: input.title,
      amount_cents: input.amountCents,
      category: input.category,
      expense_date: input.expenseDate,
      paid_by_member_id: input.paidByMemberId,
      split_type: input.splitType,
      is_fixed_cost: input.isFixedCost,
    })
    .select()
    .single();
  if (expErr) throw expErr;

  const { error: splitErr } = await supabase.from('expense_splits').insert(
    input.splits.map((s) => ({
      expense_id: exp.id,
      member_id: s.member_id,
      amount_cents: s.amount_cents,
    }))
  );
  if (splitErr) throw splitErr;
}

export async function deleteExpense(tripId: string, expenseId: string) {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[tripId]) {
      demoStore[tripId].expenses = demoStore[tripId].expenses.filter(
        (e) => e.id !== expenseId
      );
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[tripId]) {
      store[tripId].expenses = store[tripId].expenses.filter((e) => e.id !== expenseId);
      writeLocalStore(store, tripId);
    }
    return;
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('expenses').delete().eq('id', expenseId);
  if (error) throw error;
}

export async function seedDemoTrip(): Promise<string> {
  const demo = buildRajasthanDemoData();
  const demoStore = readDemoStore();
  const tripId = `demo-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const trip: Trip = { id: tripId, ...demo.trip, created_at: now };
  const members: TripMember[] = demo.members.map((m) => ({
    id: crypto.randomUUID(),
    trip_id: tripId,
    ...m,
  }));
  const stops: RouteStop[] = demo.stops.map((s) => ({
    id: crypto.randomUUID(),
    trip_id: tripId,
    ...s,
  }));
  const expenses: Expense[] = demo.expenses.map((e) => {
    const expId = crypto.randomUUID();
    const splitMemberIds = e.splitMemberIndices.map((idx) => members[idx].id);
    const splits = buildDemoSplits(e.amount_cents, splitMemberIds).map((sp) => ({
      id: crypto.randomUUID(),
      expense_id: expId,
      ...sp,
    }));
    return {
      id: expId,
      trip_id: tripId,
      title: e.title,
      amount_cents: e.amount_cents,
      category: e.category,
      expense_date: e.expense_date,
      paid_by_member_id: members[e.paidByIndex].id,
      split_type: e.splitType,
      is_fixed_cost: e.is_fixed_cost,
      created_at: now,
      splits,
    };
  });

  demoStore[tripId] = { trip, members, stops, expenses };
  writeDemoStore(demoStore, tripId);
  setStoredMemberId(tripId, members[0].id); // Aman (Admin)
  return tripId;
}

export function subscribeToTrip(tripId: string, onChange: () => void): () => void {
  if (!isSupabaseConfigured) {
    if (typeof BroadcastChannel === 'undefined') return () => {};
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.onmessage = (ev) => {
      if (!ev.data?.tripId || ev.data.tripId === tripId) {
        onChange();
      }
    };
    return () => ch.close();
  }

  const supabase = getSupabaseClient();
  const channel = supabase
    .channel(`trip-${tripId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'trips', filter: `id=eq.${tripId}` },
      onChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'trip_members', filter: `trip_id=eq.${tripId}` },
      onChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'route_stops', filter: `trip_id=eq.${tripId}` },
      onChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'expenses', filter: `trip_id=eq.${tripId}` },
      onChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'expense_splits' },
      onChange
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'join_requests', filter: `trip_id=eq.${tripId}` },
      onChange
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

const JOIN_REQUESTS_LOCAL_KEY = 'tripsplit_join_requests_v1';
export const JOIN_REQUESTS_CHANGE_EVENT = 'tripsplit_join_requests_change';

function readLocalJoinRequests(): JoinRequest[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(JOIN_REQUESTS_LOCAL_KEY);
    return raw ? (JSON.parse(raw) as JoinRequest[]) : [];
  } catch {
    return [];
  }
}

function writeLocalJoinRequests(requests: JoinRequest[], tripId?: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(JOIN_REQUESTS_LOCAL_KEY, JSON.stringify(requests));
  window.dispatchEvent(new Event(JOIN_REQUESTS_CHANGE_EVENT));
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.postMessage({ type: 'join_requests', tripId });
    ch.close();
  }
}

export function subscribeToPublicTrips(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const cleanups: Array<() => void> = [];

  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.onmessage = () => onChange();
    cleanups.push(() => ch.close());
  }

  const onStorage = (ev: StorageEvent) => {
    if (!ev.key || ev.key === LOCAL_STORAGE_KEY || ev.key === JOIN_REQUESTS_LOCAL_KEY) {
      onChange();
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  if (isSupabaseConfigured) {
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel('public-trips-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trips' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'trip_members' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'join_requests' }, onChange)
      .subscribe();
    cleanups.push(() => {
      supabase.removeChannel(channel);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

export async function updateTripVisibility(
  tripId: string,
  visibility: TripVisibility
) {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[tripId]) {
      demoStore[tripId].trip.visibility = visibility;
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;
  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[tripId]) {
      store[tripId].trip.visibility = visibility;
      writeLocalStore(store, tripId);
    }
    return;
  }
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('trips')
    .update({ visibility })
    .eq('id', tripId);
  if (error) throw error;
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.postMessage({ tripId, visibility });
    ch.close();
  }
}

export interface PublicTripSummary {
  trip: Trip;
  memberCount: number;
  stopNames: string[];
  isAlreadyMember: boolean;
}

export async function listPublicTripsBatch(
  offset: number,
  limit = 6,
  currentUserEmail?: string
): Promise<{ items: PublicTripSummary[]; hasMore: boolean }> {
  const emailLower = currentUserEmail?.trim().toLowerCase() || null;

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const allPublic = Object.values(store)
      .filter((d) => !isLegacyDemoTrip(d) && d.trip.visibility === 'public')
      .sort((a, b) => b.trip.created_at.localeCompare(a.trip.created_at));

    const slice = allPublic.slice(offset, offset + limit);
    return {
      items: slice.map((d) => ({
        trip: d.trip,
        memberCount: d.members.length,
        stopNames: [...d.stops]
          .sort((a, b) => (a.position ?? a.order_index) - (b.position ?? b.order_index))
          .map((s) => s.location_name),
        isAlreadyMember: emailLower
          ? d.members.some((m) => m.user_email?.toLowerCase() === emailLower)
          : false,
      })),
      hasMore: offset + limit < allPublic.length,
    };
  }

  const supabase = getSupabaseClient();
  // Fetch limit + 1 rows to know whether more batches exist
  const { data: trips, error } = await supabase
    .from('trips')
    .select('*')
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit);

  if (error || !trips) return { items: [], hasMore: false };

  const hasMore = trips.length > limit;
  const pageTrips = (trips as Trip[]).slice(0, limit);
  if (pageTrips.length === 0) return { items: [], hasMore: false };

  const tripIds = pageTrips.map((t) => t.id);
  const [membersRes, stopsRes] = await Promise.all([
    supabase
      .from('trip_members')
      .select('trip_id, user_email')
      .in('trip_id', tripIds),
    supabase
      .from('route_stops')
      .select('trip_id, location_name, order_index, position')
      .in('trip_id', tripIds),
  ]);

  const membersData = (membersRes.data ?? []) as Array<{
    trip_id: string;
    user_email?: string | null;
  }>;
  const stopsData = (stopsRes.data ?? []) as Array<{
    trip_id: string;
    location_name: string;
    order_index: number;
    position?: number;
  }>;

  const items: PublicTripSummary[] = pageTrips.map((trip) => {
    const tMembers = membersData.filter((m) => m.trip_id === trip.id);
    const tStops = stopsData
      .filter((s) => s.trip_id === trip.id)
      .sort((a, b) => (a.position ?? a.order_index) - (b.position ?? b.order_index));

    return {
      trip,
      memberCount: tMembers.length,
      stopNames: tStops.map((s) => s.location_name),
      isAlreadyMember: emailLower
        ? tMembers.some((m) => m.user_email?.toLowerCase() === emailLower)
        : false,
    };
  });

  return { items, hasMore };
}

export interface TravelFriend {
  key: string;
  displayName: string;
  email: string | null;
  sharedTrips: Array<{ id: string; name: string; status: Trip['status']; joinCode: string }>;
}

export async function listTravelFriends(
  currentEmail?: string,
  currentDisplayName?: string
): Promise<TravelFriend[]> {
  const allTrips = await listTrips();
  const meEmail = currentEmail?.trim().toLowerCase() || null;
  const meName = currentDisplayName?.trim().toLowerCase() || null;

  const friendMap = new Map<string, TravelFriend>();

  for (const { trip, members } of allTrips) {
    // Only consider trips the user is part of (when email is known)
    const userInTrip = meEmail
      ? members.some(
          (m) =>
            m.user_email?.toLowerCase() === meEmail ||
            (meName && m.display_name.toLowerCase() === meName)
        )
      : true;
    if (!userInTrip) continue;

    for (const m of members) {
      const mEmail = m.user_email?.trim().toLowerCase() || null;
      const mName = m.display_name.trim();
      const isSelf =
        (meEmail && mEmail === meEmail) ||
        (!mEmail && meName && mName.toLowerCase() === meName);
      if (isSelf) continue;

      const key = mEmail || `name:${mName.toLowerCase()}`;
      const existing = friendMap.get(key);
      const tripRef = {
        id: trip.id,
        name: trip.name,
        status: trip.status,
        joinCode: trip.join_code,
      };
      if (existing) {
        if (!existing.sharedTrips.some((t) => t.id === trip.id)) {
          existing.sharedTrips.push(tripRef);
        }
      } else {
        friendMap.set(key, {
          key,
          displayName: mName,
          email: mEmail,
          sharedTrips: [tripRef],
        });
      }
    }
  }

  return Array.from(friendMap.values()).sort(
    (a, b) => b.sharedTrips.length - a.sharedTrips.length
  );
}

export async function requestToJoinTrip(
  tripId: string,
  requesterName: string,
  requesterEmail: string
): Promise<JoinRequest> {
  const cleanEmail = requesterEmail.trim().toLowerCase();
  const cleanName = requesterName.trim();

  if (!isSupabaseConfigured) {
    const all = readLocalJoinRequests();
    const existing = all.find(
      (r) =>
        r.trip_id === tripId &&
        r.requester_email.toLowerCase() === cleanEmail &&
        r.status === 'pending'
    );
    if (existing) return existing;

    const req: JoinRequest = {
      id: crypto.randomUUID(),
      trip_id: tripId,
      requester_name: cleanName,
      requester_email: cleanEmail,
      status: 'pending',
      created_at: new Date().toISOString(),
    };
    all.push(req);
    writeLocalJoinRequests(all, tripId);
    return req;
  }

  const supabase = getSupabaseClient();
  const { data: existing } = await supabase
    .from('join_requests')
    .select('*')
    .eq('trip_id', tripId)
    .ilike('requester_email', cleanEmail)
    .eq('status', 'pending')
    .maybeSingle();

  if (existing) return existing as JoinRequest;

  const { data, error } = await supabase
    .from('join_requests')
    .insert({
      trip_id: tripId,
      requester_name: cleanName,
      requester_email: cleanEmail,
      status: 'pending',
    })
    .select()
    .single();
  if (error) throw error;
  return data as JoinRequest;
}

export async function fetchJoinRequests(tripId: string): Promise<JoinRequest[]> {
  if (isDemoTrip(tripId)) return [];
  if (!isSupabaseConfigured) {
    return readLocalJoinRequests().filter(
      (r) => r.trip_id === tripId && r.status === 'pending'
    );
  }
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('join_requests')
    .select('*')
    .eq('trip_id', tripId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return data as JoinRequest[];
}

export async function listMyJoinRequestTripIds(
  requesterEmail: string
): Promise<Record<string, JoinRequestStatus>> {
  const cleanEmail = requesterEmail.trim().toLowerCase();
  if (!cleanEmail) return {};

  if (!isSupabaseConfigured) {
    const map: Record<string, JoinRequestStatus> = {};
    for (const r of readLocalJoinRequests()) {
      if (r.requester_email.toLowerCase() === cleanEmail) {
        map[r.trip_id] = r.status;
      }
    }
    return map;
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('join_requests')
    .select('trip_id, status')
    .ilike('requester_email', cleanEmail);
  if (error || !data) return {};

  const map: Record<string, JoinRequestStatus> = {};
  for (const row of data as Array<{ trip_id: string; status: JoinRequestStatus }>) {
    map[row.trip_id] = row.status;
  }
  return map;
}

export async function respondToJoinRequest(
  request: JoinRequest,
  action: 'approved' | 'declined'
) {
  if (!isSupabaseConfigured) {
    const all = readLocalJoinRequests().map((r) =>
      r.id === request.id ? { ...r, status: action } : r
    );
    writeLocalJoinRequests(all, request.trip_id);

    if (action === 'approved') {
      const store = readLocalStore();
      const tripData = store[request.trip_id];
      if (tripData) {
        const exists = tripData.members.some(
          (m) =>
            m.user_email?.toLowerCase() === request.requester_email.toLowerCase()
        );
        if (!exists) {
          tripData.members.push({
            id: crypto.randomUUID(),
            trip_id: request.trip_id,
            display_name: request.requester_name,
            user_email: request.requester_email.toLowerCase(),
            role: 'member',
            joined_at: new Date().toISOString(),
            left_at: null,
            is_active: true,
          });
          writeLocalStore(store, request.trip_id);
        }
      }
    }
    return;
  }

  const supabase = getSupabaseClient();
  const { error: updErr } = await supabase
    .from('join_requests')
    .update({ status: action })
    .eq('id', request.id);
  if (updErr) throw updErr;

  if (action === 'approved') {
    const { data: existing } = await supabase
      .from('trip_members')
      .select('id')
      .eq('trip_id', request.trip_id)
      .ilike('user_email', request.requester_email)
      .maybeSingle();

    if (!existing) {
      const { error: insErr } = await supabase.from('trip_members').insert({
        trip_id: request.trip_id,
        display_name: request.requester_name,
        user_email: request.requester_email.toLowerCase(),
        role: 'member',
        joined_at: new Date().toISOString(),
        is_active: true,
      });
      if (insErr) throw insErr;
    }
  }
}

export interface AdminPendingJoinRequest {
  request: JoinRequest;
  tripName: string;
}

export async function fetchPendingJoinRequestsForAdmin(
  adminEmail: string
): Promise<AdminPendingJoinRequest[]> {
  const cleanEmail = adminEmail.trim().toLowerCase();
  if (!cleanEmail) return [];

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const adminTripNames = new Map<string, string>();
    for (const data of Object.values(store)) {
      if (isLegacyDemoTrip(data)) continue;
      const isAdmin = data.members.some(
        (m) =>
          m.role === 'admin' &&
          m.user_email?.trim().toLowerCase() === cleanEmail
      );
      if (isAdmin) {
        adminTripNames.set(data.trip.id, data.trip.name);
      }
    }
    if (adminTripNames.size === 0) return [];
    return readLocalJoinRequests()
      .filter((r) => r.status === 'pending' && adminTripNames.has(r.trip_id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((request) => ({
        request,
        tripName: adminTripNames.get(request.trip_id) ?? 'Group Trip',
      }));
  }

  const supabase = getSupabaseClient();
  const { data: adminMembers, error: memErr } = await supabase
    .from('trip_members')
    .select('trip_id')
    .ilike('user_email', cleanEmail)
    .eq('role', 'admin');

  if (memErr || !adminMembers || adminMembers.length === 0) return [];

  const tripIds = Array.from(
    new Set(adminMembers.map((m) => m.trip_id as string))
  );

  const [reqsRes, tripsRes] = await Promise.all([
    supabase
      .from('join_requests')
      .select('*')
      .in('trip_id', tripIds)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
    supabase.from('trips').select('id, name').in('id', tripIds),
  ]);

  if (reqsRes.error || !reqsRes.data) return [];
  const nameMap = new Map<string, string>(
    ((tripsRes.data ?? []) as Array<{ id: string; name: string }>).map((t) => [
      t.id,
      t.name,
    ])
  );

  return (reqsRes.data as JoinRequest[]).map((request) => ({
    request,
    tripName: nameMap.get(request.trip_id) ?? 'Group Trip',
  }));
}

export function subscribeToAdminJoinRequests(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const cleanups: Array<() => void> = [];

  window.addEventListener(JOIN_REQUESTS_CHANGE_EVENT, onChange);
  cleanups.push(() => window.removeEventListener(JOIN_REQUESTS_CHANGE_EVENT, onChange));

  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.onmessage = () => onChange();
    cleanups.push(() => ch.close());
  }

  const onStorage = (ev: StorageEvent) => {
    if (!ev.key || ev.key === JOIN_REQUESTS_LOCAL_KEY || ev.key === LOCAL_STORAGE_KEY) {
      onChange();
    }
  };
  window.addEventListener('storage', onStorage);
  cleanups.push(() => window.removeEventListener('storage', onStorage));

  if (isSupabaseConfigured) {
    const supabase = getSupabaseClient();
    const channel = supabase
      .channel('admin-join-requests-feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'join_requests' }, onChange)
      .subscribe();
    cleanups.push(() => {
      supabase.removeChannel(channel);
    });
  }

  return () => {
    for (const fn of cleanups) fn();
  };
}

export async function deleteTrip(tripId: string): Promise<void> {
  if (isDemoTrip(tripId)) {
    const demoStore = readDemoStore();
    if (demoStore[tripId]) {
      delete demoStore[tripId];
      writeDemoStore(demoStore, tripId);
    }
    return;
  }
  if (isGuestSession()) return;

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    if (store[tripId]) {
      delete store[tripId];
      writeLocalStore(store, tripId);
    }
    const filteredReqs = readLocalJoinRequests().filter(
      (r) => r.trip_id !== tripId
    );
    writeLocalJoinRequests(filteredReqs, tripId);
    return;
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.from('trips').delete().eq('id', tripId);
  if (error) throw error;
  if (typeof BroadcastChannel !== 'undefined') {
    const ch = new BroadcastChannel('tripsplit_sync');
    ch.postMessage({ tripId, deleted: true });
    ch.close();
  }
}
