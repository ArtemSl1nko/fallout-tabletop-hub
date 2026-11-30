import React, { useEffect, useState } from 'react';
import { Building2, Compass, Crosshair, Footprints, LocateFixed, Maximize2, Radiation, ShieldAlert, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { EnemyInstance, FalloutActionPayload, GameState, HexTile } from '@shared/types';
import { Sprite } from '../../art/Art';
import type { GameEvent } from '../events';
import { hexCoordKey, isIrradiated, TIER_LABEL, tileMoveCost, TRAIT_LABEL, type TileAffordance } from '../rules';
import { playSfx } from '../sound';

// ----------------------------------------------------------------------------
// Encounter decks
// ----------------------------------------------------------------------------

export const DeckStacks: React.FC<{ game: GameState; currentPlayerId: string | null; isMyTurn: boolean; onAction: (a: FalloutActionPayload) => void }> = ({
  game,
  currentPlayerId,
  isMyTurn,
  onAction,
}) => {
  const me = currentPlayerId ? game.players[currentPlayerId] : null;
  const tile = me ? game.board[hexCoordKey(me.position)] : null;
  const canDraw = isMyTurn && game.actionPointsRemaining >= 1 && Boolean(tile?.isRevealed);
  const isSettlement = tile?.pointOfInterest?.encounterDeck === 'settlement';
  const isVault = tile?.tier === 'vault';
  const decks = [
    { id: 'wasteland', label: 'Пустошь', count: game.decks.encounterWastelandDeckIds.length, active: !isSettlement && !isVault, from: '#7a4a22', to: '#3a2010', icon: <Compass className="h-5 w-5" /> },
    { id: 'settlement', label: 'Поселение', count: game.decks.encounterSettlementDeckIds.length, active: isSettlement, from: '#2f5a7a', to: '#14283a', icon: <Building2 className="h-5 w-5" /> },
    { id: 'vault', label: 'Убежище', count: game.decks.activeQuestIds.length, active: isVault, from: '#3d4f49', to: '#18211e', icon: <ShieldAlert className="h-5 w-5" /> },
  ];
  return (
    <div className="pointer-events-auto flex items-end gap-2.5">
      {decks.map((d) => {
        const hot = d.active && canDraw;
        const layers = Math.min(5, Math.ceil(d.count / 6));
        return (
          <button
            key={d.id}
            type="button"
            disabled={!canDraw}
            onClick={() => {
              playSfx('card');
              onAction({ type: 'START_ENCOUNTER' });
            }}
            title={canDraw ? `Тянуть карту встречи (${d.label}) — 1 ОД` : 'Карта встречи: в свой ход, 1 ОД'}
            className={`group relative h-[104px] w-[74px] transition-transform duration-200 ${hot ? '-translate-y-2 hover:-translate-y-4' : canDraw ? 'hover:-translate-y-2' : 'opacity-60 cursor-not-allowed'}`}
          >
            {Array.from({ length: layers }).map((_, i) => (
              <div
                key={i}
                className="absolute inset-0 rounded-lg border-2 border-[#1b130c] bg-[#d8c8a4]"
                style={{ transform: `translate(${(layers - i) * 1.5}px, ${(layers - i) * 2.5}px)` }}
              />
            ))}
            <div
              className={`absolute inset-0 flex flex-col items-center justify-between rounded-lg border-[3px] p-1.5 ${hot ? 'border-[#ffe066] glow-ready' : 'border-[#1b130c]'}`}
              style={{ background: `linear-gradient(170deg, ${d.from}, ${d.to})` }}
            >
              <span className="self-end rounded bg-black/60 px-1 text-[9px] font-mono font-bold text-[#f3ead8]">{d.count}</span>
              <div className="flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-[#e7b53b] bg-black/30 text-[#e7b53b] transition-transform group-hover:scale-110">
                {d.icon}
              </div>
              <span className="font-display text-[9px] font-bold uppercase tracking-wider text-[#f3ead8]">{d.label}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
};

// ----------------------------------------------------------------------------
// Turn / round banner
// ----------------------------------------------------------------------------

export const TurnBanner: React.FC<{ events: GameEvent[]; currentPlayerId: string | null }> = ({ events, currentPlayerId }) => {
  const [banner, setBanner] = useState<{ id: number; title: string; sub: string; mine: boolean } | null>(null);
  useEffect(() => {
    const ev = [...events].reverse().find((e) => e.type === 'turn' || e.type === 'gameOver');
    if (!ev || (banner && ev.id <= banner.id)) return;
    if (performance.now() - ev.at > 1500) return;
    if (ev.type === 'turn') {
      const mine = ev.playerId === currentPlayerId;
      setBanner({ id: ev.id, title: mine ? 'Ваш ход!' : `Ход: ${ev.nickname}`, sub: `Раунд ${ev.round}`, mine });
    } else if (ev.type === 'gameOver') {
      setBanner({ id: ev.id, title: ev.victory ? 'Финал партии' : 'Поражение', sub: '', mine: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 2300);
    return () => clearTimeout(t);
  }, [banner]);
  if (!banner) return null;
  return (
    <div key={banner.id} className="pointer-events-none fixed left-1/2 top-[38%] z-40 animate-banner" style={{ transform: 'translate(-50%,-50%)' }}>
      <div
        className={`relative px-16 py-4 text-center shadow-[0_14px_40px_rgba(0,0,0,0.75)] ${banner.mine ? 'bg-gradient-to-r from-[#8b5e1a] via-[#e7b53b] to-[#8b5e1a]' : 'bg-gradient-to-r from-[#1f3b5c] via-[#2f5a7a] to-[#1f3b5c]'}`}
        style={{ clipPath: 'polygon(4% 0, 96% 0, 100% 50%, 96% 100%, 4% 100%, 0 50%)' }}
      >
        <div className={`font-display text-4xl font-bold uppercase tracking-[0.15em] drop-shadow ${banner.mine ? 'text-[#1c1510]' : 'text-[#fff4d6]'}`}>{banner.title}</div>
        {banner.sub && <div className={`mt-0.5 font-serif text-sm font-bold ${banner.mine ? 'text-[#3b2a14]' : 'text-[#cbd8e6]'}`}>{banner.sub}</div>}
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// Hover info card
// ----------------------------------------------------------------------------

export const HoverInfo: React.FC<{ tile: HexTile | null; aff?: TileAffordance; enemy: EnemyInstance | null }> = ({ tile, aff, enemy }) => {
  if (enemy) {
    const remaining = Math.max(0, enemy.hitsToDefeat - enemy.currentDamageTaken);
    return (
      <div className="pointer-events-none player-mat flex w-64 items-center gap-2 rounded-xl p-2 animate-pop-in">
        <div className="h-16 w-16 shrink-0 rounded-lg border-2 border-[#2a1d12] bg-gradient-to-b from-[#e6d4a8] to-[#a88c5c]">
          <Sprite kind="enemies" id={enemy.enemyId} category={enemy.category} className="h-full w-full" />
        </div>
        <div className="min-w-0 text-[11px]">
          <div className="font-serif text-sm font-bold leading-tight">{enemy.name}</div>
          <div className="text-[#8b5e1a]">{'★'.repeat(enemy.level)} · урон {enemy.damage} · попаданий {remaining}/{enemy.hitsToDefeat}</div>
          <div className="mt-0.5 flex flex-wrap gap-1">
            {enemy.vulnerableZones.map((z) => (
              <span key={z} className="rounded bg-[#2f6b33] px-1 text-[9px] font-bold text-white">{z === 'head' ? 'Голова' : z === 'torso' ? 'Торс' : 'Ноги'}</span>
            ))}
            {enemy.traits.map((t) => (
              <span key={t} className="rounded bg-[#8b2822] px-1 text-[9px] font-bold text-white">{TRAIT_LABEL[t] ?? t}</span>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (!tile) return null;
  const hint = aff?.canMove ? `Клик — идти (${aff.moveCost} MP)` : aff?.canExplore ? 'Клик — разведать (1 MP)' : aff?.canAttack ? 'Враг в зоне поражения' : null;
  return (
    <div className="pointer-events-none flex items-center gap-2.5 rounded-full border border-[#8c7049] bg-[#1b1510]/90 px-3 py-1 text-[11px] text-[#f3ead8] shadow-lg animate-pop-in">
      <span className="font-serif font-bold text-[#ffe082]">{tile.isRevealed ? tile.name : 'Неизведанный сектор'}</span>
      <span className="text-[#cbb896]">{TIER_LABEL[tile.tier]}</span>
      {tile.isRevealed && (
        <span className="flex items-center gap-0.5 text-[#cbb896]">
          <Footprints className="h-3 w-3" />
          {tileMoveCost(tile)}
        </span>
      )}
      {isIrradiated(tile) && (
        <span className="flex items-center gap-0.5 font-bold text-[#7cf05e]">
          <Radiation className="h-3 w-3" />+{Math.max(1, tile.radiationAmount)}
        </span>
      )}
      {tile.enemies.length > 0 && (
        <span className="flex items-center gap-0.5 font-bold text-[#ff8f85]">
          <Crosshair className="h-3 w-3" />
          {tile.enemies.length}
        </span>
      )}
      {hint && <span className="rounded-full bg-[#e7b53b] px-2 font-bold text-[#1c1510]">{hint}</span>}
    </div>
  );
};

// ----------------------------------------------------------------------------
// Game log (Pip-Boy readout)
// ----------------------------------------------------------------------------

export const GameLog: React.FC<{ game: GameState; onClose: () => void }> = ({ game, onClose }) => (
  <div className="wood-panel pointer-events-auto w-80 rounded-xl p-2 animate-pop-in">
    <div className="crt max-h-72 overflow-y-auto rounded-lg border-2 border-black p-2.5 font-mono text-[11px]">
      <div className="mb-1.5 flex items-center justify-between border-b border-[#7cf05e]/40 pb-1">
        <span className="font-bold uppercase tracking-widest">Журнал · {game.log.length}</span>
        <button type="button" onClick={onClose} className="hover:text-white">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="space-y-1">
        {[...game.log]
          .slice(-30)
          .reverse()
          .map((e) => (
            <div key={e.id} className="leading-snug">
              <span className="opacity-60">[Р{e.turn}]</span> {e.message}
            </div>
          ))}
      </div>
    </div>
  </div>
);

// ----------------------------------------------------------------------------
// Camera controls
// ----------------------------------------------------------------------------

export const CameraControls: React.FC<{ onCommand: (type: 'zoomIn' | 'zoomOut' | 'center' | 'overview') => void }> = ({ onCommand }) => (
  <div className="pointer-events-auto flex flex-col gap-1.5">
    {[
      { t: 'zoomIn' as const, icon: <ZoomIn className="h-4 w-4" />, title: 'Приблизить' },
      { t: 'center' as const, icon: <LocateFixed className="h-4 w-4 text-[#e7b53b]" />, title: 'К моей фигурке' },
      { t: 'overview' as const, icon: <Maximize2 className="h-4 w-4" />, title: 'Обзор всей карты' },
      { t: 'zoomOut' as const, icon: <ZoomOut className="h-4 w-4" />, title: 'Отдалить' },
    ].map((b) => (
      <button key={b.t} type="button" title={b.title} onClick={() => onCommand(b.t)} className="steel-btn rounded-lg p-2">
        {b.icon}
      </button>
    ))}
  </div>
);
