import React from 'react';
import { Footprints, HeartPulse, Lock, Radiation, SkipForward, Sparkles, Star, Tent } from 'lucide-react';
import { MAX_BASE_HP, SPECIAL_LETTERS, SPECIAL_NAMES } from '@shared/constants';
import type { FalloutActionPayload, GameState, PlayerState } from '@shared/types';
import { NukaCap, Sprite } from '../../art/Art';
import { hexCoordKey, seatColor } from '../rules';
import { playSfx } from '../sound';

export interface PlayerBoardProps {
  game: GameState;
  player: PlayerState;
  isMyTurn: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

/** Physical HP track: 16 holes, red peg = health, green peg = radiation. */
const PegTrack: React.FC<{ hp: number; rad: number }> = ({ hp, rad }) => {
  const redSlot = Math.min(MAX_BASE_HP, hp + rad);
  return (
    <div className="relative">
      <div className="flex items-center justify-between rounded-md bg-[#2a1d12] px-1.5 py-1.5 shadow-[inset_0_2px_4px_rgba(0,0,0,0.7)]">
        {Array.from({ length: MAX_BASE_HP }).map((_, i) => {
          const slot = i + 1;
          const inRad = slot <= rad;
          const inHp = slot > rad && slot <= redSlot;
          const isRed = slot === redSlot && hp > 0;
          const isGreen = slot === rad && rad > 0;
          return (
            <div key={slot} className="relative flex flex-col items-center">
              <div
                className={`h-3.5 w-3.5 rounded-full border transition-colors duration-300 ${
                  inRad ? 'bg-[#2f6b22] border-[#5ce643]/60' : inHp ? 'bg-[#6b1d18] border-[#e34b42]/50' : 'bg-[#120c07] border-[#4a3624]'
                }`}
              />
              {(isRed || isGreen) && (
                <div
                  className={`absolute -top-1.5 h-[22px] w-[13px] rounded-t-full rounded-b-[3px] border-2 shadow-[0_3px_4px_rgba(0,0,0,0.6)] transition-all duration-500 ${
                    isRed ? 'bg-gradient-to-b from-[#ff6b5e] to-[#9c231c] border-[#4a0c08]' : 'bg-gradient-to-b from-[#9dff85] to-[#2f7a22] border-[#123a0c]'
                  }`}
                  style={{ zIndex: isRed ? 2 : 1 }}
                />
              )}
              <span className="mt-0.5 text-[7px] font-mono leading-none text-[#c9b48a]/70">{slot}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PlayerBoard: React.FC<PlayerBoardProps> = ({ game, player, isMyTurn, onAction }) => {
  const currentTile = game.board[hexCoordKey(player.position)] ?? null;
  const ap = game.actionPointsRemaining;
  const mp = player.bonusMovesRemaining;
  const xpTarget = Math.max(3, player.special.length + 1);
  const color = seatColor(game, player.id);
  const canRest = isMyTurn && ap >= 1;
  const canPlaceCamp =
    isMyTurn && game.isCooperative && ap >= 1 && Boolean(currentTile?.isRevealed) && !currentTile?.tokens.some((t) => t.type === 'camp');

  const act = (a: FalloutActionPayload) => {
    playSfx('click');
    onAction(a);
  };

  return (
    <div className="player-mat pointer-events-auto relative w-[min(370px,calc(100vw-24px))] rounded-xl p-2.5 space-y-2">
      {/* Seat colour strip */}
      <div className="absolute inset-y-3 -left-[3px] w-1.5 rounded-r" style={{ background: color }} />

      {/* Header: portrait, name, caps, xp */}
      <div className="flex items-center gap-2.5">
        <div
          className="relative h-14 w-14 shrink-0 rounded-lg border-[3px] border-[#2a1d12] bg-gradient-to-b from-[#c9a26a] to-[#7a5a32] shadow-[inset_0_0_8px_rgba(0,0,0,0.5)]"
          title={`${player.trait.name}: ${player.trait.description}`}
        >
          <Sprite kind="characters" id={player.characterId} label={player.characterName} className="h-full w-full" />
          <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full px-1.5 text-[8px] font-bold text-white border border-black/50" style={{ background: color }}>
            {player.nickname.slice(0, 8)}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-1">
            <div className="min-w-0">
              <div className="truncate font-serif text-sm font-bold leading-tight">{player.characterName}</div>
              <div className="truncate text-[10px] italic text-[#5b4b38]">{player.trait.name}</div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span title="Крышки" className="flex items-center gap-1 rounded-full border-2 border-[#2a1d12] bg-[#241a12] px-1.5 py-0.5 text-xs font-bold text-[#f7d47c]">
                <NukaCap className="h-4 w-4" />
                {player.caps}
              </span>
              {!game.isCooperative && (
                <span title="Очки влияния" className="rounded-full border-2 border-[#2a1d12] bg-[#274c6b] px-1.5 py-0.5 text-[11px] font-bold text-[#fff4d6]">
                  ★{player.influencePoints}
                </span>
              )}
            </div>
          </div>
          <div className="mt-1 flex items-center justify-between">
            <div className="flex items-center gap-0.5" title={`Опыт: ${player.xp}/${xpTarget}`}>
              <Star className="mr-0.5 h-3.5 w-3.5 fill-[#e7b53b] text-[#8b5e1a]" />
              {Array.from({ length: xpTarget }).map((_, i) => (
                <span key={i} className={`h-2.5 w-2.5 rotate-45 border ${i < player.xp ? 'bg-[#e7b53b] border-[#8b5e1a]' : 'bg-[#c9b48a] border-[#8a7550]'}`} />
              ))}
            </div>
            <div className="flex items-center gap-1">
              {player.perks.map((perk) => (
                <span key={perk.id} title={`${perk.name}: ${perk.description}`} className="flex h-5 w-5 items-center justify-center rounded border-2 border-[#8b5e1a] bg-[#e7b53b] text-[#3b2a14]">
                  <Sparkles className="h-3 w-3" />
                </span>
              ))}
              {player.mutation && (
                <span
                  title={`${player.mutation.title}: +${player.mutation.positiveEffect} / −${player.mutation.negativeEffect}`}
                  className={`flex h-5 w-5 items-center justify-center rounded border-2 ${
                    player.mutation.isRevealed ? 'border-[#2f7a22] bg-[#7cf05e] text-[#123a0c]' : 'border-[#4a504c] bg-[#7d8a85] text-[#1b1f1e]'
                  }`}
                >
                  <Radiation className="h-3 w-3" />
                </span>
              )}
              {player.agendas.map((ag) => (
                <span key={ag.id} title={`Замысел: ${ag.title} (+${ag.influencePoints}★) — ${ag.conditionDescription}`} className="flex h-5 w-5 items-center justify-center rounded border-2 border-[#4a0c08] bg-[#b8322a] text-white">
                  <Lock className="h-3 w-3" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* HP / RAD peg track */}
      <div>
        <div className="mb-0.5 flex items-center justify-between text-[10px] font-bold">
          <span className="flex items-center gap-1 text-[#2f6b22]">
            <Radiation className="h-3 w-3" /> РАД {player.radiation}
          </span>
          <span className="font-mono text-[9px] text-[#5b4b38]">МАКС {player.maxHp}</span>
          <span className="flex items-center gap-1 text-[#9c231c]">HP {player.hp} ❤</span>
        </div>
        <PegTrack hp={player.hp} rad={player.radiation} />
      </div>

      {/* S.P.E.C.I.A.L. tokens */}
      <div className="grid grid-cols-7 gap-1">
        {SPECIAL_LETTERS.map((letter) => {
          const owned = player.special.includes(letter);
          return (
            <div
              key={letter}
              title={SPECIAL_NAMES[letter]}
              className={`flex h-8 items-center justify-center rounded-md font-display text-sm font-bold transition-all ${
                owned
                  ? 'border-2 border-[#1f3b5c] bg-gradient-to-b from-[#3d6d9e] to-[#1f3b5c] text-[#ffe9a8] shadow-[0_3px_0_#0f1f30]'
                  : 'border-2 border-dashed border-[#a8916a] bg-transparent text-[#a8916a]'
              }`}
            >
              {letter}
            </div>
          );
        })}
      </div>

      {/* Action points & actions */}
      <div className="flex items-center justify-between gap-1.5 border-t-2 border-[#a8916a]/60 pt-2">
        <div className="flex items-center gap-1">
          {[0, 1].map((i) => (
            <span
              key={i}
              title="Очко действия"
              className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-[9px] font-display font-bold transition-all duration-300 ${
                i < ap
                  ? 'border-[#5a3a10] bg-gradient-to-b from-[#f2cf73] to-[#c98a1e] text-[#3b2a14] shadow-[0_2px_0_#5a3a10]'
                  : 'border-dashed border-[#a8916a] bg-transparent text-[#a8916a] scale-90'
              }`}
            >
              ОД
            </span>
          ))}
          <span title="Очки шагов (MP)" className="ml-0.5 flex items-center gap-0.5 rounded-md border-2 border-[#1f3b5c] bg-[#274c6b] px-1.5 py-0.5 text-[11px] font-bold text-white">
            <Footprints className="h-3 w-3" />
            {mp}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canRest}
            onClick={() => act({ type: 'CAMP_REST' })}
            title="Привал: 1 ОД → +3 HP"
            className="steel-btn flex items-center gap-0.5 rounded-md px-2 py-1 text-[10px] font-bold"
          >
            <HeartPulse className="h-3.5 w-3.5 text-[#ff8a80]" />
            +3
          </button>
          {game.isCooperative && (
            <button
              type="button"
              disabled={!canPlaceCamp}
              onClick={() => act({ type: 'PLACE_CAMP_TOKEN' })}
              title="Поставить C.A.M.P. (1 ОД)"
              className="steel-btn rounded-md p-1"
            >
              <Tent className="h-4 w-4 text-[#9ad0f5]" />
            </button>
          )}
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => act({ type: 'END_TURN' })}
            title="Завершить ход"
            className={`brass-btn flex items-center gap-1 rounded-md px-2.5 py-1 font-display text-[11px] font-bold uppercase ${isMyTurn && ap === 0 ? 'glow-ready' : ''}`}
          >
            <SkipForward className="h-3.5 w-3.5" />
            Конец хода
          </button>
        </div>
      </div>
    </div>
  );
};
