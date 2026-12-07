export type TripStatus = 'active' | 'closed';
export type TripMode = 'multi_city' | 'single_city';
export type TripVisibility = 'private' | 'public';
export type JoinRequestStatus = 'pending' | 'approved' | 'declined';
export type MemberRole = 'admin' | 'member';
export type TravelMode = 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk';
export type ExpenseCategory =
  | 'stay'
  | 'food'
  | 'transport'
  | 'activities'
  | 'shopping'
  | 'other';
export type SplitType = 'equal' | 'exact';

export interface Trip {
  id: string;
  name: string;
  origin: string;
  destination: string;
  start_date: string;
  end_date: string;
  base_currency: string;
  join_code: string;
  status: TripStatus;
  trip_mode?: TripMode;
  visibility?: TripVisibility;
  created_at: string;
}

export interface JoinRequest {
  id: string;
  trip_id: string;
  requester_name: string;
  requester_email: string;
  status: JoinRequestStatus;
  created_at: string;
}

export interface StopEvent {
  id: string;
  title: string;
  date?: string | null;
  time?: string | null;
  notes?: string | null;
}

export interface TripMember {
  id: string;
  trip_id: string;
  display_name: string;
  user_email?: string | null;
  role: MemberRole;
  joined_at: string;
  left_at: string | null;
  is_active: boolean;
}

export interface RouteStop {
  id: string;
  trip_id: string;
  order_index: number;
  position?: number;
  location_name: string;
  arrival_at: string | null;
  departure_at: string | null;
  duration_text: string | null;
  notes: string | null;
  travel_mode_to_next: TravelMode | null;
  events?: StopEvent[];
}

export interface ExpenseSplit {
  id: string;
  expense_id: string;
  member_id: string;
  amount_cents: number;
}

export interface Expense {
  id: string;
  trip_id: string;
  title: string;
  amount_cents: number;
  category: ExpenseCategory;
  expense_date: string;
  paid_by_member_id: string;
  split_type: SplitType;
  is_fixed_cost: boolean;
  created_at: string;
  splits?: ExpenseSplit[];
}

export interface MemberBalance {
  memberId: string;
  displayName: string;
  totalPaidCents: number;
  totalConsumedCents: number;
  netBalanceCents: number; // positive = owed money, negative = owes money
}

export interface SettlementTransaction {
  fromMemberId: string;
  fromName: string;
  toMemberId: string;
  toName: string;
  amountCents: number;
}
