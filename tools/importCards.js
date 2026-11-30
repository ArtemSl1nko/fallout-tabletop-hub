#!/usr/bin/env node
/**
 * Fallout: The Board Game PnP Card Importer & Schema Validator
 *
 * Converts raw CSV or structured TXT/JSON card files into validated JSON
 * databases in `server/data/` matching `shared/types.ts` (Stage 1 schema).
 *
 * Usage:
 *   node tools/importCards.js --type quests --input ./raw/quests.csv [--merge]
 *   node tools/importCards.js --type loot --input ./raw/loot.txt [--merge]
 *   node tools/importCards.js --type validate
 *   node tools/importCards.js --help
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'server', 'data');

const VALID_SPECIAL = new Set(['S', 'P', 'E', 'C', 'I', 'A', 'L']);
const VALID_VATS_ZONES = new Set(['head', 'torso', 'legs']);
const VALID_ENEMY_TRAITS = new Set([
  'aggressive',
  'armored',
  'irradiated',
  'ranged',
  'retreat',
]);
const VALID_ENEMY_CATEGORIES = new Set([
  'creature',
  'human',
  'robot',
  'super_mutant',
  'synth',
  'ghoul',
  'boss',
]);
const VALID_QUEST_DECKS = new Set([
  'main',
  'side',
  'personal',
  'faction',
  'location',
]);
const VALID_LOOT_CATEGORIES = new Set([
  'weapon',
  'armor',
  'companion',
  'chem',
  'apparel',
  'mod',
]);
const VALID_LOOT_SLOTS = new Set([
  'weapon',
  'armor',
  'apparel',
  'companion',
  'consumable',
  'attachment',
]);
const VALID_TILE_TIERS = new Set(['crossroads', 'green', 'red', 'vault']);
const VALID_TERRAINS = new Set(['normal', 'difficult', 'irradiated']);

const DEFAULT_SLOT_BY_CATEGORY = {
  weapon: 'weapon',
  armor: 'armor',
  apparel: 'apparel',
  companion: 'companion',
  chem: 'consumable',
  mod: 'attachment',
};

function printHelp() {
  console.log(`
Fallout PnP Card Converter & Validator (tools/importCards.js)

Команды:
  node tools/importCards.js --type <type> --input <file> [--merge] [--allow-missing-links]
  node tools/importCards.js --type validate

Типы (--type):
  quests | loot | enemies | tiles | characters | scenarios | validate

Флаги:
  --input <path>          Путь к CSV, TXT или JSON файлу
  --merge                 Объединить с существующим server/data/<type>.json (по id)
  --allow-missing-links   Не прерывать сохранение при битых ссылках nextCards (только предупреждение)
  --help                  Показать эту справку

Формат CSV для quests:
  id,deck,title,stage,factionTag,promptText,triggerType,triggerTarget,choiceId,choiceLabel,reqCaps,reqSpecial,skillStats,skillDiff,successText,successXp,successCaps,successLootDraws,successCoopDelta,nextCards,archiveCards,failText,failHp,failRad,failHostileDelta,failNextCards
  (Поддерживаются как несколько строк с одинаковым id, так и колонки choice1_*, choice2_*)

Формат TXT (блоки разделяются строкой ===):
  id: quest_001
  deck: main
  title: Название
  stage: 1
  promptText: Текст завязки
  choice1_label: Вариант А
  choice1_skillStats: C,I
  choice1_skillDiff: 3
  choice1_successText: Успех!
  choice1_nextCards: quest_002
  choice1_archiveCards: quest_001
  ===
`);
}

function parseCliArgs(argv) {
  const args = {
    type: '',
    input: '',
    merge: false,
    allowMissingLinks: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--help' || token === '-h') args.help = true;
    else if (token === '--merge') args.merge = true;
    else if (token === '--allow-missing-links') args.allowMissingLinks = true;
    else if (token === '--type' && argv[i + 1]) args.type = argv[++i].trim();
    else if (token === '--input' && argv[i + 1]) args.input = argv[++i].trim();
  }
  return args;
}

function splitList(val) {
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim()).filter(Boolean);
  }
  if (val === undefined || val === null) return [];
  return String(val)
    .split(/[|;,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function toInt(val, fallback = 0) {
  if (val === undefined || val === null || val === '') return fallback;
  const num = Number(val);
  return Number.isFinite(num) ? Math.trunc(num) : fallback;
}

function toBool(val, fallback = false) {
  if (typeof val === 'boolean') return val;
  if (val === undefined || val === null || val === '') return fallback;
  const norm = String(val).trim().toLowerCase();
  return norm === 'true' || norm === '1' || norm === 'yes' || norm === 'да';
}

function detectCsvDelimiter(headerLine) {
  let commas = 0;
  let semis = 0;
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch === ',') commas++;
    else if (!inQuotes && ch === ';') semis++;
  }
  return semis > commas ? ';' : ',';
}

function parseCsv(content) {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const firstNewline = normalized.indexOf('\n');
  const firstLine =
    firstNewline === -1 ? normalized : normalized.slice(0, firstNewline);
  const delimiter = detectCsvDelimiter(firstLine);

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = '';
      } else if (ch === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell !== '')) {
          rows.push(row);
        }
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) {
      rows.push(row);
    }
  }

  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  const objects = [];
  for (let r = 1; r < rows.length; r++) {
    const obj = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = rows[r][c] !== undefined ? rows[r][c] : '';
    }
    objects.push(obj);
  }
  return objects;
}

function parseTextBlocks(content) {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const blocks = normalized
    .split(/\n(?:===+|---+)\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block) => {
    const obj = {};
    let currentKey = null;
    for (const rawLine of block.split('\n')) {
      const line = rawLine.trimEnd();
      if (!line || line.trim().startsWith('#')) continue;
      const match = line.match(/^([a-zA-Z0-9_]+)\s*:\s*(.*)$/);
      if (match) {
        currentKey = match[1];
        obj[currentKey] = match[2].trim();
      } else if (currentKey) {
        obj[currentKey] = `${obj[currentKey]}\n${line.trim()}`.trim();
      }
    }
    return obj;
  });
}

function buildOutcomeFromPrefix(row, prefix) {
  const get = (suffix) =>
    row[`${prefix}${suffix}`] !== undefined
      ? row[`${prefix}${suffix}`]
      : row[suffix.charAt(0).toLowerCase() + suffix.slice(1)];

  const narrativeText = String(
    row[`${prefix}Text`] ?? row[`${prefix}_text`] ?? ''
  ).trim();
  const addQuestIds = splitList(
    row[`${prefix}NextCards`] ??
      row[`${prefix}_nextCards`] ??
      row[`${prefix}AddQuestIds`] ??
      row[`${prefix}_addQuestIds`] ??
      (prefix === 'success' ? row.nextCards ?? row.addQuestIds : '')
  );
  const archiveQuestIds = splitList(
    row[`${prefix}ArchiveCards`] ??
      row[`${prefix}_archiveCards`] ??
      row[`${prefix}ArchiveQuestIds`] ??
      (prefix === 'success' ? row.archiveCards ?? row.archiveQuestIds : '')
  );

  const rewards = {};
  const xp = toInt(row[`${prefix}Xp`] ?? row[`${prefix}_xp`], 0);
  const caps = toInt(row[`${prefix}Caps`] ?? row[`${prefix}_caps`], 0);
  const hpDelta = toInt(
    row[`${prefix}Hp`] ?? row[`${prefix}_hp`] ?? row[`${prefix}HpDelta`],
    0
  );
  const radiationDelta = toInt(
    row[`${prefix}Rad`] ?? row[`${prefix}_rad`] ?? row[`${prefix}RadiationDelta`],
    0
  );
  const influence = toInt(
    row[`${prefix}Influence`] ?? row[`${prefix}_influence`],
    0
  );
  const lootDraws = toInt(
    row[`${prefix}LootDraws`] ?? row[`${prefix}_lootDraws`],
    0
  );
  const coopProgressDelta = toInt(
    row[`${prefix}CoopDelta`] ?? row[`${prefix}_coopDelta`],
    0
  );
  const hostilePowerDelta = toInt(
    row[`${prefix}HostileDelta`] ?? row[`${prefix}_hostileDelta`],
    0
  );
  const specificLootIds = splitList(
    row[`${prefix}SpecificLootIds`] ?? row[`${prefix}_specificLootIds`]
  );
  const gainSpecial = String(
    row[`${prefix}GainSpecial`] ?? row[`${prefix}_gainSpecial`] ?? ''
  )
    .trim()
    .toUpperCase();

  if (xp !== 0) rewards.xp = xp;
  if (caps !== 0) rewards.caps = caps;
  if (hpDelta !== 0) rewards.hpDelta = hpDelta;
  if (radiationDelta !== 0) rewards.radiationDelta = radiationDelta;
  if (influence !== 0) rewards.influence = influence;
  if (lootDraws !== 0) rewards.lootDraws = lootDraws;
  if (coopProgressDelta !== 0) rewards.coopProgressDelta = coopProgressDelta;
  if (hostilePowerDelta !== 0) rewards.hostilePowerDelta = hostilePowerDelta;
  if (specificLootIds.length > 0) rewards.specificLootIds = specificLootIds;
  if (gainSpecial) rewards.gainSpecial = gainSpecial;

  const factionShiftRaw = String(
    row[`${prefix}FactionShifts`] ?? row[`${prefix}_factionShifts`] ?? ''
  ).trim();
  if (factionShiftRaw) {
    rewards.factionShifts = factionShiftRaw.split(';').map((pair) => {
      const [factionId, deltaStr] = pair.split(':').map((s) => s.trim());
      return { factionId, delta: toInt(deltaStr, 0) };
    });
  }

  void get;

  return {
    narrativeText: narrativeText || 'Результат разыгран.',
    addQuestIds,
    archiveQuestIds,
    rewards,
  };
}

function buildChoiceFromFields(row, prefix = '') {
  const p = prefix ? `${prefix}_` : '';
  const label = String(row[`${p}label`] ?? row[`${p}choiceLabel`] ?? '').trim();
  if (!label) return null;

  const choiceId =
    String(row[`${p}id`] ?? row[`${p}choiceId`] ?? '').trim() ||
    `${row.id}_${prefix || 'choice'}`;

  const reqCaps = toInt(row[`${p}reqCaps`], 0);
  const reqSpecial = splitList(row[`${p}reqSpecial`]).map((s) => s.toUpperCase());
  const reqItemIds = splitList(row[`${p}reqItemIds`]);

  const requirements = {};
  if (reqCaps > 0) requirements.caps = reqCaps;
  if (reqSpecial.length > 0) requirements.special = reqSpecial;
  if (reqItemIds.length > 0) requirements.itemIds = reqItemIds;

  const skillStats = splitList(row[`${p}skillStats`]).map((s) => s.toUpperCase());
  const skillDiff = toInt(row[`${p}skillDiff`], 0);
  const skillCheck =
    skillStats.length > 0 && skillDiff > 0
      ? {
          stats: skillStats,
          difficulty: skillDiff,
          assistAllowed: toBool(row[`${p}assistAllowed`], true),
        }
      : undefined;

  const onSuccess = buildOutcomeFromPrefix(row, `${p}success`);
  const hasFailure =
    skillCheck !== undefined ||
    Boolean(row[`${p}failText`] || row[`${p}fail_text`]);
  const onFailure = hasFailure
    ? buildOutcomeFromPrefix(row, `${p}fail`)
    : undefined;

  const choice = {
    id: choiceId,
    label,
    onSuccess,
  };
  if (Object.keys(requirements).length > 0) choice.requirements = requirements;
  if (skillCheck) choice.skillCheck = skillCheck;
  if (onFailure) choice.onFailure = onFailure;
  return choice;
}

function convertRawQuests(rows) {
  const grouped = new Map();
  for (const row of rows) {
    const id = String(row.id ?? '').trim();
    if (!id) continue;

    if (!grouped.has(id)) {
      const quest = {
        id,
        deck: String(row.deck ?? 'side').trim(),
        title: String(row.title ?? id).trim(),
        stage: toInt(row.stage, 1),
        promptText: String(row.promptText ?? '').trim(),
        choices: [],
      };
      if (row.factionTag) quest.factionTag = String(row.factionTag).trim();
      if (row.triggerType) {
        quest.triggerCondition = {
          type: String(row.triggerType).trim(),
          ...(row.triggerTarget
            ? { targetId: String(row.triggerTarget).trim() }
            : {}),
        };
      }
      grouped.set(id, quest);
    }

    const quest = grouped.get(id);
    // Support multi-choice columns (choice1_*, choice2_*, choice3_*) OR one-choice-per-row
    let addedNumbered = false;
    for (let idx = 1; idx <= 4; idx++) {
      const numberedChoice = buildChoiceFromFields(row, `choice${idx}`);
      if (numberedChoice) {
        quest.choices.push(numberedChoice);
        addedNumbered = true;
      }
    }
    if (!addedNumbered) {
      const singleChoice = buildChoiceFromFields(row, '');
      if (singleChoice) {
        quest.choices.push(singleChoice);
      }
    }
  }
  return Array.from(grouped.values());
}

function convertRawLoot(rows) {
  return rows.map((row) => {
    const category = String(row.category ?? 'weapon').trim();
    const slot =
      String(row.slot ?? '').trim() ||
      DEFAULT_SLOT_BY_CATEGORY[category] ||
      'consumable';

    const card = {
      id: String(row.id ?? '').trim(),
      name: String(row.name ?? '').trim(),
      category,
      slot,
      weight: toInt(row.weight, 1),
      capValue: toInt(row.capValue, 1),
      rerollStats: splitList(row.rerollStats).map((s) => s.toUpperCase()),
      armorValue: toInt(row.armorValue, 0),
      isOneTimeUse: toBool(row.isOneTimeUse, category === 'chem'),
      isPowerArmor: toBool(row.isPowerArmor, false),
      description: String(row.description ?? '').trim(),
    };

    if (category === 'weapon' || row.maxRange !== undefined && row.maxRange !== '') {
      card.weaponStats = {
        minRange: toInt(row.minRange, 0),
        maxRange: toInt(row.maxRange, 0),
        bonusHits: toInt(row.bonusHits, 0),
        ignoreArmor: toBool(row.ignoreArmor, false),
        ...(splitList(row.bonusZones).length > 0
          ? { bonusZones: splitList(row.bonusZones) }
          : {}),
      };
    }

    if (
      category === 'chem' &&
      (row.healHp || row.healRad || row.bonusAp || row.chemBonusHits || row.temporarySpecial)
    ) {
      card.chemEffect = {};
      if (toInt(row.healHp, 0) !== 0) card.chemEffect.healHp = toInt(row.healHp, 0);
      if (toInt(row.healRad, 0) !== 0) card.chemEffect.healRad = toInt(row.healRad, 0);
      if (toInt(row.bonusAp, 0) !== 0) card.chemEffect.bonusAp = toInt(row.bonusAp, 0);
      if (toInt(row.chemBonusHits, 0) !== 0) {
        card.chemEffect.bonusHits = toInt(row.chemBonusHits, 0);
      }
      if (splitList(row.temporarySpecial).length > 0) {
        card.chemEffect.temporarySpecial = splitList(row.temporarySpecial).map((s) =>
          s.toUpperCase()
        );
      }
    }

    if (category === 'companion' || row.passiveSummary) {
      card.companionEffect = {
        passiveSummary: String(row.passiveSummary ?? '').trim(),
        absorbDamage: toInt(row.absorbDamage, 0),
        extraCarryWeight: toInt(row.extraCarryWeight, 0),
      };
    }

    if (splitList(row.modCompatibleWith).length > 0) {
      card.modCompatibleWith = splitList(row.modCompatibleWith);
    }

    return card;
  });
}

function convertRawEnemies(rows) {
  return rows.map((row) => ({
    id: String(row.id ?? '').trim(),
    name: String(row.name ?? '').trim(),
    level: Math.max(1, Math.min(3, toInt(row.level, 1))),
    category: String(row.category ?? 'creature').trim(),
    vulnerableZones: splitList(row.vulnerableZones).map((z) => z.toLowerCase()),
    hitsToDefeat: toInt(row.hitsToDefeat, Math.max(1, toInt(row.level, 1))),
    damage: toInt(row.damage, Math.max(1, toInt(row.level, 1))),
    traits: splitList(row.traits).map((t) => t.toLowerCase()),
    xpReward: toInt(row.xpReward, 1),
    capsReward: toInt(row.capsReward, 0),
    lootRewardCount: toInt(row.lootRewardCount, 0),
    spriteKey: String(row.spriteKey ?? row.id ?? 'enemy').trim(),
  }));
}

function convertRawTiles(rows) {
  return rows.map((row) => {
    const edgesRaw = splitList(row.connectedEdges);
    const connectedEdges =
      edgesRaw.length === 6
        ? edgesRaw.map((e) => toBool(e, true))
        : [true, true, true, true, true, true];

    const poiName = String(row.poiName ?? '').trim();
    const poiType = String(row.poiType ?? '').trim();
    const pointOfInterest =
      poiName || poiType
        ? {
            type: poiType || 'wasteland',
            name: poiName || 'Локация',
            ...(row.encounterDeck
              ? { encounterDeck: String(row.encounterDeck).trim() }
              : {}),
            ...(row.questIconTag
              ? { questIconTag: String(row.questIconTag).trim() }
              : {}),
          }
        : null;

    const tile = {
      id: String(row.id ?? '').trim(),
      name: String(row.name ?? '').trim(),
      tier: String(row.tier ?? 'green').trim(),
      terrain: String(row.terrain ?? 'normal').trim(),
      radiationAmount: toInt(row.radiationAmount, 0),
      moveCost: toInt(row.moveCost, row.terrain === 'difficult' ? 2 : 1),
      pointOfInterest,
      connectedEdges,
    };
    if (row.defaultEnemyCategory) {
      tile.defaultEnemyCategory = String(row.defaultEnemyCategory).trim();
    }
    return tile;
  });
}

function convertRawCharacters(rows) {
  return rows.map((row) => ({
    id: String(row.id ?? '').trim(),
    name: String(row.name ?? '').trim(),
    origin: String(row.origin ?? 'Wasteland').trim(),
    startingSpecial: splitList(row.startingSpecial).map((s) => s.toUpperCase()),
    startingLootIds: splitList(row.startingLootIds),
    startingCaps: toInt(row.startingCaps, 3),
    startingHp: toInt(row.startingHp, 16),
    startingRadiation: toInt(row.startingRadiation, 0),
    carryLimit: toInt(row.carryLimit, 4),
    trait: {
      name: String(row.traitName ?? 'Выживший').trim(),
      description: String(row.traitDescription ?? '').trim(),
      effectCode: String(row.traitEffectCode ?? 'wastelander_extra_move').trim(),
    },
    avatarIcon: String(row.avatarIcon ?? 'wasteland_ranger').trim(),
  }));
}

function validateCatalog(catalog) {
  const errors = [];
  const brokenLinks = [];

  const checkDupes = (arr, label) => {
    const seen = new Set();
    for (const item of arr) {
      if (!item || typeof item.id !== 'string' || item.id.trim() === '') {
        errors.push(`[${label}] Найдена запись без строкового поля "id".`);
        continue;
      }
      if (seen.has(item.id)) {
        errors.push(`[${label}] Дублирующийся id "${item.id}".`);
      }
      seen.add(item.id);
    }
    return seen;
  };

  const questIds = checkDupes(catalog.quests, 'quests.json');
  const lootIds = checkDupes(catalog.loot, 'loot.json');
  const enemyIds = checkDupes(catalog.enemies, 'enemies.json');
  const tileIds = checkDupes(catalog.tiles, 'tiles.json');
  checkDupes(catalog.characters, 'characters.json');
  checkDupes(catalog.scenarios, 'scenarios.json');

  // 1. Validate Quests + nextCards / addQuestIds / archiveQuestIds links
  for (const q of catalog.quests) {
    if (!VALID_QUEST_DECKS.has(q.deck)) {
      errors.push(`[quests:${q.id}] Недопустимая колода "${q.deck}".`);
    }
    if (!q.title || !q.promptText) {
      errors.push(`[quests:${q.id}] Пустой title или promptText.`);
    }
    if (!Array.isArray(q.choices) || q.choices.length === 0) {
      errors.push(`[quests:${q.id}] У квеста должен быть хотя бы 1 вариант выбора.`);
      continue;
    }
    for (const ch of q.choices) {
      if (!ch.id || !ch.label) {
        errors.push(`[quests:${q.id}] Вариант выбора без id или label.`);
      }
      if (ch.skillCheck) {
        for (const st of ch.skillCheck.stats ?? []) {
          if (!VALID_SPECIAL.has(st)) {
            errors.push(`[quests:${q.id}/${ch.id}] Неверная буква S.P.E.C.I.A.L.: "${st}".`);
          }
        }
        if (typeof ch.skillCheck.difficulty !== 'number' || ch.skillCheck.difficulty < 1) {
          errors.push(`[quests:${q.id}/${ch.id}] Неверная сложность проверки.`);
        }
      }

      const checkOutcome = (out, branchName) => {
        if (!out) return;
        for (const nextId of out.addQuestIds ?? []) {
          if (!questIds.has(nextId)) {
            brokenLinks.push(
              `[quests:${q.id}/${ch.id}.${branchName}] Битая ссылка nextCards/addQuestIds -> "${nextId}" не найдена в quests.json.`
            );
          }
        }
        for (const archId of out.archiveQuestIds ?? []) {
          if (!questIds.has(archId)) {
            brokenLinks.push(
              `[quests:${q.id}/${ch.id}.${branchName}] Битая ссылка archiveQuestIds -> "${archId}" не найдена в quests.json.`
            );
          }
        }
        for (const lid of out.rewards?.specificLootIds ?? []) {
          if (!lootIds.has(lid)) {
            brokenLinks.push(
              `[quests:${q.id}/${ch.id}.${branchName}] Битая ссылка specificLootIds -> "${lid}" не найдена в loot.json.`
            );
          }
        }
        for (const sp of out.rewards?.spawnEnemies ?? []) {
          if (!enemyIds.has(sp.enemyId)) {
            brokenLinks.push(
              `[quests:${q.id}/${ch.id}.${branchName}] Битая ссылка spawnEnemies -> "${sp.enemyId}" не найдена в enemies.json.`
            );
          }
        }
      };

      checkOutcome(ch.onSuccess, 'onSuccess');
      checkOutcome(ch.onFailure, 'onFailure');
    }

    if (
      q.triggerCondition?.type === 'location' &&
      q.triggerCondition.targetId &&
      !tileIds.has(q.triggerCondition.targetId)
    ) {
      brokenLinks.push(
        `[quests:${q.id}] Битая ссылка triggerCondition.targetId -> "${q.triggerCondition.targetId}" не найдена в tiles.json.`
      );
    }
  }

  // 2. Validate Loot
  for (const l of catalog.loot) {
    if (!VALID_LOOT_CATEGORIES.has(l.category)) {
      errors.push(`[loot:${l.id}] Недопустимая категория "${l.category}".`);
    }
    if (!VALID_LOOT_SLOTS.has(l.slot)) {
      errors.push(`[loot:${l.id}] Недопустимый слот "${l.slot}".`);
    }
    for (const st of l.rerollStats ?? []) {
      if (!VALID_SPECIAL.has(st)) {
        errors.push(`[loot:${l.id}] Недопустимый rerollStat "${st}".`);
      }
    }
    if (typeof l.capValue !== 'number' || l.capValue < 0) {
      errors.push(`[loot:${l.id}] Некорректная цена capValue.`);
    }
  }

  // 3. Validate Enemies
  for (const e of catalog.enemies) {
    if (![1, 2, 3].includes(e.level)) {
      errors.push(`[enemies:${e.id}] Уровень врага должен быть 1, 2 или 3.`);
    }
    if (!VALID_ENEMY_CATEGORIES.has(e.category)) {
      errors.push(`[enemies:${e.id}] Недопустимая категория "${e.category}".`);
    }
    if (!Array.isArray(e.vulnerableZones) || e.vulnerableZones.length === 0) {
      errors.push(`[enemies:${e.id}] У врага должна быть хотя бы 1 уязвимая зона V.A.T.S.`);
    } else {
      for (const z of e.vulnerableZones) {
        if (!VALID_VATS_ZONES.has(z)) {
          errors.push(`[enemies:${e.id}] Недопустимая зона V.A.T.S. "${z}".`);
        }
      }
    }
    for (const tr of e.traits ?? []) {
      if (!VALID_ENEMY_TRAITS.has(tr)) {
        errors.push(`[enemies:${e.id}] Недопустимое свойство "${tr}".`);
      }
    }
  }

  // 4. Validate Tiles
  for (const t of catalog.tiles) {
    if (!VALID_TILE_TIERS.has(t.tier)) {
      errors.push(`[tiles:${t.id}] Недопустимый tier "${t.tier}".`);
    }
    if (!VALID_TERRAINS.has(t.terrain)) {
      errors.push(`[tiles:${t.id}] Недопустимый terrain "${t.terrain}".`);
    }
  }

  // 5. Validate Characters
  for (const c of catalog.characters) {
    for (const st of c.startingSpecial ?? []) {
      if (!VALID_SPECIAL.has(st)) {
        errors.push(`[characters:${c.id}] Неверная буква S.P.E.C.I.A.L. "${st}".`);
      }
    }
    for (const lid of c.startingLootIds ?? []) {
      if (!lootIds.has(lid)) {
        brokenLinks.push(
          `[characters:${c.id}] Битая ссылка startingLootIds -> "${lid}" не найдена в loot.json.`
        );
      }
    }
  }

  // 6. Validate Scenarios
  for (const sc of catalog.scenarios) {
    for (const qid of sc.initialQuestIds ?? []) {
      if (!questIds.has(qid)) {
        brokenLinks.push(
          `[scenarios:${sc.id}] Битая ссылка initialQuestIds -> "${qid}" не найдена в quests.json.`
        );
      }
    }
    for (const mp of sc.mapLayout ?? []) {
      if (mp.tileId && !tileIds.has(mp.tileId)) {
        brokenLinks.push(
          `[scenarios:${sc.id}] Битая ссылка mapLayout.tileId -> "${mp.tileId}" не найдена в tiles.json.`
        );
      }
    }
    for (const en of sc.initialEnemies ?? []) {
      if (!enemyIds.has(en.enemyId)) {
        brokenLinks.push(
          `[scenarios:${sc.id}] Битая ссылка initialEnemies -> "${en.enemyId}" не найдена в enemies.json.`
        );
      }
    }
  }

  return { errors, brokenLinks };
}

function loadExistingDataFile(filename) {
  const fullPath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(fullPath)) return [];
  const raw = fs.readFileSync(fullPath, 'utf-8');
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

function mergeById(existing, incoming) {
  const map = new Map();
  for (const item of existing) {
    if (item && item.id) map.set(item.id, item);
  }
  for (const item of incoming) {
    if (item && item.id) map.set(item.id, item);
  }
  return Array.from(map.values());
}

function main() {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help || !args.type) {
    printHelp();
    process.exit(args.help ? 0 : 1);
  }

  const existingCatalog = {
    quests: loadExistingDataFile('quests.json'),
    loot: loadExistingDataFile('loot.json'),
    enemies: loadExistingDataFile('enemies.json'),
    tiles: loadExistingDataFile('tiles.json'),
    characters: loadExistingDataFile('characters.json'),
    scenarios: loadExistingDataFile('scenarios.json'),
  };

  if (args.type === 'validate') {
    const { errors, brokenLinks } = validateCatalog(existingCatalog);
    if (errors.length === 0 && brokenLinks.length === 0) {
      console.log('✓ Все JSON-файлы в server/data/ валидны, битых ссылок нет.');
      process.exit(0);
    }
    errors.forEach((e) => console.error(`ERROR: ${e}`));
    brokenLinks.forEach((b) => console.error(`BROKEN LINK: ${b}`));
    process.exit(1);
  }

  const supportedTypes = ['quests', 'loot', 'enemies', 'tiles', 'characters', 'scenarios'];
  if (!supportedTypes.includes(args.type)) {
    console.error(`Неизвестный тип "${args.type}". Допустимые: ${supportedTypes.join(', ')}, validate.`);
    process.exit(1);
  }

  if (!args.input) {
    console.error('Укажите входной файл через --input <path>.');
    process.exit(1);
  }

  const inputPath = path.resolve(process.cwd(), args.input);
  if (!fs.existsSync(inputPath)) {
    console.error(`Файл не найден: ${inputPath}`);
    process.exit(1);
  }

  const rawContent = fs.readFileSync(inputPath, 'utf-8');
  const ext = path.extname(inputPath).toLowerCase();

  let converted = [];
  if (ext === '.json') {
    const parsed = JSON.parse(rawContent);
    if (!Array.isArray(parsed)) {
      console.error('JSON-файл должен содержать массив объектов.');
      process.exit(1);
    }
    converted = parsed;
  } else {
    const rawRows =
      ext === '.csv' ? parseCsv(rawContent) : parseTextBlocks(rawContent);
    if (args.type === 'quests') converted = convertRawQuests(rawRows);
    else if (args.type === 'loot') converted = convertRawLoot(rawRows);
    else if (args.type === 'enemies') converted = convertRawEnemies(rawRows);
    else if (args.type === 'tiles') converted = convertRawTiles(rawRows);
    else if (args.type === 'characters') converted = convertRawCharacters(rawRows);
    else {
      console.error('Импорт scenarios поддерживается напрямую через JSON (--input *.json).');
      process.exit(1);
    }
  }

  const finalDataset = args.merge
    ? mergeById(existingCatalog[args.type], converted)
    : converted;

  const candidateCatalog = {
    ...existingCatalog,
    [args.type]: finalDataset,
  };

  const { errors, brokenLinks } = validateCatalog(candidateCatalog);

  if (errors.length > 0) {
    console.error(`\nНайдены ошибки схемы (${errors.length}):`);
    errors.forEach((e) => console.error(`  ✗ ${e}`));
    process.exit(1);
  }

  if (brokenLinks.length > 0) {
    console.error(`\nНайдены битые ссылки на карты/ID (${brokenLinks.length}):`);
    brokenLinks.forEach((b) => console.error(`  ⚠ ${b}`));
    if (!args.allowMissingLinks) {
      console.error('\nСохранение отменено. Исправьте ID или используйте --allow-missing-links.');
      process.exit(1);
    }
  }

  const outPath = path.join(DATA_DIR, `${args.type}.json`);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(finalDataset, null, 2)}\n`, 'utf-8');

  console.log(
    `✓ Успешно импортировано ${converted.length} записей в ${path.relative(ROOT_DIR, outPath)} (всего в файле: ${finalDataset.length}).`
  );
}

main();
