'use client';

import React, { useEffect, useState } from 'react';
import { getAvatarForMember, PROFILE_CHANGE_EVENT } from '@/lib/trip-store';

export default function UserAvatar({
  name,
  email,
  avatarUrl,
  size = 'md',
  muted = false,
  className = '',
}: {
  name: string;
  email?: string | null;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  muted?: boolean;
  className?: string;
}) {
  const [dirAvatar, setDirAvatar] = useState<string | undefined>(() =>
    getAvatarForMember(email, name)
  );

  useEffect(() => {
    const sync = () => setDirAvatar(getAvatarForMember(email, name));
    sync();
    window.addEventListener(PROFILE_CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PROFILE_CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [email, name]);

  const resolved = avatarUrl || dirAvatar;
  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-14 w-14 text-lg'
      : 'h-9 w-9 text-sm';

  if (resolved) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={resolved}
        alt={name}
        className={`${sizeClass} shrink-0 rounded-full border border-line object-cover ${
          muted ? 'opacity-60 grayscale' : ''
        } ${className}`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${sizeClass} ${
        muted ? 'bg-surface-muted text-ink-muted' : 'bg-forest/10 text-forest'
      } ${className}`}
    >
      {(name || '?').trim().charAt(0).toUpperCase()}
    </div>
  );
}
