import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Coins,
  Palette,
  Play,
  PlusCircle,
  Settings,
  Spade,
  Timer,
  Trophy,
} from 'lucide-react';
import type {
  CardRank,
  HoldemActionPayload,
  HoldemGameState,
  HoldemPlayerState,
  PlayingCard,
  Suit,
} from '@shared/types';

export interface PokerTableProps {
  roomCode: string;
  holdem: HoldemGameState;
  currentPlayerId: string | null;
  isHost: boolean;
  errorBanner: string | null;
  onAction: (action: HoldemActionPayload) => void;
  onReturnToLobby: () => void;
}

type TableTheme = 'tops' | 'classic';

const RANK_LABELS: Record<CardRank, string> = {
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
  14: 'A',
};

const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const PHASE_LABELS: Record<HoldemGameState['phase'], string> = {
  waiting: 'Ожидание раздачи',
  preflop: 'Префлоп',
  flop: 'Флоп',
  turn: 'Тёрн',
  river: 'Ривер',
  showdown: 'Шоудаун',
};

function getSeatPositionStyle(
  relativeIndex: number,
  totalSeats: number
): React.CSSProperties {
  const angle = Math.PI / 2 + (relativeIndex / totalSeats) * Math.PI * 2;
  const rx = 43;
  const ry = 40;
  const left = 50 + rx * Math.cos(angle);
  const top = 50 + ry * Math.sin(angle);
  return {
    left: `${left.toFixed(2)}%`,
    top: `${top.toFixed(2)}%`,
    transform: 'translate(-50%, -50%)',
  };
}

export const PokerTable: React.FC<PokerTableProps> = ({
  roomCode,
  holdem,
  currentPlayerId,
  isHost,
  errorBanner,
  onAction,
  onReturnToLobby,
}) => {
  const [theme, setTheme] = useState<TableTheme>('tops');
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const me: HoldemPlayerState | null =
    currentPlayerId && holdem.players[currentPlayerId]
      ? holdem.players[currentPlayerId]
      : null;

  const isMyTurn = Boolean(me && holdem.activePlayerId === me.id);
  const toCall = me ? Math.max(0, holdem.currentHighestBet - me.currentBet) : 0;
  const maxTotalBet = me ? me.currentBet + me.chips : 0;
  const minLegalRaiseTotal = me
    ? Math.min(maxTotalBet, holdem.currentHighestBet + holdem.minRaiseAmount)
    : 0;

  const [raiseTotal, setRaiseTotal] = useState<number>(minLegalRaiseTotal);

  useEffect(() => {
    setRaiseTotal(minLegalRaiseTotal);
  }, [minLegalRaiseTotal, holdem.handNumber, holdem.phase, holdem.activePlayerId]);

  useEffect(() => {
    if (!holdem.turnDeadlineAt) {
      setSecondsLeft(0);
      return;
    }
    const update = () => {
      const diff = Math.max(
        0,
        Math.ceil((holdem.turnDeadlineAt! - Date.now()) / 1000)
      );
      setSecondsLeft(diff);
    };
    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [holdem.turnDeadlineAt]);

  const totalPot = useMemo(
    () => holdem.pots.reduce((sum, p) => sum + p.amount, 0),
    [holdem.pots]
  );

  const orderedSeats = useMemo(() => {
    const n = holdem.seatOrder.length;
    if (n === 0) return [];
    const viewerSeat =
      currentPlayerId ? holdem.seatOrder.indexOf(currentPlayerId) : 0;
    const offset = viewerSeat >= 0 ? viewerSeat : 0;
    const list: Array<{ player: HoldemPlayerState; actualSeatIndex: number }> = [];
    for (let i = 0; i < n; i++) {
      const actualIdx = (offset + i) % n;
      const pid = holdem.seatOrder[actualIdx];
      const p = holdem.players[pid];
      if (p) list.push({ player: p, actualSeatIndex: actualIdx });
    }
    return list;
  }, [holdem.seatOrder, holdem.players, currentPlayerId]);

  const isTops = theme === 'tops';

  const renderPlayingCard = (
    card: PlayingCard | null,
    key: string,
    compact = false
  ) => {
    if (!card) {
      return (
        <div
          key={key}
          className={`animate-card-deal steel-card rounded flex items-center justify-center font-bold select-none ${
            compact ? 'w-9 h-12 text-xs' : 'w-14 h-20 text-sm'
          } text-[#e7b53b]`}
        >
          ★
        </div>
      );
    }

    const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
    return (
      <div
        key={key}
        className={`animate-card-deal parchment-card rounded flex flex-col justify-between p-1 font-bold select-none ${
          compact ? 'w-9 h-12 text-xs' : 'w-14 h-20 text-sm'
        }`}
      >
        <div className={`leading-none ${isRed ? 'text-[#a8241d]' : 'text-[#1c1510]'}`}>
          {RANK_LABELS[card.rank]}
        </div>
        <div
          className={`text-center leading-none ${
            compact ? 'text-sm' : 'text-xl'
          } ${isRed ? 'text-[#a8241d]' : 'text-[#1c1510]'}`}
        >
          {SUIT_SYMBOLS[card.suit]}
        </div>
        <div
          className={`leading-none text-right ${
            isRed ? 'text-[#a8241d]' : 'text-[#1c1510]'
          }`}
        >
          {RANK_LABELS[card.rank]}
        </div>
      </div>
    );
  };

  const betweenHands =
    holdem.phase === 'waiting' || holdem.phase === 'showdown';

  const halfPotTarget = Math.min(
    maxTotalBet,
    Math.max(
      minLegalRaiseTotal,
      (me?.currentBet ?? 0) + toCall + Math.floor(totalPot / 2)
    )
  );
  const fullPotTarget = Math.min(
    maxTotalBet,
    Math.max(minLegalRaiseTotal, (me?.currentBet ?? 0) + toCall + totalPot)
  );

  return (
    <div className="tabletop-surface min-h-screen p-3 md:p-5 max-w-[1440px] mx-auto space-y-4">
      <header className="cardboard-board rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Spade className="w-6 h-6 text-[#e7b53b]" />
          <div>
            <div className="text-[11px] uppercase tracking-widest text-[#cbb896]">
              Стол {roomCode} • Раздача #{holdem.handNumber} •{' '}
              {PHASE_LABELS[holdem.phase]}
            </div>
            <h1 className="font-serif text-base md:text-lg font-bold text-[#fff4d6]">
              {isTops
                ? 'Казино Нью-Вегаса «Топс» — Техасский Холдем'
                : 'Техасский Холдем — Классическое сукно'}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded bg-[#1b1510] border border-[#594732] text-[#f3ead8]">
            Блайнды: {holdem.smallBlind}/{holdem.bigBlind}
          </span>
          <span className="px-2.5 py-1 rounded bg-[#1b1510] border border-[#594732] flex items-center gap-1 text-[#f3ead8]">
            <Timer className="w-3.5 h-3.5 text-[#e7b53b]" />
            {holdem.turnTimerSeconds === 0
              ? 'Таймер выкл'
              : `${holdem.turnTimerSeconds}с`}
            {holdem.turnDeadlineAt && (
              <strong className="ml-1 text-[#ff786e]">({secondsLeft}с)</strong>
            )}
          </span>

          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'tops' ? 'classic' : 'tops'))}
            className="parchment-card px-3 py-1.5 rounded flex items-center gap-1.5 text-xs font-bold uppercase"
          >
            <Palette className="w-3.5 h-3.5" />
            {isTops ? 'Сукно: Топс' : 'Сукно: Изумруд'}
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => setShowSettings((s) => !s)}
              className="px-3 py-1.5 rounded bg-[#1b1510] border border-[#6b563c] hover:border-[#e7b53b] flex items-center gap-1 uppercase font-bold"
            >
              <Settings className="w-3.5 h-3.5" />
              Настройки
            </button>
          )}

          {isHost && (
            <button
              type="button"
              onClick={onReturnToLobby}
              className="px-3 py-1.5 rounded bg-[#1b1510] border border-[#6b563c] hover:border-[#e7b53b] flex items-center gap-1 uppercase font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              В лобби
            </button>
          )}
        </div>
      </header>

      {errorBanner && (
        <div className="parchment-card border-[#9c231c] bg-[#fae8e6] text-[#57120e] px-4 py-2 text-xs font-bold rounded">
          {errorBanner}
        </div>
      )}

      {isHost && showSettings && (
        <div className="cardboard-board rounded-xl p-4 grid grid-cols-2 md:grid-cols-5 gap-3 items-end text-xs">
          <label className="space-y-1">
            <span className="uppercase text-[#cbb896] block">Стартовый стек</span>
            <input
              type="number"
              min={100}
              step={100}
              disabled={!betweenHands}
              defaultValue={holdem.startingChips}
              onBlur={(e) =>
                onAction({
                  type: 'UPDATE_SETTINGS',
                  startingChips: Number(e.target.value),
                })
              }
              className="w-full bg-[#1b1510] border border-[#594732] px-2.5 py-1.5 rounded text-[#fff4d6]"
            />
          </label>
          <label className="space-y-1">
            <span className="uppercase text-[#cbb896] block">Small Blind</span>
            <input
              type="number"
              min={5}
              step={5}
              disabled={!betweenHands}
              defaultValue={holdem.smallBlind}
              onBlur={(e) =>
                onAction({
                  type: 'UPDATE_SETTINGS',
                  smallBlind: Number(e.target.value),
                })
              }
              className="w-full bg-[#1b1510] border border-[#594732] px-2.5 py-1.5 rounded text-[#fff4d6]"
            />
          </label>
          <label className="space-y-1">
            <span className="uppercase text-[#cbb896] block">Big Blind</span>
            <input
              type="number"
              min={10}
              step={10}
              disabled={!betweenHands}
              defaultValue={holdem.bigBlind}
              onBlur={(e) =>
                onAction({
                  type: 'UPDATE_SETTINGS',
                  bigBlind: Number(e.target.value),
                })
              }
              className="w-full bg-[#1b1510] border border-[#594732] px-2.5 py-1.5 rounded text-[#fff4d6]"
            />
          </label>
          <label className="space-y-1">
            <span className="uppercase text-[#cbb896] block">Таймер</span>
            <select
              disabled={!betweenHands}
              value={holdem.turnTimerSeconds}
              onChange={(e) =>
                onAction({
                  type: 'UPDATE_SETTINGS',
                  turnTimerSeconds: Number(e.target.value) as 0 | 30 | 60,
                })
              }
              className="w-full bg-[#1b1510] border border-[#594732] px-2.5 py-1.5 rounded text-[#fff4d6]"
            >
              <option value={0}>Выкл</option>
              <option value={30}>30 сек</option>
              <option value={60}>60 сек</option>
            </select>
          </label>
          <div className="text-[11px] text-[#cbb896]">
            {betweenHands
              ? 'Обновляется между раздачами.'
              : 'Дождитесь окончания раздачи.'}
          </div>
        </div>
      )}

      {/* Oval Poker Table */}
      <div className="relative w-full h-[520px] md:h-[600px] flex items-center justify-center">
        <div
          className={`w-[92%] h-[78%] rounded-[999px] border-[14px] shadow-[0_18px_45px_rgba(0,0,0,0.85),inset_0_0_45px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center gap-4 px-6 relative ${
            isTops
              ? 'bg-[radial-gradient(ellipse_at_center,_#5c4324_0%,_#2e2012_100%)] border-[#472d18]'
              : 'bg-[radial-gradient(ellipse_at_center,_#185e36_0%,_#0a361d_100%)] border-[#4f2814]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div className="px-4 py-1.5 rounded-full bg-[#1b1510]/85 border-2 border-[#e7b53b] text-[#f7d47c] font-bold text-sm flex items-center gap-2 shadow-token">
              <Coins className="w-4 h-4" />
              <span>Банк: {totalPot}</span>
            </div>
            {holdem.pots.length > 1 &&
              holdem.pots.map((pot, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-full bg-black/55 border border-[#8b5e1a] text-[11px] text-[#efe3c8]"
                >
                  {idx === 0 ? 'Main' : `Side ${idx}`}: {pot.amount}
                </span>
              ))}
          </div>

          <div className="flex items-center justify-center gap-2 md:gap-3">
            {[0, 1, 2, 3, 4].map((slotIdx) => {
              const card = holdem.communityCards[slotIdx];
              if (!card) {
                return (
                  <div
                    key={slotIdx}
                    className="w-14 h-20 rounded border-2 border-dashed border-white/25 bg-black/20 flex items-center justify-center text-[10px] text-white/40 uppercase font-display"
                  >
                    {slotIdx < 3 ? 'Flop' : slotIdx === 3 ? 'Turn' : 'River'}
                  </div>
                );
              }
              return renderPlayingCard(
                card,
                `comm_${holdem.handNumber}_${slotIdx}_${card.suit}_${card.rank}`
              );
            })}
          </div>

          {holdem.phase === 'showdown' && holdem.showdownResults.length > 0 && (
            <div className="parchment-card px-4 py-2 rounded-lg text-xs text-center space-y-0.5 max-w-md">
              {holdem.showdownResults.map((res) => {
                const winnerNames = res.winnerIds
                  .map((id) => holdem.players[id]?.nickname ?? id)
                  .join(', ');
                return (
                  <div
                    key={res.potIndex}
                    className="flex items-center justify-center gap-1.5 font-bold text-[#241c14]"
                  >
                    <Trophy className="w-4 h-4 text-[#8b5e1a] shrink-0" />
                    <span>
                      {holdem.showdownResults.length > 1
                        ? `Банк #${res.potIndex + 1} (${res.amount}): `
                        : `Победитель (${res.amount}): `}
                      {winnerNames}
                      {res.winningHand ? ` — ${res.winningHand.label}` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2-8 Seats */}
        {orderedSeats.map(({ player, actualSeatIndex }, relIdx) => {
          const isTurn = holdem.activePlayerId === player.id;
          const isDealer = holdem.dealerSeatIndex === actualSeatIndex;
          const isSb = holdem.smallBlindSeatIndex === actualSeatIndex;
          const isBb = holdem.bigBlindSeatIndex === actualSeatIndex;
          const isWinner = holdem.showdownResults.some((r) =>
            r.winnerIds.includes(player.id)
          );

          return (
            <div
              key={player.id}
              style={getSeatPositionStyle(relIdx, orderedSeats.length)}
              className={`absolute z-20 w-40 md:w-44 cardboard-board rounded-lg p-2 text-xs transition ${
                isWinner
                  ? 'ring-4 ring-[#e7b53b]'
                  : isTurn
                  ? 'ring-4 ring-[#6be052]'
                  : player.hasFolded
                  ? 'opacity-55'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-serif font-bold truncate text-[#fff4d6]">
                  {player.nickname}
                  {player.id === currentPlayerId && ' ★'}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  {isDealer && (
                    <span className="px-1.5 rounded-full bg-[#efe3c8] text-[#241c14] text-[9px] font-bold">
                      D
                    </span>
                  )}
                  {isSb && (
                    <span className="px-1 rounded bg-[#274c6b] text-white text-[9px] font-bold">
                      SB
                    </span>
                  )}
                  {isBb && (
                    <span className="px-1 rounded bg-[#8b5e1a] text-white text-[9px] font-bold">
                      BB
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] mt-0.5 text-[#f7d47c]">
                <span>Стек: {player.chips}</span>
                {player.currentBet > 0 && (
                  <span className="font-bold text-[#7cf05e]">
                    Ставка: {player.currentBet}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-center gap-1.5 mt-1.5 min-h-[48px]">
                {player.holeCards.length > 0
                  ? player.holeCards.map((c, idx) =>
                      renderPlayingCard(
                        c,
                        `hole_${player.id}_${holdem.handNumber}_${idx}`,
                        true
                      )
                    )
                  : Array.from({ length: player.holeCardCount }).map((_, idx) =>
                      renderPlayingCard(
                        null,
                        `back_${player.id}_${holdem.handNumber}_${idx}`,
                        true
                      )
                    )}
              </div>

              <div className="mt-1 flex items-center justify-between text-[10px]">
                <span className="text-[#cbb896] truncate">
                  {player.evaluatedHand
                    ? player.evaluatedHand.label
                    : player.lastActionLabel ?? '—'}
                </span>
                {isTurn && holdem.turnDeadlineAt && (
                  <span className="font-bold text-[#ff786e]">{secondsLeft}с</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Controls & Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 cardboard-board rounded-xl p-4 space-y-3">
          {betweenHands ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#cbb896]">
                {holdem.phase === 'waiting'
                  ? 'Фишки и карты на столе. Начните первую раздачу.'
                  : 'Раздача завершена.'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {me && (
                  <button
                    type="button"
                    onClick={() =>
                      onAction({ type: 'REBUY', amount: holdem.startingChips })
                    }
                    className="px-4 py-2 rounded bg-[#274c6b] text-white font-display font-bold text-xs uppercase hover:brightness-110 flex items-center gap-1.5 shadow"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Rebuy (+{holdem.startingChips})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAction({ type: 'START_HAND' })}
                  className="px-6 py-2.5 rounded bg-[#e7b53b] text-[#1c1510] border-b-4 border-[#8b5e1a] font-display font-bold text-xs uppercase hover:brightness-110 flex items-center gap-1.5 shadow"
                >
                  <Play className="w-4 h-4" />
                  Раздать карты
                </button>
              </div>
            </div>
          ) : isMyTurn && me ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-display font-bold uppercase text-[#e7b53b]">
                  Ваш ход • {toCall > 0 ? `Доставить: ${toCall}` : 'Check доступен'}
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onAction({ type: 'FOLD' })}
                    className="px-4 py-2 rounded bg-[#9c231c] text-white font-display font-bold text-xs uppercase hover:brightness-110 shadow"
                  >
                    Fold
                  </button>
                  {toCall === 0 ? (
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'CHECK' })}
                      className="px-5 py-2 rounded bg-[#2f6b33] text-white font-display font-bold text-xs uppercase hover:brightness-110 shadow"
                    >
                      Check
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAction({ type: 'CALL' })}
                      className="px-5 py-2 rounded bg-[#2f6b33] text-white font-display font-bold text-xs uppercase hover:brightness-110 shadow"
                    >
                      Call {Math.min(toCall, me.chips)}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onAction({ type: 'ALL_IN' })}
                    className="px-4 py-2 rounded bg-[#8b5e1a] text-white font-display font-bold text-xs uppercase hover:brightness-110 shadow"
                  >
                    All-In ({maxTotalBet})
                  </button>
                </div>
              </div>

              {me.chips > toCall && (
                <div className="flex flex-wrap items-center gap-3 border-t border-[#594732] pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRaiseTotal(halfPotTarget)}
                      className="parchment-card px-2.5 py-1 rounded text-[11px] font-bold"
                    >
                      1/2 Pot
                    </button>
                    <button
                      type="button"
                      onClick={() => setRaiseTotal(fullPotTarget)}
                      className="parchment-card px-2.5 py-1 rounded text-[11px] font-bold"
                    >
                      Pot
                    </button>
                    <button
                      type="button"
                      onClick={() => setRaiseTotal(maxTotalBet)}
                      className="parchment-card px-2.5 py-1 rounded text-[11px] font-bold"
                    >
                      All-In
                    </button>
                  </div>

                  <input
                    type="range"
                    min={minLegalRaiseTotal}
                    max={maxTotalBet}
                    step={holdem.smallBlind}
                    value={Math.max(minLegalRaiseTotal, Math.min(maxTotalBet, raiseTotal))}
                    onChange={(e) => setRaiseTotal(Number(e.target.value))}
                    className="flex-1 min-w-[140px] accent-[#e7b53b]"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      onAction(
                        holdem.currentHighestBet === 0
                          ? { type: 'BET', amount: raiseTotal }
                          : { type: 'RAISE', totalBet: raiseTotal }
                      )
                    }
                    className="px-5 py-2 rounded bg-[#e7b53b] text-[#1c1510] font-display font-bold text-xs uppercase hover:brightness-110 shadow"
                  >
                    {holdem.currentHighestBet === 0
                      ? `Bet ${raiseTotal}`
                      : `Raise → ${raiseTotal}`}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-[#cbb896]">
              Ходит:{' '}
              <strong className="text-[#fff4d6]">
                {holdem.activePlayerId
                  ? holdem.players[holdem.activePlayerId]?.nickname
                  : '—'}
              </strong>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 cardboard-board rounded-xl p-4 space-y-2">
          <div className="font-display text-xs font-bold uppercase tracking-widest text-[#e7b53b] border-b border-[#594732] pb-1">
            Хроника раздачи
          </div>
          <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-[#d8c5a0]">
            {[...holdem.log].reverse().map((entry, idx) => (
              <div key={idx}>• {entry}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
