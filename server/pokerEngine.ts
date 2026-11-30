import crypto from 'crypto';
import { POKER_RANKS, POKER_SUITS } from '../shared/constants';
import type {
  CardRank,
  EvaluatedHand,
  HandCategory,
  HoldemActionPayload,
  HoldemGameState,
  HoldemPlayerState,
  HoldemPot,
  HoldemShowdownResult,
  LobbyPlayer,
  PlayingCard,
} from '../shared/types';

const CATEGORY_ORDER: Record<HandCategory, number> = {
  high_card: 0,
  one_pair: 1,
  two_pair: 2,
  three_of_a_kind: 3,
  straight: 4,
  flush: 5,
  full_house: 6,
  four_of_a_kind: 7,
  straight_flush: 8,
  royal_flush: 9,
};

const CATEGORY_LABELS_RU: Record<HandCategory, string> = {
  high_card: 'Старшая карта',
  one_pair: 'Пара',
  two_pair: 'Две пары',
  three_of_a_kind: 'Тройка (Сет)',
  straight: 'Стрит',
  flush: 'Флеш',
  full_house: 'Фулл-хаус',
  four_of_a_kind: 'Каре',
  straight_flush: 'Стрит-флеш',
  royal_flush: 'Роял-флеш',
};

export function createShuffledDeck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const suit of POKER_SUITS) {
    for (const rank of POKER_RANKS) {
      deck.push({ suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

function encodeRankScore(category: HandCategory, tiebreakers: number[]): number {
  const catVal = CATEGORY_ORDER[category];
  const padded = [
    tiebreakers[0] ?? 0,
    tiebreakers[1] ?? 0,
    tiebreakers[2] ?? 0,
    tiebreakers[3] ?? 0,
    tiebreakers[4] ?? 0,
  ];
  return (
    catVal * 759375 + // 15^5
    padded[0] * 50625 + // 15^4
    padded[1] * 3375 + // 15^3
    padded[2] * 225 + // 15^2
    padded[3] * 15 +
    padded[4]
  );
}

function getStraightHigh(sortedDescRanks: number[]): number | null {
  const unique = Array.from(new Set(sortedDescRanks));
  if (unique.length !== 5) return null;
  if (unique[0] - unique[4] === 4) {
    return unique[0];
  }
  // Wheel straight: A-5-4-3-2
  if (
    unique[0] === 14 &&
    unique[1] === 5 &&
    unique[2] === 4 &&
    unique[3] === 3 &&
    unique[4] === 2
  ) {
    return 5;
  }
  return null;
}

export function evaluateFiveCardHand(cards: PlayingCard[]): EvaluatedHand {
  const sorted = [...cards].sort((a, b) => b.rank - a.rank);
  const ranks = sorted.map((c) => c.rank);
  const isFlush = sorted.every((c) => c.suit === sorted[0].suit);
  const straightHigh = getStraightHigh(ranks);

  const countMap = new Map<CardRank, number>();
  for (const r of ranks) {
    countMap.set(r, (countMap.get(r) ?? 0) + 1);
  }
  const groups = Array.from(countMap.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return b[0] - a[0];
  });

  let category: HandCategory = 'high_card';
  let tiebreakers: number[] = ranks;

  if (isFlush && straightHigh !== null) {
    category = straightHigh === 14 ? 'royal_flush' : 'straight_flush';
    tiebreakers = [straightHigh];
  } else if (groups[0][1] === 4) {
    category = 'four_of_a_kind';
    tiebreakers = [groups[0][0], groups[1][0]];
  } else if (groups[0][1] === 3 && groups[1][1] === 2) {
    category = 'full_house';
    tiebreakers = [groups[0][0], groups[1][0]];
  } else if (isFlush) {
    category = 'flush';
    tiebreakers = ranks;
  } else if (straightHigh !== null) {
    category = 'straight';
    tiebreakers = [straightHigh];
  } else if (groups[0][1] === 3) {
    category = 'three_of_a_kind';
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2 && groups[1][1] === 2) {
    category = 'two_pair';
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0]];
  } else if (groups[0][1] === 2) {
    category = 'one_pair';
    tiebreakers = [groups[0][0], groups[1][0], groups[2][0], groups[3][0]];
  }

  return {
    category,
    rankScore: encodeRankScore(category, tiebreakers),
    bestFive: sorted,
    label: CATEGORY_LABELS_RU[category],
  };
}

export function evaluateBestHand(cards: PlayingCard[]): EvaluatedHand {
  if (cards.length <= 5) {
    return evaluateFiveCardHand(cards);
  }

  let best: EvaluatedHand | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCardHand([
              cards[a],
              cards[b],
              cards[c],
              cards[d],
              cards[e],
            ]);
            if (!best || candidate.rankScore > best.rankScore) {
              best = candidate;
            }
          }
        }
      }
    }
  }
  return best!;
}

export function computeSidePots(
  players: Record<string, HoldemPlayerState>,
  seatOrder: string[]
): HoldemPot[] {
  const contributors = seatOrder
    .map((id) => players[id])
    .filter((p): p is HoldemPlayerState => Boolean(p && p.totalCommittedThisHand > 0));

  if (contributors.length === 0) return [];

  const uniqueLevels = Array.from(
    new Set(contributors.map((p) => p.totalCommittedThisHand))
  ).sort((a, b) => a - b);

  const rawPots: HoldemPot[] = [];
  let prevLevel = 0;

  for (const level of uniqueLevels) {
    let sliceAmount = 0;
    for (const p of contributors) {
      if (p.totalCommittedThisHand > prevLevel) {
        sliceAmount += Math.min(p.totalCommittedThisHand, level) - prevLevel;
      }
    }
    const eligiblePlayerIds = contributors
      .filter((p) => !p.hasFolded && p.totalCommittedThisHand >= level)
      .map((p) => p.id);

    if (sliceAmount > 0 && eligiblePlayerIds.length > 0) {
      const last = rawPots[rawPots.length - 1];
      const sameEligible =
        last &&
        last.eligiblePlayerIds.length === eligiblePlayerIds.length &&
        last.eligiblePlayerIds.every((id, idx) => id === eligiblePlayerIds[idx]);

      if (sameEligible) {
        last.amount += sliceAmount;
      } else {
        rawPots.push({
          amount: sliceAmount,
          eligiblePlayerIds,
        });
      }
    }
    prevLevel = level;
  }

  return rawPots;
}

export interface InitializeHoldemParams {
  roomCode: string;
  lobbyPlayers: LobbyPlayer[];
  startingChips: number;
  smallBlind: number;
  bigBlind: number;
  turnTimerSeconds?: 0 | 30 | 60;
}

export function initializeHoldemTable(params: InitializeHoldemParams): HoldemGameState {
  const {
    roomCode,
    lobbyPlayers,
    startingChips,
    smallBlind,
    bigBlind,
    turnTimerSeconds = 0,
  } = params;

  if (lobbyPlayers.length < 2 || lobbyPlayers.length > 8) {
    throw new Error('Техасский Холдем поддерживает от 2 до 8 игроков.');
  }

  const normalizedChips = Math.max(100, Math.floor(startingChips));
  const normalizedSb = Math.max(5, Math.floor(smallBlind));
  const normalizedBb = Math.max(normalizedSb * 2, Math.floor(bigBlind));

  const players: Record<string, HoldemPlayerState> = {};
  const seatOrder: string[] = [];

  lobbyPlayers.forEach((lp, idx) => {
    players[lp.id] = {
      id: lp.id,
      nickname: lp.nickname,
      seatIndex: idx,
      chips: normalizedChips,
      currentBet: 0,
      totalCommittedThisHand: 0,
      holeCards: [],
      holeCardCount: 0,
      hasFolded: false,
      isAllIn: false,
      hasActedThisRound: false,
      isConnected: lp.isConnected,
    };
    seatOrder.push(lp.id);
  });

  const deck = createShuffledDeck();

  return {
    roomCode,
    handNumber: 0,
    phase: 'waiting',
    startingChips: normalizedChips,
    smallBlind: normalizedSb,
    bigBlind: normalizedBb,
    turnTimerSeconds,
    turnDeadlineAt: null,
    dealerSeatIndex: 0,
    smallBlindSeatIndex: seatOrder.length === 2 ? 0 : 1,
    bigBlindSeatIndex: seatOrder.length === 2 ? 1 : 2 % seatOrder.length,
    activePlayerId: null,
    currentHighestBet: 0,
    minRaiseAmount: normalizedBb,
    communityCards: [],
    deck,
    deckCount: deck.length,
    pots: [],
    players,
    seatOrder,
    showdownResults: [],
    log: [
      `Стол Техасского Холдема открыт (${lobbyPlayers.length} мест, стек ${normalizedChips}, блайнды ${normalizedSb}/${normalizedBb}).`,
    ],
  };
}

function appendHoldemLog(state: HoldemGameState, message: string): void {
  state.log.push(message);
  if (state.log.length > 80) {
    state.log = state.log.slice(-80);
  }
}

function findNextSeatMatching(
  state: HoldemGameState,
  fromSeatIndex: number,
  predicate: (p: HoldemPlayerState) => boolean
): number {
  const n = state.seatOrder.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromSeatIndex + step) % n;
    const pid = state.seatOrder[idx];
    const player = state.players[pid];
    if (player && predicate(player)) {
      return idx;
    }
  }
  return -1;
}

function setTurnDeadline(state: HoldemGameState): void {
  if (state.activePlayerId && state.turnTimerSeconds > 0) {
    state.turnDeadlineAt = Date.now() + state.turnTimerSeconds * 1000;
  } else {
    state.turnDeadlineAt = null;
  }
}

function postBlind(
  state: HoldemGameState,
  player: HoldemPlayerState,
  amount: number,
  label: string
): number {
  const paid = Math.min(player.chips, amount);
  player.chips -= paid;
  player.currentBet += paid;
  player.totalCommittedThisHand += paid;
  if (player.chips === 0) {
    player.isAllIn = true;
  }
  player.lastActionLabel = `${label} ${paid}`;
  return paid;
}

function startNewHand(state: HoldemGameState): { ok: boolean; error?: string } {
  const fundedSeats = state.seatOrder.filter(
    (id) => (state.players[id]?.chips ?? 0) > 0
  );
  if (fundedSeats.length < 2) {
    return {
      ok: false,
      error: 'Минимум 2 игрока должны иметь фишки. Используйте Rebuy.',
    };
  }

  state.handNumber += 1;
  state.deck = createShuffledDeck();
  state.deckCount = state.deck.length;
  state.communityCards = [];
  state.showdownResults = [];
  state.pots = [];

  for (const pid of state.seatOrder) {
    const p = state.players[pid];
    p.currentBet = 0;
    p.totalCommittedThisHand = 0;
    p.holeCards = [];
    p.holeCardCount = 0;
    p.hasFolded = p.chips <= 0;
    p.isAllIn = false;
    p.hasActedThisRound = false;
    p.lastActionLabel = p.chips <= 0 ? 'Нет фишек' : undefined;
    p.evaluatedHand = undefined;
  }

  // Rotate dealer button to next funded seat
  if (state.handNumber === 1) {
    state.dealerSeatIndex = findNextSeatMatching(
      state,
      state.seatOrder.length - 1,
      (p) => !p.hasFolded
    );
  } else {
    state.dealerSeatIndex = findNextSeatMatching(
      state,
      state.dealerSeatIndex,
      (p) => !p.hasFolded
    );
  }

  const isHeadsUp = fundedSeats.length === 2;
  const sbSeat = isHeadsUp
    ? state.dealerSeatIndex
    : findNextSeatMatching(state, state.dealerSeatIndex, (p) => !p.hasFolded);
  const bbSeat = findNextSeatMatching(state, sbSeat, (p) => !p.hasFolded);

  state.smallBlindSeatIndex = sbSeat;
  state.bigBlindSeatIndex = bbSeat;

  const sbPlayer = state.players[state.seatOrder[sbSeat]];
  const bbPlayer = state.players[state.seatOrder[bbSeat]];

  const sbPaid = postBlind(state, sbPlayer, state.smallBlind, 'SB');
  const bbPaid = postBlind(state, bbPlayer, state.bigBlind, 'BB');

  state.currentHighestBet = Math.max(sbPaid, bbPaid);
  state.minRaiseAmount = state.bigBlind;
  state.pots = computeSidePots(state.players, state.seatOrder);

  // Deal 2 hole cards to each active player
  for (let round = 0; round < 2; round++) {
    for (const pid of state.seatOrder) {
      const p = state.players[pid];
      if (!p.hasFolded) {
        const card = state.deck.pop();
        if (card) {
          p.holeCards.push(card);
          p.holeCardCount = p.holeCards.length;
        }
      }
    }
  }
  state.deckCount = state.deck.length;
  state.phase = 'preflop';

  const firstPreflopSeat = isHeadsUp
    ? sbSeat
    : findNextSeatMatching(state, bbSeat, (p) => !p.hasFolded && !p.isAllIn);

  if (firstPreflopSeat === -1) {
    // Both blinds went all-in immediately
    dealRemainingStreetsAndShowdown(state);
    return { ok: true };
  }

  state.activePlayerId = state.seatOrder[firstPreflopSeat];
  setTurnDeadline(state);

  appendHoldemLog(
    state,
    `Раздача #${state.handNumber}: Блайнды ${sbPlayer.nickname} (${sbPaid}) / ${bbPlayer.nickname} (${bbPaid}).`
  );
  return { ok: true };
}

function awardUncontestedPot(state: HoldemGameState, winner: HoldemPlayerState): void {
  state.pots = computeSidePots(state.players, state.seatOrder);
  const totalPot = state.pots.reduce((sum, pot) => sum + pot.amount, 0);
  winner.chips += totalPot;
  state.showdownResults = [
    {
      potIndex: 0,
      amount: totalPot,
      winnerIds: [winner.id],
      winningHand: null,
    },
  ];
  state.phase = 'showdown';
  state.activePlayerId = null;
  state.turnDeadlineAt = null;
  appendHoldemLog(
    state,
    `${winner.nickname} забирает банк ${totalPot} (все остальные сбросили карты).`
  );
}

function resolveShowdown(state: HoldemGameState): void {
  state.pots = computeSidePots(state.players, state.seatOrder);
  const results: HoldemShowdownResult[] = [];

  for (const pid of state.seatOrder) {
    const p = state.players[pid];
    if (!p.hasFolded && p.holeCards.length === 2) {
      p.evaluatedHand = evaluateBestHand([...p.holeCards, ...state.communityCards]);
    }
  }

  state.pots.forEach((pot, potIndex) => {
    let bestScore = -1;
    let bestHand: EvaluatedHand | null = null;
    let winners: string[] = [];

    for (const pid of pot.eligiblePlayerIds) {
      const p = state.players[pid];
      if (!p || !p.evaluatedHand) continue;
      if (p.evaluatedHand.rankScore > bestScore) {
        bestScore = p.evaluatedHand.rankScore;
        bestHand = p.evaluatedHand;
        winners = [pid];
      } else if (p.evaluatedHand.rankScore === bestScore) {
        winners.push(pid);
      }
    }

    if (winners.length > 0) {
      const share = Math.floor(pot.amount / winners.length);
      let remainder = pot.amount % winners.length;

      // Distribute odd chip clockwise starting left of the dealer button
      const orderedWinners: string[] = [];
      for (let step = 1; step <= state.seatOrder.length; step++) {
        const idx = (state.dealerSeatIndex + step) % state.seatOrder.length;
        const pid = state.seatOrder[idx];
        if (winners.includes(pid)) {
          orderedWinners.push(pid);
        }
      }

      for (const wid of orderedWinners) {
        const extra = remainder > 0 ? 1 : 0;
        if (remainder > 0) remainder -= 1;
        state.players[wid].chips += share + extra;
      }

      results.push({
        potIndex,
        amount: pot.amount,
        winnerIds: orderedWinners,
        winningHand: bestHand,
      });

      const names = orderedWinners.map((id) => state.players[id].nickname).join(', ');
      appendHoldemLog(
        state,
        `Банк #${potIndex + 1} (${pot.amount}): победил ${names} — ${bestHand?.label ?? ''}.`
      );
    }
  });

  state.showdownResults = results;
  state.phase = 'showdown';
  state.activePlayerId = null;
  state.turnDeadlineAt = null;
}

function dealRemainingStreetsAndShowdown(state: HoldemGameState): void {
  while (state.communityCards.length < 5) {
    const card = state.deck.pop();
    if (!card) break;
    state.communityCards.push(card);
  }
  state.deckCount = state.deck.length;
  resolveShowdown(state);
}

function advanceStreetOrTurn(state: HoldemGameState): void {
  const activeContenders = state.seatOrder
    .map((id) => state.players[id])
    .filter((p) => !p.hasFolded);

  if (activeContenders.length === 1) {
    awardUncontestedPot(state, activeContenders[0]);
    return;
  }

  const playersAbleToBet = activeContenders.filter((p) => !p.isAllIn);
  const roundComplete = activeContenders.every(
    (p) =>
      p.isAllIn ||
      (p.hasActedThisRound && p.currentBet === state.currentHighestBet)
  );

  if (!roundComplete) {
    const currentIdx = state.activePlayerId
      ? state.seatOrder.indexOf(state.activePlayerId)
      : state.dealerSeatIndex;
    const nextSeat = findNextSeatMatching(
      state,
      currentIdx,
      (p) => !p.hasFolded && !p.isAllIn
    );
    state.activePlayerId = nextSeat === -1 ? null : state.seatOrder[nextSeat];
    setTurnDeadline(state);
    return;
  }

  // Street finished
  if (playersAbleToBet.length <= 1) {
    dealRemainingStreetsAndShowdown(state);
    return;
  }

  for (const pid of state.seatOrder) {
    const p = state.players[pid];
    p.currentBet = 0;
    p.hasActedThisRound = false;
    if (!p.hasFolded && !p.isAllIn) {
      p.lastActionLabel = undefined;
    }
  }
  state.currentHighestBet = 0;
  state.minRaiseAmount = state.bigBlind;

  if (state.phase === 'preflop') {
    state.phase = 'flop';
    for (let i = 0; i < 3; i++) {
      const c = state.deck.pop();
      if (c) state.communityCards.push(c);
    }
    appendHoldemLog(state, 'Открыт Флоп.');
  } else if (state.phase === 'flop') {
    state.phase = 'turn';
    const c = state.deck.pop();
    if (c) state.communityCards.push(c);
    appendHoldemLog(state, 'Открыт Терн.');
  } else if (state.phase === 'turn') {
    state.phase = 'river';
    const c = state.deck.pop();
    if (c) state.communityCards.push(c);
    appendHoldemLog(state, 'Открыт Ривер.');
  } else if (state.phase === 'river') {
    resolveShowdown(state);
    return;
  }

  state.deckCount = state.deck.length;

  const firstPostflopSeat = findNextSeatMatching(
    state,
    state.dealerSeatIndex,
    (p) => !p.hasFolded && !p.isAllIn
  );
  if (firstPostflopSeat === -1) {
    dealRemainingStreetsAndShowdown(state);
    return;
  }
  state.activePlayerId = state.seatOrder[firstPostflopSeat];
  setTurnDeadline(state);
}

export function processHoldemAction(
  state: HoldemGameState,
  playerId: string,
  action: HoldemActionPayload,
  isHost: boolean
): { ok: boolean; error?: string } {
  const player = state.players[playerId];
  if (!player) {
    return { ok: false, error: 'Вы не сидите за покерным столом.' };
  }

  if (action.type === 'UPDATE_SETTINGS') {
    if (!isHost) {
      return { ok: false, error: 'Только хост может менять настройки стола.' };
    }
    if (state.phase !== 'waiting' && state.phase !== 'showdown') {
      return {
        ok: false,
        error: 'Настройки стола можно менять только между раздачами.',
      };
    }
    if (action.startingChips !== undefined) {
      state.startingChips = Math.max(100, Math.floor(action.startingChips));
    }
    if (action.smallBlind !== undefined) {
      state.smallBlind = Math.max(5, Math.floor(action.smallBlind));
    }
    if (action.bigBlind !== undefined) {
      state.bigBlind = Math.max(state.smallBlind * 2, Math.floor(action.bigBlind));
    }
    if (action.turnTimerSeconds !== undefined) {
      state.turnTimerSeconds = action.turnTimerSeconds;
    }
    appendHoldemLog(
      state,
      `Настройки стола обновлены: блайнды ${state.smallBlind}/${state.bigBlind}, таймер ${state.turnTimerSeconds === 0 ? 'выкл' : `${state.turnTimerSeconds}с`}.`
    );
    return { ok: true };
  }

  if (action.type === 'REBUY') {
    if (state.phase !== 'waiting' && state.phase !== 'showdown') {
      return { ok: false, error: 'Докупка доступна только между раздачами.' };
    }
    const rebuyAmount = Math.max(100, Math.floor(action.amount || state.startingChips));
    player.chips += rebuyAmount;
    player.hasFolded = false;
    player.lastActionLabel = `Rebuy +${rebuyAmount}`;
    appendHoldemLog(
      state,
      `${player.nickname} докупил +${rebuyAmount} фишек (стек: ${player.chips}).`
    );
    return { ok: true };
  }

  if (action.type === 'START_HAND') {
    if (state.phase !== 'waiting' && state.phase !== 'showdown') {
      return { ok: false, error: 'Текущая раздача еще не завершена.' };
    }
    return startNewHand(state);
  }

  // Betting actions
  if (
    state.phase !== 'preflop' &&
    state.phase !== 'flop' &&
    state.phase !== 'turn' &&
    state.phase !== 'river'
  ) {
    return { ok: false, error: 'Сейчас нет активного круга торгов.' };
  }
  if (state.activePlayerId !== playerId) {
    return { ok: false, error: 'Сейчас не ваш ход.' };
  }
  if (player.hasFolded || player.isAllIn) {
    return { ok: false, error: 'Вы не можете совершать ставки в этой раздаче.' };
  }

  const toCall = Math.max(0, state.currentHighestBet - player.currentBet);

  switch (action.type) {
    case 'FOLD': {
      player.hasFolded = true;
      player.hasActedThisRound = true;
      player.lastActionLabel = 'Fold';
      appendHoldemLog(state, `${player.nickname}: Fold.`);
      advanceStreetOrTurn(state);
      return { ok: true };
    }

    case 'CHECK': {
      if (toCall > 0) {
        return {
          ok: false,
          error: `Нельзя сделать Check — нужно уравнять ${toCall} фишек.`,
        };
      }
      player.hasActedThisRound = true;
      player.lastActionLabel = 'Check';
      appendHoldemLog(state, `${player.nickname}: Check.`);
      advanceStreetOrTurn(state);
      return { ok: true };
    }

    case 'CALL': {
      if (toCall === 0) {
        player.hasActedThisRound = true;
        player.lastActionLabel = 'Check';
        appendHoldemLog(state, `${player.nickname}: Check.`);
        advanceStreetOrTurn(state);
        return { ok: true };
      }
      const paid = Math.min(player.chips, toCall);
      player.chips -= paid;
      player.currentBet += paid;
      player.totalCommittedThisHand += paid;
      player.hasActedThisRound = true;
      if (player.chips === 0) {
        player.isAllIn = true;
        player.lastActionLabel = `All-In ${player.currentBet}`;
      } else {
        player.lastActionLabel = `Call ${paid}`;
      }
      state.pots = computeSidePots(state.players, state.seatOrder);
      appendHoldemLog(state, `${player.nickname}: ${player.lastActionLabel}.`);
      advanceStreetOrTurn(state);
      return { ok: true };
    }

    case 'BET':
    case 'RAISE': {
      const targetTotalBet = Math.floor(
        action.type === 'BET' ? action.amount : action.totalBet
      );
      const addedChips = targetTotalBet - player.currentBet;
      if (addedChips <= 0 || addedChips > player.chips) {
        return { ok: false, error: 'Некорректная сумма ставки.' };
      }

      const isGoingAllIn = addedChips === player.chips;
      const minLegalTotal = state.currentHighestBet + state.minRaiseAmount;

      if (!isGoingAllIn && targetTotalBet < minLegalTotal) {
        return {
          ok: false,
          error: `Минимальная ставка/рейз до ${minLegalTotal} фишек.`,
        };
      }

      const raiseDelta = targetTotalBet - state.currentHighestBet;
      if (raiseDelta >= state.minRaiseAmount) {
        state.minRaiseAmount = raiseDelta;
        // Re-open action for other active players
        for (const pid of state.seatOrder) {
          if (pid !== player.id) {
            state.players[pid].hasActedThisRound = false;
          }
        }
      }

      player.chips -= addedChips;
      player.currentBet = targetTotalBet;
      player.totalCommittedThisHand += addedChips;
      player.hasActedThisRound = true;
      if (targetTotalBet > state.currentHighestBet) {
        state.currentHighestBet = targetTotalBet;
      }
      if (player.chips === 0) {
        player.isAllIn = true;
        player.lastActionLabel = `All-In ${targetTotalBet}`;
      } else {
        player.lastActionLabel =
          toCall === 0 ? `Bet ${targetTotalBet}` : `Raise → ${targetTotalBet}`;
      }

      state.pots = computeSidePots(state.players, state.seatOrder);
      appendHoldemLog(state, `${player.nickname}: ${player.lastActionLabel}.`);
      advanceStreetOrTurn(state);
      return { ok: true };
    }

    case 'ALL_IN': {
      const added = player.chips;
      const newTotalBet = player.currentBet + added;
      const raiseDelta = newTotalBet - state.currentHighestBet;
      if (raiseDelta >= state.minRaiseAmount) {
        state.minRaiseAmount = raiseDelta;
        for (const pid of state.seatOrder) {
          if (pid !== player.id) {
            state.players[pid].hasActedThisRound = false;
          }
        }
      }
      player.chips = 0;
      player.currentBet = newTotalBet;
      player.totalCommittedThisHand += added;
      player.isAllIn = true;
      player.hasActedThisRound = true;
      if (newTotalBet > state.currentHighestBet) {
        state.currentHighestBet = newTotalBet;
      }
      player.lastActionLabel = `All-In ${newTotalBet}`;
      state.pots = computeSidePots(state.players, state.seatOrder);
      appendHoldemLog(state, `${player.nickname}: All-In (${newTotalBet}).`);
      advanceStreetOrTurn(state);
      return { ok: true };
    }

    default:
      return { ok: false, error: 'Неизвестное покерное действие.' };
  }
}

export function handleHoldemTimeout(state: HoldemGameState): boolean {
  if (!state.activePlayerId || !state.turnDeadlineAt) return false;
  if (Date.now() < state.turnDeadlineAt) return false;

  const activePlayer = state.players[state.activePlayerId];
  if (!activePlayer) return false;

  const canCheck = activePlayer.currentBet >= state.currentHighestBet;
  const res = processHoldemAction(
    state,
    activePlayer.id,
    canCheck ? { type: 'CHECK' } : { type: 'FOLD' },
    false
  );
  if (res.ok) {
    appendHoldemLog(
      state,
      `⏱ Время вышло: авто-${canCheck ? 'Check' : 'Fold'} для ${activePlayer.nickname}.`
    );
  }
  return res.ok;
}

export function sanitizeHoldemStateForPlayer(
  state: HoldemGameState,
  viewerPlayerId: string
): HoldemGameState {
  const sanitizedPlayers: Record<string, HoldemPlayerState> = {};
  const revealShowdown = state.phase === 'showdown';

  for (const [pid, player] of Object.entries(state.players)) {
    const canSeeCards =
      pid === viewerPlayerId ||
      (revealShowdown && !player.hasFolded && state.showdownResults[0]?.winningHand !== null);

    sanitizedPlayers[pid] = {
      ...player,
      holeCards: canSeeCards ? player.holeCards : [],
      holeCardCount: player.holeCards.length,
    };
  }

  return {
    ...state,
    deck: [],
    deckCount: state.deck.length,
    players: sanitizedPlayers,
  };
}
