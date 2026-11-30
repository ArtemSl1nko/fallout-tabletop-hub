import React, { useState } from 'react';
import { ArrowLeft, ScrollText, Shield, ShoppingBag, Skull, Volume2, VolumeX } from 'lucide-react';
import type { FactionTrackState, FalloutActionPayload, GameState, LootCard, PlayerState } from '@shared/types';
import { FactionToken, NukaCap, Sprite } from '../../art/Art';
import { seatColor } from '../rules';
import { playSfx, useMuted } from '../sound';
import { LootCardView } from './Cards';

// ----------------------------------------------------------------------------
// Room plate + turn order
// ----------------------------------------------------------------------------

export interface TopBarProps {
  roomCode: string;
  game: GameState;
  currentPlayerId: string | null;
  isHost: boolean;
  isMyTurn: boolean;
  logOpen: boolean;
  onToggleLog: () => void;
  onReturnToLobby: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ roomCode, game, currentPlayerId, isHost, isMyTurn, logOpen, onToggleLog, onReturnToLobby }) => {
  const [muted, setMuted] = useMuted();
  return (
    <div className="wood-panel pointer-events-auto flex items-center gap-2 rounded-xl px-2.5 py-1.5">
      <div className="flex flex-col leading-none pr-2 border-r border-black/40">
        <span className="font-mono text-[13px] font-bold tracking-[0.2em] text-[#e7b53b]">{roomCode}</span>
        <span className="mt-0.5 text-[9px] font-display uppercase tracking-wider text-[#cbb896]">Раунд {game.turnNumber}</span>
      </div>

      {/* Turn order portraits */}
      <div className="flex items-center gap-1">
        {game.turnOrder.map((pid) => {
          const p = game.players[pid] as PlayerState | undefined;
          if (!p) return null;
          const active = game.activePlayerId === pid;
          return (
            <div
              key={pid}
              title={`${p.nickname} — ${p.characterName}${p.isConnected ? '' : ' (нет связи)'}`}
              className={`relative h-9 w-9 rounded-full border-[3px] bg-gradient-to-b from-[#c9a26a] to-[#7a5a32] transition-all duration-300 ${
                active ? 'scale-110 shadow-[0_0_0_2px_#ffe066,0_0_14px_rgba(255,224,102,0.7)]' : 'opacity-75'
              } ${p.isConnected ? '' : 'grayscale'}`}
              style={{ borderColor: seatColor(game, pid) }}
            >
              <Sprite kind="characters" id={p.characterId} className="h-full w-full rounded-full" />
              {pid === currentPlayerId && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded bg-[#1b1510] px-1 text-[7px] font-bold text-[#e7b53b]">ВЫ</span>
              )}
            </div>
          );
        })}
      </div>

      <span
        className={`rounded-full px-2.5 py-1 text-[10px] font-display font-bold uppercase tracking-wider ${
          isMyTurn ? 'bg-[#e7b53b] text-[#1c1510] glow-ready' : 'bg-black/40 text-[#cbb896]'
        }`}
      >
        {isMyTurn ? 'Ваш ход' : game.activePlayerId ? `Ход: ${game.players[game.activePlayerId]?.nickname ?? '—'}` : '—'}
      </span>

      {game.coopShield && (
        <span title="Прогресс команды / Угроза враждебной фракции" className="flex items-center gap-1.5 rounded-full border border-[#65b557] bg-[#1c3318] px-2 py-1 text-[10px] font-bold text-[#d5ffcb]">
          <Shield className="h-3 w-3" />
          {game.coopShield.progressCurrent}/{game.coopShield.progressTarget}
          <span className="flex items-center gap-0.5 text-[#ff9b91]">
            <Skull className="h-3 w-3" />
            {game.coopShield.hostilePowerPosition}/{game.coopShield.hostilePowerLoseThreshold}
          </span>
        </span>
      )}

      <div className="flex items-center gap-1 pl-1 border-l border-black/40">
        <button
          type="button"
          onClick={() => {
            playSfx('click');
            onToggleLog();
          }}
          title="Журнал партии"
          className={`rounded-md p-1.5 ${logOpen ? 'brass-btn' : 'steel-btn'}`}
        >
          <ScrollText className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => setMuted(!muted)} title={muted ? 'Включить звук' : 'Выключить звук'} className="steel-btn rounded-md p-1.5">
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
        {isHost && (
          <button type="button" onClick={onReturnToLobby} title="Вернуться в лобби" className="steel-btn rounded-md p-1.5">
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// Faction influence tracks (cardboard strips with sliding tokens)
// ----------------------------------------------------------------------------

const FactionStrip: React.FC<{ faction: FactionTrackState }> = ({ faction }) => {
  const spaces = faction.maxPosition + 1;
  return (
    <div className="player-mat flex items-center gap-2 rounded-lg px-2 py-1" title={`${faction.name}: ${faction.influencePosition}/${faction.maxPosition}`}>
      <FactionToken symbol={faction.symbol} className="h-5 w-5 shrink-0" />
      <span className="max-w-[110px] truncate font-serif text-[11px] font-bold">{faction.name}</span>
      {faction.isLoyal && <span className="rounded bg-[#274c6b] px-1 text-[8px] font-bold uppercase text-white">лоялен</span>}
      <div className="relative flex items-center">
        {Array.from({ length: spaces }).map((_, i) => (
          <div
            key={i}
            className={`flex h-5 w-5 items-center justify-center border-y-2 border-r-2 border-[#2a1d12] text-[8px] font-mono font-bold first:border-l-2 first:rounded-l last:rounded-r ${
              i === faction.maxPosition ? 'bg-[#8b2822] text-white' : i % 2 ? 'bg-[#c9b48a] text-[#5b4b38]' : 'bg-[#d8c5a0] text-[#5b4b38]'
            }`}
          >
            {i}
          </div>
        ))}
        <div
          className="absolute top-1/2 -translate-y-1/2 transition-all duration-700 ease-out"
          style={{ left: `calc(${faction.influencePosition} * 1.25rem - 3px)` }}
        >
          <FactionToken symbol={faction.symbol} className="h-[26px] w-[26px] drop-shadow-[0_3px_2px_rgba(0,0,0,0.7)]" />
        </div>
      </div>
    </div>
  );
};

export const FactionTracks: React.FC<{ game: GameState }> = ({ game }) => (
  <div className="pointer-events-auto flex flex-col items-center gap-1">
    <FactionStrip faction={game.factions.factionA} />
    <FactionStrip faction={game.factions.factionB} />
  </div>
);

// ----------------------------------------------------------------------------
// Trading post: face-up shop row
// ----------------------------------------------------------------------------

export interface ShopRowProps {
  game: GameState;
  me: PlayerState | null;
  lootById: Record<string, LootCard>;
  canTrade: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

export const ShopRow: React.FC<ShopRowProps> = ({ game, me, lootById, canTrade, onAction }) => {
  const [zoom, setZoom] = useState<string | null>(null);
  return (
    <div className="wood-panel pointer-events-auto relative flex items-start gap-1.5 rounded-xl p-1.5">
      <div className="flex w-9 flex-col items-center justify-center self-stretch text-[#e7b53b]">
        <ShoppingBag className="h-4 w-4" />
        <span className={`mt-1 text-center text-[8px] font-display font-bold uppercase leading-tight ${canTrade ? 'text-[#9dff85]' : 'text-[#8e7a5e]'}`}>
          {canTrade ? 'Торг' : 'Лавка'}
        </span>
      </div>
      {game.decks.shopLootIds.map((lootId, idx) => {
        const card = lootById[lootId];
        if (!card) return null;
        const canBuy =
          canTrade &&
          me !== null &&
          me.caps >= card.capValue &&
          (card.isPowerArmor || me.inventory.currentWeight + card.weight <= me.inventory.carryLimit);
        const key = `${lootId}_${idx}`;
        return (
          <div key={key} className="relative" onMouseEnter={() => setZoom(key)} onMouseLeave={() => setZoom((z) => (z === key ? null : z))}>
            <button
              type="button"
              disabled={!canBuy}
              onClick={() => {
                playSfx('caps');
                onAction({ type: 'SHOP_BUY', lootId: card.id });
              }}
              className={`block rounded-[0.6rem] transition-transform ${canBuy ? 'glow-ready hover:-translate-y-1' : 'cursor-default'}`}
              title={canBuy ? `Купить: ${card.name} за ${card.capValue} кр.` : card.name}
            >
              <LootCardView card={card} size="sm" />
            </button>
            {zoom === key && (
              <div className="pointer-events-none absolute right-0 top-full z-50 mt-2 animate-pop-in">
                <LootCardView card={card} size="lg" />
                <div className="mt-1 rounded-md bg-black/80 px-2 py-1 text-center text-[11px] font-bold text-[#f3ead8]">
                  {canBuy ? (
                    <span className="flex items-center justify-center gap-1 text-[#9dff85]">
                      Клик — купить за <NukaCap className="h-3.5 w-3.5" /> {card.capValue}
                    </span>
                  ) : canTrade ? (
                    'Не хватает крышек или места'
                  ) : (
                    'Торговля — только в поселении, в свой ход'
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
