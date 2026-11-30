// ============================================================================
// SHARED TYPES: Fallout: The Board Game (+ Atomic Bonds) & Texas Hold'em Hub
// Single source of truth shared between server/ and client/
// ============================================================================

// ----------------------------------------------------------------------------
// 1. CORE ENUMS & PRIMITIVES
// ----------------------------------------------------------------------------

export type SpecialStat = 'S' | 'P' | 'E' | 'C' | 'I' | 'A' | 'L';

export type VatsZone = 'head' | 'torso' | 'legs';

export type GameModeModule = 'lobby' | 'fallout' | 'holdem';

export type TileTier = 'crossroads' | 'green' | 'red' | 'vault';

export type TerrainType = 'normal' | 'difficult' | 'irradiated';

export type PointOfInterestType =
  | 'crossroads'
  | 'settlement'
  | 'wasteland'
  | 'vault'
  | 'quest_site'
  | 'ruins';

export type EnemyCategory =
  | 'creature'
  | 'human'
  | 'robot'
  | 'super_mutant'
  | 'synth'
  | 'ghoul'
  | 'boss';

export type EnemyTrait =
  | 'aggressive'
  | 'armored'
  | 'irradiated'
  | 'ranged'
  | 'retreat';

export type LootCategory =
  | 'weapon'
  | 'armor'
  | 'companion'
  | 'chem'
  | 'apparel'
  | 'mod';

export type LootSlot =
  | 'weapon'
  | 'armor'
  | 'apparel'
  | 'companion'
  | 'consumable'
  | 'attachment';

export type QuestDeckType =
  | 'main'
  | 'side'
  | 'personal'
  | 'faction'
  | 'location';

export type GamePhase =
  | 'setup'
  | 'player_actions'
  | 'encounter'
  | 'enemy_activation'
  | 'faction_phase'
  | 'round_cleanup'
  | 'game_over';

export type FactionSymbol = 'star' | 'shield';

export interface HexCoord {
  q: number;
  r: number;
}

// ----------------------------------------------------------------------------
// 2. STATIC JSON DATA DEFINITIONS (loaded from server/data/*.json)
// ----------------------------------------------------------------------------

export interface ScenarioFactionConfig {
  id: string;
  name: string;
  symbol: FactionSymbol;
  startPosition: number;
  maxPosition: number;
  loyalBonusDescription: string;
  hostilePenaltyDescription: string;
}

export interface ScenarioTilePlacement {
  q: number;
  r: number;
  tileId: string | null; // null = draw randomly from tier pool
  tier: TileTier;
  isRevealed: boolean;
  rotation: 0 | 1 | 2 | 3 | 4 | 5;
}

export interface ScenarioEnemyPlacement {
  enemyId: string;
  q: number;
  r: number;
}

export interface ScenarioDefinition {
  id: string;
  name: string;
  expansion: 'base' | 'new_california' | 'atomic_bonds';
  supportsCoop: boolean;
  supportsCompetitive: boolean;
  recommendedPlayers: [number, number];
  description: string;
  factions: [ScenarioFactionConfig, ScenarioFactionConfig];
  initialQuestIds: string[];
  coopShieldTarget: number;
  hostilePowerMax: number;
  startingTileCoord: HexCoord;
  mapLayout: ScenarioTilePlacement[];
  initialEnemies: ScenarioEnemyPlacement[];
}

export interface CharacterTrait {
  name: string;
  description: string;
  effectCode:
    | 'vault_dweller_rad_resist'
    | 'wastelander_extra_move'
    | 'bos_armor_bonus'
    | 'ghoul_rad_immune'
    | 'super_mutant_melee_bonus';
}

export interface CharacterDefinition {
  id: string;
  name: string;
  origin: string;
  startingSpecial: SpecialStat[];
  startingLootIds: string[];
  startingCaps: number;
  startingHp: number;
  startingRadiation: number;
  carryLimit: number;
  trait: CharacterTrait;
  avatarIcon: string;
}

export interface QuestRequirement {
  caps?: number;
  itemIds?: string[];
  itemCategories?: LootCategory[];
  special?: SpecialStat[];
  factionId?: string;
  minFactionRank?: number;
  tileId?: string;
}

export interface QuestSkillCheck {
  stats: SpecialStat[];
  difficulty: number;
  assistAllowed: boolean;
}

export interface FactionShiftDelta {
  factionId: string;
  delta: number;
}

export interface QuestRewards {
  caps?: number;
  xp?: number;
  hpDelta?: number;
  radiationDelta?: number;
  influence?: number;
  lootDraws?: number;
  specificLootIds?: string[];
  gainSpecial?: SpecialStat;
  perkDraws?: number;
  factionShifts?: FactionShiftDelta[];
  coopProgressDelta?: number;
  hostilePowerDelta?: number;
  spawnEnemies?: ScenarioEnemyPlacement[];
}

export interface QuestOutcome {
  narrativeText: string;
  addQuestIds: string[];
  archiveQuestIds: string[];
  rewards: QuestRewards;
}

export interface QuestChoice {
  id: string;
  label: string;
  requirements?: QuestRequirement;
  skillCheck?: QuestSkillCheck;
  onSuccess: QuestOutcome;
  onFailure?: QuestOutcome;
}

export interface QuestTriggerCondition {
  type: 'location' | 'enemy_defeat' | 'faction_rank' | 'item' | 'immediate';
  targetId?: string;
  minCount?: number;
}

export interface QuestCard {
  id: string;
  deck: QuestDeckType;
  title: string;
  stage: number;
  factionTag?: string;
  promptText: string;
  triggerCondition?: QuestTriggerCondition;
  choices: QuestChoice[];
}

export interface EnemyToken {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  category: EnemyCategory;
  vulnerableZones: VatsZone[];
  hitsToDefeat: number;
  damage: number;
  traits: EnemyTrait[];
  xpReward: number;
  capsReward: number;
  lootRewardCount: number;
  spriteKey: string;
}

export interface WeaponStats {
  minRange: number;
  maxRange: number;
  bonusHits: number;
  ignoreArmor: boolean;
  bonusZones?: VatsZone[];
}

export interface ChemEffect {
  healHp?: number;
  healRad?: number;
  bonusAp?: number;
  bonusHits?: number;
  temporarySpecial?: SpecialStat[];
}

export interface CompanionEffect {
  passiveSummary: string;
  absorbDamage: number;
  extraCarryWeight: number;
}

export interface LootCard {
  id: string;
  name: string;
  category: LootCategory;
  slot: LootSlot;
  weight: number;
  capValue: number;
  rerollStats: SpecialStat[];
  armorValue: number;
  weaponStats?: WeaponStats;
  chemEffect?: ChemEffect;
  companionEffect?: CompanionEffect;
  isOneTimeUse: boolean;
  isPowerArmor: boolean;
  modCompatibleWith?: ('weapon' | 'armor' | 'apparel')[];
  description: string;
}

export interface PointOfInterest {
  type: PointOfInterestType;
  name: string;
  encounterDeck?: 'settlement' | 'wasteland';
  questIconTag?: string;
}

export interface TileDefinition {
  id: string;
  name: string;
  tier: TileTier;
  terrain: TerrainType;
  radiationAmount: number;
  moveCost: number;
  pointOfInterest: PointOfInterest | null;
  defaultEnemyCategory?: EnemyCategory;
  connectedEdges: [boolean, boolean, boolean, boolean, boolean, boolean];
}

// ----------------------------------------------------------------------------
// 3. RUNTIME BOARD, CARD & PLAYER INSTANCES
// ----------------------------------------------------------------------------

export interface EnemyInstance {
  instanceId: string;
  enemyId: string;
  name: string;
  level: 1 | 2 | 3;
  category: EnemyCategory;
  vulnerableZones: VatsZone[];
  hitsToDefeat: number;
  currentDamageTaken: number;
  damage: number;
  traits: EnemyTrait[];
  xpReward: number;
  capsReward: number;
  lootRewardCount: number;
  isTapped: boolean;
}

export type MapTokenType =
  | 'quest_marker'
  | 'caps_stash'
  | 'rad_barrel'
  | 'camp'
  | 'faction_star'
  | 'faction_shield';

export interface MapToken {
  instanceId: string;
  type: MapTokenType;
  label: string;
  refId?: string;
  ownerPlayerId?: string;
  value?: number;
}

export interface HexTile {
  id: string;
  name: string;
  q: number;
  r: number;
  tier: TileTier;
  terrain: TerrainType;
  radiationAmount: number;
  moveCost: number;
  isRevealed: boolean;
  rotation: 0 | 1 | 2 | 3 | 4 | 5;
  pointOfInterest: PointOfInterest | null;
  enemies: EnemyInstance[];
  tokens: MapToken[];
  connectedEdges: [boolean, boolean, boolean, boolean, boolean, boolean];
}

export interface LootInstance {
  instanceId: string;
  cardId: string;
  card: LootCard;
  attachedMods: LootCard[];
  isExhausted: boolean;
}

export interface PerkCard {
  id: string;
  name: string;
  description: string;
  triggerType: 'passive' | 'on_combat' | 'on_test' | 'once_per_turn';
  effectCode: string;
  isUsedThisTurn: boolean;
}

export interface AgendaCard {
  id: string;
  title: string;
  factionId: string;
  conditionDescription: string;
  influencePoints: number;
  isScored: boolean;
}

export interface MutationState {
  id: string;
  title: string;
  isRevealed: boolean;
  triggerRadThreshold: number;
  positiveEffect: string;
  negativeEffect: string;
  effectCode: string;
}

export interface PlayerInventory {
  equippedWeapon: LootInstance | null;
  equippedArmor: LootInstance | null;
  equippedApparel: LootInstance | null;
  companions: LootInstance[];
  backpack: LootInstance[];
  carryLimit: number;
  currentWeight: number;
}

/**
 * Player state invariant:
 * - Physical FFG HP track runs 0..16 (red peg down on damage, green rad peg up on radiation).
 * - Here `maxHp` is always strictly `16 - radiation`.
 * - `hp` represents remaining effective HP (`redPeg - greenPeg`), clamped to `[0, maxHp]`.
 * - A survivor dies and respawns at Crossroads/C.A.M.P. when `hp <= 0` or `radiation >= 16`.
 */
export interface PlayerState {
  id: string;
  nickname: string;
  characterId: string;
  characterName: string;
  avatarIcon: string;
  isConnected: boolean;
  position: HexCoord;
  hp: number;
  radiation: number;
  maxHp: number;
  caps: number;
  xp: number;
  special: SpecialStat[];
  perks: PerkCard[];
  inventory: PlayerInventory;
  agendas: AgendaCard[];
  hiddenAgendaCount: number;
  personalQuests: QuestCard[];
  hiddenPersonalQuestCount: number;
  mutation: MutationState | null;
  influencePoints: number;
  bonusMovesRemaining: number;
  temporaryCombatSpecial: SpecialStat[];
  temporaryBonusHits: number;
  usedTraitThisTurn: boolean;
  trait: CharacterTrait;
}

// ----------------------------------------------------------------------------
// 4. V.A.T.S. DICE, COMBAT, ENCOUNTER & ATOMIC BONDS STATE
// ----------------------------------------------------------------------------

export interface VatsDieFace {
  faceIndex: 0 | 1 | 2 | 3 | 4 | 5;
  zones: VatsZone[];
  enemyHits: number;
}

export interface VatsDieRoll {
  dieIndex: 0 | 1 | 2;
  face: VatsDieFace;
  lockedForReroll: boolean;
}

export interface CombatState {
  combatId: string;
  attackerPlayerId: string;
  assistPlayerId: string | null;
  targetCoord: HexCoord;
  enemy: EnemyInstance;
  dice: [VatsDieRoll, VatsDieRoll, VatsDieRoll];
  assistDieFace: VatsDieFace | null;
  rerollsRemaining: number;
  rerollSources: string[];
  playerHitsScored: number;
  incomingEnemyDamage: number;
  incomingRadiation: number;
  step: 'rolling' | 'rerolling' | 'resolved';
  enemyDefeated?: boolean;
  outcomeSummary?: string;
  rewardsGranted?: {
    xp: number;
    caps: number;
    lootNames: string[];
  };
}

export interface EncounterState {
  encounterId: string;
  playerId: string;
  questCard: QuestCard;
  selectedChoiceId: string | null;
  dice: [VatsDieRoll, VatsDieRoll, VatsDieRoll] | null;
  rerollsRemaining: number;
  specialBonusCount: number;
  totalScore?: number;
  skillCheckPassed?: boolean;
  step: 'choosing' | 'skill_check' | 'resolved';
  outcome: QuestOutcome | null;
}

export interface FactionTrackState {
  id: string;
  name: string;
  symbol: FactionSymbol;
  influencePosition: number;
  maxPosition: number;
  isLoyal: boolean;
}

export interface ActivationCard {
  id: string;
  title: string;
  activateCategories: EnemyCategory[];
  hostileFactionAdvance: number;
  eventText: string;
}

export interface CoopProgressShield {
  loyalFactionId: string;
  hostileFactionId: string;
  progressCurrent: number;
  progressTarget: number;
  hostilePowerPosition: number;
  hostilePowerLoseThreshold: number;
  activeGoalCardIds: string[];
  completedGoalCardIds: string[];
  campTokensOnMap: { q: number; r: number; placedByPlayerId: string }[];
  activationDeck: ActivationCard[];
  activationDiscard: ActivationCard[];
}

export interface GameLogEntry {
  id: string;
  timestamp: string;
  turn: number;
  playerId?: string;
  category: 'system' | 'action' | 'combat' | 'quest' | 'faction' | 'atomic_bonds';
  message: string;
}

export interface GameState {
  roomCode: string;
  scenarioId: string;
  scenarioName: string;
  isCooperative: boolean;
  turnNumber: number;
  phase: GamePhase;
  activePlayerId: string | null;
  turnOrder: string[];
  actionPointsRemaining: number;
  factions: {
    factionA: FactionTrackState;
    factionB: FactionTrackState;
  };
  coopShield: CoopProgressShield | null;
  board: Record<string, HexTile>; // key: "${q},${r}"
  players: Record<string, PlayerState>;
  decks: {
    activeQuestIds: string[];
    questArchiveIds: string[];
    questDiscardIds: string[];
    shopLootIds: string[];
    lootDeckIds: string[];
    lootDiscardIds: string[];
    encounterWastelandDeckIds: string[];
    encounterSettlementDeckIds: string[];
    workshopDeckIds: string[];
    perkDeckIds: string[];
    agendaDeckIds: string[];
    tilePools: Record<TileTier, string[]>;
  };
  activeCombat: CombatState | null;
  activeEncounter: EncounterState | null;
  lastFactionPhaseSummary: {
    round: number;
    factionADelta: number;
    factionBDelta: number;
    activationCardTitle?: string;
    details: string[];
  } | null;
  winner: {
    type: 'coop_victory' | 'coop_defeat' | 'competitive_victory';
    winnerPlayerIds: string[];
    reason: string;
  } | null;
  log: GameLogEntry[];
}

// ----------------------------------------------------------------------------
// 5. TEXAS HOLD'EM POKER MODULE TYPES
// ----------------------------------------------------------------------------

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';

export type CardRank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface PlayingCard {
  suit: Suit;
  rank: CardRank;
}

export type HoldemPhase =
  | 'waiting'
  | 'preflop'
  | 'flop'
  | 'turn'
  | 'river'
  | 'showdown';

export type HandCategory =
  | 'high_card'
  | 'one_pair'
  | 'two_pair'
  | 'three_of_a_kind'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'four_of_a_kind'
  | 'straight_flush'
  | 'royal_flush';

export interface EvaluatedHand {
  category: HandCategory;
  rankScore: number;
  bestFive: PlayingCard[];
  label: string;
}

export interface HoldemPlayerState {
  id: string;
  nickname: string;
  seatIndex: number;
  chips: number;
  currentBet: number;
  totalCommittedThisHand: number;
  holeCards: PlayingCard[];
  holeCardCount: number;
  hasFolded: boolean;
  isAllIn: boolean;
  hasActedThisRound: boolean;
  isConnected: boolean;
  lastActionLabel?: string;
  evaluatedHand?: EvaluatedHand;
}

export interface HoldemPot {
  amount: number;
  eligiblePlayerIds: string[];
}

export interface HoldemShowdownResult {
  potIndex: number;
  amount: number;
  winnerIds: string[];
  winningHand: EvaluatedHand | null;
}

export interface HoldemGameState {
  roomCode: string;
  handNumber: number;
  phase: HoldemPhase;
  startingChips: number;
  smallBlind: number;
  bigBlind: number;
  turnTimerSeconds: 0 | 30 | 60;
  turnDeadlineAt: number | null;
  dealerSeatIndex: number;
  smallBlindSeatIndex: number;
  bigBlindSeatIndex: number;
  activePlayerId: string | null;
  currentHighestBet: number;
  minRaiseAmount: number;
  communityCards: PlayingCard[];
  deck: PlayingCard[];
  deckCount: number;
  pots: HoldemPot[];
  players: Record<string, HoldemPlayerState>;
  seatOrder: string[];
  showdownResults: HoldemShowdownResult[];
  log: string[];
}

// ----------------------------------------------------------------------------
// 6. LOBBY HUB, ROOM PERSISTENCE & SOCKET.IO CONTRACTS
// ----------------------------------------------------------------------------

export interface LobbyPlayer {
  id: string;
  nickname: string;
  isHost: boolean;
  isConnected: boolean;
  selectedCharacterId: string | null;
  isReady: boolean;
}

export interface FalloutLobbySetup {
  scenarioId: string;
  isCooperative: boolean;
  loyalFactionId: string;
}

export interface HoldemLobbySetup {
  startingChips: number;
  smallBlind: number;
  bigBlind: number;
  turnTimerSeconds: 0 | 30 | 60;
}

export interface RoomState {
  roomCode: string;
  activeModule: GameModeModule;
  hostPlayerId: string;
  lobbyPlayers: Record<string, LobbyPlayer>;
  falloutSetup: FalloutLobbySetup;
  holdemSetup: HoldemLobbySetup;
  fallout: GameState | null;
  holdem: HoldemGameState | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoomAuthResponse {
  ok: boolean;
  room?: RoomState;
  playerId?: string;
  sessionToken?: string;
  error?: string;
}

export type FalloutActionPayload =
  | { type: 'ACTIVATE_MOVE' }
  | { type: 'MOVE'; targetCoord: HexCoord }
  | { type: 'EXPLORE'; targetCoord: HexCoord }
  | { type: 'START_FIGHT'; targetCoord: HexCoord; enemyInstanceId: string; assistPlayerId?: string }
  | { type: 'REROLL_VATS'; dieIndices: (0 | 1 | 2)[] }
  | { type: 'CONFIRM_VATS' }
  | { type: 'CLOSE_COMBAT' }
  | { type: 'START_ENCOUNTER'; questId?: string }
  | { type: 'CHOOSE_QUEST_OPTION'; choiceId: string }
  | { type: 'REROLL_SKILL_CHECK'; dieIndices: (0 | 1 | 2)[] }
  | { type: 'CONFIRM_SKILL_CHECK' }
  | { type: 'CLOSE_ENCOUNTER' }
  | { type: 'CAMP_REST' }
  | { type: 'SHOP_BUY'; lootId: string }
  | { type: 'SHOP_SELL'; lootInstanceId: string }
  | { type: 'EQUIP_LOOT'; lootInstanceId: string }
  | { type: 'USE_CHEM'; lootInstanceId: string }
  | { type: 'DISCARD_LOOT'; lootInstanceId: string }
  | { type: 'PLACE_CAMP_TOKEN' }
  | { type: 'FAST_TRAVEL_CAMP'; targetCoord: HexCoord }
  | { type: 'END_TURN' };

export type HoldemActionPayload =
  | { type: 'START_HAND' }
  | { type: 'FOLD' }
  | { type: 'CHECK' }
  | { type: 'CALL' }
  | { type: 'BET'; amount: number }
  | { type: 'RAISE'; totalBet: number }
  | { type: 'ALL_IN' }
  | { type: 'REBUY'; amount: number }
  | {
      type: 'UPDATE_SETTINGS';
      startingChips?: number;
      smallBlind?: number;
      bigBlind?: number;
      turnTimerSeconds?: 0 | 30 | 60;
    };

export interface ClientToServerEvents {
  'room:create': (
    payload: { nickname: string },
    callback: (res: RoomAuthResponse) => void
  ) => void;
  'room:join': (
    payload: { roomCode: string; nickname: string; sessionToken?: string },
    callback: (res: RoomAuthResponse) => void
  ) => void;
  'room:reconnect': (
    payload: { roomCode: string; sessionToken: string },
    callback: (res: RoomAuthResponse) => void
  ) => void;
  'room:leave': (callback?: (res: { ok: boolean }) => void) => void;
  'room:select_character': (
    payload: { characterId: string },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:toggle_ready': () => void;
  'room:switch_module': (
    payload: { module: GameModeModule },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:update_fallout_setup': (
    payload: Partial<FalloutLobbySetup>,
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:update_holdem_setup': (
    payload: Partial<HoldemLobbySetup>,
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'fallout:start_game': (
    payload: {
      scenarioId: string;
      isCooperative: boolean;
      loyalFactionId?: string;
    },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'fallout:action': (
    payload: FalloutActionPayload,
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'player_action': (
    payload: FalloutActionPayload,
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'holdem:start_table': (
    payload: {
      startingChips: number;
      smallBlind: number;
      bigBlind: number;
      turnTimerSeconds?: 0 | 30 | 60;
    },
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'holdem:action': (
    payload: HoldemActionPayload,
    callback?: (res: { ok: boolean; error?: string }) => void
  ) => void;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomState) => void;
  'room:error': (payload: { message: string }) => void;
  'catalog:metadata': (payload: {
    scenarios: ScenarioDefinition[];
    characters: CharacterDefinition[];
    lootById: Record<string, LootCard>;
    questsById: Record<string, QuestCard>;
    tilesById: Record<string, TileDefinition>;
  }) => void;
}
