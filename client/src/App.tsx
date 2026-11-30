import React, { useCallback, useEffect, useState } from 'react';
import type {
  CharacterDefinition,
  FalloutActionPayload,
  HoldemActionPayload,
  LootCard,
  QuestCard,
  RoomState,
  ScenarioDefinition,
  TileDefinition,
} from '@shared/types';
import { PokerTable } from './components/holdem/PokerTable';
import { FalloutGame } from './pages/FalloutGame';
import { Lobby } from './pages/Lobby';
import {
  clearSession,
  getRoomCodeFromUrl,
  getSocket,
  loadSession,
  saveSession,
  setRoomCodeInUrl,
} from './services/socket';

export const App: React.FC = () => {
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isReconnecting, setIsReconnecting] = useState<boolean>(false);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [currentPlayerId, setCurrentPlayerId] = useState<string | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioDefinition[]>([]);
  const [characters, setCharacters] = useState<CharacterDefinition[]>([]);
  const [lootById, setLootById] = useState<Record<string, LootCard>>({});
  const [questsById, setQuestsById] = useState<Record<string, QuestCard>>({});
  const [tilesById, setTilesById] = useState<Record<string, TileDefinition>>({});
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const initialSession = loadSession();
  const urlRoomCode = getRoomCodeFromUrl();

  const showTemporaryError = useCallback((msg: string) => {
    setErrorBanner(msg);
  }, []);

  useEffect(() => {
    const socket = getSocket();

    const tryAutoReconnect = () => {
      const saved = loadSession();
      const targetUrlRoom = getRoomCodeFromUrl();
      if (!saved) return;
      if (targetUrlRoom && targetUrlRoom !== saved.roomCode) return;

      setIsReconnecting(true);
      socket.emit(
        'room:reconnect',
        { roomCode: saved.roomCode, sessionToken: saved.sessionToken },
        (res) => {
          setIsReconnecting(false);
          if (res.ok && res.room && res.playerId) {
            setRoom(res.room);
            setCurrentPlayerId(res.playerId);
            setRoomCodeInUrl(res.room.roomCode);
            setErrorBanner(null);
          } else {
            clearSession();
          }
        }
      );
    };

    const handleConnect = () => {
      setIsConnected(true);
      tryAutoReconnect();
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleCatalog = (payload: {
      scenarios: ScenarioDefinition[];
      characters: CharacterDefinition[];
      lootById: Record<string, LootCard>;
      questsById: Record<string, QuestCard>;
      tilesById: Record<string, TileDefinition>;
    }) => {
      setScenarios(payload.scenarios);
      setCharacters(payload.characters);
      setLootById(payload.lootById);
      setQuestsById(payload.questsById);
      setTilesById(payload.tilesById ?? {});
    };

    const handleRoomState = (nextRoom: RoomState) => {
      setRoom(nextRoom);
      setErrorBanner(null);
    };

    const handleRoomError = (payload: { message: string }) => {
      showTemporaryError(payload.message);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('catalog:metadata', handleCatalog);
    socket.on('room:state', handleRoomState);
    socket.on('room:error', handleRoomError);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('catalog:metadata', handleCatalog);
      socket.off('room:state', handleRoomState);
      socket.off('room:error', handleRoomError);
    };
  }, [showTemporaryError]);

  const handleCreateRoom = (nickname: string) => {
    const socket = getSocket();
    socket.emit('room:create', { nickname }, (res) => {
      if (res.ok && res.room && res.playerId && res.sessionToken) {
        saveSession({
          roomCode: res.room.roomCode,
          playerId: res.playerId,
          nickname: res.room.lobbyPlayers[res.playerId].nickname,
          sessionToken: res.sessionToken,
        });
        setRoomCodeInUrl(res.room.roomCode);
        setCurrentPlayerId(res.playerId);
        setRoom(res.room);
        setErrorBanner(null);
      } else {
        showTemporaryError(res.error ?? 'Не удалось создать комнату.');
      }
    });
  };

  const handleJoinRoom = (roomCode: string, nickname: string) => {
    const socket = getSocket();
    const saved = loadSession();
    const matchingToken =
      saved && saved.roomCode === roomCode.trim().toUpperCase()
        ? saved.sessionToken
        : undefined;

    socket.emit(
      'room:join',
      { roomCode, nickname, sessionToken: matchingToken },
      (res) => {
        if (res.ok && res.room && res.playerId && res.sessionToken) {
          saveSession({
            roomCode: res.room.roomCode,
            playerId: res.playerId,
            nickname: res.room.lobbyPlayers[res.playerId].nickname,
            sessionToken: res.sessionToken,
          });
          setRoomCodeInUrl(res.room.roomCode);
          setCurrentPlayerId(res.playerId);
          setRoom(res.room);
          setErrorBanner(null);
        } else {
          showTemporaryError(res.error ?? 'Не удалось войти в комнату.');
        }
      }
    );
  };

  const handleLeaveRoom = () => {
    const socket = getSocket();
    socket.emit('room:leave', () => {
      clearSession();
      setRoomCodeInUrl(null);
      setRoom(null);
      setCurrentPlayerId(null);
      setErrorBanner(null);
    });
  };

  const handleSelectCharacter = (characterId: string) => {
    getSocket().emit('room:select_character', { characterId }, (res) => {
      if (res && !res.ok && res.error) showTemporaryError(res.error);
    });
  };

  const handleToggleReady = () => {
    getSocket().emit('room:toggle_ready');
  };

  const handleUpdateFalloutSetup = (patch: {
    scenarioId?: string;
    isCooperative?: boolean;
    loyalFactionId?: string;
  }) => {
    getSocket().emit('room:update_fallout_setup', patch, (res) => {
      if (res && !res.ok && res.error) showTemporaryError(res.error);
    });
  };

  const handleUpdateHoldemSetup = (patch: {
    startingChips?: number;
    smallBlind?: number;
    bigBlind?: number;
    turnTimerSeconds?: 0 | 30 | 60;
  }) => {
    getSocket().emit('room:update_holdem_setup', patch, (res) => {
      if (res && !res.ok && res.error) showTemporaryError(res.error);
    });
  };

  const handleStartFallout = () => {
    if (!room) return;
    getSocket().emit(
      'fallout:start_game',
      {
        scenarioId: room.falloutSetup.scenarioId,
        isCooperative: room.falloutSetup.isCooperative,
        loyalFactionId: room.falloutSetup.loyalFactionId,
      },
      (res) => {
        if (res && !res.ok && res.error) showTemporaryError(res.error);
      }
    );
  };

  const handleStartHoldem = () => {
    if (!room) return;
    getSocket().emit('holdem:start_table', room.holdemSetup, (res) => {
      if (res && !res.ok && res.error) showTemporaryError(res.error);
    });
  };

  const handleSwitchModule = (module: 'lobby' | 'fallout' | 'holdem') => {
    getSocket().emit('room:switch_module', { module }, (res) => {
      if (res && !res.ok && res.error) showTemporaryError(res.error);
    });
  };

  const handleFalloutAction = (action: FalloutActionPayload) => {
    getSocket().emit('player_action', action, (res) => {
      if (res && !res.ok && res.error) showTemporaryError(res.error);
    });
  };

  const handleHoldemAction = (action: HoldemActionPayload) => {
    getSocket().emit('holdem:action', action, (res) => {
      if (res && !res.ok && res.error) showTemporaryError(res.error);
    });
  };

  const isHost = Boolean(room && currentPlayerId && room.hostPlayerId === currentPlayerId);

  // Render Lobby when not in a room or activeModule is 'lobby'
  if (!room || room.activeModule === 'lobby') {
    return (
      <Lobby
        isConnected={isConnected}
        isReconnecting={isReconnecting}
        room={room}
        currentPlayerId={currentPlayerId}
        scenarios={scenarios}
        characters={characters}
        initialRoomCode={urlRoomCode || initialSession?.roomCode || ''}
        initialNickname={initialSession?.nickname || ''}
        errorBanner={errorBanner}
        onCreateRoom={handleCreateRoom}
        onJoinRoom={handleJoinRoom}
        onLeaveRoom={handleLeaveRoom}
        onSelectCharacter={handleSelectCharacter}
        onToggleReady={handleToggleReady}
        onUpdateFalloutSetup={handleUpdateFalloutSetup}
        onUpdateHoldemSetup={handleUpdateHoldemSetup}
        onStartFallout={handleStartFallout}
        onStartHoldem={handleStartHoldem}
        onResumeModule={handleSwitchModule}
      />
    );
  }

  // Stage 3 Interactive Hex Board & Turn Action Bar for Fallout
  if (room.activeModule === 'fallout' && room.fallout) {
    return (
      <FalloutGame
        roomCode={room.roomCode}
        game={room.fallout}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        lootById={lootById}
        questsById={questsById}
        tilesById={tilesById}
        errorBanner={errorBanner}
        onAction={handleFalloutAction}
        onReturnToLobby={() => handleSwitchModule('lobby')}
      />
    );
  }

  // Stage 5 Texas Hold'em Table
  if (room.activeModule === 'holdem' && room.holdem) {
    return (
      <PokerTable
        roomCode={room.roomCode}
        holdem={room.holdem}
        currentPlayerId={currentPlayerId}
        isHost={isHost}
        errorBanner={errorBanner}
        onAction={handleHoldemAction}
        onReturnToLobby={() => handleSwitchModule('lobby')}
      />
    );
  }

  return null;
};

export default App;
