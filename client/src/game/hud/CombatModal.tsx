import React, { useState } from 'react';
import { CheckCircle2, Crosshair, Radiation, RefreshCw, Shield, Skull, Swords } from 'lucide-react';
import type { CombatState, FalloutActionPayload, VatsZone } from '@shared/types';
import { Sprite } from '../../art/Art';
import { TRAIT_LABEL } from '../rules';
import { playSfx } from '../sound';
import { Dice3D } from './Dice3D';
import { useRollKeys } from './useRollKeys';

const ZONE_LABELS: Record<VatsZone, string> = { head: 'Голова', torso: 'Торс', legs: 'Ноги' };
const LEVEL_BG = ['from-[#e6d4a8] to-[#a88c5c]', 'from-[#f0c27a] to-[#a8662a]', 'from-[#e88a72] to-[#7a2a20]'];
const LEVEL_RIM = ['#5fae4a', '#e09338', '#d6493f'];

export interface CombatModalProps {
  combat: CombatState;
  attackerName: string;
  isMyTurn: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

export const CombatModal: React.FC<CombatModalProps> = ({ combat, attackerName, isMyTurn, onAction }) => {
  const [selected, setSelected] = useState<(0 | 1 | 2)[]>([]);
  const { keys, markPending } = useRollKeys(combat.dice, combat.rerollsRemaining, combat.combatId);
  const enemy = combat.enemy;
  const remaining = Math.max(0, enemy.hitsToDefeat - enemy.currentDamageTaken);
  const resolved = combat.step === 'resolved';
  const lvl = Math.max(0, Math.min(2, enemy.level - 1));
  const canReroll = isMyTurn && !resolved && combat.rerollsRemaining > 0;

  const toggle = (i: 0 | 1 | 2) => {
    if (!canReroll) return;
    playSfx('click');
    setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-[3px]">
      <div className="wood-panel w-full max-w-3xl rounded-2xl p-4 animate-pop-in">
        <div className="mb-3 flex items-center justify-between border-b border-black/40 pb-2">
          <div className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-[0.2em] text-[#e7b53b]">
            <Crosshair className="h-5 w-5" /> V.A.T.S.
          </div>
          <span className="rounded-full bg-black/40 px-3 py-1 text-xs font-bold text-[#cbb896]">Атакует: {attackerName}</span>
        </div>

        <div className="grid gap-4 md:grid-cols-[200px_1fr]">
          {/* Enemy standee card */}
          <div className={`relative mx-auto w-[200px] ${resolved && combat.enemyDefeated ? 'animate-shake' : ''}`}>
            <div className={`rounded-2xl border-4 border-[#1b130c] bg-gradient-to-b ${LEVEL_BG[lvl]} p-2 shadow-[0_10px_24px_rgba(0,0,0,0.7)]`} style={{ outline: `4px solid ${LEVEL_RIM[lvl]}`, outlineOffset: -10 }}>
              <div className="relative h-[170px]">
                <Sprite kind="enemies" id={enemy.enemyId} category={enemy.category} label={enemy.name} className={`h-full w-full transition-all duration-700 ${resolved && combat.enemyDefeated ? 'grayscale opacity-40 rotate-6' : ''}`} />
                {resolved && combat.enemyDefeated && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="-rotate-12 rounded border-4 border-[#9c231c] px-2 font-display text-2xl font-bold uppercase text-[#9c231c] bg-[#f1e6cb]/80">Повержен</span>
                  </div>
                )}
              </div>
              <div className="rounded-lg bg-[#1b130c] py-0.5 text-center text-lg text-[#e7b53b]">{'★'.repeat(enemy.level)}</div>
            </div>
            <div className="mt-2 text-center font-serif text-base font-bold text-[#fff4d6]">{enemy.name}</div>
            <div className="mt-1 flex items-center justify-center gap-2 text-xs font-bold">
              <span className="flex items-center gap-1 rounded bg-black/40 px-2 py-0.5 text-[#ffb3ab]">
                ❤ {Array.from({ length: enemy.hitsToDefeat }).map((_, i) => (
                  <span key={i} className={`inline-block h-2.5 w-2.5 rounded-sm ${i < remaining ? 'bg-[#e33b32]' : 'bg-[#3a2a20]'}`} />
                ))}
              </span>
              <span className="rounded bg-[#4f1916] px-2 py-0.5 text-[#ffd4d0]">💥 {enemy.damage}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap justify-center gap-1">
              {(['head', 'torso', 'legs'] as VatsZone[]).map((z) => (
                <span key={z} className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${enemy.vulnerableZones.includes(z) ? 'bg-[#2f6b33] text-white' : 'bg-black/40 text-[#6b5a43] line-through'}`}>
                  {ZONE_LABELS[z]}
                </span>
              ))}
              {enemy.traits.map((t) => (
                <span key={t} className="rounded bg-[#8b2822] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {TRAIT_LABEL[t] ?? t}
                </span>
              ))}
            </div>
          </div>

          {/* Dice tray */}
          <div className="flex flex-col gap-3">
            <div className="felt-tray rounded-xl px-4 pb-6 pt-5">
              <div className="flex items-center justify-around">
                {combat.dice.map((die, i) => {
                  const hit = die.face.zones.some((z) => enemy.vulnerableZones.includes(z));
                  return (
                    <div key={die.dieIndex} className="flex flex-col items-center gap-3">
                      <Dice3D
                        face={die.face}
                        vulnerable={enemy.vulnerableZones}
                        rollKey={keys[i]}
                        delay={i * 90}
                        size={82}
                        hit={hit}
                        selected={selected.includes(die.dieIndex)}
                        disabled={!canReroll}
                        onClick={() => toggle(die.dieIndex)}
                      />
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-display font-bold uppercase ${hit ? 'bg-[#2f6b33] text-white' : 'bg-black/50 text-[#9aa8a3]'}`}>
                        {hit ? '+1 попадание' : 'мимо'}
                        {die.face.enemyHits > 0 && <span className="ml-1 text-[#ffb3ab]">{'✸'.repeat(die.face.enemyHits)}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
              {canReroll && <div className="mt-3 text-center text-[11px] text-[#cfe6d6]/80">Выберите кубики для переброса ({combat.rerollsRemaining} осталось)</div>}
            </div>

            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="player-mat flex items-center justify-between rounded-lg px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#2f6b33]">
                  <Swords className="h-4 w-4" /> Ваши попадания
                </span>
                <strong className="text-lg text-[#2f6b33]">
                  {combat.playerHitsScored}/{remaining}
                </strong>
              </div>
              <div className="player-mat flex items-center justify-between rounded-lg px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#9c231c]">
                  <Shield className="h-4 w-4" /> Урон по вам
                </span>
                <strong className="flex items-center gap-1 text-lg text-[#9c231c]">
                  −{combat.incomingEnemyDamage}
                  {combat.incomingRadiation > 0 && (
                    <span className="flex items-center text-sm text-[#2f6b33]">
                      <Radiation className="h-4 w-4" />+{combat.incomingRadiation}
                    </span>
                  )}
                </strong>
              </div>
            </div>

            {resolved && (
              <div className={`flex items-start gap-2 rounded-lg border-2 p-3 text-sm animate-pop-in ${combat.enemyDefeated ? 'border-[#2f6b33] bg-[#e8f5e6] text-[#153617]' : 'border-[#8b5e1a] bg-[#f8ecd4] text-[#452e0c]'}`}>
                {combat.enemyDefeated ? <CheckCircle2 className="h-5 w-5 shrink-0 text-[#2f6b33]" /> : <Skull className="h-5 w-5 shrink-0 text-[#8b5e1a]" />}
                <div>
                  <div className="font-serif font-bold">{combat.outcomeSummary}</div>
                  {combat.rewardsGranted && (combat.rewardsGranted.xp > 0 || combat.rewardsGranted.caps > 0 || combat.rewardsGranted.lootNames.length > 0) && (
                    <div className="mt-1 flex flex-wrap gap-1 text-[11px] font-bold">
                      {combat.rewardsGranted.xp > 0 && <span className="rounded bg-[#241c14] px-1.5 text-[#e7b53b]">+{combat.rewardsGranted.xp} XP</span>}
                      {combat.rewardsGranted.caps > 0 && <span className="rounded bg-[#8b5e1a] px-1.5 text-white">+{combat.rewardsGranted.caps} кр.</span>}
                      {combat.rewardsGranted.lootNames.map((n) => (
                        <span key={n} className="rounded bg-[#274c6b] px-1.5 text-white">{n}</span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {isMyTurn ? (
              resolved ? (
                <button type="button" onClick={() => onAction({ type: 'CLOSE_COMBAT' })} className="brass-btn w-full rounded-lg py-2.5 font-display text-sm font-bold uppercase tracking-wider">
                  Вернуться к столу
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!canReroll || selected.length === 0}
                    onClick={() => {
                      markPending(selected);
                      onAction({ type: 'REROLL_VATS', dieIndices: selected });
                      setSelected([]);
                    }}
                    className="steel-btn flex items-center gap-1.5 rounded-lg px-4 py-2.5 font-display text-xs font-bold uppercase"
                  >
                    <RefreshCw className="h-4 w-4" /> Переброс ({combat.rerollsRemaining})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected([]);
                      onAction({ type: 'CONFIRM_VATS' });
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border-2 border-[#4a0c08] bg-gradient-to-b from-[#d6493f] to-[#8b2822] py-2.5 font-display text-sm font-bold uppercase tracking-wider text-white shadow-[0_3px_0_#4a0c08] hover:brightness-110 active:translate-y-[2px]"
                  >
                    <Crosshair className="h-4 w-4" /> Огонь!
                  </button>
                </div>
              )
            ) : (
              <div className="text-center text-xs text-[#e7b53b]">{resolved ? 'Бой завершён' : `${attackerName} бросает кубики…`}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
