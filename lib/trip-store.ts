import { buildDemoSplits, buildRajasthanDemoData, FullTripData, generateJoinCode } from './demo-data';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import type {
  Expense,
  ExpenseCategory,
  MemberRole,
  RouteStop,
  SplitType,
  Trip,
  TripMember,
  TripMode,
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
}

const PROFILE_STORAGE_KEY = 'tripsplit_user_profile_v1';

export function getUserProfile(): UserProfile {
  if (typeof window === 'undefined') {
    return { displayName: '', defaultCurrency: 'INR', upiId: '' };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { displayName: '', defaultCurrency: 'INR', upiId: '' };
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return {
      displayName: parsed.displayName ?? '',
      defaultCurrency: parsed.defaultCurrency ?? 'INR',
      upiId: parsed.upiId ?? '',
    };
  } catch {
    return { displayName: '', defaultCurrency: 'INR', upiId: '' };
  }
}

export function saveUserProfile(profile: UserProfile) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export async function createTrip(input: {
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  base_currency: string;
  creator_name: string;
  trip_mode?: TripMode;
}): Promise<{ trip: Trip; member: TripMember }> {
  const join_code = generateJoinCode();
  const tripMode: TripMode = input.trip_mode ?? 'multi_city';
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
      created_at: now,
    };

    const member: TripMember = {
      id: memberId,
      trip_id: tripId,
      display_name: input.creator_name,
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
    })
    .select()
    .single();
  if (tripErr) throw tripErr;

  const { data: member, error: memErr } = await supabase
    .from('trip_members')
    .insert({
      trip_id: trip.id,
      display_name: input.creator_name,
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
  joinedAt?: string
): Promise<{ trip: Trip; member: TripMember }> {
  const code = joinCode.trim().toUpperCase();

  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    const found = Object.values(store).find(
      (d) => d.trip.join_code.toUpperCase() === code
    );
    if (!found) throw new Error(`No trip found with code "${code}".`);

    const existing = found.members.find(
      (m) => m.display_name.toLowerCase() === displayName.trim().toLowerCase()
    );
    if (existing) {
      setStoredMemberId(found.trip.id, existing.id);
      return { trip: found.trip, member: existing };
    }

    const member: TripMember = {
      id: crypto.randomUUID(),
      trip_id: found.trip.id,
      display_name: displayName.trim(),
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

export async function listTrips(): Promise<FullTripData[]> {
  if (!isSupabaseConfigured) {
    const store = readLocalStore();
    return Object.values(store)
      .filter((t) => !isLegacyDemoTrip(t))
      .sort((a, b) => b.trip.created_at.localeCompare(a.trip.created_at));
  }

  const supabase = getSupabaseClient();
  const { data: trips, error } = await supabase
    .from('trips')
    .select('*')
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
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
