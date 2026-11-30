import cors from 'cors';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { Server } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../shared/types';
import { loadGameDataCatalog } from './dataLoader';
import { RoomManager } from './roomManager';

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';

const catalog = loadGameDataCatalog();
const roomManager = new RoomManager(catalog);

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    scenariosCount: catalog.scenarios.length,
    charactersCount: catalog.characters.length,
    questsCount: catalog.quests.length,
    lootCount: catalog.loot.length,
    enemiesCount: catalog.enemies.length,
    tilesCount: catalog.tiles.length,
  });
});

app.get('/api/catalog', (_req, res) => {
  res.json({
    scenarios: catalog.scenarios,
    characters: catalog.characters,
    lootById: catalog.lootById,
    questsById: catalog.questsById,
    tilesById: catalog.tilesById,
  });
});

// Serve built React frontend in production (Render / Railway / VPS single-command deploy)
function resolveClientDist(): string | null {
  const candidates = [
    path.resolve(__dirname, '../client/dist'),
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(__dirname, '../../../client/dist'),
    path.resolve(process.cwd(), 'client/dist'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

const clientDistDir = resolveClientDist();
if (clientDistDir) {
  app.use(express.static(clientDistDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

const server = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

function broadcastPersonalizedRoomState(roomCode: string): void {
  const entries = roomManager.getRoomSocketEntries(roomCode);
  for (const { socketId, playerId } of entries) {
    const sanitized = roomManager.getSanitizedRoomForPlayer(roomCode, playerId);
    if (sanitized) {
      io.to(socketId).emit('room:state', sanitized);
    }
  }
}

io.on('connection', (socket) => {
  // Send static game catalog metadata (scenarios, characters, loot, quests, tiles)
  socket.emit('catalog:metadata', {
    scenarios: catalog.scenarios,
    characters: catalog.characters,
    lootById: catalog.lootById,
    questsById: catalog.questsById,
    tilesById: catalog.tilesById,
  });

  socket.on('room:create', (payload, callback) => {
    const result = roomManager.createRoom(socket.id, payload.nickname);
    callback(result);
    if (result.ok && result.room) {
      broadcastPersonalizedRoomState(result.room.roomCode);
    }
  });

  socket.on('room:join', (payload, callback) => {
    const result = roomManager.joinRoom(
      socket.id,
      payload.roomCode,
      payload.nickname,
      payload.sessionToken
    );
    callback(result);
    if (result.ok && result.room) {
      broadcastPersonalizedRoomState(result.room.roomCode);
    }
  });

  socket.on('room:reconnect', (payload, callback) => {
    const result = roomManager.reconnectPlayer(
      socket.id,
      payload.roomCode,
      payload.sessionToken
    );
    callback(result);
    if (result.ok && result.room) {
      broadcastPersonalizedRoomState(result.room.roomCode);
    }
  });

  socket.on('room:leave', (callback) => {
    const roomCode = roomManager.leaveRoomExplicitly(socket.id);
    if (callback) callback({ ok: true });
    if (roomCode) {
      broadcastPersonalizedRoomState(roomCode);
    }
  });

  socket.on('room:select_character', (payload, callback) => {
    const res = roomManager.selectCharacter(socket.id, payload.characterId);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  });

  socket.on('room:toggle_ready', () => {
    const roomCode = roomManager.toggleReady(socket.id);
    if (roomCode) {
      broadcastPersonalizedRoomState(roomCode);
    }
  });

  socket.on('room:switch_module', (payload, callback) => {
    const res = roomManager.switchModule(socket.id, payload.module);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  });

  socket.on('room:update_fallout_setup', (payload, callback) => {
    const res = roomManager.updateFalloutSetup(socket.id, payload);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  });

  socket.on('room:update_holdem_setup', (payload, callback) => {
    const res = roomManager.updateHoldemSetup(socket.id, payload);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  });

  socket.on('fallout:start_game', (payload, callback) => {
    const res = roomManager.startFalloutGame(socket.id, payload);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  });

  const handleFalloutAction = (
    payload: Parameters<ClientToServerEvents['fallout:action']>[0],
    callback?: Parameters<ClientToServerEvents['fallout:action']>[1]
  ) => {
    const res = roomManager.dispatchFalloutAction(socket.id, payload);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  };

  socket.on('fallout:action', handleFalloutAction);
  socket.on('player_action', handleFalloutAction);

  socket.on('holdem:start_table', (payload, callback) => {
    const res = roomManager.startHoldemTable(socket.id, payload);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  });

  socket.on('holdem:action', (payload, callback) => {
    const res = roomManager.dispatchHoldemAction(socket.id, payload);
    if (callback) callback({ ok: res.ok, error: res.error });
    if (res.ok && res.roomCode) {
      broadcastPersonalizedRoomState(res.roomCode);
    } else if (!res.ok && res.error) {
      socket.emit('room:error', { message: res.error });
    }
  });

  socket.on('disconnect', () => {
    const roomCode = roomManager.handleDisconnect(socket.id);
    if (roomCode) {
      broadcastPersonalizedRoomState(roomCode);
    }
  });
});

setInterval(() => {
  const updatedRoomCodes = roomManager.processExpiredHoldemTimers();
  for (const roomCode of updatedRoomCodes) {
    broadcastPersonalizedRoomState(roomCode);
  }
}, 1000);

server.listen(PORT, HOST, () => {
  console.log(
    `[Vault-Tec Server] Running on port ${PORT} | Scenarios: ${catalog.scenarios.length} | Characters: ${catalog.characters.length}`
  );
});
