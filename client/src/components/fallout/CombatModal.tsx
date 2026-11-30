import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  Radiation,
  RefreshCw,
  Shield,
  Skull,
  Swords,
} from 'lucide-react';
import type {
  CombatState,
  FalloutActionPayload,
  VatsDieFace,
  VatsZone,
} from '@shared/types';
import { AssetArtwork } from './AssetArtwork';

export interface CombatModalProps {
  combat: CombatState;
  isMyTurn: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

const ZONE_LABELS: Record<VatsZone, string> = {
  head: 'Голова',
  torso: 'Торс',
  legs: 'Ноги',
};

const TRAIT_SHORT: Record<string, string> = {
  aggressive: 'Агрессия',
  armored: 'Броня',
  irradiated: 'Рад.',
  ranged: 'Дальн.',
  retreat: 'Отступ.',
};

const VatsDieSilhouette: React.FC<{
  face: VatsDieFace;
  vulnerableZones: VatsZone[];
}> = ({ face, vulnerableZones }) => {
  const hasHead = face.zones.includes('head');
  const hasTorso = face.zones.includes('torso');
  const hasLegs = face.zones.includes('legs');

  const fillZone = (zone: VatsZone, active: boolean) => {
    if (!active) return '#1f2624';
    return vulnerableZones.includes(zone) ? '#5ce643' : '#9aa8a3';
  };

  return (
    <svg viewBox="0 0 64 76" className="w-12 h-14 mx-auto" aria-hidden="true">
      <circle
        cx="32"
        cy="13"
        r="9"
        fill={fillZone('head', hasHead)}
        stroke="#0f1412"
        strokeWidth="2"
      />
      <rect
        x="17"
        y="25"
        width="30"
        height="24"
        rx="4"
        fill={fillZone('torso', hasTorso)}
        stroke="#0f1412"
        strokeWidth="2"
      />
      <rect
        x="18"
        y="52"
        width="11"
        height="20"
        rx="3"
        fill={fillZone('legs', hasLegs)}
        stroke="#0f1412"
        strokeWidth="2"
      />
      <rect
        x="35"
        y="52"
        width="11"
        height="20"
        rx="3"
        fill={fillZone('legs', hasLegs)}
        stroke="#0f1412"
        strokeWidth="2"
      />
    </svg>
  );
};

export const CombatModal: React.FC<CombatModalProps> = ({
  combat,
  isMyTurn,
  onAction,
}) => {
  const [selectedDice, setSelectedDice] = useState<(0 | 1 | 2)[]>([]);
  const [rollAnimKey, setRollAnimKey] = useState<number>(0);

  useEffect(() => {
    setRollAnimKey((k) => k + 1);
  }, [combat.rerollsRemaining, combat.combatId]);

  const remainingEnemyHp = Math.max(
    0,
    combat.enemy.hitsToDefeat - combat.enemy.currentDamageTaken
  );

  const toggleDie = (idx: 0 | 1 | 2) => {
    setSelectedDice((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
    );
  };

  const handleReroll = () => {
    if (selectedDice.length === 0) return;
    onAction({ type: 'REROLL_VATS', dieIndices: selectedDice });
    setSelectedDice([]);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="cardboard-board rounded-2xl max-w-lg w-full p-5 space-y-4">
        {/* Compact Enemy Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#6b563c] pb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full border-3 border-[#d6493f] bg-[#3d1714] flex items-center justify-center shadow-token overflow-hidden shrink-0">
              <AssetArtwork
                kind="enemies"
                id={combat.enemy.enemyId}
                label={combat.enemy.name}
                category={combat.enemy.category}
                className="w-10 h-10"
              />
            </div>
            <div>
              <div className="text-[11px] font-bold text-[#e7b53b]">
                {'★'.repeat(combat.enemy.level)} • V.A.T.S.
              </div>
              <h2 className="text-lg font-serif font-bold text-[#fff4d6] leading-tight">
                {combat.enemy.name}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded bg-[#1b1510] border border-[#6b563c] text-[#f3ead8] flex items-center gap-1">
              <Crosshair className="w-3.5 h-3.5 text-[#7cf05e]" />
              {remainingEnemyHp}
            </span>
            <span className="px-2.5 py-1 rounded bg-[#4f1916] border border-[#d6493f] text-[#ffd4d0] flex items-center gap-1">
              💥 {combat.enemy.damage}
            </span>
          </div>
        </div>

        {/* Target Zones + Traits Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1b1510] border border-[#594732] rounded-lg px-3 py-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            {(['head', 'torso', 'legs'] as VatsZone[]).map((z) => {
              const active = combat.enemy.vulnerableZones.includes(z);
              return (
                <span
                  key={z}
                  className={`px-2 py-0.5 rounded font-bold border ${
                    active
                      ? 'bg-[#2a5422] border-[#6be052] text-[#d5ffcb]'
                      : 'bg-[#14100c] border-[#3d3124] text-[#5e4d3a]'
                  }`}
                >
                  {ZONE_LABELS[z]}
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {combat.enemy.traits.map((t) => (
              <span
                key={t}
                className="px-1.5 py-0.5 rounded bg-[#4f1916] border border-[#d6493f] text-[#ffd4d0] text-[10px] font-bold"
              >
                {TRAIT_SHORT[t] ?? t}
              </span>
            ))}
            {combat.rerollSources.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-[#241c14] border border-[#e7b53b] text-[#e7b53b] text-[10px] font-bold">
                ↻ {combat.rerollsRemaining}
              </span>
            )}
          </div>
        </div>

        {/* 3D V.A.T.S. Dice Tray — Click Dice to Reroll */}
        <div className="grid grid-cols-3 gap-3 bg-[#1c1510] border-2 border-[#6b563c] rounded-xl p-3.5 shadow-tray">
          {combat.dice.map((die) => {
            const isSelected = selectedDice.includes(die.dieIndex);
            const hitsTarget = die.face.zones.some((z) =>
              combat.enemy.vulnerableZones.includes(z)
            );

            return (
              <button
                key={`${die.dieIndex}_${rollAnimKey}`}
                type="button"
                disabled={
                  !isMyTurn ||
                  combat.step === 'resolved' ||
                  combat.rerollsRemaining <= 0
                }
                onClick={() => toggleDie(die.dieIndex)}
                style={{
                  boxShadow: isSelected
                    ? '0 7px 0 #8b5e1a, 0 12px 20px rgba(231, 181, 59, 0.35)'
                    : '0 7px 0 #141917, 0 12px 18px rgba(0, 0, 0, 0.65)',
                }}
                className={`animate-dice-tumble rounded-2xl border-2 p-2.5 text-center space-y-1.5 transition ${
                  isSelected
                    ? 'bg-[#45341b] border-[#e7b53b] -translate-y-1'
                    : hitsTarget
                      ? 'bg-[#25362e] border-[#6be052]'
                      : 'bg-[#28302d] border-[#6d7a74]'
                } disabled:cursor-default`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono text-[#c2ccc8]">
                  <span>D{die.dieIndex + 1}</span>
                  {die.face.enemyHits > 0 && (
                    <span className="px-1.5 rounded-full bg-[#9c231c] text-[#ffd470] font-bold">
                      {'✸'.repeat(die.face.enemyHits)}
                    </span>
                  )}
                </div>

                <VatsDieSilhouette
                  face={die.face}
                  vulnerableZones={combat.enemy.vulnerableZones}
                />

                <div className="text-[10px] font-display font-bold uppercase">
                  {hitsTarget ? (
                    <span className="text-[#7cf05e]">+1 Попад.</span>
                  ) : (
                    <span className="text-[#8a9994]">Мимо</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Compact Score Bar */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="parchment-card rounded-lg px-3 py-2 flex items-center justify-between">
            <Swords className="w-4 h-4 text-[#2f6b33]" />
            <strong className="text-base text-[#2f6b33]">
              {combat.playerHitsScored} / {remainingEnemyHp}
            </strong>
          </div>
          <div className="parchment-card rounded-lg px-3 py-2 flex items-center justify-between">
            <Shield className="w-4 h-4 text-[#9c231c]" />
            <strong className="text-base text-[#9c231c] flex items-center gap-1">
              −{combat.incomingEnemyDamage}
              {combat.incomingRadiation > 0 && (
                <span className="text-xs text-[#2f6b33] flex items-center">
                  <Radiation className="w-3.5 h-3.5" />+{combat.incomingRadiation}
                </span>
              )}
            </strong>
          </div>
        </div>

        {combat.step === 'resolved' && (
          <div
            className={`p-3 rounded-lg border-2 text-xs flex items-center gap-2 ${
              combat.enemyDefeated
                ? 'bg-[#e8f5e6] border-[#2f6b33] text-[#153617]'
                : 'bg-[#f8ecd4] border-[#8b5e1a] text-[#452e0c]'
            }`}
          >
            {combat.enemyDefeated ? (
              <CheckCircle2 className="w-4 h-4 text-[#2f6b33] shrink-0" />
            ) : (
              <Skull className="w-4 h-4 text-[#8b5e1a] shrink-0" />
            )}
            <span className="font-serif font-bold">{combat.outcomeSummary}</span>
          </div>
        )}

        {/* Controls */}
        {isMyTurn ? (
          combat.step === 'resolved' ? (
            <button
              type="button"
              onClick={() => onAction({ type: 'CLOSE_COMBAT' })}
              className="w-full py-2.5 rounded-lg bg-[#274c6b] text-white font-display font-bold uppercase text-xs shadow hover:brightness-110"
            >
              Вернуться к столу
            </button>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={
                  combat.rerollsRemaining <= 0 || selectedDice.length === 0
                }
                onClick={handleReroll}
                className="px-4 py-2.5 rounded-lg bg-[#8b5e1a] text-white font-display font-bold uppercase text-xs disabled:opacity-40 flex items-center gap-1.5 shadow"
              >
                <RefreshCw className="w-4 h-4" />
                Переброс ({combat.rerollsRemaining})
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDice([]);
                  onAction({ type: 'CONFIRM_VATS' });
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#9c231c] text-white font-display font-bold uppercase text-xs shadow hover:brightness-110 flex items-center justify-center gap-1.5"
              >
                <Crosshair className="w-4 h-4" />
                Выстрел
              </button>
            </div>
          )
        ) : (
          <div className="text-center text-xs text-[#e7b53b]">
            Ожидание броска игрока...
          </div>
        )}
      </div>
    </div>
  );
};
