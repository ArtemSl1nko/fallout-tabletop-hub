import type {
  CardRank,
  SpecialStat,
  Suit,
  VatsDieFace,
} from './types';

export const MAX_BASE_HP = 16;
export const DEFAULT_ACTION_POINTS = 2;
export const DEFAULT_SHOP_SIZE = 4;
export const DEFAULT_MUTATION_RAD_THRESHOLD = 5;

export const SPECIAL_LETTERS: readonly SpecialStat[] = [
  'S',
  'P',
  'E',
  'C',
  'I',
  'A',
  'L',
] as const;

export const SPECIAL_NAMES: Record<SpecialStat, string> = {
  S: 'Strength',
  P: 'Perception',
  E: 'Endurance',
  C: 'Charisma',
  I: 'Intelligence',
  A: 'Agility',
  L: 'Luck',
};

/**
 * 6-sided V.A.T.S. die face distribution across the 3 anatomical V.A.T.S. zones
 * ('head' | 'torso' | 'legs') and enemy counter-attack hit pips.
 */
export const VATS_DIE_FACES: readonly VatsDieFace[] = [
  { faceIndex: 0, zones: ['head'], enemyHits: 2 },
  { faceIndex: 1, zones: ['head', 'torso'], enemyHits: 1 },
  { faceIndex: 2, zones: ['torso'], enemyHits: 1 },
  { faceIndex: 3, zones: ['torso', 'legs'], enemyHits: 1 },
  { faceIndex: 4, zones: ['legs'], enemyHits: 0 },
  { faceIndex: 5, zones: ['head', 'torso', 'legs'], enemyHits: 0 },
] as const;

export const POKER_SUITS: readonly Suit[] = [
  'spades',
  'hearts',
  'diamonds',
  'clubs',
] as const;

export const POKER_RANKS: readonly CardRank[] = [
  2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
] as const;

export interface PerkTemplate {
  id: string;
  name: string;
  description: string;
  triggerType: 'passive' | 'on_combat' | 'on_test' | 'once_per_turn';
  effectCode: string;
}

export const PERK_TEMPLATES: readonly PerkTemplate[] = [
  {
    id: 'perk_bloody_mess',
    name: 'Кровавая баня',
    description: '+1 прямое попадание в каждом бою V.A.T.S.',
    triggerType: 'on_combat',
    effectCode: 'combat_bonus_hit',
  },
  {
    id: 'perk_strong_back',
    name: 'Крепкий хребет',
    description: '+2 к максимальному лимиту веса инвентаря.',
    triggerType: 'passive',
    effectCode: 'carry_limit_plus_2',
  },
  {
    id: 'perk_toughness',
    name: 'Стойкость',
    description: 'Снижает входящий урон в бою на 1.',
    triggerType: 'on_combat',
    effectCode: 'armor_plus_1',
  },
  {
    id: 'perk_action_boy',
    name: 'Живчик',
    description: '+1 очко движения (MP) при активации действия Движение.',
    triggerType: 'passive',
    effectCode: 'move_plus_1',
  },
  {
    id: 'perk_rad_resistant',
    name: 'Сопротивление радиации',
    description: 'Снижает получаемую радиацию на 1.',
    triggerType: 'passive',
    effectCode: 'rad_resist_1',
  },
  {
    id: 'perk_educator',
    name: 'Образованный',
    description: '+1 к результату всех проверок навыков S.P.E.C.I.A.L.',
    triggerType: 'on_test',
    effectCode: 'skill_check_plus_1',
  },
] as const;
