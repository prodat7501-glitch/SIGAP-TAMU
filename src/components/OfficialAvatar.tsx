'use client';

import { useEffect, useState } from 'react';
import { getDriveImageUrl } from '@/lib/formatters';

interface OfficialAvatarProps {
  name: string;
  photoUrl?: string;
  driveFileId?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

function getInitials(name: string): string {
  const words = String(name || '')
    .replace(/^(Dr\.|Drs\.|Ir\.|H\.|Hj\.|Prof\.)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'PI';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

const SIZE_CLASSES = {
  sm: 'w-10 h-10 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-16 h-16 text-base',
  xl: 'w-[68px] h-[68px] text-lg',
};

export function OfficialAvatar({
  name,
  photoUrl,
  driveFileId,
  size = 'sm',
}: OfficialAvatarProps) {
  const primarySrc = driveFileId
    ? getDriveImageUrl(photoUrl, driveFileId)
    : photoUrl || '';

  const [currentSrc, setCurrentSrc] = useState<string>(primarySrc);
  const [failed, setFailed] = useState<boolean>(!primarySrc);

  useEffect(() => {
    const next = driveFileId
      ? getDriveImageUrl(photoUrl, driveFileId)
      : photoUrl || '';
    setCurrentSrc(next);
    setFailed(!next);
  }, [driveFileId, photoUrl]);

  if (!failed && currentSrc) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} rounded-full overflow-hidden shrink-0 border-2 border-[#B45309]/45 bg-[#F5F5F4] shadow-xs`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentSrc}
          alt={`Foto ${name}`}
          className="w-full h-full object-cover object-top"
          onError={() => {
            if (photoUrl && currentSrc !== photoUrl) {
              setCurrentSrc(photoUrl);
            } else {
              setFailed(true);
            }
          }}
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-full bg-[#1C1917] text-[#FEF3C7] font-heading font-bold flex items-center justify-center shrink-0 border border-[#B45309]/50`}
    >
      {getInitials(name)}
    </div>
  );
}
