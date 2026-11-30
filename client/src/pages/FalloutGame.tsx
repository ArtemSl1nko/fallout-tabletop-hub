import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ScrollText,
  Shield,
  ShoppingBag,
  Skull,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import type {
  FalloutActionPayload,
  FactionTrackState,
  GameState,
  LootCard,
  QuestCard,
  TileDefinition,
} from '@shared/types';
import { ActionBar } from '../components/fallout/ActionBar';
import {
  AssetArtwork,
  FactionTokenSvg,
  NukaCapSvg,
} from '../components/fallout/AssetArtwork';
import { CardFan } from '../components/fallout/CardFan';
import { CharacterSheet } from '../components/fallout/CharacterSheet';
import { CombatModal } from '../components/fallout/CombatModal';
import { HexBoard } from '../components/fallout/HexBoard';
import { QuestModal } from '../components/fallout/QuestModal';
import { hexCoordKey } from '../utils/hexMath';

export interface FalloutGameProps {
  roomCode: string;
  game: GameState;
  currentPlayerId: string | null;
  isHost: boolean;
  lootById: Record<string, LootCard>;
  questsById: Record<string, QuestCard>;
  tilesById: Record<string, TileDefinition>;
  errorBanner: string | null;
  onAction: (action: FalloutActionPayload) => void;
  onReturnToLobby: () => void;
}

export const FalloutGame: React.FC<FalloutGameProps> = ({
  roomCode,
  game,
  currentPlayerId,
  isHost,
  lootById,
  questsById,
  tilesById,
  errorBanner,
  onAction,
  onReturnToLobby,
}) => {
  const me = currentPlayerId ? game.players[currentPlayerId] ?? null : null;
  const activePlayer =
    game.activePlayerId && game.players[game.activePlayerId]
      ? game.players[game.activePlayerId]
      : null;

  const [moveMode, setMoveMode] = useState<boolean>(false);
  const [showLogPopover, setShowLogPopover] = useState<boolean>(false);
  const [dismissedFactionRound, setDismissedFactionRound] = useState<number>(0);

  const myTile = me ? game.board[hexCoordKey(me.position)] ?? null : null;
  const isAtSettlement = Boolean(
    myTile?.isRevealed &&
      (myTile.pointOfInterest?.type === 'settlement' ||
        myTile.pointOfInterest?.type === 'crossroads')
  );

  const isMyTurn = Boolean(
    me &&
      game.activePlayerId === me.id &&
      game.phase === 'player_actions' &&
      !game.activeCombat &&
      !game.activeEncounter
  );

  const canTrade = isMyTurn && isAtSettlement;

  useEffect(() => {
    if (!isMyTurn) {
      setMoveMode(false);
    }
  }, [isMyTurn]);

  const renderThinFactionTrack = (faction: FactionTrackState) => {
    const spaces = Array.from({ length: faction.maxPosition + 1 }, (_, i) => i);
    return (
      <div
        key={faction.id}
        title={`${faction.name}: ${faction.influencePosition}/${faction.maxPosition}`}
        className="flex items-center gap-2 bg-[#16110d]/90 border border-[#594732] rounded-full px-2.5 py-1 shadow"
      >
        <FactionTokenSvg symbol={faction.symbol} className="w-4 h-4 shrink-0" />
        <span className="font-serif font-bold text-[10px] text-[#f3ead8] truncate max-w-[92px]">
          {faction.name}
        </span>

        {/* Thin Pip Track */}
        <div className="flex items-center gap-0.5">
          {spaces.map((step) => {
            const occupied = faction.influencePosition === step;
            return (
              <div
                key={step}
                className={`relative w-3.5 h-3.5 rounded-full border flex items-center justify-center text-[7px] font-mono transition-all ${
                  step <= faction.influencePosition
                    ? 'bg-[#3d3020] border-[#e7b53b] text-[#e7b53b]'
                    : 'bg-[#0e0b08] border-[#3a2e22] text-[#5e4d3a]'
                }`}
              >
                {occupied ? (
                  <FactionTokenSvg
                    symbol={faction.symbol}
                    className="w-4 h-4 scale-125 drop-shadow"
                  />
                ) : (
                  step
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden tabletop-surface select-none">
      {/* 1. FULL-VIEWPORT INTERACTIVE HEX TABLETOP */}
      <main className="absolute inset-0">
        <HexBoard
          game={game}
          currentPlayerId={currentPlayerId}
          moveMode={moveMode}
          onMove={(c) => onAction({ type: 'MOVE', targetCoord: c })}
          onExplore={(c) => onAction({ type: 'EXPLORE', targetCoord: c })}
          onAttackEnemy={(coord, enemyInstanceId) =>
            onAction({ type: 'START_FIGHT', targetCoord: coord, enemyInstanceId })
          }
          onStartQuestToken={(questId) =>
            onAction({ type: 'START_ENCOUNTER', questId })
          }
          onFastTravelCamp={(coord) =>
            onAction({ type: 'FAST_TRAVEL_CAMP', targetCoord: coord })
          }
        />
      </main>

      {/* 2. TOP COMPACT HUD: STATUS + SLIM FACTION TRACKS + 4 HOVER-ZOOM SHOP MINI-CARDS */}
      <header className="pointer-events-none fixed top-2.5 inset-x-3 z-30 flex items-start justify-between gap-2">
        {/* Top-Left Compact Status Pill */}
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="cardboard-board rounded-full px-3 py-1.5 flex items-center gap-2.5 text-xs shadow-lg">
            <span className="font-mono font-bold text-[#e7b53b]">
              {roomCode} • Р.{game.turnNumber}
            </span>

            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isMyTurn
                  ? 'bg-[#e7b53b] text-[#1c1510]'
                  : 'bg-[#1b1510] text-[#cbb896] border border-[#594732]'
              }`}
            >
              {isMyTurn ? 'Ваш ход' : activePlayer?.nickname ?? '—'}
            </span>

            {game.coopShield && (
              <span
                title="Прогресс Щита / Угроза"
                className="px-2 py-0.5 rounded-full bg-[#244221] border border-[#65b557] text-[10px] font-bold text-[#d5ffcb] flex items-center gap-1"
              >
                <Shield className="w-3 h-3" />
                {game.coopShield.progressCurrent}/{game.coopShield.progressTarget}
                <span className="text-[#ff9b91] ml-0.5">
                  ☠{game.coopShield.hostilePowerPosition}/
                  {game.coopShield.hostilePowerLoseThreshold}
                </span>
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowLogPopover((v) => !v)}
              title="Журнал ходов"
              className={`p-1 rounded-full border transition ${
                showLogPopover
                  ? 'bg-[#e7b53b] border-[#fff0c2] text-[#1c1510]'
                  : 'bg-[#1b1510] border-[#594732] text-[#d8c5a0] hover:border-[#e7b53b]'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" />
            </button>

            {isHost && (
              <button
                type="button"
                onClick={onReturnToLobby}
                title="В лобби"
                className="p-1 rounded-full bg-[#1b1510] border border-[#594732] text-[#d8c5a0] hover:border-[#e7b53b]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Optional Transient Log Drawer (Only open if icon clicked) */}
          {showLogPopover && (
            <div className="cardboard-board rounded-xl p-3 w-72 max-h-60 overflow-y-auto space-y-1.5 text-[11px] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#594732] pb-1">
                <span className="font-display font-bold uppercase text-[10px] text-[#e7b53b]">
                  Хроника ({game.log.length})
                </span>
                <button
                  type="button"
                  onClick={() => setShowLogPopover(false)}
                  className="text-[#cbb896] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {[...game.log]
                .slice(-20)
                .reverse()
                .map((entry) => (
                  <div
                    key={entry.id}
                    className="border-l-2 border-[#8b5e1a] pl-2 text-[#d8c5a0] leading-snug"
                  >
                    <span className="font-mono text-[9px] text-[#e7b53b]">
                      [Р{entry.turn}]{' '}
                    </span>
                    {entry.message}
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Top-Center Thin Faction Tracks */}
        <div className="pointer-events-auto hidden md:flex flex-col items-center gap-1">
          {renderThinFactionTrack(game.factions.factionA)}
          {renderThinFactionTrack(game.factions.factionB)}
        </div>

        {/* Top-Right 4 Shop Mini-Cards with Hover Zoom */}
        <div className="pointer-events-auto cardboard-board rounded-xl p-1.5 flex items-center gap-1.5 shadow-lg">
          <div className="hidden sm:flex flex-col items-center justify-center px-1 text-[#e7b53b]">
            <ShoppingBag className="w-4 h-4" />
            <span
              className={`text-[8px] font-bold uppercase mt-0.5 ${
                canTrade ? 'text-[#7cf05e]' : 'text-[#8e7a5e]'
              }`}
            >
              {canTrade ? 'Торг' : 'Магаз'}
            </span>
          </div>

          {game.decks.shopLootIds.map((lootId, idx) => {
            const card = lootById[lootId];
            if (!card) return null;
            const canBuy =
              canTrade &&
              me !== null &&
              me.caps >= card.capValue &&
              (card.isPowerArmor ||
                me.inventory.currentWeight + card.weight <=
                  me.inventory.carryLimit);

            return (
              <button
                key={`${lootId}_${idx}`}
                type="button"
                disabled={!canBuy}
                onClick={() => {
                  if (canBuy) {
                    onAction({ type: 'SHOP_BUY', lootId: card.id });
                  }
                }}
                title={`${card.name} (${card.capValue} кр, вес ${card.weight}) — ${card.description}`}
                className={`relative w-[68px] h-[90px] parchment-card rounded-md p-1.5 flex flex-col justify-between text-left transition-transform duration-200 origin-top-right hover:scale-[1.75] hover:z-50 ${
                  canBuy
                    ? 'cursor-pointer ring-2 ring-[#7cf05e]'
                    : 'cursor-default opacity-90'
                }`}
              >
                <div className="flex items-center justify-between gap-0.5">
                  <AssetArtwork
                    kind="loot"
                    id={card.id}
                    label={card.name}
                    category={card.category}
                    className="w-6 h-6 rounded border border-[#9c8057] bg-[#dfcfb0] p-0.5 shrink-0"
                  />
                  <span className="px-1 py-0.5 rounded-full bg-[#241c14] text-[#f7d47c] text-[8px] font-bold inline-flex items-center gap-0.5">
                    <NukaCapSvg className="w-2.5 h-2.5" />
                    {card.capValue}
                  </span>
                </div>

                <div className="font-serif font-bold text-[8px] leading-tight text-[#241c14] line-clamp-2">
                  {card.name}
                </div>

                <div className="flex items-center gap-0.5 text-[7px] font-bold">
                  {card.rerollStats.slice(0, 2).map((st) => (
                    <span
                      key={st}
                      className="px-1 rounded bg-[#241c14] text-[#e7b53b]"
                    >
                      {st}
                    </span>
                  ))}
                  {card.armorValue > 0 && (
                    <span className="px-1 rounded bg-[#274c6b] text-white">
                      🛡{card.armorValue}
                    </span>
                  )}
                  {card.weaponStats && (
                    <span className="px-1 rounded bg-[#8b2822] text-white flex items-center">
                      <Swords className="w-2 h-2" />
                      {card.weaponStats.maxRange}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </header>

      {/* Transient Rule Error / Faction Phase Toast */}
      {(errorBanner ||
        (game.lastFactionPhaseSummary &&
          game.lastFactionPhaseSummary.round > dismissedFactionRound)) && (
        <div className="fixed top-[106px] left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-1.5 max-w-md w-full px-3 pointer-events-none">
          {errorBanner && (
            <div className="pointer-events-auto parchment-card border-[#9c231c] bg-[#fae8e6] text-[#57120e] px-3 py-1.5 text-xs font-bold rounded-full shadow-lg">
              {errorBanner}
            </div>
          )}

          {game.lastFactionPhaseSummary &&
            game.lastFactionPhaseSummary.round > dismissedFactionRound && (
              <div className="pointer-events-auto parchment-card rounded-full px-3 py-1 text-[11px] flex items-center gap-2 shadow-lg">
                <Sparkles className="w-3.5 h-3.5 text-[#8b5e1a] shrink-0" />
                <span className="truncate font-bold text-[#241c14]">
                  {game.lastFactionPhaseSummary.details[0] ??
                    `Фаза фракций (Р.${game.lastFactionPhaseSummary.round})`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDismissedFactionRound(game.lastFactionPhaseSummary!.round)
                  }
                  className="text-[#5b4b38] hover:text-[#241c14]"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
        </div>
      )}

      {/* 3. BOTTOM HUD: SURVIVOR PLAQUE (LEFT) + CARD FAN (CENTER) + ENCOUNTER DECKS (RIGHT) */}
      <footer className="pointer-events-none fixed bottom-2.5 inset-x-3 z-30 flex items-end justify-between gap-2">
        {/* Bottom-Left: Compact Survivor Dashboard */}
        <div className="shrink-0">
          {me && (
            <CharacterSheet
              game={game}
              player={me}
              isMyTurn={isMyTurn}
              moveMode={moveMode}
              onToggleMoveMode={() => setMoveMode((m) => !m)}
              onAction={onAction}
            />
          )}
        </div>

        {/* Bottom-Center: Hearthstone / TTS Style Fanned Hand & Open Quests */}
        <div className="hidden lg:flex items-end justify-center flex-1 min-w-0">
          {me && (
            <CardFan
              game={game}
              player={me}
              questsById={questsById}
              tilesById={tilesById}
              isMyTurn={isMyTurn}
              canTrade={canTrade}
              onAction={onAction}
            />
          )}
        </div>

        {/* Bottom-Right: Clickable Encounter Deck Stack */}
        <div className="shrink-0">
          <ActionBar
            game={game}
            currentPlayerId={currentPlayerId}
            onAction={onAction}
          />
        </div>
      </footer>

      {/* Mobile / Narrow-Screen Compact Card Fan Bar */}
      {me && (
        <div className="lg:hidden pointer-events-none fixed bottom-[188px] inset-x-2 z-20 flex justify-center overflow-x-auto">
          <CardFan
            game={game}
            player={me}
            questsById={questsById}
            tilesById={tilesById}
            isMyTurn={isMyTurn}
            canTrade={canTrade}
            onAction={onAction}
          />
        </div>
      )}

      {/* 4. POPUP MODALS OVER TABLETOP */}
      {game.activeCombat && (
        <CombatModal
          combat={game.activeCombat}
          isMyTurn={isMyTurn}
          onAction={onAction}
        />
      )}

      {game.activeEncounter && (
        <QuestModal
          encounter={game.activeEncounter}
          activePlayer={activePlayer}
          isMyTurn={isMyTurn}
          onAction={onAction}
        />
      )}

      {game.winner && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="parchment-card rounded-2xl max-w-md w-full p-6 text-center space-y-4">
            <Skull className="w-12 h-12 text-[#8b5e1a] mx-auto" />
            <h2 className="text-2xl font-serif font-bold uppercase text-[#241c14]">
              {game.winner.type === 'coop_victory'
                ? 'Победа команды!'
                : game.winner.type === 'coop_defeat'
                  ? 'Поражение'
                  : 'Партия завершена'}
            </h2>
            <p className="text-sm font-serif text-[#4e3f2d]">{game.winner.reason}</p>
            {isHost && (
              <button
                type="button"
                onClick={onReturnToLobby}
                className="px-6 py-2.5 rounded-lg bg-[#274c6b] text-white font-display font-bold uppercase text-xs shadow hover:brightness-110"
              >
                В лобби
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
