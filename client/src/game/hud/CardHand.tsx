import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { FalloutActionPayload, GameState, LootInstance, PlayerState, QuestCard, TileDefinition } from '@shared/types';
import { hexCoordKey } from '../rules';
import { playSfx } from '../sound';
import { LootCardView, QuestCardView } from './Cards';

export interface CardHandProps {
  game: GameState;
  player: PlayerState;
  questsById: Record<string, QuestCard>;
  tilesById: Record<string, TileDefinition>;
  isMyTurn: boolean;
  canTrade: boolean;
  compact?: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

type Entry =
  | { kind: 'loot'; key: string; item: LootInstance; equipped: boolean }
  | { kind: 'quest'; key: string; qid: string; quest?: QuestCard };

export const CardHand: React.FC<CardHandProps> = ({ game, player, questsById, tilesById, isMyTurn, canTrade, compact, onAction }) => {
  const [hover, setHover] = useState<string | null>(null);
  const myTile = game.board[hexCoordKey(player.position)] ?? null;
  const ap = game.actionPointsRemaining;
  const inv = player.inventory;

  const entries: Entry[] = [];
  if (inv.equippedWeapon) entries.push({ kind: 'loot', key: `w_${inv.equippedWeapon.instanceId}`, item: inv.equippedWeapon, equipped: true });
  if (inv.equippedArmor) entries.push({ kind: 'loot', key: `a_${inv.equippedArmor.instanceId}`, item: inv.equippedArmor, equipped: true });
  if (inv.equippedApparel) entries.push({ kind: 'loot', key: `p_${inv.equippedApparel.instanceId}`, item: inv.equippedApparel, equipped: true });
  for (const c of inv.companions) entries.push({ kind: 'loot', key: `c_${c.instanceId}`, item: c, equipped: true });
  for (const b of inv.backpack) entries.push({ kind: 'loot', key: `b_${b.instanceId}`, item: b, equipped: false });
  for (const qid of game.decks.activeQuestIds) entries.push({ kind: 'quest', key: `q_${qid}`, qid, quest: questsById[qid] });

  const total = entries.length;
  const mid = (total - 1) / 2;
  const spread = compact ? 2.2 : Math.min(5, 34 / Math.max(1, total));
  const overlap = compact ? -38 : total > 8 ? -62 : total > 5 ? -48 : -34;

  return (
    <div className="pointer-events-none flex flex-col items-center">
      <div className="pointer-events-auto mb-1 rounded-full border border-[#6b563c] bg-[#1b1510]/90 px-3 py-0.5 text-[10px] font-mono text-[#d8c5a0] shadow">
        Вес {inv.currentWeight}/{inv.carryLimit} · Карт {total}
        {isMyTurn && <span className="ml-1 text-[#9dff85]">· клик: экипировать / применить</span>}
      </div>
      <div className="pointer-events-auto flex items-end justify-center px-10 pt-14" style={{ minHeight: compact ? 120 : 170 }}>
        {entries.map((entry, idx) => {
          const offset = idx - mid;
          const angle = total > 1 ? offset * spread : 0;
          const arcY = Math.abs(offset) * Math.abs(offset) * (compact ? 0.8 : 1.6);
          const isHover = hover === entry.key;
          const baseStyle: React.CSSProperties = {
            marginLeft: idx === 0 ? 0 : overlap,
            transform: isHover ? 'translateY(-70px) rotate(0deg) scale(1.55)' : `translateY(${arcY}px) rotate(${angle}deg)`,
            zIndex: isHover ? 60 : idx + 1,
            transformOrigin: 'bottom center',
            transition: 'transform 220ms cubic-bezier(0.22,1,0.36,1)',
          };

          if (entry.kind === 'loot') {
            const { item, equipped } = entry;
            const slot = item.card.slot;
            const canEquip = !equipped && isMyTurn && (slot === 'weapon' || slot === 'armor' || slot === 'apparel');
            const canUse = isMyTurn && Boolean(item.card.chemEffect) && !item.isExhausted;
            const clickable = canEquip || canUse;
            const sellValue = Math.max(1, Math.floor(item.card.capValue / 2));
            return (
              <div
                key={entry.key}
                className="relative shrink-0 animate-card-deal"
                style={baseStyle}
                onMouseEnter={() => setHover(entry.key)}
                onMouseLeave={() => setHover((h) => (h === entry.key ? null : h))}
                onClick={() => {
                  if (canEquip) {
                    playSfx('card');
                    onAction({ type: 'EQUIP_LOOT', lootInstanceId: item.instanceId });
                  } else if (canUse) {
                    playSfx('heal');
                    onAction({ type: 'USE_CHEM', lootInstanceId: item.instanceId });
                  }
                }}
                title={`${item.card.name} — ${item.card.description}`}
              >
                <LootCardView
                  card={item.card}
                  size={compact ? 'sm' : 'md'}
                  equipped={equipped}
                  exhausted={item.isExhausted}
                  className={`${clickable ? 'cursor-pointer' : ''} ${equipped ? 'ring-2 ring-[#e7b53b]' : clickable ? 'hover:ring-2 hover:ring-[#7cf05e]' : ''}`}
                />
                {isHover && (canTrade || (!equipped && isMyTurn)) && (
                  <div className="absolute -top-3 -right-3 z-10 flex items-center gap-1">
                    {canTrade && (
                      <button
                        type="button"
                        title={`Продать за ${sellValue} кр.`}
                        onClick={(e) => {
                          e.stopPropagation();
                          playSfx('caps');
                          onAction({ type: 'SHOP_SELL', lootInstanceId: item.instanceId });
                        }}
                        className="brass-btn rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                      >
                        +{sellValue}
                      </button>
                    )}
                    {!equipped && isMyTurn && (
                      <button
                        type="button"
                        title="Сбросить"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAction({ type: 'DISCARD_LOOT', lootInstanceId: item.instanceId });
                        }}
                        className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#4a0c08] bg-[#b8322a] text-white shadow"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          }

          const { qid, quest } = entry;
          const reqTileId = quest?.triggerCondition?.type === 'location' ? quest.triggerCondition.targetId : undefined;
          const reqTileName = reqTileId
            ? tilesById[reqTileId]?.name ?? Object.values(game.board).find((t) => t.id === reqTileId)?.name ?? reqTileId
            : 'Любой тайл';
          const onLocation = !reqTileId || Boolean(myTile?.isRevealed && myTile.id === reqTileId);
          const playable = Boolean(quest) && isMyTurn && ap >= 1 && Boolean(myTile?.isRevealed) && onLocation;
          return (
            <div
              key={entry.key}
              className="relative shrink-0 animate-card-deal"
              style={baseStyle}
              onMouseEnter={() => setHover(entry.key)}
              onMouseLeave={() => setHover((h) => (h === entry.key ? null : h))}
              onClick={() => {
                if (playable) {
                  playSfx('card');
                  onAction({ type: 'START_ENCOUNTER', questId: qid });
                }
              }}
              title={quest ? `${quest.title} (${reqTileName})` : qid}
            >
              <QuestCardView
                quest={quest}
                questId={qid}
                locationName={reqTileName}
                onLocation={onLocation}
                playable={playable}
                size={compact ? 'sm' : 'md'}
                className={playable ? 'cursor-pointer glow-ready' : ''}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
