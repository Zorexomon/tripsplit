'use client';

import React, { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  Shield,
  UserPlus,
  UserMinus,
  RotateCcw,
  Users,
  Globe,
  Lock,
  X,
} from 'lucide-react';
import {
  addMemberManually,
  fetchJoinRequests,
  markMemberLeft,
  respondToJoinRequest,
  updateMemberRole,
  updateTripVisibility,
} from '@/lib/trip-store';
import type {
  JoinRequest,
  MemberRole,
  Trip,
  TripMember,
  TripVisibility,
} from '@/lib/types';

interface MembersPanelProps {
  trip: Trip;
  members: TripMember[];
  currentMember: TripMember | null;
  onRefresh: () => void;
}

export default function MembersPanel({
  trip,
  members,
  currentMember,
  onRefresh,
}: MembersPanelProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<MemberRole>('member');
  const [newJoinedAt, setNewJoinedAt] = useState(trip.start_date);
  const [adding, setAdding] = useState(false);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);
  const [togglingVisibility, setTogglingVisibility] = useState(false);

  const isAdmin = currentMember?.role === 'admin';

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    fetchJoinRequests(trip.id).then((reqs) => {
      if (!cancelled) setJoinRequests(reqs);
    });
    return () => {
      cancelled = true;
    };
  }, [trip.id, isAdmin, members.length]);

  async function handleVisibilityToggle() {
    setTogglingVisibility(true);
    try {
      const next: TripVisibility =
        trip.visibility === 'public' ? 'private' : 'public';
      await updateTripVisibility(trip.id, next);
      onRefresh();
    } finally {
      setTogglingVisibility(false);
    }
  }

  async function handleJoinRequestAction(
    req: JoinRequest,
    action: 'approved' | 'declined'
  ) {
    await respondToJoinRequest(req, action);
    setJoinRequests((prev) => prev.filter((r) => r.id !== req.id));
    onRefresh();
  }

  function copyCode() {
    navigator.clipboard.writeText(trip.join_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  function copyInviteLink() {
    const url = `${window.location.origin}/?join=${trip.join_code}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await addMemberManually(
        trip.id,
        newName,
        newRole,
        `${newJoinedAt || trip.start_date}T10:00:00.000Z`
      );
      setNewName('');
      onRefresh();
    } finally {
      setAdding(false);
    }
  }

  async function handleLeaveToggle(m: TripMember) {
    if (m.is_active) {
      const defaultDate = new Date().toISOString().slice(0, 10);
      const exitDate = window.prompt(
        `Enter exit date (YYYY-MM-DD) for ${m.display_name}. They won't be charged for expenses after this date:`,
        defaultDate
      );
      if (!exitDate) return;
      await markMemberLeft(trip.id, m.id, `${exitDate}T18:00:00.000Z`);
    } else {
      await markMemberLeft(trip.id, m.id, null);
    }
    onRefresh();
  }

  async function handleRoleToggle(m: TripMember) {
    const nextRole: MemberRole = m.role === 'admin' ? 'member' : 'admin';
    await updateMemberRole(trip.id, m.id, nextRole);
    onRefresh();
  }

  return (
    <div className="space-y-6">
      {/* Invite Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="mb-1 text-sm font-bold text-slate-900">Invite Group Members</h3>
        <p className="mb-3 text-xs text-slate-500">
          Share this code or invite link so friends can join from their own device.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm font-bold tracking-widest text-indigo-700">
            {trip.join_code}
            <button
              onClick={copyCode}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
              title="Copy join code"
            >
              {copiedCode ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <button
            onClick={copyInviteLink}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'Invite Link Copied!' : 'Copy Invite Link'}
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={handleVisibilityToggle}
              disabled={togglingVisibility}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                trip.visibility === 'public'
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {trip.visibility === 'public' ? (
                <>
                  <Globe className="h-3.5 w-3.5" /> Public in Socials
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" /> Private Trip
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Pending Join Requests (Admin Only) */}
      {isAdmin && joinRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            Pending Join Requests ({joinRequests.length})
          </h3>
          <div className="space-y-2">
            {joinRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {req.requester_name}
                  </p>
                  <p className="text-xs text-slate-500">{req.requester_email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleJoinRequestAction(req, 'approved')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJoinRequestAction(req, 'declined')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Member List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-600" />
            <h3 className="text-base font-bold text-slate-900">
              Trip Members ({members.length})
            </h3>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {members.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${
                    m.is_active
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {m.display_name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        m.is_active ? 'text-slate-900' : 'text-slate-400 line-through'
                      }`}
                    >
                      {m.display_name}
                    </span>
                    {m.role === 'admin' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        <Shield className="h-3 w-3" /> Admin
                      </span>
                    )}
                    {!m.is_active && (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                        Left {m.left_at?.slice(0, 10)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Joined {m.joined_at.slice(0, 10)}
                  </p>
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRoleToggle(m)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    {m.role === 'admin' ? 'Make Member' : 'Make Admin'}
                  </button>
                  <button
                    onClick={() => handleLeaveToggle(m)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                      m.is_active
                        ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {m.is_active ? (
                      <>
                        <UserMinus className="h-3.5 w-3.5" /> Mark Left
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" /> Reactivate
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Admin: Add Member Manually */}
        {isAdmin && (
          <form
            onSubmit={handleAddMember}
            className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4"
          >
            <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
              <UserPlus className="h-4 w-4 text-indigo-600" /> Add Member (Admin)
            </p>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Member name"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as MemberRole)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
              <input
                type="date"
                value={newJoinedAt}
                onChange={(e) => setNewJoinedAt(e.target.value)}
                title="Join date"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={adding}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {adding ? 'Adding...' : 'Add Member'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
