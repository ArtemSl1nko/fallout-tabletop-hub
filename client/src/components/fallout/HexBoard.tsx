import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Crosshair,
  Footprints,
  LocateFixed,
  Radiation,
  Tent,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  EnemyInstance,
  GameState,
  HexCoord,
  HexTile,
  PlayerState,
} from '@shared/types';
import {
  axialToPixel,
  getEdgeIndexBetween,
  HEX_RADIUS,
  hexCoordKey,
  hexDistance,
  hexPolygonPoints,
} from '../../utils/hexMath';
import { AssetArtwork, NukaCapSvg, VaultGearSvg } from './AssetArtwork';

export interface HexBoardProps {
  game: GameState;
  currentPlayerId: string | null;
  moveMode: boolean;
  onMove: (coord: HexCoord) => void;
  onExplore: (coord: HexCoord) => void;
  onAttackEnemy: (coord: HexCoord, enemyInstanceId: string) => void;
  onStartQuestToken: (questId?: string) => void;
  onFastTravelCamp: (coord: HexCoord) => void;
}

const STAND_COLORS = ['#274c6b', '#8c2d25', '#3d6338', '#7e5525'] as const;

const TRAIT_SHORT_LABEL: Record<string, string> = {
  aggressive: 'АГР',
  armored: 'БРН',
  irradiated: 'РАД',
  ranged: 'ДАЛ',
  retreat: 'БЕГ',
};

function canMoveEdge(fromTile: HexTile, toTile: HexTile): boolean {
  const edgeFromTo = getEdgeIndexBetween(
    { q: fromTile.q, r: fromTile.r },
    { q: toTile.q, r: toTile.r }
  );
  if (edgeFromTo === -1) return false;
  const edgeToFrom = (edgeFromTo + 3) % 6;
  const rotatedFrom = (edgeFromTo - fromTile.rotation + 6) % 6;
  const rotatedTo = (edgeToFrom - toTile.rotation + 6) % 6;
  return Boolean(
    fromTile.connectedEdges[rotatedFrom] && toTile.connectedEdges[rotatedTo]
  );
}

export const HexBoard: React.FC<HexBoardProps> = ({
  game,
  currentPlayerId,
  moveMode,
  onMove,
  onExplore,
  onAttackEnemy,
  onStartQuestToken,
  onFastTravelCamp,
}) => {
  const [zoom, setZoom] = useState<number>(1.08);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: -15 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    panX: number;
    panY: number;
    moved: boolean;
  } | null>(null);

  const revealedKeysRef = useRef<Set<string>>(
    new Set(
      Object.values(game.board)
        .filter((t) => t.isRevealed)
        .map((t) => hexCoordKey({ q: t.q, r: t.r }))
    )
  );
  const [newlyRevealedKeys, setNewlyRevealedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fresh = new Set<string>();
    for (const tile of Object.values(game.board)) {
      const k = hexCoordKey({ q: tile.q, r: tile.r });
      if (tile.isRevealed && !revealedKeysRef.current.has(k)) {
        revealedKeysRef.current.add(k);
        fresh.add(k);
      }
    }
    if (fresh.size > 0) {
      setNewlyRevealedKeys(fresh);
      const timer = setTimeout(() => setNewlyRevealedKeys(new Set()), 600);
      return () => clearTimeout(timer);
    }
  }, [game.board]);

  const tiles = useMemo(() => Object.values(game.board), [game.board]);
  const playersList = useMemo(() => Object.values(game.players), [game.players]);

  const myPlayer: PlayerState | null =
    currentPlayerId && game.players[currentPlayerId]
      ? game.players[currentPlayerId]
      : null;

  const isMyTurn = Boolean(
    myPlayer &&
      game.activePlayerId === myPlayer.id &&
      game.phase === 'player_actions' &&
      !game.activeCombat &&
      !game.activeEncounter
  );

  const myWeaponMaxRange =
    myPlayer?.inventory.equippedWeapon?.card.weaponStats?.maxRange ?? 0;

  const myCurrentTile = myPlayer
    ? game.board[hexCoordKey(myPlayer.position)] ?? null
    : null;

  const BOARD_RADIUS = HEX_RADIUS + 14;
  const showMoveHighlights =
    isMyTurn && (moveMode || (myPlayer?.bonusMovesRemaining ?? 0) > 0);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => Math.min(2.2, Math.max(0.45, Number((prev + delta).toFixed(2)))));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;

    setIsDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      panX: pan.x,
      panY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.pointerX;
    const dy = e.clientY - start.pointerY;
    if (Math.hypot(dx, dy) > 5) {
      start.moved = true;
    }
    setPan({ x: start.panX + dx, y: start.panY + dy });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    setTimeout(() => {
      dragStartRef.current = null;
    }, 0);
  };

  const centerOnPlayer = () => {
    if (myPlayer) {
      const { x, y } = axialToPixel(myPlayer.position, BOARD_RADIUS);
      setZoom(1.1);
      setPan({ x: -x * 1.1, y: -y * 1.1 - 15 });
    } else {
      setZoom(1.08);
      setPan({ x: 0, y: -15 });
    }
  };

  const hoveredTile = hoveredKey ? game.board[hoveredKey] ?? null : null;

  const renderHexTile = (tile: HexTile) => {
    const coord: HexCoord = { q: tile.q, r: tile.r };
    const key = hexCoordKey(coord);
    const { x, y } = axialToPixel(coord, BOARD_RADIUS);
    const outerPoints = hexPolygonPoints(0, 0, BOARD_RADIUS - 1);
    const facePoints = hexPolygonPoints(0, 0, BOARD_RADIUS - 5);
    const innerRimPoints = hexPolygonPoints(0, 0, BOARD_RADIUS - 10);

    const distFromMe = myPlayer ? hexDistance(myPlayer.position, coord) : 99;
    const isAdjacent = distFromMe === 1;
    const isCurrentHex = distFromMe === 0;

    const moveCost =
      tile.terrain === 'difficult' ? Math.max(2, tile.moveCost) : tile.moveCost;

    const canAffordMove =
      myPlayer !== null &&
      (myPlayer.bonusMovesRemaining >= moveCost ||
        game.actionPointsRemaining >= 1);

    const canMoveHere =
      isMyTurn &&
      tile.isRevealed &&
      isAdjacent &&
      myCurrentTile !== null &&
      canMoveEdge(myCurrentTile, tile) &&
      canAffordMove;

    const canExploreHere =
      isMyTurn &&
      !tile.isRevealed &&
      isAdjacent &&
      myPlayer !== null &&
      (myPlayer.bonusMovesRemaining >= 1 || game.actionPointsRemaining >= 1);

    const canAttackTile =
      isMyTurn &&
      distFromMe <= myWeaponMaxRange &&
      tile.enemies.length > 0 &&
      game.actionPointsRemaining >= 1;

    const isIrradiated =
      tile.isRevealed && (tile.terrain === 'irradiated' || tile.radiationAmount > 0);
    const isDifficult = tile.isRevealed && tile.terrain === 'difficult';
    const justRevealed = newlyRevealedKeys.has(key);

    const patternId = !tile.isRevealed
      ? 'pat-steel-back'
      : isIrradiated
        ? 'pat-rad-sludge'
        : isDifficult
          ? 'pat-difficult-crags'
          : 'pat-wasteland-earth';

    let rimStroke = '#6e583d';
    if (!tile.isRevealed) {
      rimStroke =
        tile.tier === 'red'
          ? '#8e2d25'
          : tile.tier === 'vault'
            ? '#356085'
            : '#49633c';
    } else if (isIrradiated) {
      rimStroke = '#5fd147';
    } else if (isDifficult) {
      rimStroke = '#c98932';
    }

    if (canMoveHere) {
      rimStroke = showMoveHighlights ? '#ffe066' : '#d4a33b';
    } else if (canExploreHere) {
      rimStroke = '#f2be49';
    } else if (isCurrentHex) {
      rimStroke = '#fff4d6';
    }

    const isInteractiveHex = canMoveHere || canExploreHere;

    return (
      <div
        key={key}
        onMouseEnter={() => setHoveredKey(key)}
        onMouseLeave={() => setHoveredKey((prev) => (prev === key ? null : prev))}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(${x}px, ${y}px) translate(-50%, -50%)`,
          width: BOARD_RADIUS * 2,
          height: BOARD_RADIUS * 2,
          filter: isCurrentHex
            ? 'drop-shadow(0 0 12px rgba(231, 181, 59, 0.5))'
            : 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.7))',
        }}
        className={`select-none ${justRevealed ? 'animate-tile-reveal' : ''} ${
          (canMoveHere && showMoveHighlights) || canExploreHere ? 'animate-hex-pulse' : ''
        }`}
      >
        <svg
          width={BOARD_RADIUS * 2}
          height={BOARD_RADIUS * 2}
          viewBox={`${-BOARD_RADIUS} ${-BOARD_RADIUS} ${BOARD_RADIUS * 2} ${BOARD_RADIUS * 2}`}
          className={`overflow-visible transition-transform duration-150 ${
            isInteractiveHex ? 'cursor-pointer hover:scale-[1.03]' : 'cursor-grab'
          }`}
          onClick={() => {
            if (dragStartRef.current?.moved) return;
            if (canMoveHere) {
              onMove(coord);
            } else if (canExploreHere) {
              onExplore(coord);
            }
          }}
        >
          {/* 3D Cardboard Bevel Bottom Layer */}
          <polygon points={outerPoints} transform="translate(0, 5)" fill="#130e0a" />
          {/* Cardboard Rim */}
          <polygon
            points={outerPoints}
            fill="#3b2f23"
            stroke={rimStroke}
            strokeWidth={
              (canMoveHere && showMoveHighlights) || canExploreHere
                ? 4
                : canMoveHere || isCurrentHex
                  ? 3
                  : 2
            }
          />
          {/* Textured Play Surface */}
          <polygon points={facePoints} fill={`url(#${patternId})`} />
          {/* Inner Hazard/Terrain Trim */}
          <polygon
            points={innerRimPoints}
            fill="none"
            stroke={
              canMoveHere && showMoveHighlights
                ? '#ffe066'
                : isIrradiated
                  ? '#7cf05e'
                  : isDifficult
                    ? '#e09a38'
                    : !tile.isRevealed
                      ? '#60706b'
                      : '#b89f78'
            }
            strokeWidth={
              (canMoveHere && showMoveHighlights) || isIrradiated || isDifficult ? 2 : 1
            }
            strokeDasharray={
              canMoveHere && showMoveHighlights
                ? '7 4'
                : isDifficult
                  ? '6 4'
                  : isIrradiated
                    ? '4 3'
                    : undefined
            }
            opacity={0.8}
          />
        </svg>

        {/* Tile Physical Overlay */}
        <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between py-3.5 px-4 text-center">
          {/* Top Badges: Rad / Move Cost / Facedown Tier */}
          <div className="w-full flex items-center justify-between px-2">
            {tile.isRevealed ? (
              <>
                <span className="text-[9px] font-mono text-[#d8c5a0]/65 bg-black/40 px-1 rounded">
                  {moveCost}MP
                </span>
                {isIrradiated ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#24471d] border border-[#7cf05e] text-[#9df985] text-[9px] font-bold flex items-center gap-0.5 shadow">
                    <Radiation className="w-2.5 h-2.5" />+
                    {Math.max(1, tile.radiationAmount)}
                  </span>
                ) : (
                  <span />
                )}
              </>
            ) : (
              <>
                <span
                  className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border shadow ${
                    tile.tier === 'red'
                      ? 'bg-[#4f1916] border-[#d4574e] text-[#ffd1cc]'
                      : tile.tier === 'vault'
                        ? 'bg-[#1c3852] border-[#66a6db] text-[#cce7ff]'
                        : 'bg-[#263f22] border-[#78b86b] text-[#d5f5ce]'
                  }`}
                >
                  {tile.tier === 'red'
                    ? 'Красн.'
                    : tile.tier === 'vault'
                      ? 'Убеж.'
                      : 'Зелён.'}
                </span>
                {canExploreHere && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#e7b53b] text-[#1c1510] text-[8px] font-bold flex items-center gap-0.5 shadow">
                    <Compass className="w-2.5 h-2.5" />
                    Открыть
                  </span>
                )}
              </>
            )}
          </div>

          {/* Center Artwork / Title Banner / Interactive Tokens */}
          <div className="flex flex-col items-center gap-1 max-w-[136px]">
            {tile.isRevealed ? (
              <>
                <AssetArtwork
                  kind="tiles"
                  id={tile.id}
                  label={tile.name}
                  category={tile.pointOfInterest?.type ?? tile.terrain}
                  className="w-10 h-10 rounded-full bg-[#1e1812]/80 border border-[#9c8057] p-0.5 shadow"
                />
                <div className="px-2 py-0.5 rounded-sm bg-[#efe3c8]/95 text-[#241c14] border border-[#7c613d] shadow font-serif font-bold text-[10px] leading-tight truncate max-w-full">
                  {tile.name}
                </div>
              </>
            ) : (
              <VaultGearSvg
                className={`w-12 h-12 drop-shadow transition-opacity ${
                  canExploreHere ? 'opacity-100' : 'opacity-75'
                }`}
              />
            )}

            {/* Cardboard Map Tokens (Caps, Quest, C.A.M.P.) */}
            {tile.isRevealed && tile.tokens.length > 0 && (
              <div
                className={`pointer-events-auto flex flex-wrap justify-center gap-1 ${
                  justRevealed ? 'animate-token-pop' : ''
                }`}
              >
                {tile.tokens.map((tok) => {
                  if (tok.type === 'caps_stash') {
                    return (
                      <div
                        key={tok.instanceId}
                        title={`Крышки +${tok.value ?? 1}`}
                        className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#241a12]/90 border border-[#d49b38] shadow-token"
                      >
                        <NukaCapSvg className="w-3.5 h-3.5" />
                        <span className="text-[9px] font-bold text-[#f7d47c]">
                          +{tok.value ?? 1}
                        </span>
                      </div>
                    );
                  }
                  if (tok.type === 'quest_marker') {
                    const canClickQuest =
                      isCurrentHex && isMyTurn && game.actionPointsRemaining >= 1;
                    return (
                      <button
                        key={tok.instanceId}
                        type="button"
                        disabled={!canClickQuest}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (canClickQuest) {
                            onStartQuestToken(tok.refId);
                          }
                        }}
                        title={
                          canClickQuest
                            ? 'Клик — начать задание (1 ОД)'
                            : tok.label
                        }
                        className={`w-5 h-5 rounded-full bg-[#e7b53b] text-[#1c1510] border-2 border-[#fff3d1] font-bold text-[11px] flex items-center justify-center shadow-token transition ${
                          canClickQuest
                            ? 'hover:scale-125 cursor-pointer ring-2 ring-[#ffe484]'
                            : 'cursor-default'
                        }`}
                      >
                        ★
                      </button>
                    );
                  }
                  if (tok.type === 'camp') {
                    const canFastTravel =
                      game.isCooperative &&
                      !isCurrentHex &&
                      isMyTurn &&
                      game.actionPointsRemaining >= 1;
                    return (
                      <button
                        key={tok.instanceId}
                        type="button"
                        disabled={!canFastTravel}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (canFastTravel) {
                            onFastTravelCamp(coord);
                          }
                        }}
                        title={
                          canFastTravel
                            ? 'Быстрое перемещение в C.A.M.P. (1 ОД)'
                            : 'C.A.M.P.'
                        }
                        className={`px-1.5 py-0.5 rounded bg-[#274c6b] border border-[#9ad0f5] text-white text-[8px] font-bold flex items-center gap-0.5 shadow-token ${
                          canFastTravel
                            ? 'hover:scale-110 cursor-pointer ring-1 ring-[#9ad0f5]'
                            : 'cursor-default'
                        }`}
                      >
                        <Tent className="w-2.5 h-2.5" />
                        CAMP
                      </button>
                    );
                  }
                  return null;
                })}
              </div>
            )}

            {/* Round Cardboard Enemy Tokens — Direct Click to Fight */}
            {tile.enemies.length > 0 && (
              <div
                className={`pointer-events-auto flex flex-wrap justify-center gap-1 mt-0.5 ${
                  justRevealed ? 'animate-token-pop' : ''
                }`}
              >
                {tile.enemies.map((enemy: EnemyInstance) => (
                  <button
                    key={enemy.instanceId}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (canAttackTile) {
                        onAttackEnemy(coord, enemy.instanceId);
                      }
                    }}
                    title={
                      canAttackTile
                        ? `Атаковать: ${enemy.name} (${'★'.repeat(enemy.level)}) — клик для боя V.A.T.S.`
                        : `${enemy.name} | Ур.${enemy.level} | Урон ${enemy.damage}`
                    }
                    className={`group relative px-1.5 py-0.5 rounded-full border-2 shadow-token flex items-center gap-1 transition ${
                      enemy.level === 3
                        ? 'bg-[#4f1916] border-[#d6493f]'
                        : enemy.level === 2
                          ? 'bg-[#4b2e16] border-[#e09338]'
                          : 'bg-[#2a3b22] border-[#66b858]'
                    } ${
                      canAttackTile
                        ? 'hover:scale-125 ring-2 ring-[#ff6b5e] cursor-pointer'
                        : 'cursor-default'
                    }`}
                  >
                    <AssetArtwork
                      kind="enemies"
                      id={enemy.enemyId}
                      label={enemy.name}
                      category={enemy.category}
                      className="w-4 h-4 rounded-full bg-black/40 shrink-0"
                    />
                    <span className="text-[9px] font-bold text-[#f7eedc]">
                      {'★'.repeat(enemy.level)}
                    </span>
                    {enemy.traits[0] && (
                      <span className="text-[8px] text-[#e7d6b5]">
                        {TRAIT_SHORT_LABEL[enemy.traits[0]] ?? ''}
                      </span>
                    )}
                    {canAttackTile && (
                      <Crosshair className="w-3 h-3 text-[#ffd470] animate-pulse" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bottom Move Indicator */}
          <div className="w-full flex items-center justify-center min-h-[18px]">
            {canMoveHere && (
              <span
                className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase flex items-center gap-0.5 shadow ${
                  showMoveHighlights
                    ? 'bg-[#ffe066] text-[#1c1510]'
                    : 'bg-[#241a12]/80 text-[#e7b53b] border border-[#e7b53b]/60'
                }`}
              >
                <Footprints className="w-2.5 h-2.5" />
                {moveCost}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative w-full h-full playmat-felt overflow-hidden">
      {/* Shared SVG Patterns (defined once for all hexes) */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <pattern id="pat-wasteland-earth" width="28" height="28" patternUnits="userSpaceOnUse">
            <rect width="28" height="28" fill="#5e4b36" />
            <path d="M0 10 L10 14 L18 7 L28 12" fill="none" stroke="#473725" strokeWidth="1" opacity="0.7" />
            <path d="M6 28 L12 19 L22 24" fill="none" stroke="#473725" strokeWidth="1" opacity="0.6" />
            <circle cx="20" cy="8" r="1.2" fill="#7a6349" />
          </pattern>
          <pattern id="pat-difficult-crags" width="32" height="32" patternUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="#4f4438" />
            <polygon points="2,28 11,10 20,28" fill="#3a3127" opacity="0.75" />
            <polygon points="14,30 24,8 32,30" fill="#635647" opacity="0.6" />
          </pattern>
          <pattern id="pat-rad-sludge" width="32" height="32" patternUnits="userSpaceOnUse">
            <rect width="32" height="32" fill="#2c3824" />
            <ellipse cx="12" cy="14" rx="7" ry="4" fill="#46a839" opacity="0.4" />
            <ellipse cx="24" cy="24" rx="6" ry="3.5" fill="#6be052" opacity="0.35" />
          </pattern>
          <pattern id="pat-steel-back" width="24" height="24" patternUnits="userSpaceOnUse">
            <rect width="24" height="24" fill="#28302d" />
            <line x1="0" y1="0" x2="24" y2="24" stroke="#36403c" strokeWidth="1" />
            <circle cx="4" cy="4" r="1" fill="#4d5954" />
          </pattern>
        </defs>
      </svg>

      {/* Transient Hover Hex Tooltip (only appears on hover, zero clutter) */}
      {hoveredTile && (
        <div className="pointer-events-none fixed top-[84px] left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-[#1b1510]/90 border border-[#8c7049] text-[11px] text-[#f3ead8] flex items-center gap-2.5 shadow-lg">
          <span className="font-serif font-bold text-[#ffe082]">
            {hoveredTile.isRevealed ? hoveredTile.name : 'Неразведанный сектор'}
          </span>
          {hoveredTile.isRevealed && (
            <>
              <span className="text-[#cbb896]">
                {hoveredTile.terrain === 'difficult' ? 'Сложный • 2 MP' : '1 MP'}
              </span>
              {hoveredTile.radiationAmount > 0 && (
                <span className="text-[#7cf05e] font-bold flex items-center gap-0.5">
                  <Radiation className="w-3 h-3" />+{hoveredTile.radiationAmount}
                </span>
              )}
              {hoveredTile.enemies.length > 0 && (
                <span className="text-[#ff8f85] font-bold">
                  ⚔ {hoveredTile.enemies.length}
                </span>
              )}
            </>
          )}
        </div>
      )}

      {/* Brass Camera Controls (Right Edge Mid) */}
      <div className="fixed right-3 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
          className="p-2 cardboard-board rounded-lg text-[#f3ead8] hover:border-[#e7b53b]"
          title="Приблизить"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={centerOnPlayer}
          className="p-2 cardboard-board rounded-lg text-[#e7b53b] hover:border-[#fff0c2]"
          title="Центрировать на фишке"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2))))}
          className="p-2 cardboard-board rounded-lg text-[#f3ead8] hover:border-[#e7b53b]"
          title="Отдалить"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="px-1.5 py-0.5 rounded bg-black/60 text-[10px] font-mono text-[#cbb896]">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      {/* Pan/Zoom Tabletop Viewport */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className={`w-full h-full relative ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 120ms ease-out',
          }}
        >
          {tiles.map(renderHexTile)}

          {/* Dedicated Smoothly Animated Player Standees Layer */}
          {playersList.map((p, pIdx) => {
            const { x, y } = axialToPixel(p.position, BOARD_RADIUS);
            const sameHexPlayers = playersList.filter(
              (other) =>
                other.position.q === p.position.q &&
                other.position.r === p.position.r
            );
            const slotIdx = sameHexPlayers.findIndex((other) => other.id === p.id);
            const offsetX =
              (slotIdx - (sameHexPlayers.length - 1) / 2) * 28;
            const standColor = STAND_COLORS[pIdx % STAND_COLORS.length];
            const isActive = game.activePlayerId === p.id;
            const isMe = p.id === currentPlayerId;

            return (
              <div
                key={p.id}
                title={`${p.nickname} (${p.characterName})`}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  transform: `translate(${x + offsetX}px, ${y + 32}px) translate(-50%, -50%)`,
                  transition: 'transform 440ms cubic-bezier(0.22, 1, 0.36, 1)',
                  backgroundColor: standColor,
                  zIndex: isActive ? 25 : 20,
                }}
                className={`pointer-events-none w-9 h-9 rounded-full border-2 shadow-[0_6px_12px_rgba(0,0,0,0.85)] flex items-center justify-center overflow-visible ${
                  isActive
                    ? 'border-[#fff2b2] ring-2 ring-[#e7b53b] scale-110'
                    : isMe
                      ? 'border-[#e7b53b]'
                      : 'border-[#a89476]'
                }`}
              >
                <AssetArtwork
                  kind="characters"
                  id={p.characterId}
                  label={p.characterName}
                  className="w-7 h-7 rounded-full overflow-hidden"
                />
                <span className="absolute -bottom-1.5 px-1 rounded bg-[#1c1510] border border-[#8c7049] text-[8px] font-bold text-[#f3ead8] leading-tight">
                  {p.nickname.slice(0, 3).toUpperCase()}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
