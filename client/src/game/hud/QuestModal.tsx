import React, { useState } from 'react';
import { CheckCircle2, Dice5, RefreshCw, ScrollText, XCircle } from 'lucide-react';
import type { EncounterState, FalloutActionPayload, PlayerState } from '@shared/types';
import { NukaCap, Sprite } from '../../art/Art';
import { playSfx } from '../sound';
import { Dice3D } from './Dice3D';
import { useRollKeys } from './useRollKeys';

const DECK_LABEL: Record<string, string> = {
  main: 'Сюжет',
  side: 'Побочное',
  personal: 'Личное',
  faction: 'Фракция',
  location: 'Локация',
};

export interface QuestModalProps {
  encounter: EncounterState;
  activePlayer: PlayerState | null;
  isMyTurn: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

export const QuestModal: React.FC<QuestModalProps> = ({ encounter, activePlayer, isMyTurn, onAction }) => {
  const [selected, setSelected] = useState<(0 | 1 | 2)[]>([]);
  const { questCard } = encounter;
  const { keys, markPending } = useRollKeys(encounter.dice, encounter.rerollsRemaining, encounter.encounterId);
  const choice = encounter.selectedChoiceId ? questCard.choices.find((c) => c.id === encounter.selectedChoiceId) ?? null : null;
  const diceHits = encounter.dice ? encounter.dice.reduce((s, d) => s + d.face.enemyHits, 0) : 0;
  const total = diceHits + encounter.specialBonusCount;
  const canReroll = isMyTurn && encounter.rerollsRemaining > 0;
  const rewards = encounter.outcome?.rewards;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-[3px]">
      <div className="card-face relative w-full max-w-xl rounded-2xl animate-pop-in" style={{ borderWidth: 5 }}>
        {/* Header band */}
        <div className="flex items-center justify-between gap-2 rounded-t-xl border-b-4 border-[#1d140c] bg-gradient-to-r from-[#1f3b5c] to-[#274c6b] px-4 py-2.5 text-[#fff4d6]">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] border-[#e7b53b] bg-[#1d140c]">
              <ScrollText className="h-5 w-5 text-[#e7b53b]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-display font-bold uppercase tracking-widest text-[#cbd8e6]">
                {/^\d+$/.test(questCard.id) ? `№ ${questCard.id} · ` : ''}
                {DECK_LABEL[questCard.deck] ?? 'Карта'} · этап {questCard.stage}
              </div>
              <h2 className="truncate font-serif text-lg font-bold">{questCard.title}</h2>
            </div>
          </div>
          {activePlayer && (
            <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-black/35 py-0.5 pl-0.5 pr-2.5">
              <Sprite kind="characters" id={activePlayer.characterId} className="h-7 w-7 rounded-full bg-[#c9a26a]" />
              <span className="text-[11px] font-bold">{activePlayer.nickname}</span>
            </div>
          )}
        </div>

        <div className="space-y-3 p-4">
          <p className="rounded-md border border-[#bfa882] bg-[#f7efe0] px-3.5 py-2.5 font-serif text-sm leading-relaxed shadow-inner first-letter:float-left first-letter:mr-1 first-letter:font-display first-letter:text-3xl first-letter:font-bold first-letter:leading-none first-letter:text-[#8b2822]">
            {questCard.promptText}
          </p>

          {encounter.step === 'choosing' && (
            <div className="space-y-1.5">
              {questCard.choices.map((c, idx) => {
                const lacksCaps = Boolean(c.requirements?.caps) && (activePlayer?.caps ?? 0) < (c.requirements?.caps ?? 0);
                const lacksSpecial = Boolean(c.requirements?.special) && c.requirements!.special!.some((s) => !activePlayer?.special.includes(s));
                const disabled = !isMyTurn || lacksCaps || lacksSpecial;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      playSfx('card');
                      onAction({ type: 'CHOOSE_QUEST_OPTION', choiceId: c.id });
                    }}
                    className="group flex w-full items-center justify-between gap-2 rounded-lg border-2 border-[#8c7049] bg-[#f6ecd7] px-3 py-2.5 text-left transition hover:-translate-y-0.5 hover:border-[#274c6b] hover:bg-[#fff6e2] hover:shadow-md disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#274c6b] font-display text-xs font-bold text-[#e7b53b]">{String.fromCharCode(65 + idx)}</span>
                      <span className="font-serif text-sm font-bold">{c.label}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold">
                      {c.requirements?.caps && (
                        <span className="flex items-center gap-1 rounded-full bg-[#241c14] px-2 py-0.5 text-[#f7d47c]">
                          <NukaCap className="h-3 w-3" />
                          {c.requirements.caps}
                        </span>
                      )}
                      {c.requirements?.special && <span className="rounded bg-[#8b5e1a] px-1.5 py-0.5 text-white">{c.requirements.special.join('+')}</span>}
                      {c.skillCheck && (
                        <span className="flex items-center gap-1 rounded bg-[#274c6b] px-2 py-0.5 text-white">
                          <Dice5 className="h-3 w-3" />
                          {c.skillCheck.stats.join('+')} · {c.skillCheck.difficulty}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {encounter.step === 'skill_check' && encounter.dice && choice?.skillCheck && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg bg-[#241c14] px-3 py-2 text-xs text-[#efe3c8]">
                <span className="flex items-center gap-1.5 font-bold text-[#e7b53b]">
                  <Dice5 className="h-4 w-4" /> Проверка {choice.skillCheck.stats.join('+')}
                </span>
                <span>
                  Цель <strong>{choice.skillCheck.difficulty}</strong> · Итог{' '}
                  <strong className={total >= choice.skillCheck.difficulty ? 'text-[#7cf05e]' : 'text-[#ff786e]'}>{total}</strong>{' '}
                  <span className="opacity-70">
                    ({diceHits} ✸ + {encounter.specialBonusCount} S.P.E.C.I.A.L.)
                  </span>
                </span>
              </div>
              <div className="felt-tray rounded-xl px-4 pb-6 pt-5">
                <div className="flex items-center justify-around">
                  {encounter.dice.map((die, i) => (
                    <div key={die.dieIndex} className="flex flex-col items-center gap-3">
                      <Dice3D
                        face={die.face}
                        vulnerable={[]}
                        rollKey={keys[i]}
                        delay={i * 90}
                        size={74}
                        hit={die.face.enemyHits > 0}
                        selected={selected.includes(die.dieIndex)}
                        disabled={!canReroll}
                        onClick={() => {
                          if (!canReroll) return;
                          playSfx('click');
                          setSelected((s) => (s.includes(die.dieIndex) ? s.filter((x) => x !== die.dieIndex) : [...s, die.dieIndex]));
                        }}
                      />
                      <span className="rounded-full bg-black/50 px-2 py-0.5 text-[10px] font-bold text-[#ffd76b]">+{die.face.enemyHits} ✸</span>
                    </div>
                  ))}
                </div>
              </div>
              {isMyTurn && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!canReroll || selected.length === 0}
                    onClick={() => {
                      markPending(selected);
                      onAction({ type: 'REROLL_SKILL_CHECK', dieIndices: selected });
                      setSelected([]);
                    }}
                    className="steel-btn flex items-center gap-1.5 rounded-lg px-4 py-2 font-display text-xs font-bold uppercase"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Переброс ({encounter.rerollsRemaining})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected([]);
                      onAction({ type: 'CONFIRM_SKILL_CHECK' });
                    }}
                    className="flex-1 rounded-lg border-2 border-[#123a0c] bg-gradient-to-b from-[#46a83a] to-[#2f6b33] py-2.5 font-display text-sm font-bold uppercase tracking-wider text-white shadow-[0_3px_0_#123a0c] hover:brightness-110 active:translate-y-[2px]"
                  >
                    Подтвердить
                  </button>
                </div>
              )}
            </div>
          )}

          {encounter.step === 'resolved' && encounter.outcome && (
            <div className="space-y-3">
              <div
                className={`relative space-y-2 overflow-hidden rounded-lg border-2 p-3.5 text-sm animate-pop-in ${
                  encounter.skillCheckPassed === false ? 'border-[#9c231c] bg-[#fae8e6] text-[#57120e]' : 'border-[#2f6b33] bg-[#e8f5e6] text-[#153617]'
                }`}
              >
                <span
                  className={`absolute right-3 top-2 -rotate-12 rounded border-[3px] px-2 font-display text-lg font-bold uppercase opacity-80 ${
                    encounter.skillCheckPassed === false ? 'border-[#9c231c] text-[#9c231c]' : 'border-[#2f6b33] text-[#2f6b33]'
                  }`}
                >
                  {encounter.skillCheckPassed === false ? 'Провал' : 'Успех'}
                </span>
                <div className="flex items-center gap-1.5 font-display font-bold uppercase">
                  {encounter.skillCheckPassed === false ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  {encounter.skillCheckPassed === false ? `Итог ${encounter.totalScore}` : 'Исход'}
                </div>
                <p className="pr-16 font-serif leading-snug">{encounter.outcome.narrativeText}</p>
                {rewards && (
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    {rewards.xp ? <span className="rounded bg-[#241c14] px-2 py-0.5 text-[#e7b53b]">+{rewards.xp} XP</span> : null}
                    {rewards.caps ? (
                      <span className="flex items-center gap-1 rounded bg-[#8b5e1a] px-2 py-0.5 text-white">
                        <NukaCap className="h-3 w-3" />
                        {rewards.caps > 0 ? '+' : ''}
                        {rewards.caps}
                      </span>
                    ) : null}
                    {rewards.hpDelta ? <span className="rounded bg-[#9c231c] px-2 py-0.5 text-white">{rewards.hpDelta > 0 ? '+' : ''}{rewards.hpDelta} HP</span> : null}
                    {rewards.radiationDelta ? <span className="rounded bg-[#2f6b33] px-2 py-0.5 text-white">{rewards.radiationDelta > 0 ? '+' : ''}{rewards.radiationDelta} РАД</span> : null}
                    {rewards.lootDraws ? <span className="rounded bg-[#274c6b] px-2 py-0.5 text-white">+{rewards.lootDraws} добыча</span> : null}
                    {rewards.influence ? <span className="rounded bg-[#5a3a7a] px-2 py-0.5 text-white">+{rewards.influence} ★</span> : null}
                  </div>
                )}
              </div>
              {isMyTurn && (
                <button type="button" onClick={() => onAction({ type: 'CLOSE_ENCOUNTER' })} className="brass-btn w-full rounded-lg py-2.5 font-display text-sm font-bold uppercase tracking-wider">
                  Вернуться к столу
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
