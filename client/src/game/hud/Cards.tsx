import React from 'react';
import { FlaskConical, MapPin, ScrollText, Shield, Swords, Weight } from 'lucide-react';
import type { LootCard, QuestCard } from '@shared/types';
import { NukaCap, Sprite } from '../../art/Art';

export type CardSize = 'sm' | 'md' | 'lg';
const BASE: Record<CardSize, number> = { sm: 5.6, md: 8, lg: 15 };

export const CATEGORY_THEME: Record<string, { band: string; label: string }> = {
  weapon: { band: '#8b2822', label: 'ОРУЖИЕ' },
  armor: { band: '#274c6b', label: 'БРОНЯ' },
  apparel: { band: '#6b4a2a', label: 'ОДЕЖДА' },
  chem: { band: '#2f6b33', label: 'ПРЕДМЕТ' },
  companion: { band: '#5a3a7a', label: 'СПУТНИК' },
  mod: { band: '#555b58', label: 'МОДУЛЬ' },
};

export function lootTheme(card: LootCard) {
  const t = CATEGORY_THEME[card.category] ?? CATEGORY_THEME.chem;
  if (card.category === 'chem' && card.chemEffect) return { ...t, label: 'ХИМИЯ' };
  if (card.isPowerArmor) return { band: '#3d4a52', label: 'СИЛОВАЯ БРОНЯ' };
  return t;
}

export interface LootCardViewProps {
  card: LootCard;
  size?: CardSize;
  equipped?: boolean;
  exhausted?: boolean;
  showText?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/** Printed loot card scaled by font-size so every size shares one layout. */
export const LootCardView: React.FC<LootCardViewProps> = ({
  card,
  size = 'md',
  equipped,
  exhausted,
  showText = size !== 'sm',
  className = '',
  style,
}) => {
  const theme = lootTheme(card);
  const chem = card.chemEffect;
  return (
    <div
      className={`card-face relative flex flex-col overflow-hidden select-none ${exhausted ? 'grayscale-[0.6] opacity-75' : ''} ${className}`}
      style={{ fontSize: BASE[size], width: '14em', height: '19.6em', borderRadius: '1em', ...style }}
    >
      {/* Header band */}
      <div
        className="flex items-center justify-between font-display font-bold uppercase tracking-wider text-[#fff4d6]"
        style={{ background: theme.band, height: '2.3em', padding: '0 0.8em', fontSize: '1em', borderBottom: '0.2em solid #1d140c' }}
      >
        <span className="truncate" style={{ fontSize: '0.95em' }}>
          {equipped ? '✓ ' : ''}
          {theme.label}
        </span>
        <span className="flex items-center gap-[0.2em] rounded-full bg-black/35" style={{ padding: '0.05em 0.5em', fontSize: '0.95em' }}>
          <Weight style={{ width: '1em', height: '1em' }} />
          {card.weight}
        </span>
      </div>

      {/* Art window */}
      <div className="card-art-window relative mx-auto flex items-center justify-center" style={{ width: '12.4em', height: showText ? '7.6em' : '9.4em', marginTop: '0.6em', borderRadius: '0.6em' }}>
        <Sprite kind="loot" id={card.id} category={card.category} label={card.name} className="h-[92%] w-[92%] drop-shadow-[0_3px_2px_rgba(0,0,0,0.45)]" />
        {card.isOneTimeUse && (
          <span className="absolute bg-[#1d140c] text-[#f2c47c] font-display font-bold uppercase" style={{ top: '0.3em', left: '0.3em', fontSize: '0.8em', padding: '0 0.4em', borderRadius: '0.3em' }}>
            1×
          </span>
        )}
      </div>

      {/* Name */}
      <div className="text-center font-serif font-bold leading-tight line-clamp-2" style={{ fontSize: '1.2em', padding: '0.35em 0.5em 0.15em', minHeight: showText ? '2.6em' : '2.9em' }}>
        {card.name}
      </div>

      {/* Stat tokens */}
      <div className="flex flex-wrap items-center justify-center font-bold" style={{ gap: '0.3em', fontSize: '1em', padding: '0 0.4em' }}>
        {card.rerollStats.map((st) => (
          <span key={st} className="rounded-full bg-[#241c14] text-[#e7b53b] flex items-center justify-center font-display" style={{ width: '1.7em', height: '1.7em', fontSize: '1em' }}>
            {st}
          </span>
        ))}
        {card.armorValue > 0 && (
          <span className="rounded bg-[#274c6b] text-white flex items-center" style={{ padding: '0.1em 0.4em', gap: '0.2em' }}>
            <Shield style={{ width: '1em', height: '1em' }} />
            {card.armorValue}
          </span>
        )}
        {card.weaponStats && (
          <span className="rounded bg-[#8b2822] text-white flex items-center" style={{ padding: '0.1em 0.4em', gap: '0.2em' }}>
            <Swords style={{ width: '1em', height: '1em' }} />
            {card.weaponStats.minRange}-{card.weaponStats.maxRange}
          </span>
        )}
        {chem?.healHp ? <span className="rounded bg-[#9c231c] text-white" style={{ padding: '0.1em 0.4em' }}>+{chem.healHp}❤</span> : null}
        {chem?.healRad ? <span className="rounded bg-[#2f6b33] text-white" style={{ padding: '0.1em 0.4em' }}>−{chem.healRad}☢</span> : null}
        {chem?.bonusAp ? <span className="rounded bg-[#d49b38] text-[#1c1510]" style={{ padding: '0.1em 0.4em' }}>+{chem.bonusAp}ОД</span> : null}
        {chem?.bonusHits ? <span className="rounded bg-[#8b2822] text-white" style={{ padding: '0.1em 0.4em' }}>+{chem.bonusHits}✸</span> : null}
        {chem && !chem.healHp && !chem.healRad && !chem.bonusAp && !chem.bonusHits && (
          <FlaskConical style={{ width: '1.2em', height: '1.2em' }} className="text-[#2f6b33]" />
        )}
      </div>

      {showText && (
        <p className="text-center font-serif text-[#4e3f2d] leading-snug line-clamp-3" style={{ fontSize: '0.82em', padding: '0.35em 0.8em 0' }}>
          {card.description}
        </p>
      )}

      {/* Cost corner */}
      <div className="absolute flex items-center font-display font-bold text-[#3b2a14]" style={{ bottom: '0.4em', right: '0.6em', gap: '0.2em', fontSize: '1.1em' }}>
        <NukaCap className="drop-shadow" />
        <span>{card.capValue}</span>
      </div>
    </div>
  );
};

export interface QuestCardViewProps {
  quest?: QuestCard;
  questId: string;
  locationName: string;
  onLocation: boolean;
  playable: boolean;
  size?: CardSize;
  className?: string;
  style?: React.CSSProperties;
}

export const QuestCardView: React.FC<QuestCardViewProps> = ({
  quest,
  questId,
  locationName,
  onLocation,
  playable,
  size = 'md',
  className = '',
  style,
}) => {
  const tag = /^\d+$/.test(questId) ? `№${questId}` : quest?.deck === 'main' ? 'СЮЖЕТ' : 'ЗАДАНИЕ';
  return (
    <div
      className={`card-face relative flex flex-col overflow-hidden select-none ${className}`}
      style={{ fontSize: BASE[size], width: '14em', height: '19.6em', borderRadius: '1em', background: '#efe2c4', ...style }}
    >
      <div
        className="flex items-center justify-between font-display font-bold uppercase tracking-wider text-[#fff4d6]"
        style={{ background: 'linear-gradient(90deg,#1f3b5c,#274c6b)', height: '2.3em', padding: '0 0.8em', borderBottom: '0.2em solid #1d140c' }}
      >
        <span>{tag}</span>
        <ScrollText style={{ width: '1.2em', height: '1.2em' }} />
      </div>
      <div className="flex-1 flex flex-col items-center justify-center text-center" style={{ padding: '0.6em 0.8em' }}>
        <div className="rounded-full bg-[#274c6b] text-[#e7b53b] flex items-center justify-center border-[0.2em] border-[#e7b53b]" style={{ width: '3.4em', height: '3.4em', fontSize: '1.2em' }}>
          ★
        </div>
        <div className="font-serif font-bold leading-tight line-clamp-3" style={{ fontSize: '1.3em', marginTop: '0.4em' }}>
          {quest?.title ?? 'Задание'}
        </div>
        {size !== 'sm' && quest && (
          <p className="font-serif text-[#4e3f2d] leading-snug line-clamp-4" style={{ fontSize: '0.82em', marginTop: '0.4em' }}>
            {quest.promptText}
          </p>
        )}
      </div>
      <div style={{ padding: '0 0.6em 0.6em' }}>
        <div
          className={`flex items-center justify-center rounded font-bold truncate border ${
            onLocation ? 'bg-[#d8ead3] border-[#4b8146] text-[#1f4d1e]' : 'bg-[#f4e5c8] border-[#b08749] text-[#6d4816]'
          }`}
          style={{ fontSize: '0.95em', padding: '0.2em 0.4em', gap: '0.2em' }}
        >
          <MapPin style={{ width: '1em', height: '1em', flexShrink: 0 }} />
          <span className="truncate">{locationName}</span>
        </div>
        {playable && (
          <div className="text-center font-display font-bold uppercase text-[#274c6b]" style={{ fontSize: '0.95em', marginTop: '0.3em' }}>
            ▶ Начать (1 ОД)
          </div>
        )}
      </div>
    </div>
  );
};
