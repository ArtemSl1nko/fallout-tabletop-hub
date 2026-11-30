import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Skull, Sparkles, Trophy, X } from 'lucide-react';
import type { EnemyInstance, FalloutActionPayload, GameState, LootCard, QuestCard, TileDefinition } from '@shared/types';
import { VaultGear } from '../art/Art';
import { diffGame, type GameEvent } from '../game/events';
import { computeAffordances, getMe, hexCoordKey, isPlayersTurn } from '../game/rules';
import { useEventSounds } from '../game/sound';
import type { CameraCommand } from '../game/board/CameraRig';
import { axialToWorld } from '../game/board/coords';
import { CardHand } from '../game/hud/CardHand';
import { CombatModal } from '../game/hud/CombatModal';
import { CameraControls, DeckStacks, GameLog, HoverInfo, TurnBanner } from '../game/hud/Overlays';
import { PlayerBoard } from '../game/hud/PlayerBoard';
import { QuestModal } from '../game/hud/QuestModal';
import { FactionTracks, ShopRow, TopBar } from '../game/hud/TopHud';

const TabletopScene = lazy(() => import('../game/board/TabletopScene'));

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

const EVENT_TTL_MS = 6000;

const TableLoading: React.FC = () => (
  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 tabletop-surface">
    <VaultGear className="h-16 w-16 animate-spin [animation-duration:3s]" />
    <span className="font-display text-sm uppercase tracking-[0.3em] text-[#cbb896]">Раскладываем стол…</span>
  </div>
);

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
  const me = getMe(game, currentPlayerId);
  const activePlayer = game.activePlayerId ? game.players[game.activePlayerId] ?? null : null;
  const isMyTurn = isPlayersTurn(game, currentPlayerId);
  const myTile = me ? game.board[hexCoordKey(me.position)] ?? null : null;
  const canTrade = Boolean(
    isMyTurn && myTile?.isRevealed && (myTile.pointOfInterest?.type === 'settlement' || myTile.pointOfInterest?.type === 'crossroads')
  );

  // ---- Event stream derived from authoritative state diffs ----
  // `events` drive sounds & banners immediately; `boardEvents` drive 3D effects
  // and are held while a combat/encounter modal covers the table, then replayed.
  const prevGame = useRef<GameState | null>(null);
  const heldBoardEvents = useRef<GameEvent[]>([]);
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [boardEvents, setBoardEvents] = useState<GameEvent[]>([]);
  useEffect(() => {
    const fresh = diffGame(prevGame.current, game);
    prevGame.current = game;
    const now = performance.now();
    const prune = (list: GameEvent[]) => list.filter((e) => now - e.at < EVENT_TTL_MS);
    if (fresh.length) setEvents((cur) => [...prune(cur), ...fresh]);
    const modalOpen = Boolean(game.activeCombat || game.activeEncounter);
    if (modalOpen) {
      heldBoardEvents.current.push(...fresh);
      return;
    }
    const release = [...heldBoardEvents.current, ...fresh].map((e) => ({ ...e, at: now }));
    heldBoardEvents.current = [];
    if (release.length) setBoardEvents((cur) => [...prune(cur), ...release]);
  }, [game]);
  useEventSounds(events, currentPlayerId);

  // ---- Camera ----
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
  const nonce = useRef(0);
  const sendCamera = useCallback(
    (type: CameraCommand['type']) => {
      const target = me ? axialToWorld(me.position) : undefined;
      setCameraCommand({ type, nonce: ++nonce.current, target });
    },
    [me]
  );
  useEffect(() => {
    const last = events[events.length - 1];
    if (last?.type === 'turn' && last.playerId === currentPlayerId && me) {
      setCameraCommand({ type: 'focus', nonce: ++nonce.current, target: axialToWorld(me.position) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  // ---- Hover info ----
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [hoveredEnemy, setHoveredEnemy] = useState<EnemyInstance | null>(null);
  const affordances = useMemo(() => computeAffordances(game, currentPlayerId), [game, currentPlayerId]);
  const hoveredTile = hoveredKey ? game.board[hoveredKey] ?? null : null;

  // ---- Toasts ----
  const [logOpen, setLogOpen] = useState(false);
  const [dismissedFactionRound, setDismissedFactionRound] = useState(0);
  const [dismissedError, setDismissedError] = useState<string | null>(null);
  useEffect(() => {
    if (!errorBanner) return;
    setDismissedError(null);
    const t = setTimeout(() => setDismissedError(errorBanner), 4500);
    return () => clearTimeout(t);
  }, [errorBanner]);
  const showError = errorBanner && errorBanner !== dismissedError;
  const factionSummary = game.lastFactionPhaseSummary && game.lastFactionPhaseSummary.round > dismissedFactionRound ? game.lastFactionPhaseSummary : null;

  return (
    <div className="relative h-screen w-screen select-none overflow-hidden bg-[#0c0805]">
      {/* 1. 3D TABLETOP */}
      <main className="absolute inset-0">
        <Suspense fallback={<TableLoading />}>
          <TabletopScene
            game={game}
            currentPlayerId={currentPlayerId}
            events={boardEvents}
            cameraCommand={cameraCommand}
            hoveredKey={hoveredKey}
            onHoverTile={setHoveredKey}
            onHoverEnemy={setHoveredEnemy}
            onMove={(c) => onAction({ type: 'MOVE', targetCoord: c })}
            onExplore={(c) => onAction({ type: 'EXPLORE', targetCoord: c })}
            onAttack={(c, enemyInstanceId) => onAction({ type: 'START_FIGHT', targetCoord: c, enemyInstanceId })}
            onQuest={(questId) => onAction({ type: 'START_ENCOUNTER', questId })}
            onFastTravel={(c) => onAction({ type: 'FAST_TRAVEL_CAMP', targetCoord: c })}
          />
        </Suspense>
        <div className="table-vignette pointer-events-none absolute inset-0" />
      </main>

      {/* 2. TOP HUD */}
      <header className="pointer-events-none fixed inset-x-3 top-2.5 z-30 flex items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <TopBar
            roomCode={roomCode}
            game={game}
            currentPlayerId={currentPlayerId}
            isHost={isHost}
            isMyTurn={isMyTurn}
            logOpen={logOpen}
            onToggleLog={() => setLogOpen((v) => !v)}
            onReturnToLobby={onReturnToLobby}
          />
          {logOpen && <GameLog game={game} onClose={() => setLogOpen(false)} />}
        </div>
        <div className="hidden xl:block">
          <FactionTracks game={game} />
        </div>
        <div className="hidden md:block">
          <ShopRow game={game} me={me} lootById={lootById} canTrade={canTrade} onAction={onAction} />
        </div>
      </header>

      {/* Hover info + toasts */}
      <div className="pointer-events-none fixed left-1/2 top-[92px] z-30 flex w-full max-w-lg -translate-x-1/2 flex-col items-center gap-1.5 px-3 xl:top-[100px]">
        {showError && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border-2 border-[#9c231c] bg-[#fae8e6] px-3 py-1.5 text-xs font-bold text-[#57120e] shadow-lg animate-shake">
            {errorBanner}
            <button type="button" onClick={() => setDismissedError(errorBanner)}>
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        {factionSummary && (
          <div className="pointer-events-auto player-mat flex max-w-full items-center gap-2 rounded-full px-3 py-1 text-[11px] animate-pop-in">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#8b5e1a]" />
            <span className="truncate font-bold">{factionSummary.details[0] ?? `Фаза фракций (раунд ${factionSummary.round})`}</span>
            <button type="button" onClick={() => setDismissedFactionRound(factionSummary.round)} className="text-[#5b4b38] hover:text-[#241c14]">
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <HoverInfo tile={hoveredTile} aff={hoveredKey ? affordances[hoveredKey] : undefined} enemy={hoveredEnemy} />
      </div>

      {/* Camera controls */}
      <div className="fixed right-3 top-1/2 z-20 -translate-y-1/2">
        <CameraControls onCommand={sendCamera} />
      </div>

      {/* 3. BOTTOM HUD */}
      <footer className="pointer-events-none fixed inset-x-3 bottom-2.5 z-30 flex items-end justify-between gap-2">
        <div className="shrink-0">{me && <PlayerBoard game={game} player={me} isMyTurn={isMyTurn} onAction={onAction} />}</div>
        <div className="hidden min-w-0 flex-1 items-end justify-center lg:flex">
          {me && <CardHand game={game} player={me} questsById={questsById} tilesById={tilesById} isMyTurn={isMyTurn} canTrade={canTrade} onAction={onAction} />}
        </div>
        <div className="hidden shrink-0 sm:block">
          <DeckStacks game={game} currentPlayerId={currentPlayerId} isMyTurn={isMyTurn} onAction={onAction} />
        </div>
      </footer>

      {/* Narrow screens: compact hand above the player mat */}
      {me && (
        <div className="pointer-events-none fixed inset-x-2 bottom-[250px] z-20 flex justify-center overflow-x-auto lg:hidden">
          <CardHand compact game={game} player={me} questsById={questsById} tilesById={tilesById} isMyTurn={isMyTurn} canTrade={canTrade} onAction={onAction} />
        </div>
      )}

      <TurnBanner events={events} currentPlayerId={currentPlayerId} />

      {/* 4. MODALS */}
      {game.activeCombat && (
        <CombatModal
          combat={game.activeCombat}
          attackerName={game.players[game.activeCombat.attackerPlayerId]?.nickname ?? '—'}
          isMyTurn={Boolean(currentPlayerId && game.activePlayerId === currentPlayerId)}
          onAction={onAction}
        />
      )}
      {game.activeEncounter && (
        <QuestModal
          encounter={game.activeEncounter}
          activePlayer={activePlayer}
          isMyTurn={Boolean(currentPlayerId && game.activePlayerId === currentPlayerId)}
          onAction={onAction}
        />
      )}
      {game.winner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="card-face w-full max-w-md rounded-2xl p-6 text-center animate-pop-in" style={{ borderWidth: 5 }}>
            {game.winner.type === 'coop_defeat' ? <Skull className="mx-auto h-14 w-14 text-[#8b2822]" /> : <Trophy className="mx-auto h-14 w-14 text-[#c98a1e]" />}
            <h2 className="mt-2 font-serif text-2xl font-bold uppercase">
              {game.winner.type === 'coop_victory' ? 'Победа команды!' : game.winner.type === 'coop_defeat' ? 'Поражение' : 'Партия завершена'}
            </h2>
            <p className="mt-2 font-serif text-sm text-[#4e3f2d]">{game.winner.reason}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {game.winner.winnerPlayerIds.map((pid) => (
                <span key={pid} className="rounded-full bg-[#274c6b] px-3 py-1 text-xs font-bold text-white">
                  {game.players[pid]?.nickname ?? pid}
                </span>
              ))}
            </div>
            {isHost && (
              <button type="button" onClick={onReturnToLobby} className="brass-btn mt-5 rounded-lg px-6 py-2.5 font-display text-xs font-bold uppercase">
                В лобби
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
