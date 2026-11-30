import React, { useCallback, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnemyInstance, GameState, HexCoord, HexTile, PlayerState } from '@shared/types';
import { computeAffordances, hexCoordKey, isIrradiated, isPlayersTurn, seatColor } from '../rules';
import type { GameEvent } from '../events';
import { CameraRig, type CameraCommand } from './CameraRig';
import { DustMotes, EffectsLayer, RadMist } from './Effects';
import { axialToWorld, MAT_Y, TILE_H } from './geometry';
import { HexTile3D } from './HexTile3D';
import { Miniature } from './Miniature';
import { EnemyStandee, TileTokens } from './Pieces';
import { PlayMat, Table, TableProps, type BoardBounds } from './Props';

export interface TabletopSceneProps {
  game: GameState;
  currentPlayerId: string | null;
  events: GameEvent[];
  cameraCommand: CameraCommand | null;
  hoveredKey: string | null;
  onHoverTile: (key: string | null) => void;
  onHoverEnemy: (enemy: EnemyInstance | null) => void;
  onMove: (c: HexCoord) => void;
  onExplore: (c: HexCoord) => void;
  onAttack: (c: HexCoord, enemyInstanceId: string) => void;
  onQuest: (questId?: string) => void;
  onFastTravel: (c: HexCoord) => void;
}

const SURFACE_Y = MAT_Y + TILE_H;

function playerSlots(game: GameState): Record<string, [number, number, number]> {
  const byHex: Record<string, PlayerState[]> = {};
  for (const pid of game.turnOrder) {
    const p = game.players[pid];
    if (!p) continue;
    (byHex[hexCoordKey(p.position)] ??= []).push(p);
  }
  const out: Record<string, [number, number, number]> = {};
  for (const list of Object.values(byHex)) {
    list.forEach((p, i) => {
      const [x, z] = axialToWorld(p.position);
      const n = list.length;
      const ox = (i - (n - 1) / 2) * 0.4;
      const oz = 0.3 + (n > 2 ? (i % 2) * 0.18 : 0);
      out[p.id] = [x + ox, SURFACE_Y, z + oz];
    });
  }
  return out;
}

// ----------------------------------------------------------------------------
// Animated player piece
// ----------------------------------------------------------------------------

const PlayerPiece: React.FC<{ player: PlayerState; target: [number, number, number]; color: string; active: boolean }> = ({
  player,
  target,
  color,
  active,
}) => {
  const ref = useRef<THREE.Group>(null);
  const anim = useRef({
    from: new THREE.Vector3(...target),
    to: new THREE.Vector3(...target),
    start: -1,
    teleport: false,
    yaw: 0,
  });
  const last = useRef(target.join(','));
  const key = target.join(',');
  if (key !== last.current) {
    const a = anim.current;
    const cur = ref.current ? ref.current.position.clone() : a.to.clone();
    a.from.copy(cur);
    a.to.set(...target);
    a.start = performance.now() / 1000;
    a.teleport = a.from.distanceTo(a.to) > 2.2;
    const dx = a.to.x - a.from.x;
    const dz = a.to.z - a.from.z;
    if (Math.hypot(dx, dz) > 0.05) a.yaw = Math.atan2(dx, dz);
    last.current = key;
  }

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const a = anim.current;
    if (a.start < 0) {
      g.position.copy(a.to);
    } else {
      const dur = a.teleport ? 0.9 : 0.5;
      const t = Math.min(1, (performance.now() / 1000 - a.start) / dur);
      if (a.teleport) {
        const s = t < 0.5 ? 1 - t * 2 : (t - 0.5) * 2;
        g.position.copy(t < 0.5 ? a.from : a.to);
        g.scale.setScalar(Math.max(0.001, s));
      } else {
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        g.position.lerpVectors(a.from, a.to, e);
        g.position.y += Math.sin(t * Math.PI) * 0.45;
        g.scale.setScalar(1);
      }
      if (t >= 1) {
        a.start = -1;
        g.scale.setScalar(1);
      }
    }
    // Ease the facing toward travel direction, then back toward the camera side
    let diff = a.yaw - g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.rotation.y += diff * Math.min(1, dt * 8);
    if (a.start < 0) a.yaw += (0 - a.yaw) * Math.min(1, dt * 0.8);
  });

  return (
    <group ref={ref} position={target}>
      <Miniature characterId={player.characterId} seatColor={color} isActive={active} />
    </group>
  );
};

// ----------------------------------------------------------------------------
// Board contents
// ----------------------------------------------------------------------------

const BoardContents: React.FC<TabletopSceneProps & { bounds: BoardBounds }> = (props) => {
  const { game, currentPlayerId, events, hoveredKey, bounds } = props;
  const aff = useMemo(() => computeAffordances(game, currentPlayerId), [game, currentPlayerId]);
  const myTurn = isPlayersTurn(game, currentPlayerId);
  const me = currentPlayerId ? game.players[currentPlayerId] : null;
  const tiles = useMemo(
    () => Object.values(game.board).sort((a, b) => a.r - b.r || a.q - b.q),
    [game.board]
  );
  const slots = useMemo(() => playerSlots(game), [game]);

  const slotsRef = useRef(slots);
  slotsRef.current = slots;
  const tilePos = useCallback((q: number, r: number): [number, number, number] => {
    const [x, z] = axialToWorld({ q, r });
    return [x, SURFACE_Y, z];
  }, []);
  const playerPos = useCallback((pid: string) => slotsRef.current[pid] ?? null, []);

  const activate = (tile: HexTile) => {
    const a = aff[hexCoordKey(tile)];
    if (!a) return;
    if (a.canMove) props.onMove({ q: tile.q, r: tile.r });
    else if (a.canExplore) props.onExplore({ q: tile.q, r: tile.r });
  };

  const decks = [
    { label: 'ПУСТОШЬ', count: game.decks.encounterWastelandDeckIds.length, color: '#7a4a22' },
    { label: 'ПОСЕЛЕНИЕ', count: game.decks.encounterSettlementDeckIds.length, color: '#23435c' },
    { label: 'ДОБЫЧА', count: game.decks.lootDeckIds.length, color: '#3e4a2c' },
  ];

  return (
    <>
      <Table />
      <PlayMat bounds={bounds} />
      <TableProps bounds={bounds} decks={decks} />

      {tiles.map((tile, i) => {
        const key = hexCoordKey(tile);
        const a = aff[key];
        const enemies = tile.enemies;
        return (
          <HexTile3D key={key} tile={tile} aff={a} dealIndex={i} hovered={hoveredKey === key} onHover={props.onHoverTile} onActivate={activate}>
            {tile.isRevealed && (
              <TileTokens
                tokens={tile.tokens}
                canClickQuest={Boolean(a?.isCurrent && myTurn && game.actionPointsRemaining >= 1)}
                canFastTravel={Boolean(game.isCooperative && !a?.isCurrent && myTurn && game.actionPointsRemaining >= 1)}
                onQuest={props.onQuest}
                onFastTravel={() => props.onFastTravel({ q: tile.q, r: tile.r })}
              />
            )}
            {enemies.map((enemy, ei) => (
              <group key={enemy.instanceId} position={[(ei - (enemies.length - 1) / 2) * 0.46, 0, -0.32]}>
                <EnemyStandee
                  enemy={enemy}
                  attackable={Boolean(a?.canAttack)}
                  onAttack={() => props.onAttack({ q: tile.q, r: tile.r }, enemy.instanceId)}
                  onHoverInfo={props.onHoverEnemy}
                />
              </group>
            ))}
          </HexTile3D>
        );
      })}

      {tiles.filter(isIrradiated).map((t) => {
        const [x, z] = axialToWorld(t);
        return <RadMist key={`rad_${t.q},${t.r}`} position={[x, SURFACE_Y, z]} />;
      })}

      {game.turnOrder.map((pid) => {
        const p = game.players[pid];
        const target = slots[pid];
        if (!p || !target) return null;
        return <PlayerPiece key={pid} player={p} target={target} color={seatColor(game, pid)} active={game.activePlayerId === pid} />;
      })}

      <EffectsLayer events={events} tilePos={tilePos} playerPos={playerPos} />
      <DustMotes spread={Math.max(14, bounds.maxX - bounds.minX + 8)} />

      {/* Warm spot over my tile on my turn (always mounted: light count must stay constant) */}
      <pointLight
        position={me ? [axialToWorld(me.position)[0], 2.2, axialToWorld(me.position)[1]] : [0, -5, 0]}
        intensity={me && myTurn ? 3 : 0}
        distance={4}
        decay={2}
        color="#ffd890"
      />

    </>
  );
};

/** Dev-only: lets automated tests find a hex on screen (window.__hexToScreen). */
const DevBridge: React.FC = () => {
  const { camera, size } = useThree();
  useFrame(() => {
    (window as unknown as { __hexToScreen?: (q: number, r: number, dy?: number, dz?: number) => { x: number; y: number } }).__hexToScreen = (q, r, dy = 0, dz = 0) => {
      const [x, z] = axialToWorld({ q, r });
      const v = new THREE.Vector3(x, SURFACE_Y + dy, z + dz).project(camera);
      return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
    };
  });
  return null;
};

// ----------------------------------------------------------------------------
// Canvas
// ----------------------------------------------------------------------------

export const TabletopScene: React.FC<TabletopSceneProps> = (props) => {
  const { game, currentPlayerId } = props;
  const bounds = useMemo<BoardBounds>(() => {
    const pts = Object.values(game.board).map((t) => axialToWorld(t));
    if (!pts.length) return { minX: -2, maxX: 2, minZ: -2, maxZ: 2 };
    return {
      minX: Math.min(...pts.map((p) => p[0])),
      maxX: Math.max(...pts.map((p) => p[0])),
      minZ: Math.min(...pts.map((p) => p[1])),
      maxZ: Math.max(...pts.map((p) => p[1])),
    };
    // Board layout is fixed for a game; recompute only when the hex set changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Object.keys(game.board).sort().join('|')]);

  const me = currentPlayerId ? game.players[currentPlayerId] : null;
  const initialFocus = useMemo<[number, number]>(() => {
    if (me) return axialToWorld(me.position);
    return [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lightSpan = Math.max(10, (bounds.maxX - bounds.minX) / 2 + 6, (bounds.maxZ - bounds.minZ) / 2 + 6);

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 38, near: 0.1, far: 120, position: [0, 9, 8] }}
      onPointerMissed={() => props.onHoverTile(null)}
      style={{ touchAction: 'none' }}
    >
      <color attach="background" args={['#0c0805']} />
      <fog attach="fog" args={['#0c0805', 16, 42]} />
      <hemisphereLight args={['#ffe9c4', '#20140b', 0.55]} />
      <ambientLight intensity={0.18} color="#ffdcb0" />
      <directionalLight
        position={[-7, 13, 6]}
        intensity={2.4}
        color="#ffe2b0"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-lightSpan}
        shadow-camera-right={lightSpan}
        shadow-camera-top={lightSpan}
        shadow-camera-bottom={-lightSpan}
        shadow-camera-near={1}
        shadow-camera-far={40}
      />
      <directionalLight position={[8, 6, -8]} intensity={0.35} color="#8fb4ff" />
      <CameraRig bounds={bounds} command={props.cameraCommand} initialFocus={initialFocus} />
      <BoardContents {...props} bounds={bounds} />
      {import.meta.env.DEV && <DevBridge />}
    </Canvas>
  );
};

export default TabletopScene;
