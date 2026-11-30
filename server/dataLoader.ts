import fs from 'fs';
import path from 'path';
import type {
  CharacterDefinition,
  EnemyToken,
  LootCard,
  QuestCard,
  ScenarioDefinition,
  TileDefinition,
} from '../shared/types';

export interface GameDataCatalog {
  scenarios: ScenarioDefinition[];
  scenariosById: Record<string, ScenarioDefinition>;
  characters: CharacterDefinition[];
  charactersById: Record<string, CharacterDefinition>;
  quests: QuestCard[];
  questsById: Record<string, QuestCard>;
  loot: LootCard[];
  lootById: Record<string, LootCard>;
  enemies: EnemyToken[];
  enemiesById: Record<string, EnemyToken>;
  tiles: TileDefinition[];
  tilesById: Record<string, TileDefinition>;
}

function resolveDataDir(): string {
  const candidates = [
    path.resolve(__dirname, 'data'),
    path.resolve(__dirname, '../data'),
    path.resolve(__dirname, '../../data'),
    path.resolve(process.cwd(), 'server/data'),
    path.resolve(process.cwd(), 'data'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(dir) && fs.existsSync(path.join(dir, 'scenarios.json'))) {
      return dir;
    }
  }
  throw new Error(
    `Unable to locate server/data directory. Checked: ${candidates.join(', ')}`
  );
}

function loadJsonArray<T extends { id: string }>(
  dataDir: string,
  filename: string
): { list: T[]; byId: Record<string, T> } {
  const fullPath = path.join(dataDir, filename);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing required data file: ${fullPath}`);
  }
  const raw = fs.readFileSync(fullPath, 'utf-8');
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(`Data file ${filename} must contain a JSON array`);
  }

  const byId: Record<string, T> = {};
  const list: T[] = [];
  for (const entry of parsed) {
    if (
      typeof entry !== 'object' ||
      entry === null ||
      typeof (entry as { id?: unknown }).id !== 'string'
    ) {
      throw new Error(`Invalid entry without string "id" in ${filename}`);
    }
    const item = entry as T;
    if (byId[item.id]) {
      throw new Error(`Duplicate id "${item.id}" in ${filename}`);
    }
    byId[item.id] = item;
    list.push(item);
  }
  return { list, byId };
}

export function loadGameDataCatalog(): GameDataCatalog {
  const dataDir = resolveDataDir();
  const scenarios = loadJsonArray<ScenarioDefinition>(dataDir, 'scenarios.json');
  const characters = loadJsonArray<CharacterDefinition>(dataDir, 'characters.json');
  const quests = loadJsonArray<QuestCard>(dataDir, 'quests.json');
  const loot = loadJsonArray<LootCard>(dataDir, 'loot.json');
  const enemies = loadJsonArray<EnemyToken>(dataDir, 'enemies.json');
  const tiles = loadJsonArray<TileDefinition>(dataDir, 'tiles.json');

  return {
    scenarios: scenarios.list,
    scenariosById: scenarios.byId,
    characters: characters.list,
    charactersById: characters.byId,
    quests: quests.list,
    questsById: quests.byId,
    loot: loot.list,
    lootById: loot.byId,
    enemies: enemies.list,
    enemiesById: enemies.byId,
    tiles: tiles.list,
    tilesById: tiles.byId,
  };
}
