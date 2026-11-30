import React from 'react';
import {
  Crosshair,
  FlaskConical,
  MapPin,
  ScrollText,
  Shield,
  Swords,
  Trash2,
} from 'lucide-react';
import type {
  FalloutActionPayload,
  GameState,
  LootInstance,
  PlayerState,
  QuestCard,
  TileDefinition,
} from '@shared/types';
import { hexCoordKey } from '../../utils/hexMath';
import { AssetArtwork, NukaCapSvg } from './AssetArtwork';

export interface CardFanProps {
  game: GameState;
  player: PlayerState;
  questsById: Record<string, QuestCard>;
  tilesById: Record<string, TileDefinition>;
  isMyTurn: boolean;
  canTrade: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

type FanEntry =
  | {
      kind: 'loot';
      key: string;
      item: LootInstance;
      badge: string;
      isEquipped: boolean;
    }
  | {
      kind: 'quest';
      key: string;
      qid: string;
      quest?: QuestCard;
    };

export const CardFan: React.FC<CardFanProps> = ({
  game,
  player,
  questsById,
  tilesById,
  isMyTurn,
  canTrade,
  onAction,
}) => {
  const myTile = game.board[hexCoordKey(player.position)] ?? null;
  const ap = game.actionPointsRemaining;

  const entries: FanEntry[] = [];

  if (player.inventory.equippedWeapon) {
    entries.push({
      kind: 'loot',
      key: `eq_w_${player.inventory.equippedWeapon.instanceId}`,
      item: player.inventory.equippedWeapon,
      badge: 'ОРУЖ',
      isEquipped: true,
    });
  }
  if (player.inventory.equippedArmor) {
    entries.push({
      kind: 'loot',
      key: `eq_a_${player.inventory.equippedArmor.instanceId}`,
      item: player.inventory.equippedArmor,
      badge: 'БРОН',
      isEquipped: true,
    });
  }
  if (player.inventory.equippedApparel) {
    entries.push({
      kind: 'loot',
      key: `eq_p_${player.inventory.equippedApparel.instanceId}`,
      item: player.inventory.equippedApparel,
      badge: 'ОДЕЖ',
      isEquipped: true,
    });
  }
  for (const comp of player.inventory.companions) {
    entries.push({
      kind: 'loot',
      key: `comp_${comp.instanceId}`,
      item: comp,
      badge: 'СПУТ',
      isEquipped: true,
    });
  }
  for (const bp of player.inventory.backpack) {
    const badge =
      bp.card.slot === 'weapon'
        ? 'ОРУЖ'
        : bp.card.slot === 'armor'
          ? 'БРОН'
          : bp.card.slot === 'apparel'
            ? 'ОДЕЖ'
            : bp.card.chemEffect
              ? 'ХИМ'
              : 'ПРЕДМ';
    entries.push({
      kind: 'loot',
      key: `bp_${bp.instanceId}`,
      item: bp,
      badge,
      isEquipped: false,
    });
  }

  for (const qid of game.decks.activeQuestIds) {
    entries.push({
      kind: 'quest',
      key: `q_${qid}`,
      qid,
      quest: questsById[qid],
    });
  }

  const total = entries.length;
  const mid = (total - 1) / 2;

  return (
    <div className="pointer-events-none flex flex-col items-center gap-1 max-w-[66vw] lg:max-w-[54vw]">
      {/* Tiny Weight Pill Floating Above Fan */}
      <div className="pointer-events-auto px-2.5 py-0.5 rounded-full bg-[#1b1510]/85 border border-[#6b563c] text-[10px] font-mono text-[#d8c5a0] shadow">
        Вес {player.inventory.currentWeight}/{player.inventory.carryLimit} • Карт: {total}
      </div>

      {/* Fanned Cards Row */}
      <div className="pointer-events-auto flex items-end justify-center pt-10 pb-1 px-8 overflow-visible">
        {entries.map((entry, idx) => {
          const offset = idx - mid;
          const angle = total > 1 ? Math.max(-18, Math.min(18, offset * 3.2)) : 0;
          const arcY = Math.abs(offset) * 3.2;
          const overlapClass = idx === 0 ? '' : total > 7 ? '-ml-8' : '-ml-5';

          if (entry.kind === 'loot') {
            const { item, badge, isEquipped } = entry;
            const canEquip =
              !isEquipped &&
              isMyTurn &&
              (item.card.slot === 'weapon' ||
                item.card.slot === 'armor' ||
                item.card.slot === 'apparel');
            const canUseChem =
              isMyTurn && Boolean(item.card.chemEffect) && !item.isExhausted;
            const isClickable = canEquip || canUseChem;

            return (
              <div
                key={entry.key}
                style={{
                  transform: `translateY(${arcY}px) rotate(${angle}deg)`,
                  zIndex: idx + 1,
                }}
                onClick={() => {
                  if (canEquip) {
                    onAction({
                      type: 'EQUIP_LOOT',
                      lootInstanceId: item.instanceId,
                    });
                  } else if (canUseChem) {
                    onAction({
                      type: 'USE_CHEM',
                      lootInstanceId: item.instanceId,
                    });
                  }
                }}
                title={`${item.card.name} — ${item.card.description}`}
                className={`${overlapClass} group relative w-[104px] h-[142px] shrink-0 parchment-card rounded-lg p-2 flex flex-col justify-between transition-all duration-200 origin-bottom hover:!-translate-y-12 hover:!rotate-0 hover:!scale-[1.35] hover:!z-50 ${
                  isEquipped
                    ? 'ring-2 ring-[#e7b53b]'
                    : isClickable
                      ? 'cursor-pointer hover:ring-2 hover:ring-[#7cf05e]'
                      : ''
                } ${item.isExhausted ? 'opacity-65' : ''}`}
              >
                {/* Hover-only quick Sell / Discard icons */}
                <div className="absolute -top-2 -right-2 hidden group-hover:flex items-center gap-1 z-20">
                  {canTrade && (
                    <button
                      type="button"
                      title={`Продать (+${Math.max(1, Math.floor(item.card.capValue / 2))} кр)`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAction({
                          type: 'SHOP_SELL',
                          lootInstanceId: item.instanceId,
                        });
                      }}
                      className="px-1.5 py-0.5 rounded-full bg-[#8b5e1a] border border-[#fff0c2] text-white text-[9px] font-bold shadow hover:brightness-110"
                    >
                      +{Math.max(1, Math.floor(item.card.capValue / 2))}
                    </button>
                  )}
                  {!isEquipped && isMyTurn && (
                    <button
                      type="button"
                      title="Сбросить"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAction({
                          type: 'DISCARD_LOOT',
                          lootInstanceId: item.instanceId,
                        });
                      }}
                      className="w-5 h-5 rounded-full bg-[#8b2822] border border-[#ffd4d0] text-white flex items-center justify-center shadow hover:brightness-110"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>

                {/* Top Ribbon */}
                <div className="flex items-center justify-between gap-1 border-b border-[#b59c74] pb-0.5">
                  <span
                    className={`text-[8px] font-display font-bold uppercase px-1 rounded ${
                      isEquipped
                        ? 'bg-[#e7b53b] text-[#1c1510]'
                        : 'bg-[#274c6b] text-white'
                    }`}
                  >
                    {isEquipped ? `✓ ${badge}` : badge}
                  </span>
                  <span className="text-[9px] font-mono font-bold text-[#6e522e] flex items-center gap-0.5">
                    {item.card.weight}⚖
                  </span>
                </div>

                {/* Artwork + Short Title */}
                <div className="flex flex-col items-center text-center gap-1 my-auto">
                  <AssetArtwork
                    kind="loot"
                    id={item.cardId}
                    label={item.card.name}
                    category={item.card.category}
                    className="w-11 h-11 rounded border border-[#9c8057] bg-[#dfcfb0] p-0.5"
                  />
                  <div className="font-serif font-bold text-[10px] leading-tight text-[#241c14] line-clamp-2">
                    {item.card.name}
                  </div>
                </div>

                {/* Bottom Visual Stat Pills */}
                <div className="flex items-center justify-between gap-1 pt-0.5 border-t border-[#b59c74]/70 text-[8px] font-bold">
                  <div className="flex items-center gap-0.5">
                    {item.card.rerollStats.map((st) => (
                      <span
                        key={st}
                        className="px-1 rounded bg-[#241c14] text-[#e7b53b]"
                      >
                        {st}
                      </span>
                    ))}
                    {item.card.armorValue > 0 && (
                      <span className="px-1 rounded bg-[#274c6b] text-white flex items-center gap-0.5">
                        <Shield className="w-2.5 h-2.5" />
                        {item.card.armorValue}
                      </span>
                    )}
                    {item.card.weaponStats && (
                      <span className="px-1 rounded bg-[#8b2822] text-white flex items-center gap-0.5">
                        <Swords className="w-2.5 h-2.5" />
                        {item.card.weaponStats.maxRange}
                      </span>
                    )}
                    {item.card.chemEffect && (
                      <span className="px-1 rounded bg-[#2f6b33] text-white flex items-center gap-0.5">
                        <FlaskConical className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </div>
                  <span className="flex items-center gap-0.5 text-[#5b4428]">
                    <NukaCapSvg className="w-3 h-3" />
                    {item.card.capValue}
                  </span>
                </div>
              </div>
            );
          }

          // Active Open Quest Card in Fan
          const { qid, quest } = entry;
          const isNumericId = /^\d+$/.test(qid);
          const deckTag = isNumericId
            ? `№${qid}`
            : quest?.deck === 'main'
              ? 'СЮЖЕТ'
              : 'КВЕСТ';
          const reqTileId =
            quest?.triggerCondition?.type === 'location'
              ? quest.triggerCondition.targetId
              : undefined;
          const reqTileName = reqTileId
            ? tilesById[reqTileId]?.name ??
              Object.values(game.board).find((t) => t.id === reqTileId)?.name ??
              reqTileId
            : 'Любой тайл';
          const isOnRequiredTile =
            !reqTileId || Boolean(myTile?.isRevealed && myTile.id === reqTileId);
          const canStartQuest =
            Boolean(quest) &&
            isMyTurn &&
            ap >= 1 &&
            Boolean(myTile?.isRevealed) &&
            isOnRequiredTile;

          return (
            <div
              key={entry.key}
              style={{
                transform: `translateY(${arcY}px) rotate(${angle}deg)`,
                zIndex: idx + 1,
              }}
              onClick={() => {
                if (canStartQuest) {
                  onAction({ type: 'START_ENCOUNTER', questId: qid });
                }
              }}
              title={
                quest
                  ? `${quest.title} (${reqTileName}) — ${quest.promptText}`
                  : qid
              }
              className={`${overlapClass} relative w-[108px] h-[142px] shrink-0 rounded-lg p-2 flex flex-col justify-between border-2 border-b-4 transition-all duration-200 origin-bottom hover:!-translate-y-12 hover:!rotate-0 hover:!scale-[1.35] hover:!z-50 bg-[#efe2c4] border-[#274c6b] shadow-[0_8px_20px_rgba(0,0,0,0.65)] ${
                canStartQuest
                  ? 'cursor-pointer ring-2 ring-[#ffe066]'
                  : 'opacity-90'
              }`}
            >
              {/* Top Quest Ribbon */}
              <div className="flex items-center justify-between gap-1 border-b border-[#8c7049]/60 pb-0.5">
                <span className="text-[8px] font-display font-bold uppercase px-1 rounded bg-[#274c6b] text-[#fff4d6]">
                  {deckTag}
                </span>
                <ScrollText className="w-3 h-3 text-[#274c6b]" />
              </div>

              {/* Quest Title (concise 2-3 lines) */}
              <div className="my-auto text-center space-y-1">
                <div className="font-serif font-bold text-[11px] leading-tight text-[#1e160f] line-clamp-3">
                  {quest?.title ?? 'Задание'}
                </div>
              </div>

              {/* Location Pin + Play Trigger */}
              <div className="space-y-1 pt-0.5 border-t border-[#8c7049]/50">
                <div
                  className={`px-1 py-0.5 rounded text-[8px] font-bold flex items-center justify-center gap-0.5 truncate border ${
                    reqTileId
                      ? isOnRequiredTile
                        ? 'bg-[#d8ead3] border-[#4b8146] text-[#1f4d1e]'
                        : 'bg-[#f4e5c8] border-[#b08749] text-[#6d4816]'
                      : 'bg-[#e3d7bd] border-[#9b7f56] text-[#4e3f2d]'
                  }`}
                >
                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{reqTileName}</span>
                </div>
                {canStartQuest && (
                  <div className="text-[8px] font-display font-bold uppercase text-center text-[#274c6b] flex items-center justify-center gap-0.5">
                    <Crosshair className="w-2.5 h-2.5" />
                    Начать (1 ОД)
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
