import type { GameState, HexCoord } from '@shared/types';
import { hexCoordKey, hexDistance } from '@shared/hexUtils';

export type GameEventBody =
  | { type: 'moved'; playerId: string; from: HexCoord; to: HexCoord; teleport: boolean }
  | { type: 'revealed'; coord: HexCoord; tileName: string; irradiated: boolean }
  | { type: 'enemyDefeated'; coord: HexCoord; name: string }
  | { type: 'enemyHit'; coord: HexCoord; amount: number }
  | { type: 'enemySpawned'; coord: HexCoord }
  | { type: 'hp'; playerId: string; delta: number }
  | { type: 'rad'; playerId: string; delta: number }
  | { type: 'caps'; playerId: string; delta: number }
  | { type: 'xp'; playerId: string; delta: number }
  | { type: 'loot'; playerId: string; delta: number }
  | { type: 'turn'; playerId: string; nickname: string; round: number }
  | { type: 'round'; round: number }
  | { type: 'combatStart' }
  | { type: 'diceRolled' }
  | { type: 'combatEnd'; defeated: boolean }
  | { type: 'encounterStart' }
  | { type: 'encounterResolved'; success: boolean }
  | { type: 'campPlaced'; coord: HexCoord }
  | { type: 'factionPhase'; round: number }
  | { type: 'gameOver'; victory: boolean };

export type GameEvent = GameEventBody & { id: number; at: number };

let nextId = 1;

function inventoryCount(g: GameState, pid: string): number {
  const p = g.players[pid];
  if (!p) return 0;
  const inv = p.inventory;
  return (
    inv.backpack.length +
    inv.companions.length +
    (inv.equippedWeapon ? 1 : 0) +
    (inv.equippedArmor ? 1 : 0) +
    (inv.equippedApparel ? 1 : 0)
  );
}

/** Derives presentational events from two consecutive authoritative states. */
export function diffGame(prev: GameState | null, next: GameState): GameEvent[] {
  if (!prev || prev.roomCode !== next.roomCode) return [];
  const out: GameEventBody[] = [];

  // Players
  for (const [pid, p] of Object.entries(next.players)) {
    const before = prev.players[pid];
    if (!before) continue;
    if (before.position.q !== p.position.q || before.position.r !== p.position.r) {
      out.push({
        type: 'moved',
        playerId: pid,
        from: before.position,
        to: p.position,
        teleport: hexDistance(before.position, p.position) > 1,
      });
    }
    if (p.hp !== before.hp) out.push({ type: 'hp', playerId: pid, delta: p.hp - before.hp });
    if (p.radiation !== before.radiation) out.push({ type: 'rad', playerId: pid, delta: p.radiation - before.radiation });
    if (p.caps !== before.caps) out.push({ type: 'caps', playerId: pid, delta: p.caps - before.caps });
    if (p.xp !== before.xp) out.push({ type: 'xp', playerId: pid, delta: p.xp - before.xp });
    const invDelta = inventoryCount(next, pid) - inventoryCount(prev, pid);
    if (invDelta !== 0) out.push({ type: 'loot', playerId: pid, delta: invDelta });
  }

  // Board
  for (const [key, tile] of Object.entries(next.board)) {
    const before = prev.board[key];
    if (!before) continue;
    const coord = { q: tile.q, r: tile.r };
    if (tile.isRevealed && !before.isRevealed) {
      out.push({
        type: 'revealed',
        coord,
        tileName: tile.name,
        irradiated: tile.terrain === 'irradiated' || tile.radiationAmount > 0,
      });
    }
    const nextIds = new Set(tile.enemies.map((e) => e.instanceId));
    for (const e of before.enemies) {
      if (!nextIds.has(e.instanceId)) out.push({ type: 'enemyDefeated', coord, name: e.name });
    }
    const prevIds = new Map(before.enemies.map((e) => [e.instanceId, e]));
    for (const e of tile.enemies) {
      const old = prevIds.get(e.instanceId);
      if (!old) {
        if (before.isRevealed || !tile.isRevealed) out.push({ type: 'enemySpawned', coord });
      } else if (e.currentDamageTaken > old.currentDamageTaken) {
        out.push({ type: 'enemyHit', coord, amount: e.currentDamageTaken - old.currentDamageTaken });
      }
    }
    const hadCamp = before.tokens.some((t) => t.type === 'camp');
    if (!hadCamp && tile.tokens.some((t) => t.type === 'camp')) out.push({ type: 'campPlaced', coord });
  }

  // Turn flow
  if (next.activePlayerId && next.activePlayerId !== prev.activePlayerId) {
    out.push({
      type: 'turn',
      playerId: next.activePlayerId,
      nickname: next.players[next.activePlayerId]?.nickname ?? '—',
      round: next.turnNumber,
    });
  }
  if (next.turnNumber > prev.turnNumber) out.push({ type: 'round', round: next.turnNumber });
  if (
    next.lastFactionPhaseSummary &&
    next.lastFactionPhaseSummary.round !== prev.lastFactionPhaseSummary?.round
  ) {
    out.push({ type: 'factionPhase', round: next.lastFactionPhaseSummary.round });
  }

  // Combat
  if (next.activeCombat && !prev.activeCombat) out.push({ type: 'combatStart' }, { type: 'diceRolled' });
  if (next.activeCombat && prev.activeCombat && next.activeCombat.combatId === prev.activeCombat.combatId) {
    const diceChanged = next.activeCombat.dice.some(
      (d, i) => d.face.faceIndex !== prev.activeCombat!.dice[i].face.faceIndex
    );
    if (diceChanged || next.activeCombat.rerollsRemaining < prev.activeCombat.rerollsRemaining) out.push({ type: 'diceRolled' });
    if (next.activeCombat.step === 'resolved' && prev.activeCombat.step !== 'resolved') {
      out.push({ type: 'combatEnd', defeated: Boolean(next.activeCombat.enemyDefeated) });
    }
  }

  // Encounters
  if (next.activeEncounter && !prev.activeEncounter) out.push({ type: 'encounterStart' });
  if (next.activeEncounter && prev.activeEncounter) {
    if (next.activeEncounter.dice && (!prev.activeEncounter.dice || next.activeEncounter.rerollsRemaining < prev.activeEncounter.rerollsRemaining)) {
      out.push({ type: 'diceRolled' });
    }
    if (next.activeEncounter.step === 'resolved' && prev.activeEncounter.step !== 'resolved') {
      out.push({ type: 'encounterResolved', success: next.activeEncounter.skillCheckPassed !== false });
    }
  }

  if (next.winner && !prev.winner) out.push({ type: 'gameOver', victory: next.winner.type !== 'coop_defeat' });

  const now = performance.now();
  return out.map((e) => ({ ...e, id: nextId++, at: now }));
}

export function coordKeyOf(c: HexCoord): string {
  return hexCoordKey(c);
}
