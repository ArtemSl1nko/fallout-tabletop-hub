import React, { useState } from 'react';

export type AssetKind = 'tiles' | 'enemies' | 'loot' | 'characters';

export interface AssetArtworkProps {
  kind: AssetKind;
  id: string;
  label?: string;
  category?: string;
  className?: string;
}

export const NukaCapSvg: React.FC<{ className?: string }> = ({
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#7d1b17" stroke="#e2b45a" strokeWidth="1.5" strokeDasharray="3 1.5" />
    <circle cx="18" cy="18" r="12.5" fill="#b82924" stroke="#f0d9b5" strokeWidth="1" />
    <text
      x="18"
      y="21.5"
      textAnchor="middle"
      fontSize="10"
      fontWeight="bold"
      fontFamily="Georgia, serif"
      fill="#f5ebd6"
    >
      NC
    </text>
  </svg>
);

export const VaultGearSvg: React.FC<{ className?: string }> = ({
  className = 'w-12 h-12',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <circle cx="32" cy="32" r="24" fill="#2c3532" stroke="#9aa8a3" strokeWidth="3" strokeDasharray="7 3" />
    <circle cx="32" cy="32" r="17" fill="#1d2422" stroke="#d49b38" strokeWidth="2.5" />
    <circle cx="32" cy="32" r="7" fill="#d49b38" />
    <line x1="15" y1="32" x2="49" y2="32" stroke="#d49b38" strokeWidth="2" />
  </svg>
);

export const FactionTokenSvg: React.FC<{
  symbol: 'star' | 'shield';
  className?: string;
}> = ({ symbol, className = 'w-6 h-6' }) =>
  symbol === 'star' ? (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#274c6b" stroke="#e7b53b" strokeWidth="2" />
      <polygon
        points="16,5 19,12.5 27,13 21,18 23,26 16,21.5 9,26 11,18 5,13 13,12.5"
        fill="#e7b53b"
      />
    </svg>
  ) : (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#5e1f1c" stroke="#e7b53b" strokeWidth="2" />
      <path
        d="M16 6 L25 10 V17 C25 22 20.5 25.5 16 27 C11.5 25.5 7 22 7 17 V10 Z"
        fill="#e7b53b"
      />
    </svg>
  );

function renderFallbackSvg(
  kind: AssetKind,
  id: string,
  category?: string
): React.ReactNode {
  const key = `${id} ${category ?? ''}`.toLowerCase();

  if (kind === 'tiles') {
    if (key.includes('vault')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <circle cx="32" cy="32" r="22" fill="#264766" stroke="#d49b38" strokeWidth="4" strokeDasharray="8 3" />
          <circle cx="32" cy="32" r="13" fill="#1a2f44" stroke="#e7b53b" strokeWidth="2" />
          <text x="32" y="36" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#e7b53b">V</text>
        </svg>
      );
    }
    if (key.includes('crossroads')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M12 46 L26 24 L36 32 L52 46 Z" fill="#6b5035" stroke="#d49b38" strokeWidth="2" />
          <path d="M32 38 C28 31 31 23 35 19 C39 24 41 31 32 38 Z" fill="#e87a24" />
          <path d="M32 38 C30 34 32 29 34 26 C36 29 37 34 32 38 Z" fill="#f7cb52" />
        </svg>
      );
    }
    if (key.includes('settlement') || key.includes('city') || key.includes('megaton') || key.includes('arroyo') || key.includes('hub')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <rect x="10" y="30" width="12" height="22" fill="#685642" stroke="#d8c5a0" strokeWidth="1.5" />
          <rect x="24" y="20" width="16" height="32" fill="#7d674d" stroke="#e7b53b" strokeWidth="1.5" />
          <rect x="42" y="28" width="12" height="24" fill="#594a39" stroke="#d8c5a0" strokeWidth="1.5" />
          <rect x="29" y="26" width="6" height="6" fill="#e7b53b" />
          <rect x="29" y="38" width="6" height="14" fill="#2d241b" />
        </svg>
      );
    }
    if (key.includes('irradiated') || key.includes('nucleus') || key.includes('glow')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <circle cx="32" cy="32" r="22" fill="#233a1e" stroke="#6be052" strokeWidth="2" />
          <circle cx="32" cy="32" r="5" fill="#6be052" />
          <path d="M32 24 L23 11 A20 20 0 0 1 41 11 Z" fill="#6be052" />
          <path d="M25 36 L11 43 A20 20 0 0 0 21 53 Z" fill="#6be052" />
          <path d="M39 36 L53 43 A20 20 0 0 1 43 53 Z" fill="#6be052" />
        </svg>
      );
    }
    if (key.includes('ruin') || key.includes('difficult') || key.includes('mountain')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <polygon points="8,50 24,18 38,50" fill="#5b4d3e" stroke="#c7b292" strokeWidth="1.5" />
          <polygon points="26,50 42,14 56,50" fill="#463a2e" stroke="#c7b292" strokeWidth="1.5" />
          <polyline points="20,27 24,24 28,27" fill="none" stroke="#efe3c8" strokeWidth="1.5" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <path d="M8 46 Q24 34 40 42 T56 44" fill="none" stroke="#a68960" strokeWidth="2.5" />
        <path d="M22 44 L22 28 M22 34 L16 29 M22 32 L28 27" stroke="#856b48" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="46" cy="20" r="6" fill="#d49b38" opacity="0.7" />
      </svg>
    );
  }

  if (kind === 'enemies') {
    if (key.includes('robot') || key.includes('gutsy') || key.includes('protectron') || key.includes('sentry') || key.includes('robobrain')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <rect x="20" y="16" width="24" height="20" rx="6" fill="#5e6b66" stroke="#d49b38" strokeWidth="2" />
          <circle cx="32" cy="26" r="5" fill="#e74c3c" />
          <rect x="24" y="38" width="16" height="14" rx="2" fill="#46514d" stroke="#a7b5b0" strokeWidth="1.5" />
          <line x1="14" y1="40" x2="22" y2="40" stroke="#d49b38" strokeWidth="3" />
          <line x1="42" y1="40" x2="50" y2="40" stroke="#d49b38" strokeWidth="3" />
        </svg>
      );
    }
    if (key.includes('super_mutant') || key.includes('mutant') || key.includes('behemoth')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M16 52 L20 26 L44 26 L48 52 Z" fill="#4f6d3a" stroke="#c8b082" strokeWidth="2" />
          <circle cx="32" cy="20" r="9" fill="#5d8244" stroke="#c8b082" strokeWidth="2" />
          <path d="M28 23 H36" stroke="#1e2817" strokeWidth="2.5" />
          <circle cx="29" cy="18" r="1.5" fill="#f39c12" />
          <circle cx="35" cy="18" r="1.5" fill="#f39c12" />
        </svg>
      );
    }
    if (key.includes('ghoul') || key.includes('glowing')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <circle cx="32" cy="24" r="11" fill={key.includes('glowing') ? '#6be052' : '#7b6852'} stroke="#2d241b" strokeWidth="2" />
          <circle cx="28" cy="23" r="2.5" fill="#1c1510" />
          <circle cx="36" cy="23" r="2.5" fill="#1c1510" />
          <path d="M27 30 L30 28 L32 30 L34 28 L37 30" fill="none" stroke="#1c1510" strokeWidth="1.8" />
          <path d="M20 52 L24 36 H40 L44 52 Z" fill="#5a4938" />
        </svg>
      );
    }
    if (key.includes('human') || key.includes('synth') || key.includes('enclave') || key.includes('brotherhood') || key.includes('raider') || key.includes('slaver')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <circle cx="32" cy="20" r="9" fill="#3b464b" stroke="#d49b38" strokeWidth="2" />
          <rect x="27" y="18" width="10" height="4" rx="1" fill="#e74c3c" />
          <path d="M18 52 L22 32 H42 L46 52 Z" fill="#4b5559" stroke="#d49b38" strokeWidth="2" />
        </svg>
      );
    }
    // Creature (Deathclaw, Radroach, Mole rat, Yao guai)
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <ellipse cx="32" cy="36" rx="16" ry="11" fill="#6b442b" stroke="#e2b45a" strokeWidth="2" />
        <circle cx="32" cy="22" r="7" fill="#573520" stroke="#e2b45a" strokeWidth="1.5" />
        <path d="M26 16 L20 9 M38 16 L44 9" stroke="#e7d7b8" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M16 32 L10 26 M16 38 L9 40 M48 32 L54 26 M48 38 L55 40" stroke="#422616" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'loot') {
    if (key.includes('weapon') || key.includes('rifle') || key.includes('pistol') || key.includes('gun') || key.includes('fat_man') || key.includes('minigun') || key.includes('sledge') || key.includes('iron') || key.includes('knife') || key.includes('ripper')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M10 34 L46 22 L52 27 L40 33 L42 42 L34 44 L31 35 L16 40 Z" fill="#46524e" stroke="#d49b38" strokeWidth="2" />
          <rect x="46" y="20" width="8" height="4" transform="rotate(-18 46 20)" fill="#e7b53b" />
        </svg>
      );
    }
    if (key.includes('armor') || key.includes('suit') || key.includes('helmet') || key.includes('coat') || key.includes('wear') || key.includes('exoplating')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <path d="M22 14 L32 18 L42 14 L50 22 L44 30 L42 50 H22 L20 30 L14 22 Z" fill="#2e5373" stroke="#e7b53b" strokeWidth="2" />
          <text x="32" y="38" textAnchor="middle" fontSize="11" fontWeight="bold" fill="#e7b53b">ARM</text>
        </svg>
      );
    }
    if (key.includes('companion') || key.includes('dogmeat') || key.includes('butterheart') || key.includes('piper') || key.includes('nick') || key.includes('preston') || key.includes('marcus') || key.includes('ian')) {
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <circle cx="32" cy="22" r="10" fill="#7c5c3e" stroke="#e7b53b" strokeWidth="2" />
          <path d="M16 52 C16 38 48 38 48 52 Z" fill="#5e452e" stroke="#e7b53b" strokeWidth="2" />
        </svg>
      );
    }
    // Chem / Aid / Book / Grenade
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect x="24" y="14" width="16" height="8" rx="2" fill="#a88b5b" />
        <rect x="20" y="22" width="24" height="28" rx="4" fill="#b8322a" stroke="#efe3c8" strokeWidth="2" />
        <line x1="32" y1="29" x2="32" y2="43" stroke="#efe3c8" strokeWidth="3.5" />
        <line x1="25" y1="36" x2="39" y2="36" stroke="#efe3c8" strokeWidth="3.5" />
      </svg>
    );
  }

  // Characters
  if (key.includes('ghoul')) {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <circle cx="32" cy="24" r="12" fill="#856e56" stroke="#d49b38" strokeWidth="2" />
        <path d="M16 54 C16 39 48 39 48 54 Z" fill="#4b3c2d" stroke="#d49b38" strokeWidth="2" />
        <circle cx="27" cy="23" r="2.2" fill="#1e1710" />
        <circle cx="37" cy="23" r="2.2" fill="#1e1710" />
      </svg>
    );
  }
  if (key.includes('mutant')) {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <circle cx="32" cy="23" r="12" fill="#587c42" stroke="#d49b38" strokeWidth="2" />
        <path d="M12 54 L18 36 H46 L52 54 Z" fill="#3c522d" stroke="#d49b38" strokeWidth="2" />
      </svg>
    );
  }
  if (key.includes('handy')) {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <circle cx="32" cy="26" r="14" fill="#63706b" stroke="#e7b53b" strokeWidth="2" />
        <circle cx="32" cy="24" r="5" fill="#46c95b" />
        <path d="M24 40 L20 52 M32 40 L32 54 M40 40 L44 52" stroke="#a6b3ae" strokeWidth="2.5" />
      </svg>
    );
  }
  if (key.includes('outcast') || key.includes('enclave') || key.includes('ranger')) {
    return (
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect x="20" y="12" width="24" height="22" rx="8" fill="#3b4548" stroke="#e7b53b" strokeWidth="2" />
        <rect x="24" y="20" width="16" height="5" rx="1" fill="#e74c3c" />
        <path d="M14 54 L20 35 H44 L50 54 Z" fill="#2c3538" stroke="#e7b53b" strokeWidth="2" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className="w-full h-full">
      <circle cx="32" cy="22" r="11" fill="#d9b28c" stroke="#274c6b" strokeWidth="2" />
      <path d="M16 54 C16 37 48 37 48 54 Z" fill="#274c6b" stroke="#e7b53b" strokeWidth="2" />
      <path d="M26 42 H38" stroke="#e7b53b" strokeWidth="2.5" />
    </svg>
  );
}

export const AssetArtwork: React.FC<AssetArtworkProps> = ({
  kind,
  id,
  label,
  category,
  className = 'w-12 h-12',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = `/assets/${kind}/${id}.png`;

  if (!imgFailed) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img
          src={src}
          alt={label ?? id}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className={`flex items-center justify-center ${className}`}>
      {renderFallbackSvg(kind, id, category)}
    </div>
  );
};
