import type { GameState, HexCoord, HexTile, PlayerState } from '@shared/types';
import { getEdgeIndexBetween, hexCoordKey, hexDistance } from '@shared/hexUtils';

export { hexCoordKey, hexDistance };

/** Painted base colours for each seat at the table. */
export const SEAT_COLORS = ['#2f6fb0', '#b8322a', '#3f8a3a', '#c98a1e'] as const;

export function seatColor(game: GameState, playerId: string): string {
  const idx = Math.max(0, game.turnOrder.indexOf(playerId));
  return SEAT_COLORS[idx % SEAT_COLORS.length];
}

export function getMe(game: GameState, playerId: string | null): PlayerState | null {
  return playerId ? game.players[playerId] ?? null : null;
}

/** True when `playerId` may take a free board action right now. */
export function isPlayersTurn(game: GameState, playerId: string | null): boolean {
  return Boolean(
    playerId &&
      game.activePlayerId === playerId &&
      game.phase === 'player_actions' &&
      !game.activeCombat &&
      !game.activeEncounter &&
      !game.winner
  );
}

export function tileMoveCost(tile: HexTile): number {
  return tile.terrain === 'difficult' ? Math.max(2, tile.moveCost) : tile.moveCost;
}

export function canMoveEdge(fromTile: HexTile, toTile: HexTile): boolean {
  const edgeFromTo = getEdgeIndexBetween({ q: fromTile.q, r: fromTile.r }, { q: toTile.q, r: toTile.r });
  if (edgeFromTo === -1) return false;
  const edgeToFrom = (edgeFromTo + 3) % 6;
  const rotatedFrom = (edgeFromTo - fromTile.rotation + 6) % 6;
  const rotatedTo = (edgeToFrom - toTile.rotation + 6) % 6;
  return Boolean(fromTile.connectedEdges[rotatedFrom] && toTile.connectedEdges[rotatedTo]);
}

export function isIrradiated(tile: HexTile): boolean {
  return tile.isRevealed && (tile.terrain === 'irradiated' || tile.radiationAmount > 0);
}

export interface TileAffordance {
  key: string;
  distance: number;
  isCurrent: boolean;
  canMove: boolean;
  canExplore: boolean;
  canAttack: boolean;
  moveCost: number;
}

/** Per-hex interaction availability for the viewing player. */
export function computeAffordances(
  game: GameState,
  playerId: string | null
): Record<string, TileAffordance> {
  const me = getMe(game, playerId);
  const myTurn = isPlayersTurn(game, playerId);
  const myTile = me ? game.board[hexCoordKey(me.position)] ?? null : null;
  const weaponRange = me?.inventory.equippedWeapon?.card.weaponStats?.maxRange ?? 0;
  const ap = game.actionPointsRemaining;
  const out: Record<string, TileAffordance> = {};

  for (const tile of Object.values(game.board)) {
    const coord: HexCoord = { q: tile.q, r: tile.r };
    const key = hexCoordKey(coord);
    const distance = me ? hexDistance(me.position, coord) : 99;
    const moveCost = tileMoveCost(tile);
    const adjacent = distance === 1;

    const canMove =
      myTurn &&
      me !== null &&
      tile.isRevealed &&
      adjacent &&
      myTile !== null &&
      canMoveEdge(myTile, tile) &&
      (me.bonusMovesRemaining >= moveCost || ap >= 1);

    const canExplore =
      myTurn && me !== null && !tile.isRevealed && adjacent && (me.bonusMovesRemaining >= 1 || ap >= 1);

    const canAttack = myTurn && distance <= weaponRange && tile.enemies.length > 0 && ap >= 1;

    out[key] = { key, distance, isCurrent: distance === 0, canMove, canExplore, canAttack, moveCost };
  }
  return out;
}

export const TIER_LABEL: Record<HexTile['tier'], string> = {
  crossroads: 'Перекрёсток',
  green: 'Зелёная зона',
  red: 'Красная зона',
  vault: 'Убежище',
};

export const TRAIT_LABEL: Record<string, string> = {
  aggressive: 'Агрессия',
  armored: 'Броня',
  irradiated: 'Радиация',
  ranged: 'Дальний бой',
  retreat: 'Отступление',
};
