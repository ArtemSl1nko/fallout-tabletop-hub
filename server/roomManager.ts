import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  FalloutActionPayload,
  FalloutLobbySetup,
  GameModeModule,
  HoldemActionPayload,
  HoldemLobbySetup,
  LobbyPlayer,
  RoomAuthResponse,
  RoomState,
} from '../shared/types';
import type { GameDataCatalog } from './dataLoader';
import {
  initializeFalloutGame,
  processFalloutAction,
  sanitizeFalloutStateForPlayer,
} from './falloutEngine';
import {
  handleHoldemTimeout,
  initializeHoldemTable,
  processHoldemAction,
  sanitizeHoldemStateForPlayer,
} from './pokerEngine';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 4;

interface PersistedRoomRecord {
  room: RoomState;
  sessionTokens: Record<string, string>; // playerId -> secret sessionToken
}

interface SocketBinding {
  roomCode: string;
  playerId: string;
}

function resolvePersistenceDir(): string {
  if (process.env.PERSISTENCE_DIR) {
    const dir = path.resolve(process.env.PERSISTENCE_DIR);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }
  const candidates = [
    path.resolve(__dirname, 'persistence/rooms'),
    path.resolve(__dirname, '../persistence/rooms'),
    path.resolve(__dirname, '../../persistence/rooms'),
    path.resolve(process.cwd(), 'server/persistence/rooms'),
  ];
  // Prefer existing server root if present
  for (const candidate of candidates) {
    const serverParent = path.dirname(path.dirname(candidate));
    if (fs.existsSync(path.join(serverParent, 'data'))) {
      fs.mkdirSync(candidate, { recursive: true });
      return candidate;
    }
  }
  const fallback = path.resolve(process.cwd(), 'server/persistence/rooms');
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class RoomManager {
  private readonly records = new Map<string, PersistedRoomRecord>();
  private readonly socketBindings = new Map<string, SocketBinding>();
  private readonly saveTimers = new Map<string, NodeJS.Timeout>();
  private readonly persistenceDir: string;
  private readonly catalog: GameDataCatalog;

  constructor(catalog: GameDataCatalog) {
    this.catalog = catalog;
    this.persistenceDir = resolvePersistenceDir();
    this.loadPersistedRooms();
  }

  private loadPersistedRooms(): void {
    if (!fs.existsSync(this.persistenceDir)) return;
    const files = fs.readdirSync(this.persistenceDir);
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      try {
        const raw = fs.readFileSync(path.join(this.persistenceDir, file), 'utf-8');
        const parsed = JSON.parse(raw) as PersistedRoomRecord;
        if (!parsed?.room?.roomCode || !parsed.sessionTokens) continue;

        // Reset live connection flags on server boot until clients reconnect
        for (const lp of Object.values(parsed.room.lobbyPlayers)) {
          lp.isConnected = false;
        }
        if (parsed.room.fallout) {
          for (const fp of Object.values(parsed.room.fallout.players)) {
            fp.isConnected = false;
          }
        }
        if (parsed.room.holdem) {
          for (const hp of Object.values(parsed.room.holdem.players)) {
            hp.isConnected = false;
          }
        }

        this.records.set(parsed.room.roomCode, parsed);
      } catch (err) {
        console.error(`[RoomManager] Failed to load persisted room ${file}:`, err);
      }
    }
  }

  private schedulePersist(roomCode: string, immediate = false): void {
    const existingTimer = this.saveTimers.get(roomCode);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.saveTimers.delete(roomCode);
    }

    const writeNow = (): void => {
      const record = this.records.get(roomCode);
      if (!record) return;
      const targetPath = path.join(this.persistenceDir, `${roomCode}.json`);
      const tempPath = path.join(this.persistenceDir, `${roomCode}.tmp.json`);
      try {
        fs.writeFileSync(tempPath, JSON.stringify(record, null, 2), 'utf-8');
        fs.renameSync(tempPath, targetPath);
      } catch (err) {
        console.error(`[RoomManager] Persist error for room ${roomCode}:`, err);
      }
    };

    if (immediate) {
      writeNow();
    } else {
      const timer = setTimeout(() => {
        this.saveTimers.delete(roomCode);
        writeNow();
      }, 250);
      this.saveTimers.set(roomCode, timer);
    }
  }

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 200; attempt++) {
      let code = '';
      for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
        const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
        code += ROOM_CODE_ALPHABET[idx];
      }
      if (!this.records.has(code)) {
        return code;
      }
    }
    throw new Error('Не удалось сгенерировать уникальный код комнаты.');
  }

  private defaultFalloutSetup(): FalloutLobbySetup {
    const firstScenario = this.catalog.scenarios[0];
    if (!firstScenario) {
      return {
        scenarioId: '',
        isCooperative: true,
        loyalFactionId: '',
      };
    }
    return {
      scenarioId: firstScenario.id,
      isCooperative: firstScenario.supportsCoop,
      loyalFactionId: firstScenario.factions[0].id,
    };
  }

  private normalizeNickname(raw: string): string {
    return raw.trim().slice(0, 20);
  }

  public getBinding(socketId: string): SocketBinding | undefined {
    return this.socketBindings.get(socketId);
  }

  public getRoomSocketEntries(roomCode: string): Array<{ socketId: string; playerId: string }> {
    const result: Array<{ socketId: string; playerId: string }> = [];
    for (const [socketId, binding] of this.socketBindings.entries()) {
      if (binding.roomCode === roomCode) {
        result.push({ socketId, playerId: binding.playerId });
      }
    }
    return result;
  }

  public getSanitizedRoomForPlayer(roomCode: string, viewerPlayerId: string): RoomState | null {
    const record = this.records.get(roomCode);
    if (!record) return null;
    const { room } = record;
    return {
      ...room,
      fallout: room.fallout
        ? sanitizeFalloutStateForPlayer(room.fallout, viewerPlayerId)
        : null,
      holdem: room.holdem
        ? sanitizeHoldemStateForPlayer(room.holdem, viewerPlayerId)
        : null,
    };
  }

  public createRoom(socketId: string, rawNickname: string): RoomAuthResponse {
    const nickname = this.normalizeNickname(rawNickname);
    if (nickname.length < 2) {
      return { ok: false, error: 'Никнейм должен содержать минимум 2 символа.' };
    }

    const roomCode = this.generateUniqueRoomCode();
    const playerId = crypto.randomUUID();
    const sessionToken = crypto.randomUUID();
    const now = new Date().toISOString();

    const hostPlayer: LobbyPlayer = {
      id: playerId,
      nickname,
      isHost: true,
      isConnected: true,
      selectedCharacterId: this.catalog.characters[0]?.id ?? null,
      isReady: false,
    };

    const room: RoomState = {
      roomCode,
      activeModule: 'lobby',
      hostPlayerId: playerId,
      lobbyPlayers: {
        [playerId]: hostPlayer,
      },
      falloutSetup: this.defaultFalloutSetup(),
      holdemSetup: {
        startingChips: 1000,
        smallBlind: 10,
        bigBlind: 20,
        turnTimerSeconds: 0,
      },
      fallout: null,
      holdem: null,
      createdAt: now,
      updatedAt: now,
    };

    this.records.set(roomCode, {
      room,
      sessionTokens: { [playerId]: sessionToken },
    });
    this.socketBindings.set(socketId, { roomCode, playerId });
    this.schedulePersist(roomCode, true);

    return {
      ok: true,
      room: this.getSanitizedRoomForPlayer(roomCode, playerId) ?? room,
      playerId,
      sessionToken,
    };
  }

  public joinRoom(
    socketId: string,
    rawRoomCode: string,
    rawNickname: string,
    existingSessionToken?: string
  ): RoomAuthResponse {
    const roomCode = rawRoomCode.trim().toUpperCase();
    const record = this.records.get(roomCode);
    if (!record) {
      return { ok: false, error: `Комната ${roomCode} не найдена.` };
    }

    // Check if caller actually holds a valid sessionToken for this room
    if (existingSessionToken) {
      const reconnectRes = this.reconnectPlayer(socketId, roomCode, existingSessionToken);
      if (reconnectRes.ok) {
        return reconnectRes;
      }
    }

    const nickname = this.normalizeNickname(rawNickname);
    if (nickname.length < 2) {
      return { ok: false, error: 'Никнейм должен содержать минимум 2 символа.' };
    }

    const { room } = record;
    const currentCount = Object.keys(room.lobbyPlayers).length;
    if (currentCount >= 8) {
      return { ok: false, error: 'Комната переполнена (максимум 8 игроков).' };
    }

    const duplicateNick = Object.values(room.lobbyPlayers).some(
      (p) => p.nickname.toLowerCase() === nickname.toLowerCase()
    );
    if (duplicateNick) {
      return {
        ok: false,
        error: 'Игрок с таким никнеймом уже находится в комнате.',
      };
    }

    const playerId = crypto.randomUUID();
    const sessionToken = crypto.randomUUID();

    // Auto-pick first unclaimed character if available
    const takenCharIds = new Set(
      Object.values(room.lobbyPlayers)
        .map((p) => p.selectedCharacterId)
        .filter((id): id is string => Boolean(id))
    );
    const availableChar = this.catalog.characters.find((c) => !takenCharIds.has(c.id));

    room.lobbyPlayers[playerId] = {
      id: playerId,
      nickname,
      isHost: false,
      isConnected: true,
      selectedCharacterId: availableChar?.id ?? null,
      isReady: false,
    };
    room.updatedAt = new Date().toISOString();

    record.sessionTokens[playerId] = sessionToken;
    this.socketBindings.set(socketId, { roomCode, playerId });
    this.schedulePersist(roomCode);

    return {
      ok: true,
      room: this.getSanitizedRoomForPlayer(roomCode, playerId) ?? room,
      playerId,
      sessionToken,
    };
  }

  public reconnectPlayer(
    socketId: string,
    rawRoomCode: string,
    sessionToken: string
  ): RoomAuthResponse {
    const roomCode = rawRoomCode.trim().toUpperCase();
    const record = this.records.get(roomCode);
    if (!record) {
      return { ok: false, error: `Комната ${roomCode} не найдена.` };
    }

    let matchedPlayerId: string | null = null;
    for (const [pid, storedToken] of Object.entries(record.sessionTokens)) {
      if (safeTokenEquals(storedToken, sessionToken)) {
        matchedPlayerId = pid;
        break;
      }
    }

    if (!matchedPlayerId || !record.room.lobbyPlayers[matchedPlayerId]) {
      return { ok: false, error: 'Сессия недействительна или истекла.' };
    }

    const { room } = record;
    room.lobbyPlayers[matchedPlayerId].isConnected = true;
    if (room.fallout?.players[matchedPlayerId]) {
      room.fallout.players[matchedPlayerId].isConnected = true;
    }
    if (room.holdem?.players[matchedPlayerId]) {
      room.holdem.players[matchedPlayerId].isConnected = true;
    }
    room.updatedAt = new Date().toISOString();

    // Clean up any stale socket binding for this player
    for (const [oldSocketId, binding] of this.socketBindings.entries()) {
      if (binding.roomCode === roomCode && binding.playerId === matchedPlayerId) {
        this.socketBindings.delete(oldSocketId);
      }
    }
    this.socketBindings.set(socketId, { roomCode, playerId: matchedPlayerId });
    this.schedulePersist(roomCode);

    return {
      ok: true,
      room: this.getSanitizedRoomForPlayer(roomCode, matchedPlayerId) ?? room,
      playerId: matchedPlayerId,
      sessionToken,
    };
  }

  public handleDisconnect(socketId: string): string | null {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return null;
    this.socketBindings.delete(socketId);

    const record = this.records.get(binding.roomCode);
    if (!record) return null;

    const { room } = record;
    if (room.lobbyPlayers[binding.playerId]) {
      room.lobbyPlayers[binding.playerId].isConnected = false;
    }
    if (room.fallout?.players[binding.playerId]) {
      room.fallout.players[binding.playerId].isConnected = false;
    }
    if (room.holdem?.players[binding.playerId]) {
      room.holdem.players[binding.playerId].isConnected = false;
    }
    room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return binding.roomCode;
  }

  public leaveRoomExplicitly(socketId: string): string | null {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return null;
    this.socketBindings.delete(socketId);

    const record = this.records.get(binding.roomCode);
    if (!record) return null;

    const { room } = record;
    delete room.lobbyPlayers[binding.playerId];
    delete record.sessionTokens[binding.playerId];

    const remainingIds = Object.keys(room.lobbyPlayers);
    if (remainingIds.length === 0) {
      // Preserve room on disk only if an active game exists; otherwise clean up empty lobby
      if (!room.fallout && !room.holdem) {
        this.records.delete(binding.roomCode);
        const targetPath = path.join(this.persistenceDir, `${binding.roomCode}.json`);
        if (fs.existsSync(targetPath)) {
          fs.unlinkSync(targetPath);
        }
        return null;
      }
    } else if (room.hostPlayerId === binding.playerId) {
      const nextHostId =
        remainingIds.find((id) => room.lobbyPlayers[id].isConnected) ?? remainingIds[0];
      room.hostPlayerId = nextHostId;
      room.lobbyPlayers[nextHostId].isHost = true;
    }

    room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode, true);
    return binding.roomCode;
  }

  public selectCharacter(
    socketId: string,
    characterId: string
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не находитесь в комнате.' };

    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    if (!this.catalog.charactersById[characterId]) {
      return { ok: false, error: 'Выбранный персонаж не найден в characters.json.' };
    }

    const { room } = record;
    const conflict = Object.values(room.lobbyPlayers).find(
      (p) => p.id !== binding.playerId && p.selectedCharacterId === characterId
    );
    if (conflict) {
      return {
        ok: false,
        error: `Персонаж уже занят игроком ${conflict.nickname}.`,
      };
    }

    const player = room.lobbyPlayers[binding.playerId];
    if (!player) return { ok: false, error: 'Игрок не найден.' };

    player.selectedCharacterId = characterId;
    room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return { ok: true, roomCode: binding.roomCode };
  }

  public toggleReady(socketId: string): string | null {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return null;
    const record = this.records.get(binding.roomCode);
    if (!record) return null;

    const player = record.room.lobbyPlayers[binding.playerId];
    if (!player) return null;

    player.isReady = !player.isReady;
    record.room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return binding.roomCode;
  }

  public switchModule(
    socketId: string,
    module: GameModeModule
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не в комнате.' };
    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    if (record.room.hostPlayerId !== binding.playerId) {
      return { ok: false, error: 'Только хост может переключать игровой модуль.' };
    }

    record.room.activeModule = module;
    record.room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return { ok: true, roomCode: binding.roomCode };
  }

  public updateFalloutSetup(
    socketId: string,
    patch: Partial<FalloutLobbySetup>
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не в комнате.' };
    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    const { room } = record;
    if (room.hostPlayerId !== binding.playerId) {
      return { ok: false, error: 'Только хост может менять настройки сценария.' };
    }

    const nextScenarioId = patch.scenarioId ?? room.falloutSetup.scenarioId;
    const scenario = this.catalog.scenariosById[nextScenarioId];
    if (!scenario) {
      return { ok: false, error: 'Сценарий не найден в scenarios.json.' };
    }

    let isCooperative = patch.isCooperative ?? room.falloutSetup.isCooperative;
    if (isCooperative && !scenario.supportsCoop) isCooperative = false;
    if (!isCooperative && !scenario.supportsCompetitive) isCooperative = true;

    const validFactionIds = scenario.factions.map((f) => f.id);
    const candidateLoyal = patch.loyalFactionId ?? room.falloutSetup.loyalFactionId;
    const loyalFactionId = validFactionIds.includes(candidateLoyal)
      ? candidateLoyal
      : scenario.factions[0].id;

    room.falloutSetup = {
      scenarioId: scenario.id,
      isCooperative,
      loyalFactionId,
    };
    room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return { ok: true, roomCode: binding.roomCode };
  }

  public updateHoldemSetup(
    socketId: string,
    patch: Partial<HoldemLobbySetup>
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не в комнате.' };
    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    const { room } = record;
    if (room.hostPlayerId !== binding.playerId) {
      return { ok: false, error: 'Только хост может менять настройки стола.' };
    }

    const startingChips = Math.max(100, Math.floor(patch.startingChips ?? room.holdemSetup.startingChips));
    const smallBlind = Math.max(5, Math.floor(patch.smallBlind ?? room.holdemSetup.smallBlind));
    const bigBlind = Math.max(smallBlind * 2, Math.floor(patch.bigBlind ?? room.holdemSetup.bigBlind));
    const turnTimerSeconds = patch.turnTimerSeconds ?? room.holdemSetup.turnTimerSeconds;

    room.holdemSetup = { startingChips, smallBlind, bigBlind, turnTimerSeconds };
    room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return { ok: true, roomCode: binding.roomCode };
  }

  public startFalloutGame(
    socketId: string,
    payload: { scenarioId: string; isCooperative: boolean; loyalFactionId?: string }
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не в комнате.' };
    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    const { room } = record;
    if (room.hostPlayerId !== binding.playerId) {
      return { ok: false, error: 'Только хост может начать партию.' };
    }

    const scenario = this.catalog.scenariosById[payload.scenarioId];
    if (!scenario) {
      return { ok: false, error: 'Сценарий не найден в scenarios.json.' };
    }

    const lobbyPlayers = Object.values(room.lobbyPlayers);
    if (lobbyPlayers.length < 1 || lobbyPlayers.length > 4) {
      return { ok: false, error: 'Для Fallout требуется от 1 до 4 игроков.' };
    }

    try {
      room.fallout = initializeFalloutGame({
        roomCode: room.roomCode,
        scenario,
        isCooperative: payload.isCooperative,
        loyalFactionId: payload.loyalFactionId ?? room.falloutSetup.loyalFactionId,
        lobbyPlayers,
        catalog: this.catalog,
      });
      room.falloutSetup = {
        scenarioId: scenario.id,
        isCooperative: payload.isCooperative,
        loyalFactionId:
          payload.loyalFactionId ?? room.falloutSetup.loyalFactionId,
      };
      room.activeModule = 'fallout';
      room.updatedAt = new Date().toISOString();
      this.schedulePersist(binding.roomCode, true);
      return { ok: true, roomCode: binding.roomCode };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Ошибка инициализации Fallout.',
      };
    }
  }

  public startHoldemTable(
    socketId: string,
    payload: {
      startingChips: number;
      smallBlind: number;
      bigBlind: number;
      turnTimerSeconds?: 0 | 30 | 60;
    }
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не в комнате.' };
    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    const { room } = record;
    if (room.hostPlayerId !== binding.playerId) {
      return { ok: false, error: 'Только хост может открыть покерный стол.' };
    }

    const lobbyPlayers = Object.values(room.lobbyPlayers);
    if (lobbyPlayers.length < 2 || lobbyPlayers.length > 8) {
      return { ok: false, error: 'Для Техасского Холдема требуется от 2 до 8 игроков.' };
    }

    const timer = payload.turnTimerSeconds ?? room.holdemSetup.turnTimerSeconds;

    try {
      room.holdem = initializeHoldemTable({
        roomCode: room.roomCode,
        lobbyPlayers,
        startingChips: payload.startingChips,
        smallBlind: payload.smallBlind,
        bigBlind: payload.bigBlind,
        turnTimerSeconds: timer,
      });
      room.holdemSetup = {
        startingChips: payload.startingChips,
        smallBlind: payload.smallBlind,
        bigBlind: payload.bigBlind,
        turnTimerSeconds: timer,
      };
      room.activeModule = 'holdem';
      room.updatedAt = new Date().toISOString();
      this.schedulePersist(binding.roomCode, true);
      return { ok: true, roomCode: binding.roomCode };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Ошибка запуска покерного стола.',
      };
    }
  }

  public dispatchHoldemAction(
    socketId: string,
    action: HoldemActionPayload
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не находитесь в комнате.' };
    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    const { room } = record;
    if (!room.holdem) {
      return { ok: false, error: 'Покерный стол ещё не открыт.' };
    }

    const isHost = room.hostPlayerId === binding.playerId;
    const result = processHoldemAction(
      room.holdem,
      binding.playerId,
      action,
      isHost
    );
    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    if (action.type === 'UPDATE_SETTINGS') {
      room.holdemSetup = {
        startingChips: room.holdem.startingChips,
        smallBlind: room.holdem.smallBlind,
        bigBlind: room.holdem.bigBlind,
        turnTimerSeconds: room.holdem.turnTimerSeconds,
      };
    }

    room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return { ok: true, roomCode: binding.roomCode };
  }

  public processExpiredHoldemTimers(): string[] {
    const updatedRooms: string[] = [];
    for (const [roomCode, record] of this.records.entries()) {
      const holdem = record.room.holdem;
      if (
        record.room.activeModule === 'holdem' &&
        holdem &&
        handleHoldemTimeout(holdem)
      ) {
        record.room.updatedAt = new Date().toISOString();
        this.schedulePersist(roomCode);
        updatedRooms.push(roomCode);
      }
    }
    return updatedRooms;
  }

  public dispatchFalloutAction(
    socketId: string,
    action: FalloutActionPayload
  ): { ok: boolean; roomCode?: string; error?: string } {
    const binding = this.socketBindings.get(socketId);
    if (!binding) return { ok: false, error: 'Вы не находитесь в комнате.' };
    const record = this.records.get(binding.roomCode);
    if (!record) return { ok: false, error: 'Комната не найдена.' };

    const { room } = record;
    if (!room.fallout) {
      return { ok: false, error: 'Партия Fallout ещё не запущена.' };
    }

    const result = processFalloutAction(
      room.fallout,
      binding.playerId,
      action,
      this.catalog
    );
    if (!result.ok) {
      return { ok: false, error: result.error };
    }

    room.updatedAt = new Date().toISOString();
    this.schedulePersist(binding.roomCode);
    return { ok: true, roomCode: binding.roomCode };
  }
}
