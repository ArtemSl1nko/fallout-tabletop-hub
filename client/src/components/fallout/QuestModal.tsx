import React, { useState } from 'react';
import {
  CheckCircle2,
  Dice5,
  RefreshCw,
  ScrollText,
  XCircle,
} from 'lucide-react';
import type {
  EncounterState,
  FalloutActionPayload,
  PlayerState,
} from '@shared/types';
import { NukaCapSvg } from './AssetArtwork';

export interface QuestModalProps {
  encounter: EncounterState;
  activePlayer: PlayerState | null;
  isMyTurn: boolean;
  onAction: (action: FalloutActionPayload) => void;
}

export const QuestModal: React.FC<QuestModalProps> = ({
  encounter,
  activePlayer,
  isMyTurn,
  onAction,
}) => {
  const [selectedDice, setSelectedDice] = useState<(0 | 1 | 2)[]>([]);
  const { questCard } = encounter;

  const selectedChoice = encounter.selectedChoiceId
    ? questCard.choices.find((c) => c.id === encounter.selectedChoiceId) ?? null
    : null;

  const toggleDie = (idx: 0 | 1 | 2) => {
    setSelectedDice((prev) =>
      prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]
    );
  };

  const diceHits = encounter.dice
    ? encounter.dice.reduce((sum, d) => sum + d.face.enemyHits, 0)
    : 0;
  const currentTotalScore = diceHits + encounter.specialBonusCount;

  const deckLabel =
    questCard.deck === 'main'
      ? 'Сюжет'
      : questCard.deck === 'side'
        ? 'Побочный'
        : questCard.deck === 'personal'
          ? 'Личный'
          : questCard.deck === 'faction'
            ? 'Фракция'
            : 'Локация';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="parchment-card rounded-2xl max-w-xl w-full p-5 space-y-4 relative">
        {/* Compact Card Top Ribbon */}
        <div className="flex items-center justify-between gap-2 border-b border-[#8c7049] pb-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#274c6b] border-2 border-[#e7b53b] text-[#fff4d6] flex items-center justify-center shadow shrink-0">
              <ScrollText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-display font-bold uppercase tracking-widest text-[#7c5d34]">
                {/^\d+$/.test(questCard.id) ? `№ ${questCard.id} • ` : ''}
                {deckLabel} • Этап {questCard.stage}
              </div>
              <h2 className="text-lg font-serif font-bold text-[#241c14] truncate">
                {questCard.title}
              </h2>
            </div>
          </div>
          {activePlayer && (
            <span className="px-2.5 py-1 rounded-full bg-[#241c14] text-[#efe3c8] text-[11px] font-bold shrink-0">
              {activePlayer.nickname}
            </span>
          )}
        </div>

        {/* Concise Narrative Block */}
        <div className="bg-[#f7efe0] border border-[#bfa882] rounded-md px-3.5 py-2.5 shadow-inner">
          <p className="text-xs sm:text-sm font-serif leading-snug text-[#241c14]">
            {questCard.promptText}
          </p>
        </div>

        {/* STEP 1: CHOOSING */}
        {encounter.step === 'choosing' && (
          <div className="space-y-2">
            <div className="divide-y divide-[#bfa882] border-2 border-[#8c7049] rounded-lg overflow-hidden bg-[#f6ecd7]">
              {questCard.choices.map((choice) => {
                const lacksCaps =
                  Boolean(choice.requirements?.caps) &&
                  (activePlayer?.caps ?? 0) < (choice.requirements?.caps ?? 0);
                const lacksSpecial =
                  Boolean(choice.requirements?.special) &&
                  choice.requirements!.special!.some(
                    (s) => !activePlayer?.special.includes(s)
                  );
                const disabled = !isMyTurn || lacksCaps || lacksSpecial;

                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onAction({
                        type: 'CHOOSE_QUEST_OPTION',
                        choiceId: choice.id,
                      })
                    }
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#e7d5b2] disabled:opacity-45 disabled:cursor-not-allowed transition flex items-center justify-between gap-2"
                  >
                    <span className="font-serif font-bold text-xs sm:text-sm text-[#241c14]">
                      {choice.label}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0 text-[10px] font-bold">
                      {choice.requirements?.caps && (
                        <span className="px-2 py-0.5 rounded-full bg-[#241c14] text-[#f7d47c] inline-flex items-center gap-1">
                          <NukaCapSvg className="w-3 h-3" />
                          {choice.requirements.caps}
                        </span>
                      )}
                      {choice.requirements?.special && (
                        <span className="px-1.5 py-0.5 rounded bg-[#8b5e1a] text-white">
                          {choice.requirements.special.join('+')}
                        </span>
                      )}
                      {choice.skillCheck && (
                        <span className="px-2 py-0.5 rounded bg-[#274c6b] text-white inline-flex items-center gap-1">
                          <Dice5 className="w-3 h-3" />
                          {choice.skillCheck.stats.join('+')} ({choice.skillCheck.difficulty})
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* STEP 2: SKILL CHECK DICE TRAY */}
        {encounter.step === 'skill_check' &&
          encounter.dice &&
          selectedChoice?.skillCheck && (
            <div className="space-y-3">
              <div className="px-3 py-2 rounded-lg bg-[#241c14] text-[#efe3c8] text-xs flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold text-[#e7b53b]">
                  <Dice5 className="w-4 h-4" />
                  {selectedChoice.skillCheck.stats.join('+')}
                </span>
                <span>
                  Цель: <strong>{selectedChoice.skillCheck.difficulty}</strong> •
                  Итог:{' '}
                  <strong
                    className={
                      currentTotalScore >= selectedChoice.skillCheck.difficulty
                        ? 'text-[#7cf05e]'
                        : 'text-[#ff786e]'
                    }
                  >
                    {currentTotalScore}
                  </strong>{' '}
                  ({diceHits} + {encounter.specialBonusCount})
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-[#241a12] p-3.5 rounded-xl border-2 border-[#6b563c] shadow-tray">
                {encounter.dice.map((die) => {
                  const isSelected = selectedDice.includes(die.dieIndex);
                  return (
                    <button
                      key={die.dieIndex}
                      type="button"
                      disabled={!isMyTurn || encounter.rerollsRemaining <= 0}
                      onClick={() => toggleDie(die.dieIndex)}
                      style={{
                        boxShadow: isSelected
                          ? '0 6px 0 #8b5e1a'
                          : '0 6px 0 #141917',
                      }}
                      className={`p-3 rounded-xl border-2 text-center space-y-1 transition ${
                        isSelected
                          ? 'bg-[#e7b53b] border-[#fff0c2] text-[#1c1510] -translate-y-1'
                          : 'bg-[#2a332f] border-[#6d7a74] text-[#f3ead8]'
                      } disabled:cursor-default`}
                    >
                      <div className="text-[10px] font-mono opacity-75">
                        D{die.dieIndex + 1}
                      </div>
                      <div className="text-xl font-bold text-[#e7b53b]">
                        {die.face.enemyHits > 0
                          ? '✸'.repeat(die.face.enemyHits)
                          : '—'}
                      </div>
                      <div className="text-[10px] font-bold">
                        +{die.face.enemyHits}
                      </div>
                    </button>
                  );
                })}
              </div>

              {isMyTurn && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={
                      encounter.rerollsRemaining <= 0 || selectedDice.length === 0
                    }
                    onClick={() => {
                      onAction({
                        type: 'REROLL_SKILL_CHECK',
                        dieIndices: selectedDice,
                      });
                      setSelectedDice([]);
                    }}
                    className="px-4 py-2 rounded-lg bg-[#8b5e1a] text-white font-display font-bold uppercase text-xs disabled:opacity-40 flex items-center gap-1.5 shadow"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Переброс ({encounter.rerollsRemaining})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDice([]);
                      onAction({ type: 'CONFIRM_SKILL_CHECK' });
                    }}
                    className="flex-1 py-2.5 rounded-lg bg-[#2f6b33] text-white font-display font-bold uppercase text-xs shadow hover:brightness-110"
                  >
                    Подтвердить
                  </button>
                </div>
              )}
            </div>
          )}

        {/* STEP 3: RESOLVED OUTCOME */}
        {encounter.step === 'resolved' && encounter.outcome && (
          <div className="space-y-3">
            <div
              className={`p-3.5 rounded-lg border-2 text-xs space-y-2 ${
                encounter.skillCheckPassed === false
                  ? 'bg-[#fae8e6] border-[#9c231c] text-[#57120e]'
                  : 'bg-[#e8f5e6] border-[#2f6b33] text-[#153617]'
              }`}
            >
              <div className="font-display font-bold uppercase flex items-center gap-1.5">
                {encounter.skillCheckPassed === false ? (
                  <>
                    <XCircle className="w-4 h-4 text-[#9c231c]" />
                    <span>Провал ({encounter.totalScore})</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#2f6b33]" />
                    <span>Успех</span>
                  </>
                )}
              </div>
              <p className="font-serif text-xs sm:text-sm leading-snug">
                {encounter.outcome.narrativeText}
              </p>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                {encounter.outcome.rewards.xp ? (
                  <span className="px-2 py-0.5 rounded bg-[#241c14] text-[#e7b53b]">
                    +{encounter.outcome.rewards.xp} XP
                  </span>
                ) : null}
                {encounter.outcome.rewards.caps ? (
                  <span className="px-2 py-0.5 rounded bg-[#8b5e1a] text-white">
                    {encounter.outcome.rewards.caps > 0 ? '+' : ''}
                    {encounter.outcome.rewards.caps} кр.
                  </span>
                ) : null}
              </div>
            </div>

            {isMyTurn && (
              <button
                type="button"
                onClick={() => onAction({ type: 'CLOSE_ENCOUNTER' })}
                className="w-full py-2.5 rounded-lg bg-[#274c6b] text-white font-display font-bold uppercase text-xs shadow hover:brightness-110"
              >
                Вернуться к столу
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
