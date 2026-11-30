import React from 'react';
import {
  Footprints,
  Heart,
  HeartPulse,
  Lock,
  Radiation,
  SkipForward,
  Sparkles,
  Star,
  Tent,
} from 'lucide-react';
import { MAX_BASE_HP, SPECIAL_LETTERS, SPECIAL_NAMES } from '@shared/constants';
import type {
  FalloutActionPayload,
  GameState,
  PlayerState,
} from '@shared/types';
import { hexCoordKey } from '../../utils/hexMath';
import { AssetArtwork, NukaCapSvg } from './AssetArtwork';

export interface CharacterSheetProps {
  game: GameState;
  player: PlayerState;
  isMyTurn: boolean;
  moveMode: boolean;
  onToggleMoveMode: () => void;
  onAction: (action: FalloutActionPayload) => void;
}

export const CharacterSheet: React.FC<CharacterSheetProps> = ({
  game,
  player,
  isMyTurn,
  moveMode,
  onToggleMoveMode,
  onAction,
}) => {
  const currentTile = game.board[hexCoordKey(player.position)] ?? null;
  const ap = game.actionPointsRemaining;
  const mp = player.bonusMovesRemaining;
  const xpTarget = Math.max(3, player.special.length + 1);

  const canRest = isMyTurn && ap >= 1;
  const canPlaceCamp =
    isMyTurn &&
    game.isCooperative &&
    ap >= 1 &&
    Boolean(currentTile?.isRevealed) &&
    !currentTile?.tokens.some((t) => t.type === 'camp');

  // Opposing pegs along 1..16 track
  const hpPercent = Math.max(0, Math.min(100, (player.hp / MAX_BASE_HP) * 100));
  const radPercent = Math.max(
    0,
    Math.min(100, (player.radiation / MAX_BASE_HP) * 100)
  );
  const redPegSlot = Math.min(MAX_BASE_HP, player.hp + player.radiation);
  const greenPegSlot = player.radiation;

  return (
    <div className="cardboard-board rounded-xl p-2.5 w-[310px] sm:w-[336px] space-y-2 pointer-events-auto shadow-[0_12px_32px_rgba(0,0,0,0.8)]">
      {/* Row 1: Portrait + Name + Caps + Influence + XP */}
      <div className="flex items-center gap-2.5">
        <div
          className="parchment-card rounded p-0.5 shrink-0"
          title={`${player.trait.name}: ${player.trait.description}`}
        >
          <AssetArtwork
            kind="characters"
            id={player.characterId}
            label={player.characterName}
            className="w-10 h-10 rounded bg-[#2d241b]"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <span className="font-serif font-bold text-xs text-[#fff4d6] truncate">
              {player.characterName}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                title="Крышки"
                className="px-1.5 py-0.5 rounded-full bg-[#1b1510] border border-[#d49b38] flex items-center gap-1 text-[11px] font-bold text-[#f7d47c]"
              >
                <NukaCapSvg className="w-3.5 h-3.5" />
                {player.caps}
              </span>
              {!game.isCooperative && (
                <span
                  title="Очки влияния"
                  className="px-1.5 py-0.5 rounded-full bg-[#274c6b] border border-[#e7b53b] text-[10px] font-bold text-[#fff4d6]"
                >
                  ★{player.influencePoints}
                </span>
              )}
            </div>
          </div>

          {/* XP pips + Mini Perk/Mutation/Agenda Icons */}
          <div className="flex items-center justify-between gap-1 mt-1">
            <div
              className="flex items-center gap-0.5"
              title={`Опыт: ${player.xp}/${xpTarget}`}
            >
              <Star className="w-3 h-3 text-[#e7b53b] mr-0.5" />
              {Array.from({ length: xpTarget }).map((_, idx) => (
                <span
                  key={idx}
                  className={`w-2 h-2 rounded-full border ${
                    idx < player.xp
                      ? 'bg-[#e7b53b] border-[#fff0c2]'
                      : 'bg-[#120e0a] border-[#594732]'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1">
              {player.perks.map((perk) => (
                <span
                  key={perk.id}
                  title={`${perk.name}: ${perk.description}`}
                  className="w-4 h-4 rounded bg-[#e7b53b]/20 border border-[#e7b53b] text-[#e7b53b] flex items-center justify-center"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                </span>
              ))}
              {player.mutation && (
                <span
                  title={`${player.mutation.title}: +${player.mutation.positiveEffect} / −${player.mutation.negativeEffect}`}
                  className={`w-4 h-4 rounded border flex items-center justify-center ${
                    player.mutation.isRevealed
                      ? 'bg-[#2a3f24] border-[#78d962] text-[#9df985]'
                      : 'bg-[#202624] border-[#62706b] text-[#9aa8a3]'
                  }`}
                >
                  <Radiation className="w-2.5 h-2.5" />
                </span>
              )}
              {player.agendas.map((ag) => (
                <span
                  key={ag.id}
                  title={`Замысел: ${ag.title} (+${ag.influencePoints}★) — ${ag.conditionDescription}`}
                  className="w-4 h-4 rounded bg-[#4f1916] border border-[#d6493f] text-[#ffd4d0] flex items-center justify-center"
                >
                  <Lock className="w-2.5 h-2.5" />
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Opposing HP vs Radiation Slider Track */}
      <div className="bg-[#16110d] border border-[#594732] rounded-lg px-2 py-1.5 space-y-1">
        <div className="flex items-center justify-between text-[10px] font-bold">
          <span className="text-[#7df26b] flex items-center gap-1">
            <Radiation className="w-3 h-3" />
            {player.radiation}
          </span>
          <span className="text-[#cbb896] text-[9px] font-mono">
            МАКС {player.maxHp}
          </span>
          <span className="text-[#ff857d] flex items-center gap-1">
            {player.hp}
            <Heart className="w-3 h-3 fill-[#e33b32] text-[#e33b32]" />
          </span>
        </div>

        {/* Opposing Peg Bar */}
        <div className="relative h-3.5 rounded-full bg-[#0e0b08] border border-[#453626] overflow-visible">
          {/* Green Radiation zone from Left */}
          <div
            style={{ width: `${radPercent}%` }}
            className="absolute left-0 top-0 bottom-0 rounded-l-full bg-gradient-to-r from-[#2c6621] to-[#5ce643] transition-all duration-300"
          />
          {/* Red Alive HP zone between Rad and Red Peg */}
          <div
            style={{
              left: `${radPercent}%`,
              width: `${hpPercent}%`,
            }}
            className="absolute top-0 bottom-0 bg-gradient-to-r from-[#9c231c] to-[#e34b42] transition-all duration-300"
          />
          {/* Green Rad Peg */}
          {greenPegSlot > 0 && (
            <span
              title={`Радиация: ${greenPegSlot}`}
              style={{ left: `${(greenPegSlot / MAX_BASE_HP) * 100}%` }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#5ce643] border-2 border-white shadow transition-all duration-300"
            />
          )}
          {/* Red HP Peg */}
          <span
            title={`Здоровье: ${player.hp} (отметка ${redPegSlot})`}
            style={{ left: `${(redPegSlot / MAX_BASE_HP) * 100}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#e33b32] border-2 border-white shadow transition-all duration-300"
          />
        </div>
      </div>

      {/* Row 3: 7 S.P.E.C.I.A.L. Letter Tiles */}
      <div className="grid grid-cols-7 gap-1">
        {SPECIAL_LETTERS.map((letter) => {
          const owned = player.special.includes(letter);
          return (
            <div
              key={letter}
              title={SPECIAL_NAMES[letter]}
              className={`h-7 rounded border flex items-center justify-center font-display font-bold text-xs transition ${
                owned
                  ? 'bg-[#efe3c8] border-[#8b5e1a] border-b-2 text-[#241c14] shadow-sm'
                  : 'bg-[#120e0a] border-[#3d3124] text-[#4f4030]'
              }`}
            >
              {letter}
            </div>
          );
        })}
      </div>

      {/* Row 4: 2 AP Chits + MP + Quick Action Buttons */}
      <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#594732]/70">
        {/* AP Chits & MP */}
        <div className="flex items-center gap-1 shrink-0">
          {[0, 1].map((idx) => (
            <span
              key={idx}
              title="Очко действия"
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[9px] font-display font-bold transition ${
                idx < ap
                  ? 'bg-[#e7b53b] border-[#fff0c2] text-[#1c1510] shadow'
                  : 'bg-[#18120d] border-[#4d3d2b] text-[#5e4d3a]'
              }`}
            >
              {idx < ap ? 'ОД' : '0'}
            </span>
          ))}
          <span
            title="Очки шагов (MP)"
            className="ml-0.5 px-1.5 py-0.5 rounded bg-[#274c6b] border border-[#74a9d8] text-white text-[10px] font-bold flex items-center gap-0.5"
          >
            <Footprints className="w-3 h-3" />
            {mp}
          </span>
        </div>

        {/* Compact Action Icons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!isMyTurn}
            onClick={onToggleMoveMode}
            title="Подсветить доступные гексы для шага"
            className={`px-2 py-1 rounded text-[10px] font-display font-bold uppercase flex items-center gap-1 border transition disabled:opacity-40 disabled:cursor-not-allowed ${
              moveMode && isMyTurn
                ? 'bg-[#ffe066] text-[#1c1510] border-[#fff4d6] shadow'
                : 'bg-[#2a221b] text-[#f3ead8] border-[#6b563c] hover:border-[#e7b53b]'
            }`}
          >
            <Footprints className="w-3 h-3" />
            Ход
          </button>

          <button
            type="button"
            disabled={!canRest}
            onClick={() => onAction({ type: 'CAMP_REST' })}
            title="Привал (1 ОД → +3 HP)"
            className="px-1.5 py-1 rounded bg-[#244221] border border-[#65b557] text-[#d5ffcb] text-[10px] font-bold flex items-center gap-0.5 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <HeartPulse className="w-3 h-3" />
            +3
          </button>

          {game.isCooperative && (
            <button
              type="button"
              disabled={!canPlaceCamp}
              onClick={() => onAction({ type: 'PLACE_CAMP_TOKEN' })}
              title="Поставить C.A.M.P. (1 ОД)"
              className="p-1 rounded bg-[#1d3952] border border-[#6ea8db] text-white hover:brightness-110 disabled:opacity-35 disabled:cursor-not-allowed transition"
            >
              <Tent className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            disabled={!isMyTurn}
            onClick={() => onAction({ type: 'END_TURN' })}
            title="Завершить ход"
            className={`px-2 py-1 rounded text-[10px] font-display font-bold uppercase flex items-center gap-0.5 border transition disabled:opacity-35 disabled:cursor-not-allowed ${
              isMyTurn && ap === 0
                ? 'bg-[#e7b53b] text-[#1c1510] border-[#fff0c2] animate-pulse'
                : 'bg-[#4f1916] text-[#ffd4d0] border-[#9c231c] hover:brightness-110'
            }`}
          >
            <SkipForward className="w-3 h-3" />
            Пас
          </button>
        </div>
      </div>
    </div>
  );
};
