import crypto from 'crypto';
import {
  DEFAULT_ACTION_POINTS,
  DEFAULT_MUTATION_RAD_THRESHOLD,
  DEFAULT_SHOP_SIZE,
  MAX_BASE_HP,
  PERK_TEMPLATES,
  SPECIAL_LETTERS,
  VATS_DIE_FACES,
} from '../shared/constants';
import {
  getEdgeIndexBetween,
  getHexNeighbors,
  hexCoordKey,
  hexDistance,
} from '../shared/hexUtils';
import type {
  ActivationCard,
  AgendaCard,
  CharacterDefinition,
  CombatState,
  CoopProgressShield,
  EnemyInstance,
  EnemyToken,
  FactionTrackState,
  FalloutActionPayload,
  GameLogEntry,
  GameState,
  HexCoord,
  HexTile,
  LobbyPlayer,
  LootCard,
  LootInstance,
  MutationState,
  PerkCard,
  PlayerInventory,
  PlayerState,
  QuestCard,
  QuestOutcome,
  ScenarioDefinition,
  SpecialStat,
  TileDefinition,
  TileTier,
  VatsDieRoll,
} from '../shared/types';
import type { GameDataCatalog } from './dataLoader';

export function coordKey(coord: HexCoord): string {
  return `${coord.q},${coord.r}`;
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function createLogEntry(
  turn: number,
  category: GameLogEntry['category'],
  message: string,
  playerId?: string
): GameLogEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    turn,
    playerId,
    category,
    message,
  };
}

function instantiateEnemy(token: EnemyToken): EnemyInstance {
  return {
    instanceId: crypto.randomUUID(),
    enemyId: token.id,
    name: token.name,
    level: token.level,
    category: token.category,
    vulnerableZones: [...token.vulnerableZones],
    hitsToDefeat: token.hitsToDefeat,
    currentDamageTaken: 0,
    damage: token.damage,
    traits: [...token.traits],
    xpReward: token.xpReward,
    capsReward: token.capsReward,
    lootRewardCount: token.lootRewardCount,
    isTapped: false,
  };
}

function instantiateLoot(card: LootCard): LootInstance {
  return {
    instanceId: crypto.randomUUID(),
    cardId: card.id,
    card,
    attachedMods: [],
    isExhausted: false,
  };
}

function calculateInventoryWeight(inv: PlayerInventory): number {
  let weight = 0;
  if (inv.equippedWeapon) weight += inv.equippedWeapon.card.weight;
  if (inv.equippedArmor && !inv.equippedArmor.card.isPowerArmor) {
    weight += inv.equippedArmor.card.weight;
  }
  if (inv.equippedApparel) weight += inv.equippedApparel.card.weight;
  for (const item of inv.backpack) {
    weight += item.card.weight;
  }
  return weight;
}

function buildStartingInventory(
  char: CharacterDefinition,
  lootById: Record<string, LootCard>
): PlayerInventory {
  const inv: PlayerInventory = {
    equippedWeapon: null,
    equippedArmor: null,
    equippedApparel: null,
    companions: [],
    backpack: [],
    carryLimit: char.carryLimit,
    currentWeight: 0,
  };

  for (const lootId of char.startingLootIds) {
    const card = lootById[lootId];
    if (!card) continue;
    const instance = instantiateLoot(card);
    if (card.slot === 'weapon' && !inv.equippedWeapon) {
      inv.equippedWeapon = instance;
    } else if (card.slot === 'armor' && !inv.equippedArmor) {
      inv.equippedArmor = instance;
    } else if (card.slot === 'apparel' && !inv.equippedApparel) {
      inv.equippedApparel = instance;
    } else if (card.slot === 'companion') {
      inv.companions.push(instance);
    } else {
      inv.backpack.push(instance);
    }
  }

  inv.currentWeight = calculateInventoryWeight(inv);
  return inv;
}

function buildDefaultActivationDeck(hostileFactionName: string): ActivationCard[] {
  const templates: ActivationCard[] = [
    {
      id: 'act_01',
      title: 'Патрули пустоши',
      activateCategories: ['creature', 'ghoul'],
      hostileFactionAdvance: 1,
      eventText: `${hostileFactionName} продвигается на +1. Существа и гули активируются.`,
    },
    {
      id: 'act_02',
      title: 'Разведка врага',
      activateCategories: ['human', 'synth'],
      hostileFactionAdvance: 1,
      eventText: `${hostileFactionName} усиливает влияние (+1). Люди и синты вступают в бой.`,
    },
    {
      id: 'act_03',
      title: 'Марш мутантов',
      activateCategories: ['super_mutant', 'robot'],
      hostileFactionAdvance: 1,
      eventText: `${hostileFactionName} продвигается на +1. Супермутанты и роботы атакуют.`,
    },
    {
      id: 'act_04',
      title: 'Усиление нажима',
      activateCategories: ['creature', 'super_mutant', 'human'],
      hostileFactionAdvance: 2,
      eventText: `Опасная фаза! ${hostileFactionName} продвигается на +2.`,
    },
    {
      id: 'act_05',
      title: 'Тихая передышка',
      activateCategories: ['robot'],
      hostileFactionAdvance: 0,
      eventText: 'Сигналы помех сдержали наступление враждебной фракции.',
    },
  ];
  return shuffleArray(templates);
}

function buildDefaultMutations(): MutationState[] {
  return shuffleArray([
    {
      id: 'mut_adrenal',
      title: 'Адреналиновая реакция',
      isRevealed: false,
      triggerRadThreshold: DEFAULT_MUTATION_RAD_THRESHOLD,
      positiveEffect: '+1 попадание в бою, когда HP <= 6.',
      negativeEffect: '-1 к максимальному весу инвентаря.',
      effectCode: 'adrenal_reaction',
    },
    {
      id: 'mut_rad_skin',
      title: 'Лучевая кожа',
      isRevealed: false,
      triggerRadThreshold: DEFAULT_MUTATION_RAD_THRESHOLD,
      positiveEffect: 'Иммунитет к радиации при входе на радиоактивные гексы.',
      negativeEffect: 'Сложность проверок Харизмы (C) увеличена на +1.',
      effectCode: 'rad_skin',
    },
    {
      id: 'mut_eagle_eyes',
      title: 'Орлиный глаз',
      isRevealed: false,
      triggerRadThreshold: DEFAULT_MUTATION_RAD_THRESHOLD,
      positiveEffect: '+1 переброс V.A.T.S. при дистанционной атаке.',
      negativeEffect: 'При получении урона получаете +1 дополнительный урон.',
      effectCode: 'eagle_eyes',
    },
    {
      id: 'mut_marsupial',
      title: 'Сумчатый прыжок',
      isRevealed: false,
      triggerRadThreshold: DEFAULT_MUTATION_RAD_THRESHOLD,
      positiveEffect: '+1 очко передвижения за действие Движения.',
      negativeEffect: '-1 к перебросам Интеллекта (I).',
      effectCode: 'marsupial',
    },
  ]);
}

function buildScenarioAgendas(scenario: ScenarioDefinition): AgendaCard[] {
  const [facA, facB] = scenario.factions;
  return shuffleArray([
    {
      id: `agenda_${facA.id}_supremacy`,
      title: `Покровитель: ${facA.name}`,
      factionId: facA.id,
      conditionDescription: `Получите влияние за продвижение фракции ${facA.name}.`,
      influencePoints: 2,
      isScored: false,
    },
    {
      id: `agenda_${facB.id}_supremacy`,
      title: `Агент: ${facB.name}`,
      factionId: facB.id,
      conditionDescription: `Получите влияние за продвижение фракции ${facB.name}.`,
      influencePoints: 2,
      isScored: false,
    },
    {
      id: 'agenda_wasteland_explorer',
      title: 'Картограф Пустоши',
      factionId: facA.id,
      conditionDescription: 'Исследуйте новые сектора и соберите 3 буквы S.P.E.C.I.A.L.',
      influencePoints: 1,
      isScored: false,
    },
    {
      id: 'agenda_hoarder',
      title: 'Торговец крышками',
      factionId: facB.id,
      conditionDescription: 'Накопите 10 крышек или 3 карты экипировки.',
      influencePoints: 1,
      isScored: false,
    },
    {
      id: 'agenda_hunter',
      title: 'Охотник за головами',
      factionId: facA.id,
      conditionDescription: 'Победите врага 2+ уровня в бою V.A.T.S.',
      influencePoints: 2,
      isScored: false,
    },
  ]);
}

export interface InitializeFalloutParams {
  roomCode: string;
  scenario: ScenarioDefinition;
  isCooperative: boolean;
  loyalFactionId?: string;
  lobbyPlayers: LobbyPlayer[];
  catalog: GameDataCatalog;
}

export function initializeFalloutGame(params: InitializeFalloutParams): GameState {
  const { roomCode, scenario, isCooperative, loyalFactionId, lobbyPlayers, catalog } = params;

  if (lobbyPlayers.length < 1 || lobbyPlayers.length > 4) {
    throw new Error('Fallout: Настольная игра поддерживает от 1 до 4 игроков.');
  }
  if (isCooperative && !scenario.supportsCoop) {
    throw new Error(`Сценарий "${scenario.name}" не поддерживает кооперативный режим.`);
  }
  if (!isCooperative && !scenario.supportsCompetitive) {
    throw new Error(`Сценарий "${scenario.name}" поддерживает только кооперативный режим Atomic Bonds.`);
  }

  // 1. Tile pools grouped by tier (excluding fixed tiles explicitly pinned in scenario.mapLayout)
  const pinnedTileIds = new Set(
    scenario.mapLayout
      .map((placement) => placement.tileId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
  );

  const tilePools: Record<TileTier, string[]> = {
    crossroads: [],
    green: [],
    red: [],
    vault: [],
  };

  for (const tile of catalog.tiles) {
    if (!pinnedTileIds.has(tile.id)) {
      tilePools[tile.tier].push(tile.id);
    }
  }
  tilePools.crossroads = shuffleArray(tilePools.crossroads);
  tilePools.green = shuffleArray(tilePools.green);
  tilePools.red = shuffleArray(tilePools.red);
  tilePools.vault = shuffleArray(tilePools.vault);

  const fallbackTile: TileDefinition =
    catalog.tiles[0] ?? {
      id: 'fallback_tile',
      name: 'Пустошь',
      tier: 'green',
      terrain: 'normal',
      radiationAmount: 0,
      moveCost: 1,
      pointOfInterest: null,
      connectedEdges: [true, true, true, true, true, true],
    };

  const pickTileForPlacement = (tier: TileTier, explicitId: string | null): TileDefinition => {
    if (explicitId && catalog.tilesById[explicitId]) {
      return catalog.tilesById[explicitId];
    }
    const pooledId = tilePools[tier].pop();
    if (pooledId && catalog.tilesById[pooledId]) {
      return catalog.tilesById[pooledId];
    }
    const anyOfTier = catalog.tiles.find((t) => t.tier === tier);
    return anyOfTier ?? fallbackTile;
  };

  // 2. Build board hex tiles
  const board: Record<string, HexTile> = {};
  for (const placement of scenario.mapLayout) {
    const def = pickTileForPlacement(placement.tier, placement.tileId);
    const key = coordKey({ q: placement.q, r: placement.r });
    board[key] = {
      id: def.id,
      name: def.name,
      q: placement.q,
      r: placement.r,
      tier: placement.tier,
      terrain: def.terrain,
      radiationAmount: def.radiationAmount,
      moveCost: def.moveCost,
      isRevealed: placement.isRevealed,
      rotation: placement.rotation,
      pointOfInterest: def.pointOfInterest ? { ...def.pointOfInterest } : null,
      enemies: [],
      tokens: [],
      connectedEdges: [...def.connectedEdges],
    };
  }

  // 3. Place initial scenario enemies
  for (const enemyPlacement of scenario.initialEnemies) {
    const enemyToken = catalog.enemiesById[enemyPlacement.enemyId];
    const key = coordKey({ q: enemyPlacement.q, r: enemyPlacement.r });
    if (enemyToken && board[key]) {
      board[key].enemies.push(instantiateEnemy(enemyToken));
    }
  }

  // 4. Shuffle loot deck and deal 4 face-up shop cards
  const allLootIds = shuffleArray(catalog.loot.map((l) => l.id));
  const shopLootIds: string[] = [];
  const lootDeckIds = [...allLootIds];
  while (shopLootIds.length < DEFAULT_SHOP_SIZE && lootDeckIds.length > 0) {
    const nextLoot = lootDeckIds.pop();
    if (nextLoot) shopLootIds.push(nextLoot);
  }

  // 5. Stage initial quests & shuffle encounter decks
  const activeQuestIds = scenario.initialQuestIds.filter((id) => Boolean(catalog.questsById[id]));
  const activeQuestSet = new Set(activeQuestIds);

  // Place quest markers for location-triggered active quests
  for (const questId of activeQuestIds) {
    const quest = catalog.questsById[questId];
    if (quest?.triggerCondition?.type === 'location' && quest.triggerCondition.targetId) {
      for (const tile of Object.values(board)) {
        if (tile.id === quest.triggerCondition.targetId) {
          tile.tokens.push({
            instanceId: crypto.randomUUID(),
            type: 'quest_marker',
            label: quest.title,
            refId: quest.id,
          });
        }
      }
    }
  }

  const remainingQuests = catalog.quests.filter((q) => !activeQuestSet.has(q.id));
  const encounterWastelandDeckIds = shuffleArray(
    remainingQuests
      .filter((q) => q.deck === 'location' || q.deck === 'side')
      .map((q) => q.id)
  );
  const encounterSettlementDeckIds = shuffleArray(
    remainingQuests
      .filter((q) => q.deck === 'faction' || q.deck === 'side')
      .map((q) => q.id)
  );

  // 6. Setup Factions & Atomic Bonds Cooperative Shield
  const [facAConfig, facBConfig] = scenario.factions;
  const resolvedLoyalId =
    isCooperative && loyalFactionId === facBConfig.id ? facBConfig.id : facAConfig.id;

  const factionA: FactionTrackState = {
    id: facAConfig.id,
    name: facAConfig.name,
    symbol: facAConfig.symbol,
    influencePosition: facAConfig.startPosition,
    maxPosition: facAConfig.maxPosition,
    isLoyal: isCooperative ? resolvedLoyalId === facAConfig.id : false,
  };

  const factionB: FactionTrackState = {
    id: facBConfig.id,
    name: facBConfig.name,
    symbol: facBConfig.symbol,
    influencePosition: facBConfig.startPosition,
    maxPosition: facBConfig.maxPosition,
    isLoyal: isCooperative ? resolvedLoyalId === facBConfig.id : false,
  };

  const hostileFaction = factionA.isLoyal ? factionB : factionA;
  const coopShield: CoopProgressShield | null = isCooperative
    ? {
        loyalFactionId: resolvedLoyalId,
        hostileFactionId: hostileFaction.id,
        progressCurrent: 0,
        progressTarget: scenario.coopShieldTarget,
        hostilePowerPosition: hostileFaction.influencePosition,
        hostilePowerLoseThreshold: scenario.hostilePowerMax,
        activeGoalCardIds: [...activeQuestIds],
        completedGoalCardIds: [],
        campTokensOnMap: [],
        activationDeck: buildDefaultActivationDeck(hostileFaction.name),
        activationDiscard: [],
      }
    : null;

  // 7. Setup Players (characters, HP = 16 - radiation, starting gear, secret agendas or mutations)
  const agendaPool = isCooperative ? [] : buildScenarioAgendas(scenario);
  const mutationPool = isCooperative ? buildDefaultMutations() : [];
  const usedCharacterIds = new Set<string>();
  const players: Record<string, PlayerState> = {};
  const turnOrder: string[] = [];

  for (const lp of lobbyPlayers) {
    let charDef: CharacterDefinition | undefined = lp.selectedCharacterId
      ? catalog.charactersById[lp.selectedCharacterId]
      : undefined;

    if (!charDef || usedCharacterIds.has(charDef.id)) {
      charDef = catalog.characters.find((c) => !usedCharacterIds.has(c.id)) ?? catalog.characters[0];
    }
    if (!charDef) {
      throw new Error('В characters.json не найдено ни одного персонажа.');
    }
    usedCharacterIds.add(charDef.id);

    const radiation = Math.max(0, Math.min(MAX_BASE_HP, charDef.startingRadiation));
    const maxHp = MAX_BASE_HP - radiation;
    const hp = Math.max(1, Math.min(maxHp, charDef.startingHp));

    const playerAgendas: AgendaCard[] = [];
    if (!isCooperative && agendaPool.length > 0) {
      const card = agendaPool.pop();
      if (card) playerAgendas.push(card);
    }

    const playerMutation: MutationState | null = isCooperative
      ? mutationPool.pop() ?? {
          id: `mut_fallback_${lp.id}`,
          title: 'Нестабильный ген',
          isRevealed: false,
          triggerRadThreshold: DEFAULT_MUTATION_RAD_THRESHOLD,
          positiveEffect: '+1 к перебросу в бою.',
          negativeEffect: '-1 к порогу веса.',
          effectCode: 'unstable_gene',
        }
      : null;

    players[lp.id] = {
      id: lp.id,
      nickname: lp.nickname,
      characterId: charDef.id,
      characterName: charDef.name,
      avatarIcon: charDef.avatarIcon,
      isConnected: lp.isConnected,
      position: { ...scenario.startingTileCoord },
      hp,
      radiation,
      maxHp,
      caps: charDef.startingCaps,
      xp: 0,
      special: [...charDef.startingSpecial],
      perks: [],
      inventory: buildStartingInventory(charDef, catalog.lootById),
      agendas: playerAgendas,
      hiddenAgendaCount: playerAgendas.length,
      personalQuests: [],
      hiddenPersonalQuestCount: 0,
      mutation: playerMutation,
      influencePoints: 0,
      bonusMovesRemaining: 0,
      temporaryCombatSpecial: [],
      temporaryBonusHits: 0,
      usedTraitThisTurn: false,
      trait: { ...charDef.trait },
    };
    turnOrder.push(lp.id);
  }

  const shuffledTurnOrder = shuffleArray(turnOrder);
  const firstPlayerId = shuffledTurnOrder[0] ?? null;

  return {
    roomCode,
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    isCooperative,
    turnNumber: 1,
    phase: 'player_actions',
    activePlayerId: firstPlayerId,
    turnOrder: shuffledTurnOrder,
    actionPointsRemaining: DEFAULT_ACTION_POINTS,
    factions: {
      factionA,
      factionB,
    },
    coopShield,
    board,
    players,
    decks: {
      activeQuestIds,
      questArchiveIds: [],
      questDiscardIds: [],
      shopLootIds,
      lootDeckIds,
      lootDiscardIds: [],
      encounterWastelandDeckIds,
      encounterSettlementDeckIds,
      workshopDeckIds: [],
      perkDeckIds: shuffleArray(PERK_TEMPLATES.map((p) => p.id)),
      agendaDeckIds: agendaPool.map((a) => a.id),
      tilePools,
    },
    activeCombat: null,
    activeEncounter: null,
    lastFactionPhaseSummary: null,
    winner: null,
    log: [
      createLogEntry(
        1,
        'system',
        `Партия запущена: "${scenario.name}" (${isCooperative ? 'Кооператив Atomic Bonds' : 'Классический режим'}).`
      ),
      createLogEntry(
        1,
        'action',
        `Первый ход: ${firstPlayerId ? players[firstPlayerId].nickname : '—'} (2 ОД).`,
        firstPlayerId ?? undefined
      ),
    ],
  };
}

/**
 * Strips all private/hidden information so a player cannot inspect
 * other players' agendas, unrevealed mutations, personal quests,
 * face-down map tiles, or deck ordering via DevTools.
 */
export function sanitizeFalloutStateForPlayer(
  state: GameState,
  viewerPlayerId: string
): GameState {
  const sanitizedBoard: Record<string, HexTile> = {};
  for (const [key, tile] of Object.entries(state.board)) {
    if (tile.isRevealed) {
      sanitizedBoard[key] = tile;
    } else {
      sanitizedBoard[key] = {
        id: 'facedown_tile',
        name: 'Неизведанный сектор',
        q: tile.q,
        r: tile.r,
        tier: tile.tier,
        terrain: 'normal',
        radiationAmount: 0,
        moveCost: 1,
        isRevealed: false,
        rotation: tile.rotation,
        pointOfInterest: null,
        enemies: tile.enemies,
        tokens: [],
        connectedEdges: [true, true, true, true, true, true],
      };
    }
  }

  const sanitizedPlayers: Record<string, PlayerState> = {};
  for (const [pid, player] of Object.entries(state.players)) {
    if (pid === viewerPlayerId) {
      sanitizedPlayers[pid] = player;
      continue;
    }

    sanitizedPlayers[pid] = {
      ...player,
      agendas: player.agendas.map((a) =>
        a.isScored
          ? a
          : {
              id: 'hidden_agenda',
              title: 'Секретный замысел',
              factionId: 'hidden',
              conditionDescription: 'Скрыто от других игроков',
              influencePoints: 0,
              isScored: false,
            }
      ),
      personalQuests: [],
      hiddenPersonalQuestCount: player.personalQuests.length,
      mutation:
        player.mutation && !player.mutation.isRevealed
          ? {
              id: 'hidden_mutation',
              title: 'Скрытая мутация',
              isRevealed: false,
              triggerRadThreshold: player.mutation.triggerRadThreshold,
              positiveEffect: '???',
              negativeEffect: '???',
              effectCode: 'hidden',
            }
          : player.mutation,
    };
  }

  const maskIds = (ids: string[]): string[] => ids.map((_, idx) => `hidden_${idx}`);

  const sanitizedEncounter =
    state.activeEncounter && state.activeEncounter.step !== 'resolved'
      ? {
          ...state.activeEncounter,
          questCard: {
            ...state.activeEncounter.questCard,
            choices: state.activeEncounter.questCard.choices.map((c) => ({
              ...c,
              onSuccess: {
                narrativeText: 'Скрыто до выбора',
                addQuestIds: [],
                archiveQuestIds: [],
                rewards: {},
              },
              onFailure: c.onFailure
                ? {
                    narrativeText: 'Скрыто до выбора',
                    addQuestIds: [],
                    archiveQuestIds: [],
                    rewards: {},
                  }
                : undefined,
            })),
          },
        }
      : state.activeEncounter;

  return {
    ...state,
    board: sanitizedBoard,
    players: sanitizedPlayers,
    activeEncounter: sanitizedEncounter,
    coopShield: state.coopShield
      ? {
          ...state.coopShield,
          activationDeck: state.coopShield.activationDeck.map((_, idx) => ({
            id: `hidden_act_${idx}`,
            title: 'Скрытая карта активации',
            activateCategories: [],
            hostileFactionAdvance: 0,
            eventText: 'Скрыто в колоде',
          })),
        }
      : null,
    decks: {
      ...state.decks,
      questDiscardIds: maskIds(state.decks.questDiscardIds),
      lootDeckIds: maskIds(state.decks.lootDeckIds),
      lootDiscardIds: maskIds(state.decks.lootDiscardIds),
      encounterWastelandDeckIds: maskIds(state.decks.encounterWastelandDeckIds),
      encounterSettlementDeckIds: maskIds(state.decks.encounterSettlementDeckIds),
      workshopDeckIds: maskIds(state.decks.workshopDeckIds),
      perkDeckIds: maskIds(state.decks.perkDeckIds),
      agendaDeckIds: maskIds(state.decks.agendaDeckIds),
      tilePools: {
        crossroads: maskIds(state.decks.tilePools.crossroads),
        green: maskIds(state.decks.tilePools.green),
        red: maskIds(state.decks.tilePools.red),
        vault: maskIds(state.decks.tilePools.vault),
      },
    },
  };
}

// ============================================================================
// STAGE 3: SERVER-SIDE ACTION VALIDATION, MOVEMENT, EXPLORATION & TURN ENGINE
// ============================================================================

function appendLog(
  state: GameState,
  category: GameLogEntry['category'],
  message: string,
  playerId?: string
): void {
  state.log.push(createLogEntry(state.turnNumber, category, message, playerId));
  if (state.log.length > 150) {
    state.log = state.log.slice(-150);
  }
}

function getMoveActionPoints(player: PlayerState): number {
  let points = 2;
  if (player.trait.effectCode === 'wastelander_extra_move') {
    points += 1;
  }
  if (
    player.mutation?.isRevealed &&
    player.mutation.effectCode === 'marsupial'
  ) {
    points += 1;
  }
  if (player.perks.some((p) => p.effectCode === 'move_plus_1')) {
    points += 1;
  }
  return points;
}

export function getXpStarThreshold(specialCount: number): number {
  return Math.max(3, specialCount + 1);
}

function drawPerkForPlayer(state: GameState, player: PlayerState): PerkCard {
  const ownedIds = new Set(player.perks.map((p) => p.id));
  let chosenId = state.decks.perkDeckIds.find((id) => !ownedIds.has(id));
  if (!chosenId) {
    const unusedTemplate = PERK_TEMPLATES.find((p) => !ownedIds.has(p.id));
    chosenId = unusedTemplate?.id ?? PERK_TEMPLATES[crypto.randomInt(0, PERK_TEMPLATES.length)].id;
  }
  state.decks.perkDeckIds = state.decks.perkDeckIds.filter((id) => id !== chosenId);

  const template =
    PERK_TEMPLATES.find((p) => p.id === chosenId) ?? PERK_TEMPLATES[0];

  const perk: PerkCard = {
    id: template.id,
    name: template.name,
    description: template.description,
    triggerType: template.triggerType,
    effectCode: template.effectCode,
    isUsedThisTurn: false,
  };

  player.perks.push(perk);
  if (perk.effectCode === 'carry_limit_plus_2') {
    player.inventory.carryLimit += 2;
  }
  return perk;
}

function grantXpAndLevelUp(
  state: GameState,
  player: PlayerState,
  xpGain: number
): void {
  if (xpGain <= 0) return;
  player.xp += xpGain;

  while (player.xp >= getXpStarThreshold(player.special.length)) {
    const threshold = getXpStarThreshold(player.special.length);
    player.xp -= threshold;

    const drawnStat =
      SPECIAL_LETTERS[crypto.randomInt(0, SPECIAL_LETTERS.length)];

    if (!player.special.includes(drawnStat) && player.special.length < 7) {
      player.special.push(drawnStat);
      appendLog(
        state,
        'action',
        `★ УРОВЕНЬ ПОВЫШЕН! ${player.nickname} вытянул новую букву S.P.E.C.I.A.L.: ${drawnStat}!`,
        player.id
      );
    } else {
      const perk = drawPerkForPlayer(state, player);
      appendLog(
        state,
        'action',
        `★ ЗВЕЗДА XP! Буква ${drawnStat} уже есть у ${player.nickname} → получен перк "${perk.name}" (${perk.description}).`,
        player.id
      );
    }
  }
}

function drawLootCardId(state: GameState): string | undefined {
  if (state.decks.lootDeckIds.length === 0 && state.decks.lootDiscardIds.length > 0) {
    state.decks.lootDeckIds = shuffleArray(state.decks.lootDiscardIds);
    state.decks.lootDiscardIds = [];
  }
  return state.decks.lootDeckIds.pop();
}

function refillShopLoot(state: GameState): void {
  while (state.decks.shopLootIds.length < DEFAULT_SHOP_SIZE) {
    const nextId = drawLootCardId(state);
    if (!nextId) break;
    state.decks.shopLootIds.push(nextId);
  }
}

function isTileEdgeConnected(
  fromTile: HexTile,
  toTile: HexTile
): boolean {
  const edgeFromTo = getEdgeIndexBetween(
    { q: fromTile.q, r: fromTile.r },
    { q: toTile.q, r: toTile.r }
  );
  if (edgeFromTo === -1) return false;
  const edgeToFrom = (edgeFromTo + 3) % 6;

  const rotatedFromIdx = (edgeFromTo - fromTile.rotation + 6) % 6;
  const rotatedToIdx = (edgeToFrom - toTile.rotation + 6) % 6;

  return Boolean(
    fromTile.connectedEdges[rotatedFromIdx] && toTile.connectedEdges[rotatedToIdx]
  );
}

function respawnPlayer(state: GameState, player: PlayerState): void {
  const revealedCrossroads = Object.values(state.board).find(
    (t) => t.isRevealed && t.tier === 'crossroads'
  );
  const firstRevealed = Object.values(state.board).find((t) => t.isRevealed);
  const respawnTile = revealedCrossroads ?? firstRevealed;

  if (respawnTile) {
    player.position = { q: respawnTile.q, r: respawnTile.r };
  }

  // Drop backpack items on death (FFG rule)
  for (const item of player.inventory.backpack) {
    state.decks.lootDiscardIds.push(item.cardId);
  }
  player.inventory.backpack = [];
  player.inventory.currentWeight = calculateInventoryWeight(player.inventory);

  if (player.radiation >= MAX_BASE_HP) {
    player.radiation = 10;
  }
  player.maxHp = MAX_BASE_HP - player.radiation;
  player.hp = player.maxHp;
  player.bonusMovesRemaining = 0;

  appendLog(
    state,
    'system',
    `${player.nickname} погиб в Пустоши и возродился на Перекрёстке (HP: ${player.hp}/${player.maxHp}, рюкзак сброшен).`,
    player.id
  );
}

function applyDamageAndRadiation(
  state: GameState,
  player: PlayerState,
  hpDamage: number,
  radDamage: number
): void {
  let effectiveRad = Math.max(0, radDamage);
  if (
    effectiveRad > 0 &&
    player.perks.some((p) => p.effectCode === 'rad_resist_1')
  ) {
    effectiveRad = Math.max(0, effectiveRad - 1);
  }
  if (
    effectiveRad > 0 &&
    player.trait.effectCode === 'vault_dweller_rad_resist' &&
    !player.usedTraitThisTurn
  ) {
    effectiveRad = Math.max(0, effectiveRad - 1);
    player.usedTraitThisTurn = true;
    appendLog(
      state,
      'action',
      `${player.nickname} использует черту "${player.trait.name}" (-1 радиация).`,
      player.id
    );
  }

  if (
    effectiveRad > 0 &&
    player.mutation?.isRevealed &&
    player.mutation.effectCode === 'rad_skin'
  ) {
    effectiveRad = 0;
  }

  if (effectiveRad > 0) {
    player.radiation = Math.min(MAX_BASE_HP, player.radiation + effectiveRad);
    player.maxHp = Math.max(0, MAX_BASE_HP - player.radiation);
    player.hp = Math.max(0, player.hp - effectiveRad);
    appendLog(
      state,
      'action',
      `${player.nickname} получает +${effectiveRad} RAD (лимит HP: ${player.maxHp}).`,
      player.id
    );

    if (
      player.mutation &&
      !player.mutation.isRevealed &&
      player.radiation >= player.mutation.triggerRadThreshold
    ) {
      player.mutation.isRevealed = true;
      appendLog(
        state,
        'atomic_bonds',
        `Мутация ${player.nickname} активировалась: "${player.mutation.title}"!`,
        player.id
      );
    }
  }

  if (hpDamage > 0) {
    player.hp = Math.max(0, player.hp - hpDamage);
  }

  if (player.hp <= 0 || player.radiation >= MAX_BASE_HP) {
    respawnPlayer(state, player);
  }
}

function spawnDiscoveryOnReveal(
  tile: HexTile,
  catalog: GameDataCatalog
): { spawnedEnemyName: string | null; capsFound: number } {
  const tileDef = catalog.tilesById[tile.id];
  let spawnedEnemyName: string | null = null;
  let capsFound = 0;

  if (tile.enemies.length === 0 && tile.tier !== 'crossroads') {
    const desiredLevel = tile.tier === 'green' ? 1 : 2;
    const candidate =
      catalog.enemies.find(
        (e) =>
          tileDef?.defaultEnemyCategory &&
          e.category === tileDef.defaultEnemyCategory
      ) ??
      catalog.enemies.find((e) => e.level === desiredLevel) ??
      catalog.enemies[0];

    if (candidate) {
      tile.enemies.push(instantiateEnemy(candidate));
      spawnedEnemyName = `${candidate.name} (ур. ${candidate.level})`;
    }
  }

  if (
    tile.pointOfInterest &&
    (tile.pointOfInterest.type === 'ruins' ||
      tile.pointOfInterest.type === 'wasteland' ||
      tile.pointOfInterest.type === 'vault' ||
      tile.pointOfInterest.type === 'settlement')
  ) {
    capsFound = tile.tier === 'red' || tile.tier === 'vault' ? 2 : 1;
    tile.tokens.push({
      instanceId: crypto.randomUUID(),
      type: 'caps_stash',
      label: `Тайник: ${capsFound} кр.`,
      value: capsFound,
    });
  }

  if (tile.terrain === 'irradiated' || tile.radiationAmount > 0) {
    tile.tokens.push({
      instanceId: crypto.randomUUID(),
      type: 'rad_barrel',
      label: `Радиация +${Math.max(1, tile.radiationAmount)}`,
      value: Math.max(1, tile.radiationAmount),
    });
  }

  return { spawnedEnemyName, capsFound };
}

function rollSingleVatsDie(dieIndex: 0 | 1 | 2): VatsDieRoll {
  const faceIdx = crypto.randomInt(0, VATS_DIE_FACES.length);
  return {
    dieIndex,
    face: VATS_DIE_FACES[faceIdx],
    lockedForReroll: false,
  };
}

function getPlayerCombatRerollCount(player: PlayerState): {
  count: number;
  sources: string[];
} {
  let count = 0;
  const sources: string[] = [];
  const activeStats = new Set<SpecialStat>([
    ...player.special,
    ...player.temporaryCombatSpecial,
  ]);

  const checkCard = (card: LootCard | undefined) => {
    if (!card) return;
    for (const stat of card.rerollStats) {
      if (activeStats.has(stat)) {
        count += 1;
        sources.push(`${card.name} (${stat})`);
      }
    }
  };

  checkCard(player.inventory.equippedWeapon?.card);
  checkCard(player.inventory.equippedArmor?.card);
  checkCard(player.inventory.equippedApparel?.card);
  for (const comp of player.inventory.companions) {
    if (!comp.isExhausted) checkCard(comp.card);
  }
  return { count, sources };
}

function evaluateCombatMetrics(
  combat: CombatState,
  attacker: PlayerState
): void {
  let hits = attacker.temporaryBonusHits;
  let enemyHitPips = 0;

  if (attacker.inventory.equippedWeapon?.card.weaponStats?.bonusHits) {
    hits += attacker.inventory.equippedWeapon.card.weaponStats.bonusHits;
  }
  if (attacker.perks.some((p) => p.effectCode === 'combat_bonus_hit')) {
    hits += 1;
  }

  for (const d of combat.dice) {
    const matched = d.face.zones.some((z) =>
      combat.enemy.vulnerableZones.includes(z)
    );
    if (matched) hits += 1;
    enemyHitPips += d.face.enemyHits;
  }

  if (combat.assistDieFace) {
    const assistMatched = combat.assistDieFace.zones.some((z) =>
      combat.enemy.vulnerableZones.includes(z)
    );
    if (assistMatched) hits += 1;
  }

  // Armored trait requires +1 hit unless weapon ignores armor
  const ignoresArmor = Boolean(
    attacker.inventory.equippedWeapon?.card.weaponStats?.ignoreArmor
  );
  if (combat.enemy.traits.includes('armored') && !ignoresArmor) {
    hits = Math.max(0, hits - 1);
  }

  let armorMitigation = attacker.inventory.equippedArmor?.card.armorValue ?? 0;
  if (attacker.perks.some((p) => p.effectCode === 'armor_plus_1')) {
    armorMitigation += 1;
  }
  for (const comp of attacker.inventory.companions) {
    if (!comp.isExhausted && comp.card.companionEffect?.absorbDamage) {
      armorMitigation += comp.card.companionEffect.absorbDamage;
    }
  }

  const rawEnemyDamage = enemyHitPips * combat.enemy.damage;
  const incomingDamage =
    rawEnemyDamage > 0 ? Math.max(0, rawEnemyDamage - armorMitigation) : 0;

  combat.playerHitsScored = hits;
  combat.incomingEnemyDamage = incomingDamage;
  combat.incomingRadiation =
    enemyHitPips > 0 && combat.enemy.traits.includes('irradiated') ? 1 : 0;
}

function addLootCardToPlayer(player: PlayerState, card: LootCard): void {
  const instance = instantiateLoot(card);
  if (card.slot === 'weapon' && !player.inventory.equippedWeapon) {
    player.inventory.equippedWeapon = instance;
  } else if (card.slot === 'armor' && !player.inventory.equippedArmor) {
    player.inventory.equippedArmor = instance;
  } else if (card.slot === 'apparel' && !player.inventory.equippedApparel) {
    player.inventory.equippedApparel = instance;
  } else if (card.slot === 'companion') {
    player.inventory.companions.push(instance);
  } else {
    player.inventory.backpack.push(instance);
  }
  player.inventory.currentWeight = calculateInventoryWeight(player.inventory);
}

function checkCooperativeVictory(state: GameState): boolean {
  if (!state.isCooperative || !state.coopShield) return false;
  if (state.coopShield.progressCurrent >= state.coopShield.progressTarget) {
    state.phase = 'game_over';
    state.winner = {
      type: 'coop_victory',
      winnerPlayerIds: Object.keys(state.players),
      reason: `Щит Atomic Bonds полностью заполнен (${state.coopShield.progressCurrent}/${state.coopShield.progressTarget})! Команда выживших одержала победу!`,
    };
    appendLog(state, 'atomic_bonds', state.winner.reason);
    return true;
  }
  return false;
}

function applyOutcomeToPlayer(
  state: GameState,
  player: PlayerState,
  outcome: QuestOutcome,
  catalog: GameDataCatalog
): void {
  const { rewards } = outcome;
  if (rewards.caps) {
    player.caps = Math.max(0, player.caps + rewards.caps);
  }
  if (rewards.xp) {
    grantXpAndLevelUp(state, player, rewards.xp);
  }
  if (rewards.influence) {
    player.influencePoints += rewards.influence;
  }
  if (rewards.gainSpecial) {
    if (!player.special.includes(rewards.gainSpecial) && player.special.length < 7) {
      player.special.push(rewards.gainSpecial);
    } else {
      drawPerkForPlayer(state, player);
    }
  }
  if (rewards.perkDraws && rewards.perkDraws > 0) {
    for (let i = 0; i < rewards.perkDraws; i++) {
      drawPerkForPlayer(state, player);
    }
  }
  if (rewards.hpDelta && rewards.hpDelta > 0) {
    player.hp = Math.min(player.maxHp, player.hp + rewards.hpDelta);
  }
  const dmg = rewards.hpDelta && rewards.hpDelta < 0 ? Math.abs(rewards.hpDelta) : 0;
  const rad = rewards.radiationDelta ?? 0;
  if (dmg > 0 || rad > 0) {
    applyDamageAndRadiation(state, player, dmg, rad);
  }
  if (rewards.specificLootIds) {
    for (const lid of rewards.specificLootIds) {
      const card = catalog.lootById[lid];
      if (card) addLootCardToPlayer(player, card);
    }
  }
  if (rewards.lootDraws && rewards.lootDraws > 0) {
    for (let i = 0; i < rewards.lootDraws; i++) {
      const drawnId = drawLootCardId(state);
      if (drawnId && catalog.lootById[drawnId]) {
        addLootCardToPlayer(player, catalog.lootById[drawnId]);
      }
    }
  }
  if (rewards.factionShifts) {
    for (const shift of rewards.factionShifts) {
      if (state.factions.factionA.id === shift.factionId) {
        state.factions.factionA.influencePosition = Math.max(
          0,
          Math.min(
            state.factions.factionA.maxPosition,
            state.factions.factionA.influencePosition + shift.delta
          )
        );
      } else if (state.factions.factionB.id === shift.factionId) {
        state.factions.factionB.influencePosition = Math.max(
          0,
          Math.min(
            state.factions.factionB.maxPosition,
            state.factions.factionB.influencePosition + shift.delta
          )
        );
      }
      if (
        state.coopShield &&
        state.coopShield.hostileFactionId === shift.factionId
      ) {
        state.coopShield.hostilePowerPosition = Math.max(
          0,
          state.coopShield.hostilePowerPosition + shift.delta
        );
      }
    }
  }
  if (rewards.spawnEnemies) {
    for (const spawn of rewards.spawnEnemies) {
      const token = catalog.enemiesById[spawn.enemyId];
      const tile = state.board[hexCoordKey({ q: spawn.q, r: spawn.r })];
      if (token && tile) {
        tile.enemies.push(instantiateEnemy(token));
      }
    }
  }
  if (state.coopShield && rewards.coopProgressDelta) {
    state.coopShield.progressCurrent = Math.min(
      state.coopShield.progressTarget,
      state.coopShield.progressCurrent + rewards.coopProgressDelta
    );
  }
  if (state.coopShield && rewards.hostilePowerDelta) {
    state.coopShield.hostilePowerPosition = Math.max(
      0,
      state.coopShield.hostilePowerPosition + rewards.hostilePowerDelta
    );
  }

  // Archive & add quests + sync map markers
  if (outcome.archiveQuestIds.length > 0) {
    const archiveSet = new Set(outcome.archiveQuestIds);
    state.decks.activeQuestIds = state.decks.activeQuestIds.filter(
      (id) => !archiveSet.has(id)
    );
    state.decks.questArchiveIds.push(...outcome.archiveQuestIds);
    for (const tile of Object.values(state.board)) {
      tile.tokens = tile.tokens.filter(
        (t) => !(t.type === 'quest_marker' && t.refId && archiveSet.has(t.refId))
      );
    }
    if (state.coopShield) {
      for (const qid of outcome.archiveQuestIds) {
        if (!state.coopShield.completedGoalCardIds.includes(qid)) {
          state.coopShield.completedGoalCardIds.push(qid);
        }
      }
    }
  }
  for (const newQuestId of outcome.addQuestIds) {
    const newQuest = catalog.questsById[newQuestId];
    if (newQuest && !state.decks.activeQuestIds.includes(newQuestId)) {
      state.decks.activeQuestIds.push(newQuestId);
      if (
        newQuest.triggerCondition?.type === 'location' &&
        newQuest.triggerCondition.targetId
      ) {
        for (const tile of Object.values(state.board)) {
          if (tile.id === newQuest.triggerCondition.targetId) {
            tile.tokens.push({
              instanceId: crypto.randomUUID(),
              type: 'quest_marker',
              label: newQuest.title,
              refId: newQuest.id,
            });
          }
        }
      }
    }
  }

  checkCooperativeVictory(state);
}

/**
 * FFG Faction Die distribution: [0, 1, 1, 1, 1, 2]
 */
function rollFactionDie(): number {
  const faces = [0, 1, 1, 1, 1, 2] as const;
  return faces[crypto.randomInt(0, faces.length)];
}

function runFactionPhase(state: GameState): void {
  const details: string[] = [];
  const factionADelta = rollFactionDie();
  const factionBDelta = rollFactionDie();

  state.factions.factionA.influencePosition = Math.min(
    state.factions.factionA.maxPosition,
    state.factions.factionA.influencePosition + factionADelta
  );
  state.factions.factionB.influencePosition = Math.min(
    state.factions.factionB.maxPosition,
    state.factions.factionB.influencePosition + factionBDelta
  );

  details.push(
    `${state.factions.factionA.symbol === 'star' ? '★' : '🛡'} ${state.factions.factionA.name}: +${factionADelta} (${state.factions.factionA.influencePosition}/${state.factions.factionA.maxPosition})`,
    `${state.factions.factionB.symbol === 'star' ? '★' : '🛡'} ${state.factions.factionB.name}: +${factionBDelta} (${state.factions.factionB.influencePosition}/${state.factions.factionB.maxPosition})`
  );

  let activationCardTitle: string | undefined;
  let activeCategories: Set<string> | null = null;

  if (state.isCooperative && state.coopShield) {
    if (state.coopShield.activationDeck.length === 0) {
      state.coopShield.activationDeck = shuffleArray(
        state.coopShield.activationDiscard
      );
      state.coopShield.activationDiscard = [];
    }
    const card = state.coopShield.activationDeck.pop();
    if (card) {
      state.coopShield.activationDiscard.push(card);
      activationCardTitle = card.title;
      activeCategories = new Set(card.activateCategories);
      const hostileDelta =
        card.hostileFactionAdvance +
        (state.coopShield.hostileFactionId === state.factions.factionA.id
          ? factionADelta
          : factionBDelta);

      state.coopShield.hostilePowerPosition = Math.min(
        state.coopShield.hostilePowerLoseThreshold,
        state.coopShield.hostilePowerPosition + hostileDelta
      );
      details.push(`Активация "${card.title}": ${card.eventText}`);
    }
  }

  // Enemy Activation across revealed tiles
  const movedEnemyIds = new Set<string>();
  const playersList = Object.values(state.players);

  for (const tile of Object.values(state.board)) {
    if (!tile.isRevealed || tile.enemies.length === 0) continue;

    for (const enemy of [...tile.enemies]) {
      if (movedEnemyIds.has(enemy.instanceId)) continue;
      const shouldActivate =
        enemy.traits.includes('aggressive') ||
        (activeCategories !== null && activeCategories.has(enemy.category));

      if (!shouldActivate) continue;

      // Strike survivors on the same hex or within ranged distance 1
      let struckAny = false;
      for (const p of playersList) {
        const dist = hexDistance(p.position, { q: tile.q, r: tile.r });
        const canStrike =
          dist === 0 || (dist === 1 && enemy.traits.includes('ranged'));
        if (!canStrike) continue;

        struckAny = true;
        const armor = p.inventory.equippedArmor?.card.armorValue ?? 0;
        const dmg = Math.max(1, enemy.damage - armor);
        const rad = enemy.traits.includes('irradiated') ? 1 : 0;
        const msg = `${enemy.name} атакует ${p.nickname} (-${dmg} HP${rad ? `, +${rad} RAD` : ''})`;
        details.push(msg);
        appendLog(state, 'combat', `Фаза фракций: ${msg}`, p.id);
        applyDamageAndRadiation(state, p, dmg, rad);
      }

      // If no survivor on hex and enemy is aggressive, move 1 hex toward nearest survivor
      if (!struckAny && enemy.traits.includes('aggressive') && playersList.length > 0) {
        const neighbors = getHexNeighbors({ q: tile.q, r: tile.r })
          .map((c) => state.board[hexCoordKey(c)])
          .filter((t): t is HexTile => Boolean(t && t.isRevealed));

        let bestTile: HexTile | null = null;
        let bestDist = 999;
        for (const n of neighbors) {
          for (const p of playersList) {
            const d = hexDistance(p.position, { q: n.q, r: n.r });
            if (d < bestDist) {
              bestDist = d;
              bestTile = n;
            }
          }
        }
        if (bestTile && bestDist < hexDistance(playersList[0].position, { q: tile.q, r: tile.r })) {
          tile.enemies = tile.enemies.filter((e) => e.instanceId !== enemy.instanceId);
          bestTile.enemies.push(enemy);
          movedEnemyIds.add(enemy.instanceId);
          details.push(
            `${enemy.name} переместился к выжившим на [${bestTile.q}, ${bestTile.r}]`
          );
        }
      }
    }
  }

  state.lastFactionPhaseSummary = {
    round: state.turnNumber,
    factionADelta,
    factionBDelta,
    activationCardTitle,
    details,
  };

  appendLog(
    state,
    'faction',
    `Фаза фракций (Раунд ${state.turnNumber}): ${details.slice(0, 3).join(' | ')}`
  );

  // Victory / Defeat Evaluation
  if (state.isCooperative && state.coopShield) {
    if (checkCooperativeVictory(state)) return;

    const hostileTrackHitEnd =
      state.coopShield.hostilePowerPosition >=
        state.coopShield.hostilePowerLoseThreshold ||
      state.factions.factionA.influencePosition >=
        state.factions.factionA.maxPosition ||
      state.factions.factionB.influencePosition >=
        state.factions.factionB.maxPosition;

    if (hostileTrackHitEnd) {
      state.phase = 'game_over';
      state.winner = {
        type: 'coop_defeat',
        winnerPlayerIds: [],
        reason: 'Одна из фракций достигла конца трека влияния раньше заполнения щита Atomic Bonds.',
      };
      appendLog(state, 'faction', state.winner.reason);
    }
  } else {
    const factionHitMax =
      state.factions.factionA.influencePosition >=
        state.factions.factionA.maxPosition ||
      state.factions.factionB.influencePosition >=
        state.factions.factionB.maxPosition;

    if (factionHitMax) {
      const sorted = [...playersList].sort(
        (a, b) => b.influencePoints - a.influencePoints || b.xp - a.xp
      );
      const topPlayer = sorted[0];
      state.phase = 'game_over';
      state.winner = {
        type: 'competitive_victory',
        winnerPlayerIds: topPlayer ? [topPlayer.id] : [],
        reason: topPlayer
          ? `Фракция достигла финала трека! Победитель по очкам влияния: ${topPlayer.nickname} (${topPlayer.influencePoints} инфл.).`
          : 'Партия завершена по треку фракций.',
      };
      appendLog(state, 'faction', state.winner.reason);
    }
  }
}

function advanceTurnAndRound(state: GameState): void {
  const currentIdx = state.activePlayerId
    ? state.turnOrder.indexOf(state.activePlayerId)
    : -1;
  const nextIdx = (currentIdx + 1) % state.turnOrder.length;
  const wrappedRound = nextIdx === 0;

  if (wrappedRound) {
    runFactionPhase(state);
    if (state.phase === 'game_over' || state.winner) {
      return;
    }
    state.turnNumber += 1;
  }

  const nextPlayerId = state.turnOrder[nextIdx] ?? null;
  state.activePlayerId = nextPlayerId;
  state.actionPointsRemaining = DEFAULT_ACTION_POINTS;
  state.phase = 'player_actions';

  if (nextPlayerId && state.players[nextPlayerId]) {
    const nextP = state.players[nextPlayerId];
    nextP.bonusMovesRemaining = 0;
    nextP.usedTraitThisTurn = false;
    nextP.temporaryCombatSpecial = [];
    nextP.temporaryBonusHits = 0;
    for (const perk of nextP.perks) {
      perk.isUsedThisTurn = false;
    }
    appendLog(
      state,
      'action',
      `Ход игрока ${nextP.nickname} (Раунд ${state.turnNumber}, 2 ОД).`,
      nextPlayerId
    );
  }
}

export function processFalloutAction(
  state: GameState,
  playerId: string,
  action: FalloutActionPayload,
  catalog: GameDataCatalog
): { ok: boolean; error?: string } {
  if (state.phase === 'game_over' || state.winner) {
    return { ok: false, error: 'Партия уже завершена.' };
  }
  if (state.activePlayerId !== playerId) {
    return { ok: false, error: 'Сейчас не ваш ход.' };
  }
  const player = state.players[playerId];
  if (!player) {
    return { ok: false, error: 'Игрок не найден на столе.' };
  }

  // Handle active combat resolution actions first
  if (state.activeCombat) {
    const combat = state.activeCombat;
    if (action.type === 'REROLL_VATS') {
      if (combat.rerollsRemaining <= 0) {
        return { ok: false, error: 'Перебросы V.A.T.S. закончились.' };
      }
      if (action.dieIndices.length === 0) {
        return { ok: false, error: 'Выберите хотя бы один кубик для переброса.' };
      }
      for (const idx of action.dieIndices) {
        combat.dice[idx] = rollSingleVatsDie(idx);
      }
      combat.rerollsRemaining -= 1;
      evaluateCombatMetrics(combat, player);
      return { ok: true };
    }
    if (action.type === 'CONFIRM_VATS') {
      if (combat.step === 'resolved') {
        state.activeCombat = null;
        state.phase = 'player_actions';
        return { ok: true };
      }

      evaluateCombatMetrics(combat, player);
      const tile = state.board[hexCoordKey(combat.targetCoord)];
      const enemyRef = tile?.enemies.find(
        (e) => e.instanceId === combat.enemy.instanceId
      );

      let enemyDefeated = false;
      const lootNames: string[] = [];
      let xpGranted = 0;
      let capsGranted = 0;

      if (enemyRef) {
        enemyRef.currentDamageTaken += combat.playerHitsScored;
        combat.enemy = { ...enemyRef };

        if (enemyRef.currentDamageTaken >= enemyRef.hitsToDefeat) {
          enemyDefeated = true;
          tile.enemies = tile.enemies.filter(
            (e) => e.instanceId !== enemyRef.instanceId
          );
          xpGranted = enemyRef.xpReward;
          capsGranted = enemyRef.capsReward;
          player.caps += capsGranted;
          grantXpAndLevelUp(state, player, xpGranted);

          for (let i = 0; i < enemyRef.lootRewardCount; i++) {
            const drawnId = drawLootCardId(state);
            if (drawnId && catalog.lootById[drawnId]) {
              const card = catalog.lootById[drawnId];
              addLootCardToPlayer(player, card);
              lootNames.push(card.name);
            }
          }

          combat.outcomeSummary = `Враг "${enemyRef.name}" уничтожен! Награда: +${xpGranted} XP, +${capsGranted} крышек${lootNames.length ? `, добыча: ${lootNames.join(', ')}` : ''}.`;
          appendLog(
            state,
            'combat',
            `${player.nickname} победил "${enemyRef.name}" (+${xpGranted} XP, +${capsGranted} кр.${lootNames.length ? `, лут: ${lootNames.join(', ')}` : ''}).`,
            player.id
          );
        } else {
          // If enemy has retreat trait and survived, move it to an adjacent revealed hex
          let retreatNote = '';
          if (enemyRef.traits.includes('retreat')) {
            const safeAdj = getHexNeighbors({ q: tile.q, r: tile.r })
              .map((c) => state.board[hexCoordKey(c)])
              .find((t) => Boolean(t && t.isRevealed));
            if (safeAdj) {
              tile.enemies = tile.enemies.filter(
                (e) => e.instanceId !== enemyRef.instanceId
              );
              safeAdj.enemies.push(enemyRef);
              retreatNote = ` Враг отступил на [${safeAdj.q}, ${safeAdj.r}].`;
            }
          }

          combat.outcomeSummary = `Враг "${enemyRef.name}" выжил (${enemyRef.currentDamageTaken}/${enemyRef.hitsToDefeat} урона).${retreatNote}`;
          appendLog(
            state,
            'combat',
            `${player.nickname} нанес ${combat.playerHitsScored} попад. по "${enemyRef.name}" (${enemyRef.currentDamageTaken}/${enemyRef.hitsToDefeat}).${retreatNote}`,
            player.id
          );
        }
      }

      if (combat.incomingEnemyDamage > 0 || combat.incomingRadiation > 0) {
        appendLog(
          state,
          'combat',
          `Ответный удар: -${combat.incomingEnemyDamage} HP${combat.incomingRadiation ? `, +${combat.incomingRadiation} RAD` : ''}.`,
          player.id
        );
        applyDamageAndRadiation(
          state,
          player,
          combat.incomingEnemyDamage,
          combat.incomingRadiation
        );
      }

      combat.step = 'resolved';
      combat.enemyDefeated = enemyDefeated;
      combat.rewardsGranted = {
        xp: xpGranted,
        caps: capsGranted,
        lootNames,
      };
      return { ok: true };
    }

    if (action.type === 'CLOSE_COMBAT') {
      state.activeCombat = null;
      state.phase = 'player_actions';
      return { ok: true };
    }

    return { ok: false, error: 'Сначала завершите текущий бой V.A.T.S.' };
  }

  // Handle active encounter actions
  if (state.activeEncounter) {
    const enc = state.activeEncounter;
    if (action.type === 'CLOSE_ENCOUNTER') {
      if (enc.step !== 'resolved') {
        return { ok: false, error: 'Сначала примите решение по встрече.' };
      }
      state.activeEncounter = null;
      if (!state.winner) {
        state.phase = 'player_actions';
      }
      return { ok: true };
    }

    if (action.type === 'CHOOSE_QUEST_OPTION') {
      if (enc.step !== 'choosing') {
        return { ok: false, error: 'Вариант уже выбран.' };
      }
      const choice = enc.questCard.choices.find((c) => c.id === action.choiceId);
      if (!choice) {
        return { ok: false, error: 'Вариант выбора не найден.' };
      }
      if (choice.requirements?.caps && player.caps < choice.requirements.caps) {
        return { ok: false, error: `Требуется ${choice.requirements.caps} крышек.` };
      }
      if (choice.requirements?.special) {
        const missing = choice.requirements.special.filter(
          (s) => !player.special.includes(s)
        );
        if (missing.length > 0) {
          return {
            ok: false,
            error: `Требуются характеристики S.P.E.C.I.A.L.: ${missing.join(', ')}.`,
          };
        }
      }
      if (choice.requirements?.itemIds) {
        const ownedIds = new Set<string>([
          ...player.inventory.backpack.map((i) => i.cardId),
          ...(player.inventory.equippedWeapon ? [player.inventory.equippedWeapon.cardId] : []),
          ...(player.inventory.equippedArmor ? [player.inventory.equippedArmor.cardId] : []),
          ...(player.inventory.equippedApparel ? [player.inventory.equippedApparel.cardId] : []),
        ]);
        const missingItem = choice.requirements.itemIds.find((id) => !ownedIds.has(id));
        if (missingItem) {
          return { ok: false, error: 'У вас нет необходимого предмета для этого выбора.' };
        }
      }

      enc.selectedChoiceId = choice.id;
      if (!choice.skillCheck) {
        applyOutcomeToPlayer(state, player, choice.onSuccess, catalog);
        enc.outcome = choice.onSuccess;
        enc.step = 'resolved';
        appendLog(
          state,
          'quest',
          `${player.nickname} выбрал вариант в "${enc.questCard.title}": ${choice.onSuccess.narrativeText}`,
          player.id
        );
        return { ok: true };
      }

      // Roll 3 V.A.T.S. dice for skill check
      const dice: [VatsDieRoll, VatsDieRoll, VatsDieRoll] = [
        rollSingleVatsDie(0),
        rollSingleVatsDie(1),
        rollSingleVatsDie(2),
      ];
      let matchedSpecialCount = 0;
      for (const stat of choice.skillCheck.stats) {
        if (player.special.includes(stat)) matchedSpecialCount += 1;
      }
      if (player.perks.some((p) => p.effectCode === 'skill_check_plus_1')) {
        matchedSpecialCount += 1;
      }

      enc.dice = dice;
      enc.specialBonusCount = matchedSpecialCount;
      enc.rerollsRemaining = matchedSpecialCount;
      enc.step = 'skill_check';
      return { ok: true };
    }

    if (action.type === 'REROLL_SKILL_CHECK' && enc.dice) {
      if (enc.step !== 'skill_check') {
        return { ok: false, error: 'Проверка навыка уже завершена.' };
      }
      if (enc.rerollsRemaining <= 0) {
        return { ok: false, error: 'Нет доступных перебросов S.P.E.C.I.A.L.' };
      }
      if (action.dieIndices.length === 0) {
        return { ok: false, error: 'Выберите хотя бы один кубик для переброса.' };
      }
      for (const idx of action.dieIndices) {
        enc.dice[idx] = rollSingleVatsDie(idx);
      }
      enc.rerollsRemaining -= 1;
      return { ok: true };
    }

    if (action.type === 'CONFIRM_SKILL_CHECK' && enc.dice && enc.selectedChoiceId) {
      const choice = enc.questCard.choices.find(
        (c) => c.id === enc.selectedChoiceId
      );
      if (!choice || !choice.skillCheck) {
        state.activeEncounter = null;
        state.phase = 'player_actions';
        return { ok: true };
      }
      const diceHits = enc.dice.reduce((sum, d) => sum + d.face.enemyHits, 0);
      const totalScore = diceHits + enc.specialBonusCount;
      const passed = totalScore >= choice.skillCheck.difficulty;
      const outcome = passed ? choice.onSuccess : choice.onFailure ?? choice.onSuccess;

      applyOutcomeToPlayer(state, player, outcome, catalog);
      enc.totalScore = totalScore;
      enc.skillCheckPassed = passed;
      enc.outcome = outcome;
      enc.step = 'resolved';

      appendLog(
        state,
        'quest',
        `${player.nickname} (${passed ? 'Успех' : 'Провал'}, итог: ${totalScore}/${choice.skillCheck.difficulty} [кубики ${diceHits} + S.P.E.C.I.A.L. ${enc.specialBonusCount}]): ${outcome.narrativeText}`,
        player.id
      );
      return { ok: true };
    }

    return { ok: false, error: 'Сначала завершите текущую встречу.' };
  }

  // Standard player_actions phase
  switch (action.type) {
    case 'ACTIVATE_MOVE': {
      if (state.actionPointsRemaining < 1) {
        return { ok: false, error: 'Недостаточно очков действий (требуется 1 AP).' };
      }
      state.actionPointsRemaining -= 1;
      const gained = getMoveActionPoints(player);
      player.bonusMovesRemaining += gained;
      appendLog(
        state,
        'action',
        `${player.nickname} активирует передвижение (+${gained} MP).`,
        player.id
      );
      return { ok: true };
    }

    case 'MOVE': {
      const fromKey = hexCoordKey(player.position);
      const toKey = hexCoordKey(action.targetCoord);
      const fromTile = state.board[fromKey];
      const toTile = state.board[toKey];

      if (!fromTile || !toTile) {
        return { ok: false, error: 'Целевой гекс не существует на карте.' };
      }
      if (!toTile.isRevealed) {
        return {
          ok: false,
          error: 'Тайл закрыт рубашкой вверх. Сначала используйте действие «Разведать».',
        };
      }
      if (hexDistance(player.position, action.targetCoord) !== 1) {
        return { ok: false, error: 'Можно перемещаться только на соседний гекс.' };
      }
      if (!isTileEdgeConnected(fromTile, toTile)) {
        return { ok: false, error: 'Проход в этом направлении заблокирован рельефом.' };
      }

      const moveCost =
        toTile.terrain === 'difficult' ? Math.max(2, toTile.moveCost) : toTile.moveCost;

      if (player.bonusMovesRemaining < moveCost) {
        if (state.actionPointsRemaining < 1) {
          return {
            ok: false,
            error: `Недостаточно очков движения (нужно ${moveCost} MP) и нет свободных ОД.`,
          };
        }
        state.actionPointsRemaining -= 1;
        player.bonusMovesRemaining += getMoveActionPoints(player);
      }

      if (player.bonusMovesRemaining < moveCost) {
        return {
          ok: false,
          error: `Для входа на сложную местность требуется ${moveCost} MP.`,
        };
      }

      player.bonusMovesRemaining -= moveCost;
      player.position = { q: toTile.q, r: toTile.r };

      appendLog(
        state,
        'action',
        `${player.nickname} переходит на [${toTile.q}, ${toTile.r}] (${toTile.name}, -${moveCost} MP).`,
        player.id
      );

      // Pick up cap stashes
      const stashTokens = toTile.tokens.filter((t) => t.type === 'caps_stash');
      if (stashTokens.length > 0) {
        let gainedCaps = 0;
        for (const t of stashTokens) {
          gainedCaps += t.value ?? 1;
        }
        toTile.tokens = toTile.tokens.filter((t) => t.type !== 'caps_stash');
        player.caps += gainedCaps;
        appendLog(
          state,
          'action',
          `${player.nickname} находит тайник с крышками (+${gainedCaps} кр.).`,
          player.id
        );
      }

      // Irradiated terrain check
      if (toTile.terrain === 'irradiated' || toTile.radiationAmount > 0) {
        const radAmount = Math.max(1, toTile.radiationAmount);
        applyDamageAndRadiation(state, player, 0, radAmount);
      }

      // Aggressive enemy forcibly halts remaining movement
      const hasAggressive = toTile.enemies.some((e) =>
        e.traits.includes('aggressive')
      );
      if (hasAggressive && player.bonusMovesRemaining > 0) {
        player.bonusMovesRemaining = 0;
        appendLog(
          state,
          'combat',
          `Агрессивный враг на [${toTile.q}, ${toTile.r}] прерывает дальнейшее движение ${player.nickname}!`,
          player.id
        );
      }

      return { ok: true };
    }

    case 'EXPLORE': {
      const targetKey = hexCoordKey(action.targetCoord);
      const fromKey = hexCoordKey(player.position);
      const fromTile = state.board[fromKey];
      const targetTile = state.board[targetKey];

      if (!fromTile || !targetTile) {
        return { ok: false, error: 'Тайл не найден на карте.' };
      }
      if (targetTile.isRevealed) {
        return { ok: false, error: 'Этот гекс уже разведан.' };
      }
      if (hexDistance(player.position, action.targetCoord) !== 1) {
        return {
          ok: false,
          error: 'Разведать можно только соседний закрытый гекс.',
        };
      }

      // Spend 1 MP if already moving, otherwise spend 1 AP for Move & use 1 MP to explore
      if (player.bonusMovesRemaining >= 1) {
        player.bonusMovesRemaining -= 1;
      } else {
        if (state.actionPointsRemaining < 1) {
          return {
            ok: false,
            error: 'Недостаточно очков действий (требуется 1 AP) для разведки.',
          };
        }
        state.actionPointsRemaining -= 1;
        player.bonusMovesRemaining += Math.max(0, getMoveActionPoints(player) - 1);
      }

      targetTile.isRevealed = true;
      const { spawnedEnemyName, capsFound } = spawnDiscoveryOnReveal(
        targetTile,
        catalog
      );

      const extras: string[] = [];
      if (spawnedEnemyName) extras.push(`враг: ${spawnedEnemyName}`);
      if (capsFound > 0) extras.push(`тайник: +${capsFound} кр.`);
      if (targetTile.terrain === 'irradiated') extras.push('РАДИАЦИЯ');

      appendLog(
        state,
        'action',
        `${player.nickname} разведал сектор [${targetTile.q}, ${targetTile.r}] "${targetTile.name}"${extras.length ? ` (${extras.join(', ')})` : ''}.`,
        player.id
      );

      return { ok: true };
    }

    case 'START_ENCOUNTER': {
      if (state.actionPointsRemaining < 1) {
        return { ok: false, error: 'Недостаточно ОД для начала встречи.' };
      }
      const currentTile = state.board[hexCoordKey(player.position)];
      if (!currentTile || !currentTile.isRevealed) {
        return { ok: false, error: 'Нельзя начать встречу на неразведанном гексе.' };
      }

      let quest: QuestCard | undefined;
      if (action.questId) {
        if (!state.decks.activeQuestIds.includes(action.questId)) {
          return { ok: false, error: 'Этот квест сейчас не открыт.' };
        }
        quest = catalog.questsById[action.questId];
        if (
          quest?.triggerCondition?.type === 'location' &&
          quest.triggerCondition.targetId &&
          currentTile.id !== quest.triggerCondition.targetId
        ) {
          const reqTileName =
            catalog.tilesById[quest.triggerCondition.targetId]?.name ??
            quest.triggerCondition.targetId;
          return {
            ok: false,
            error: `Для начала квеста «${quest.title}» необходимо находиться на тайле «${reqTileName}».`,
          };
        }
      } else {
        // Match active location quest or draw from appropriate encounter deck
        const locationQuestToken = currentTile.tokens.find(
          (t) => t.type === 'quest_marker' && t.refId
        );
        if (locationQuestToken?.refId) {
          quest = catalog.questsById[locationQuestToken.refId];
        }
        if (!quest) {
          const deckType = currentTile.pointOfInterest?.encounterDeck;
          const deckIds =
            deckType === 'settlement'
              ? state.decks.encounterSettlementDeckIds
              : state.decks.encounterWastelandDeckIds;
          const drawnId = deckIds.pop();
          if (drawnId) quest = catalog.questsById[drawnId];
        }
        if (!quest && state.decks.activeQuestIds.length > 0) {
          quest = catalog.questsById[state.decks.activeQuestIds[0]];
        }
        if (!quest) {
          quest = catalog.quests[0];
        }
      }

      if (!quest) {
        return { ok: false, error: 'Нет доступных карт встреч или квестов.' };
      }

      state.actionPointsRemaining -= 1;
      state.activeEncounter = {
        encounterId: crypto.randomUUID(),
        playerId: player.id,
        questCard: quest,
        selectedChoiceId: null,
        dice: null,
        rerollsRemaining: 0,
        specialBonusCount: 0,
        step: 'choosing',
        outcome: null,
      };
      state.phase = 'encounter';
      appendLog(
        state,
        'quest',
        `${player.nickname} разыгрывает встречу "${quest.title}".`,
        player.id
      );
      return { ok: true };
    }

    case 'START_FIGHT': {
      if (state.actionPointsRemaining < 1) {
        return { ok: false, error: 'Недостаточно ОД для атаки.' };
      }
      const targetTile = state.board[hexCoordKey(action.targetCoord)];
      if (!targetTile) {
        return { ok: false, error: 'Целевой гекс не найден.' };
      }
      const enemy = targetTile.enemies.find(
        (e) => e.instanceId === action.enemyInstanceId
      );
      if (!enemy) {
        return { ok: false, error: 'Указанный враг на гексе не найден.' };
      }

      const dist = hexDistance(player.position, action.targetCoord);
      const maxRange =
        player.inventory.equippedWeapon?.card.weaponStats?.maxRange ?? 0;
      if (dist > maxRange) {
        return {
          ok: false,
          error:
            dist === 1
              ? 'Для атаки с соседнего гекса требуется дальнобойное оружие.'
              : 'Враг слишком далеко.',
        };
      }

      state.actionPointsRemaining -= 1;
      const dice: [VatsDieRoll, VatsDieRoll, VatsDieRoll] = [
        rollSingleVatsDie(0),
        rollSingleVatsDie(1),
        rollSingleVatsDie(2),
      ];
      const { count: rerollsRemaining, sources: rerollSources } =
        getPlayerCombatRerollCount(player);

      let assistDieFace = null;
      if (state.isCooperative && action.assistPlayerId) {
        const ally = state.players[action.assistPlayerId];
        if (
          ally &&
          ally.id !== player.id &&
          ally.position.q === player.position.q &&
          ally.position.r === player.position.r
        ) {
          assistDieFace = rollSingleVatsDie(0).face;
        }
      }

      const combat: CombatState = {
        combatId: crypto.randomUUID(),
        attackerPlayerId: player.id,
        assistPlayerId: assistDieFace ? action.assistPlayerId ?? null : null,
        targetCoord: { ...action.targetCoord },
        enemy: { ...enemy },
        dice,
        assistDieFace,
        rerollsRemaining,
        rerollSources,
        playerHitsScored: 0,
        incomingEnemyDamage: 0,
        incomingRadiation: 0,
        step: rerollsRemaining > 0 ? 'rerolling' : 'rolling',
      };
      evaluateCombatMetrics(combat, player);

      state.activeCombat = combat;
      state.phase = 'encounter';
      appendLog(
        state,
        'combat',
        `${player.nickname} вступает в бой V.A.T.S. с "${enemy.name}" (ур. ${enemy.level}).`,
        player.id
      );
      return { ok: true };
    }

    case 'CAMP_REST': {
      if (state.actionPointsRemaining < 1) {
        return { ok: false, error: 'Недостаточно ОД для привала.' };
      }
      state.actionPointsRemaining -= 1;

      const beforeHp = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 3);
      const healed = player.hp - beforeHp;

      let restoredCards = 0;
      const restoreItem = (item: LootInstance | null) => {
        if (item && item.isExhausted) {
          item.isExhausted = false;
          restoredCards += 1;
        }
      };
      restoreItem(player.inventory.equippedWeapon);
      restoreItem(player.inventory.equippedArmor);
      restoreItem(player.inventory.equippedApparel);
      player.inventory.companions.forEach(restoreItem);
      player.inventory.backpack.forEach(restoreItem);
      for (const perk of player.perks) {
        if (perk.isUsedThisTurn) {
          perk.isUsedThisTurn = false;
          restoredCards += 1;
        }
      }

      appendLog(
        state,
        'action',
        `${player.nickname} делает привал: +${healed} HP (текущее: ${player.hp}/${player.maxHp})${restoredCards ? `, восстановлено карт: ${restoredCards}` : ''}.`,
        player.id
      );
      return { ok: true };
    }

    case 'PLACE_CAMP_TOKEN': {
      if (!state.isCooperative || !state.coopShield) {
        return { ok: false, error: 'Жетоны C.A.M.P. доступны только в Atomic Bonds.' };
      }
      if (state.actionPointsRemaining < 1) {
        return { ok: false, error: 'Недостаточно ОД для установки C.A.M.P.' };
      }
      const tile = state.board[hexCoordKey(player.position)];
      if (!tile || !tile.isRevealed) {
        return { ok: false, error: 'Нельзя разбить лагерь на закрытом тайле.' };
      }
      const alreadyHasCamp = tile.tokens.some((t) => t.type === 'camp');
      if (alreadyHasCamp) {
        return { ok: false, error: 'На этом гексе уже установлен лагерь C.A.M.P.' };
      }

      state.actionPointsRemaining -= 1;
      state.coopShield.campTokensOnMap.push({
        q: tile.q,
        r: tile.r,
        placedByPlayerId: player.id,
      });
      tile.tokens.push({
        instanceId: crypto.randomUUID(),
        type: 'camp',
        label: `C.A.M.P. (${player.nickname})`,
        ownerPlayerId: player.id,
      });
      appendLog(
        state,
        'atomic_bonds',
        `${player.nickname} устанавливает C.A.M.P. на [${tile.q}, ${tile.r}].`,
        player.id
      );
      return { ok: true };
    }

    case 'FAST_TRAVEL_CAMP': {
      if (!state.isCooperative || !state.coopShield) {
        return { ok: false, error: 'Быстрое перемещение доступно только в Atomic Bonds.' };
      }
      if (state.actionPointsRemaining < 1) {
        return { ok: false, error: 'Недостаточно ОД.' };
      }
      const targetTile = state.board[hexCoordKey(action.targetCoord)];
      if (!targetTile || !targetTile.tokens.some((t) => t.type === 'camp')) {
        return { ok: false, error: 'На целевом гексе нет C.A.M.P.' };
      }
      state.actionPointsRemaining -= 1;
      player.position = { q: targetTile.q, r: targetTile.r };
      player.bonusMovesRemaining = 0;
      appendLog(
        state,
        'atomic_bonds',
        `${player.nickname} совершает быстрый переход в C.A.M.P. [${targetTile.q}, ${targetTile.r}].`,
        player.id
      );
      return { ok: true };
    }

    case 'SHOP_BUY': {
      const currentTile = state.board[hexCoordKey(player.position)];
      const isSettlement =
        currentTile?.isRevealed &&
        (currentTile.pointOfInterest?.type === 'settlement' ||
          currentTile.pointOfInterest?.type === 'crossroads');
      if (!isSettlement) {
        return {
          ok: false,
          error: 'Торговля доступна только в Поселении или на Перекрёстке.',
        };
      }
      const shopIdx = state.decks.shopLootIds.indexOf(action.lootId);
      if (shopIdx === -1) {
        return { ok: false, error: 'Эта карта отсутствует на витрине магазина.' };
      }
      const card = catalog.lootById[action.lootId];
      if (!card) {
        return { ok: false, error: 'Карта добычи не найдена в loot.json.' };
      }
      if (player.caps < card.capValue) {
        return {
          ok: false,
          error: `Недостаточно крышек (нужно ${card.capValue}, есть ${player.caps}).`,
        };
      }
      const addedWeight = card.isPowerArmor ? 0 : card.weight;
      if (
        player.inventory.currentWeight + addedWeight >
        player.inventory.carryLimit
      ) {
        return {
          ok: false,
          error: `Превышен лимит веса (${player.inventory.currentWeight}/${player.inventory.carryLimit}). Продайте или выбросьте лишнее.`,
        };
      }

      player.caps -= card.capValue;
      state.decks.shopLootIds.splice(shopIdx, 1);
      refillShopLoot(state);
      addLootCardToPlayer(player, card);

      appendLog(
        state,
        'action',
        `${player.nickname} покупает "${card.name}" за ${card.capValue} кр.`,
        player.id
      );
      return { ok: true };
    }

    case 'SHOP_SELL': {
      const currentTile = state.board[hexCoordKey(player.position)];
      const isSettlement =
        currentTile?.isRevealed &&
        (currentTile.pointOfInterest?.type === 'settlement' ||
          currentTile.pointOfInterest?.type === 'crossroads');
      if (!isSettlement) {
        return {
          ok: false,
          error: 'Продажа доступна только в Поселении или на Перекрёстке.',
        };
      }

      let soldItem: LootInstance | null = null;
      const bpIdx = player.inventory.backpack.findIndex(
        (i) => i.instanceId === action.lootInstanceId
      );
      if (bpIdx !== -1) {
        soldItem = player.inventory.backpack.splice(bpIdx, 1)[0];
      } else if (
        player.inventory.equippedWeapon?.instanceId === action.lootInstanceId
      ) {
        soldItem = player.inventory.equippedWeapon;
        player.inventory.equippedWeapon = null;
      } else if (
        player.inventory.equippedArmor?.instanceId === action.lootInstanceId
      ) {
        soldItem = player.inventory.equippedArmor;
        player.inventory.equippedArmor = null;
      } else if (
        player.inventory.equippedApparel?.instanceId === action.lootInstanceId
      ) {
        soldItem = player.inventory.equippedApparel;
        player.inventory.equippedApparel = null;
      }

      if (!soldItem) {
        return { ok: false, error: 'Предмет не найден в инвентаре.' };
      }

      const sellPrice = Math.max(1, Math.floor(soldItem.card.capValue / 2));
      player.caps += sellPrice;
      state.decks.lootDiscardIds.push(soldItem.cardId);
      player.inventory.currentWeight = calculateInventoryWeight(player.inventory);

      appendLog(
        state,
        'action',
        `${player.nickname} продает "${soldItem.card.name}" за ${sellPrice} кр.`,
        player.id
      );
      return { ok: true };
    }

    case 'EQUIP_LOOT': {
      const idx = player.inventory.backpack.findIndex(
        (i) => i.instanceId === action.lootInstanceId
      );
      if (idx === -1) {
        return { ok: false, error: 'Предмет не найден в рюкзаке.' };
      }
      const item = player.inventory.backpack[idx];
      const slot = item.card.slot;

      if (slot === 'weapon') {
        player.inventory.backpack.splice(idx, 1);
        if (player.inventory.equippedWeapon) {
          player.inventory.backpack.push(player.inventory.equippedWeapon);
        }
        player.inventory.equippedWeapon = item;
      } else if (slot === 'armor') {
        player.inventory.backpack.splice(idx, 1);
        if (player.inventory.equippedArmor) {
          player.inventory.backpack.push(player.inventory.equippedArmor);
        }
        player.inventory.equippedArmor = item;
      } else if (slot === 'apparel') {
        player.inventory.backpack.splice(idx, 1);
        if (player.inventory.equippedApparel) {
          player.inventory.backpack.push(player.inventory.equippedApparel);
        }
        player.inventory.equippedApparel = item;
      } else {
        return { ok: false, error: 'Этот предмет нельзя экипировать в слот снаряжения.' };
      }

      player.inventory.currentWeight = calculateInventoryWeight(player.inventory);
      appendLog(
        state,
        'action',
        `${player.nickname} экипирует "${item.card.name}".`,
        player.id
      );
      return { ok: true };
    }

    case 'USE_CHEM': {
      const idx = player.inventory.backpack.findIndex(
        (i) => i.instanceId === action.lootInstanceId
      );
      if (idx === -1) {
        return { ok: false, error: 'Препарат не найден в рюкзаке.' };
      }
      const item = player.inventory.backpack[idx];
      const eff = item.card.chemEffect;
      if (!eff) {
        return { ok: false, error: 'Этот предмет не является расходуемым химикатом.' };
      }

      if (eff.healRad && eff.healRad > 0) {
        const reduced = Math.min(player.radiation, eff.healRad);
        player.radiation -= reduced;
        player.maxHp = MAX_BASE_HP - player.radiation;
        player.hp = Math.min(player.maxHp, player.hp + reduced);
      }
      if (eff.healHp && eff.healHp > 0) {
        player.hp = Math.min(player.maxHp, player.hp + eff.healHp);
      }
      if (eff.bonusAp && eff.bonusAp > 0) {
        state.actionPointsRemaining += eff.bonusAp;
      }
      if (eff.bonusHits && eff.bonusHits > 0) {
        player.temporaryBonusHits += eff.bonusHits;
      }
      if (eff.temporarySpecial) {
        player.temporaryCombatSpecial.push(...eff.temporarySpecial);
      }

      if (item.card.isOneTimeUse) {
        player.inventory.backpack.splice(idx, 1);
        state.decks.lootDiscardIds.push(item.cardId);
      } else {
        item.isExhausted = true;
      }
      player.inventory.currentWeight = calculateInventoryWeight(player.inventory);

      appendLog(
        state,
        'action',
        `${player.nickname} применяет "${item.card.name}".`,
        player.id
      );
      return { ok: true };
    }

    case 'DISCARD_LOOT': {
      const idx = player.inventory.backpack.findIndex(
        (i) => i.instanceId === action.lootInstanceId
      );
      if (idx === -1) {
        return { ok: false, error: 'Предмет не найден в рюкзаке.' };
      }
      const [removed] = player.inventory.backpack.splice(idx, 1);
      state.decks.lootDiscardIds.push(removed.cardId);
      player.inventory.currentWeight = calculateInventoryWeight(player.inventory);
      appendLog(
        state,
        'action',
        `${player.nickname} сбрасывает "${removed.card.name}".`,
        player.id
      );
      return { ok: true };
    }

    case 'END_TURN': {
      appendLog(
        state,
        'action',
        `${player.nickname} завершает ход.`,
        player.id
      );
      advanceTurnAndRound(state);
      return { ok: true };
    }

    default:
      return {
        ok: false,
        error: `Действие "${action.type}" будет доступно на следующем этапе.`,
      };
  }
}
