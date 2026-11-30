import React from 'react';
import { useArtUrl } from './assets';
import type { SpriteKind } from './sprites';

export interface SpriteProps {
  kind: SpriteKind;
  id: string;
  category?: string;
  label?: string;
  className?: string;
}

/** Illustrated sprite (procedural SVG or PNG override). */
export const Sprite: React.FC<SpriteProps> = ({
  kind,
  id,
  category,
  label,
  className = 'w-12 h-12',
}) => {
  const src = useArtUrl(kind, id, category);
  return (
    <img
      src={src}
      alt={label ?? id}
      draggable={false}
      className={`object-contain select-none ${className}`}
    />
  );
};

export const NukaCap: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <path
      d="M18 1.5 L20.6 3.6 L23.8 2.7 L25.3 5.6 L28.6 6.1 L28.9 9.4 L31.8 11 L30.9 14.2 L33 16.8 L30.9 19.4 L31.8 22.6 L28.9 24.2 L28.6 27.5 L25.3 28 L23.8 30.9 L20.6 30 L18 32.1 L15.4 30 L12.2 30.9 L10.7 28 L7.4 27.5 L7.1 24.2 L4.2 22.6 L5.1 19.4 L3 16.8 L5.1 14.2 L4.2 11 L7.1 9.4 L7.4 6.1 L10.7 5.6 L12.2 2.7 L15.4 3.6 Z"
      fill="#c9a24a"
      stroke="#5a3d12"
      strokeWidth="1"
      transform="translate(0 1)"
    />
    <circle cx="18" cy="17.8" r="11.5" fill="#b8231c" stroke="#f0d9b5" strokeWidth="1.2" />
    <path d="M10 17.8 H26" stroke="#f5ebd6" strokeWidth="5" />
    <text
      x="18"
      y="20.6"
      textAnchor="middle"
      fontSize="7.5"
      fontWeight="900"
      fontFamily="Arial Black, Arial, sans-serif"
      fill="#b8231c"
    >
      NUKA
    </text>
  </svg>
);

export const VaultGear: React.FC<{ className?: string }> = ({ className = 'w-12 h-12' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <circle cx="32" cy="32" r="27" fill="#3a4441" stroke="#9aa8a3" strokeWidth="3" strokeDasharray="7 3" />
    <circle cx="32" cy="32" r="18" fill="#1d2422" stroke="#d49b38" strokeWidth="2.5" />
    <circle cx="32" cy="32" r="7" fill="#d49b38" />
  </svg>
);

export const FactionToken: React.FC<{ symbol: 'star' | 'shield'; className?: string }> = ({
  symbol,
  className = 'w-6 h-6',
}) =>
  symbol === 'star' ? (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#274c6b" stroke="#e7b53b" strokeWidth="2" />
      <polygon points="16,5 19,12.5 27,13 21,18 23,26 16,21.5 9,26 11,18 5,13 13,12.5" fill="#e7b53b" />
    </svg>
  ) : (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#5e1f1c" stroke="#e7b53b" strokeWidth="2" />
      <path d="M16 6 L25 10 V17 C25 22 20.5 25.5 16 27 C11.5 25.5 7 22 7 17 V10 Z" fill="#e7b53b" />
    </svg>
  );

/** V.A.T.S. silhouette used on dice faces: lit zones glow, vulnerable ones green. */
export const VatsSilhouette: React.FC<{
  zones: ('head' | 'torso' | 'legs')[];
  vulnerable?: ('head' | 'torso' | 'legs')[];
  className?: string;
  dark?: boolean;
}> = ({ zones, vulnerable = [], className = 'w-10 h-12', dark = false }) => {
  const fill = (z: 'head' | 'torso' | 'legs') => {
    if (!zones.includes(z)) return dark ? '#262c2a' : '#d7cfbd';
    return vulnerable.includes(z) ? '#46c95b' : dark ? '#e7d9b4' : '#3b2f22';
  };
  return (
    <svg viewBox="0 0 64 76" className={className} aria-hidden="true">
      <circle cx="32" cy="13" r="9" fill={fill('head')} stroke="#0f1412" strokeWidth="2.5" />
      <rect x="17" y="25" width="30" height="24" rx="5" fill={fill('torso')} stroke="#0f1412" strokeWidth="2.5" />
      <rect x="18" y="52" width="11" height="20" rx="3" fill={fill('legs')} stroke="#0f1412" strokeWidth="2.5" />
      <rect x="35" y="52" width="11" height="20" rx="3" fill={fill('legs')} stroke="#0f1412" strokeWidth="2.5" />
    </svg>
  );
};
