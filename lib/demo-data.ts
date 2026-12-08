import { splitEqually } from './settlement';
import type { Expense, RouteStop, Trip, TripMember } from './types';

export interface FullTripData {
  trip: Trip;
  members: TripMember[];
  stops: RouteStop[];
  expenses: Expense[];
}

export function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export function buildRajasthanDemoData(): {
  trip: Omit<Trip, 'id' | 'created_at'>;
  members: Array<Omit<TripMember, 'id' | 'trip_id'>>;
  stops: Array<Omit<RouteStop, 'id' | 'trip_id'>>;
  expenses: Array<{
    title: string;
    amount_cents: number;
    category: Expense['category'];
    expense_date: string;
    paidByIndex: number;
    splitType: 'equal' | 'exact';
    is_fixed_cost: boolean;
    splitMemberIndices: number[];
  }>;
} {
  return {
    trip: {
      name: 'Rajasthan Royal Circuit',
      origin: 'Delhi',
      destination: 'Udaipur',
      start_date: '2026-12-01',
      end_date: '2026-12-06',
      base_currency: 'INR',
      join_code: `RAJ${Math.floor(100 + Math.random() * 900)}`,
      status: 'active',
    },
    members: [
      {
        display_name: 'Aman',
        role: 'admin',
        joined_at: '2026-12-01T08:00:00.000Z',
        left_at: null,
        is_active: true,
      },
      {
        display_name: 'Riya',
        role: 'member',
        joined_at: '2026-12-01T08:15:00.000Z',
        left_at: null,
        is_active: true,
      },
      {
        display_name: 'Karan',
        role: 'member',
        joined_at: '2026-12-01T08:30:00.000Z',
        left_at: null,
        is_active: true,
      },
      {
        display_name: 'Neha (Late Joiner)',
        role: 'member',
        joined_at: '2026-12-04T09:00:00.000Z',
        left_at: null,
        is_active: true,
      },
    ],
    stops: [
      {
        order_index: 0,
        location_name: 'Delhi',
        arrival_at: null,
        departure_at: '2026-12-01T06:00:00.000Z',
        duration_text: 'Origin',
        notes: 'Catch morning Shatabdi Express from New Delhi station.',
        travel_mode_to_next: 'train',
      },
      {
        order_index: 1,
        location_name: 'Jaipur',
        arrival_at: '2026-12-01T10:30:00.000Z',
        departure_at: '2026-12-03T09:00:00.000Z',
        duration_text: '2 nights',
        notes: 'Amber Fort, Hawa Mahal & Chokhi Dhani dinner.',
        travel_mode_to_next: 'car',
      },
      {
        order_index: 2,
        location_name: 'Ajmer',
        arrival_at: '2026-12-03T11:30:00.000Z',
        departure_at: '2026-12-03T16:00:00.000Z',
        duration_text: '4.5 hours',
        notes: 'Added mid-trip! Quick stopover before Pushkar.',
        travel_mode_to_next: 'car',
      },
      {
        order_index: 3,
        location_name: 'Pushkar',
        arrival_at: '2026-12-03T16:45:00.000Z',
        departure_at: '2026-12-05T08:00:00.000Z',
        duration_text: '2 nights',
        notes: 'Neha joins on Day 4. Scooter rental & sunset at Savitri Hill.',
        travel_mode_to_next: 'bus',
      },
      {
        order_index: 4,
        location_name: 'Udaipur',
        arrival_at: '2026-12-05T13:30:00.000Z',
        departure_at: '2026-12-06T20:00:00.000Z',
        duration_text: '2 days',
        notes: 'City Palace, Lake Pichola boat ride & farewell dinner.',
        travel_mode_to_next: null,
      },
    ],
    expenses: [
      {
        title: 'Jaipur Heritage Hotel (Fixed Booking)',
        amount_cents: 900000,
        category: 'stay',
        expense_date: '2026-12-01',
        paidByIndex: 0,
        splitType: 'equal',
        is_fixed_cost: true,
        splitMemberIndices: [0, 1, 2],
      },
      {
        title: 'Jaipur Rooftop Dinner',
        amount_cents: 240000,
        category: 'food',
        expense_date: '2026-12-02',
        paidByIndex: 1,
        splitType: 'equal',
        is_fixed_cost: false,
        splitMemberIndices: [0, 1, 2],
      },
      {
        title: 'Jaipur to Pushkar Cab',
        amount_cents: 360000,
        category: 'transport',
        expense_date: '2026-12-03',
        paidByIndex: 0,
        splitType: 'equal',
        is_fixed_cost: false,
        splitMemberIndices: [0, 1, 2],
      },
      {
        title: 'Pushkar Scooter Rental (All 4)',
        amount_cents: 120000,
        category: 'transport',
        expense_date: '2026-12-04',
        paidByIndex: 2,
        splitType: 'equal',
        is_fixed_cost: false,
        splitMemberIndices: [0, 1, 2, 3],
      },
      {
        title: 'Lake Pichola Boating & Tickets',
        amount_cents: 200000,
        category: 'activities',
        expense_date: '2026-12-05',
        paidByIndex: 3,
        splitType: 'equal',
        is_fixed_cost: false,
        splitMemberIndices: [0, 1, 2, 3],
      },
    ],
  };
}

export function buildDemoSplits(
  amountCents: number,
  memberIds: string[]
): Array<{ member_id: string; amount_cents: number }> {
  const map = splitEqually(amountCents, memberIds);
  return Object.entries(map).map(([member_id, amount_cents]) => ({
    member_id,
    amount_cents,
  }));
}
