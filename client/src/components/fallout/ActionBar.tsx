import React from 'react';
import { Building2, Compass, ShieldAlert } from 'lucide-react';
import type { FalloutActionPayload, GameState, PlayerState } from '@shared/types';
import { hexCoordKey } from '../../utils/hexMath';

export interface ActionBarProps {
  game: GameState;
  currentPlayerId: string | null;
  onAction: (action: FalloutActionPayload) => void;
}

export const ActionBar: React.FC<ActionBarProps> = ({
  game,
  currentPlayerId,
  onAction,
}) => {
  const me: PlayerState | null =
    currentPlayerId && game.players[currentPlayerId]
      ? game.players[currentPlayerId]
      : null;

  const isMyTurn = Boolean(
    me &&
      game.activePlayerId === me.id &&
      game.phase === 'player_actions' &&
      !game.activeCombat &&
      !game.activeEncounter
  );

  const currentTile = me ? game.board[hexCoordKey(me.position)] ?? null : null;
  const ap = game.actionPointsRemaining;
  const canDrawEncounter =
    isMyTurn && ap >= 1 && Boolean(currentTile && currentTile.isRevealed);

  const isSettlementTile =
    currentTile?.pointOfInterest?.encounterDeck === 'settlement';
  const isVaultTile = currentTile?.tier === 'vault';

  const decks = [
    {
      id: 'wasteland',
      label: 'Пустошь',
      count: game.decks.encounterWastelandDeckIds.length,
      active: !isSettlementTile && !isVaultTile,
      bg: 'from-[#5a3b22] to-[#342012]',
      border: 'border-[#c48d49]',
      accent: 'text-[#f2c47c]',
      icon: <Compass className="w-5 h-5" />,
    },
    {
      id: 'settlement',
      label: 'Поселение',
      count: game.decks.encounterSettlementDeckIds.length,
      active: isSettlementTile,
      bg: 'from-[#23435c] to-[#162938]',
      border: 'border-[#6da8d6]',
      accent: 'text-[#a8d8ff]',
      icon: <Building2 className="w-5 h-5" />,
    },
    {
      id: 'vault',
      label: 'Убежище',
      count: game.decks.activeQuestIds.length,
      active: isVaultTile,
      bg: 'from-[#283531] to-[#18211e]',
      border: 'border-[#7c948b]',
      accent: 'text-[#b8d4c8]',
      icon: <ShieldAlert className="w-5 h-5" />,
    },
  ];

  const handleDraw = () => {
    if (!canDrawEncounter) return;
    onAction({ type: 'START_ENCOUNTER' });
  };

  return (
    <div className="pointer-events-auto flex items-end gap-2">
      {decks.map((d) => (
        <button
          key={d.id}
          type="button"
          disabled={!canDrawEncounter}
          onClick={handleDraw}
          title={
            canDrawEncounter
              ? `Тянуть карту встречи: ${d.label} (1 ОД)`
              : 'Доступно в ваш ход при наличии 1 ОД'
          }
          style={{
            boxShadow:
              '0 3px 0 #140f0b, 0 6px 0 #261e16, 0 10px 18px rgba(0,0,0,0.7)',
          }}
          className={`group relative w-[74px] h-[102px] rounded-lg border-2 border-b-4 bg-gradient-to-b ${d.bg} ${d.border} p-1.5 flex flex-col items-center justify-between transition-all duration-200 ${
            d.active && canDrawEncounter
              ? 'ring-2 ring-[#ffe066] -translate-y-1.5 hover:-translate-y-3 cursor-pointer'
              : canDrawEncounter
                ? 'hover:-translate-y-2 cursor-pointer opacity-90'
                : 'opacity-55 cursor-not-allowed'
          }`}
        >
          <span className="self-end px-1 rounded bg-black/55 text-[9px] font-mono font-bold text-[#f3ead8]">
            {d.count}
          </span>

          <div
            className={`w-9 h-9 rounded-full bg-black/35 border border-white/15 flex items-center justify-center ${d.accent} group-hover:scale-110 transition-transform`}
          >
            {d.icon}
          </div>

          <span className="font-display font-bold text-[9px] uppercase tracking-wider text-[#f3ead8] leading-tight">
            {d.label}
          </span>
        </button>
      ))}
    </div>
  );
};
