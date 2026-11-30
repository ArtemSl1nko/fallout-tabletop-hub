import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Radiation,
  Shield,
  Spade,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  CharacterDefinition,
  RoomState,
  ScenarioDefinition,
} from '@shared/types';
import { SPECIAL_NAMES } from '@shared/constants';
import { NukaCap, Sprite } from '../art/Art';

export interface LobbyProps {
  isConnected: boolean;
  isReconnecting: boolean;
  room: RoomState | null;
  currentPlayerId: string | null;
  scenarios: ScenarioDefinition[];
  characters: CharacterDefinition[];
  initialRoomCode: string;
  initialNickname: string;
  errorBanner: string | null;
  onCreateRoom: (nickname: string) => void;
  onJoinRoom: (roomCode: string, nickname: string) => void;
  onLeaveRoom: () => void;
  onSelectCharacter: (characterId: string) => void;
  onToggleReady: () => void;
  onUpdateFalloutSetup: (patch: {
    scenarioId?: string;
    isCooperative?: boolean;
    loyalFactionId?: string;
  }) => void;
  onUpdateHoldemSetup: (patch: {
    startingChips?: number;
    smallBlind?: number;
    bigBlind?: number;
    turnTimerSeconds?: 0 | 30 | 60;
  }) => void;
  onStartFallout: () => void;
  onStartHoldem: () => void;
  onResumeModule: (module: 'fallout' | 'holdem') => void;
}

export const Lobby: React.FC<LobbyProps> = ({
  isConnected,
  isReconnecting,
  room,
  currentPlayerId,
  scenarios,
  characters,
  initialRoomCode,
  initialNickname,
  errorBanner,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSelectCharacter,
  onToggleReady,
  onUpdateFalloutSetup,
  onUpdateHoldemSetup,
  onStartFallout,
  onStartHoldem,
  onResumeModule,
}) => {
  const [nickname, setNickname] = useState<string>(initialNickname);
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode);
  const [hubTab, setHubTab] = useState<'fallout' | 'holdem'>('fallout');
  const [copiedInvite, setCopiedInvite] = useState<boolean>(false);

  const playersList = useMemo(
    () => (room ? Object.values(room.lobbyPlayers) : []),
    [room]
  );

  const me = room && currentPlayerId ? room.lobbyPlayers[currentPlayerId] : null;
  const isHost = Boolean(room && currentPlayerId && room.hostPlayerId === currentPlayerId);

  const selectedScenario = useMemo(() => {
    if (!room) return scenarios[0] ?? null;
    return (
      scenarios.find((s) => s.id === room.falloutSetup.scenarioId) ??
      scenarios[0] ??
      null
    );
  }, [room, scenarios]);

  const handleCopyInvite = async () => {
    if (!room) return;
    const inviteUrl = `${window.location.origin}/?room=${room.roomCode}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      window.prompt('Скопируйте ссылку-приглашение:', inviteUrl);
    }
  };

  // ============================================================================
  // ENTRY VIEW: PHYSICAL BOX LID / RULEBOOK SETUP TABLE
  // ============================================================================
  if (!room) {
    const canSubmitNick = nickname.trim().length >= 2;
    const canJoin = canSubmitNick && joinCode.trim().length === 4;

    return (
      <div className="tabletop-surface min-h-screen flex items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-2xl wood-panel rounded-xl p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between border-b-2 border-[#6b563c] pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#274c6b] border-2 border-[#e7b53b] flex items-center justify-center shadow-token">
                <Radiation className="w-7 h-7 text-[#e7b53b]" />
              </div>
              <div>
                <p className="text-[11px] font-display tracking-[0.2em] text-[#cbb896] uppercase">
                  FANTASY FLIGHT GAMES STYLE TABLETOP HUB
                </p>
                <h1 className="text-2xl md:text-3xl font-serif font-bold text-[#fff4d6]">
                  FALLOUT: Настольная игра
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded bg-[#1b1510] border border-[#594732]">
              {isConnected ? (
                <>
                  <Wifi className="w-4 h-4 text-[#6be052]" />
                  <span>В сети</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-[#e05b52]" />
                  <span className="text-[#ff9c94]">Офлайн</span>
                </>
              )}
            </div>
          </div>

          {/* Box-lid hero: the survivors line up on the wasteland horizon */}
          <div className="relative h-36 overflow-hidden rounded-lg border-[3px] border-[#1b130c] bg-gradient-to-b from-[#e8a64a] via-[#b8642a] to-[#3a2416] shadow-[inset_0_0_30px_rgba(0,0,0,0.55)]">
            <div className="absolute left-1/2 top-4 h-24 w-24 -translate-x-1/2 rounded-full bg-[#ffe9a8] opacity-80 blur-[2px]" />
            <svg className="absolute inset-x-0 bottom-6 h-16 w-full" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 60 L0 38 L30 30 L42 12 L50 30 L80 26 L95 8 L102 26 L140 34 L170 20 L200 36 L240 22 L250 4 L258 22 L300 30 L330 16 L360 30 L400 24 L400 60 Z" fill="#2a1a10" opacity="0.85" />
            </svg>
            <div className="absolute inset-x-0 bottom-0 h-8 bg-[#1b130c]" />
            <div className="absolute inset-x-0 bottom-2 flex items-end justify-center gap-0">
              {characters.slice(0, 8).map((c, i) => (
                <Sprite
                  key={c.id}
                  kind="characters"
                  id={c.id}
                  label={c.name}
                  className={`-mx-2 drop-shadow-[0_4px_3px_rgba(0,0,0,0.6)] ${i % 2 ? 'h-20 w-20' : 'h-24 w-24'}`}
                />
              ))}
            </div>
          </div>

          {isReconnecting && (
            <div className="parchment-card rounded p-3 text-sm font-bold text-[#8b5e1a]">
              Восстанавливаем ваше место за столом по токену сессии...
            </div>
          )}

          {errorBanner && (
            <div className="parchment-card border-[#9c231c] bg-[#fae8e6] text-[#57120e] px-4 py-3 text-sm rounded font-bold">
              {errorBanner}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-display uppercase tracking-widest text-[#e7b53b]">
              Имя игрока за столом
            </label>
            <input
              type="text"
              maxLength={20}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Например: LoneWanderer"
              className="w-full bg-[#1b1510] border-2 border-[#594732] focus:border-[#e7b53b] outline-none px-4 py-3 text-[#fff4d6] rounded-lg placeholder:text-[#7c664a]"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="parchment-card rounded-lg p-5 space-y-3 flex flex-col justify-between">
              <div>
                <h2 className="font-serif text-lg font-bold text-[#241c14]">
                  Разложить новый стол
                </h2>
                <p className="text-xs text-[#5b4b38] mt-1">
                  Создайте комнату с 4-значным кодом для Fallout (1–4) или Техасского Холдема (2–8).
                </p>
              </div>
              <button
                type="button"
                disabled={!canSubmitNick || !isConnected}
                onClick={() => onCreateRoom(nickname)}
                className="w-full py-2.5 px-4 bg-[#274c6b] text-white font-display font-bold uppercase tracking-wider rounded shadow hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Создать комнату
              </button>
            </div>

            <div className="parchment-card rounded-lg p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <h2 className="font-serif text-lg font-bold text-[#241c14]">
                  Сесть за стол по коду
                </h2>
                <input
                  type="text"
                  maxLength={4}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="XXXX"
                  className="w-full bg-[#f7efe0] border-2 border-[#8c7049] focus:border-[#274c6b] outline-none px-3 py-2 text-center text-xl font-mono font-bold tracking-[0.4em] uppercase text-[#241c14] rounded"
                />
              </div>
              <button
                type="button"
                disabled={!canJoin || !isConnected}
                onClick={() => onJoinRoom(joinCode, nickname)}
                className="w-full py-2.5 px-4 bg-[#8b5e1a] text-white font-display font-bold uppercase tracking-wider rounded shadow hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Присоединиться
              </button>
            </div>
          </div>

          <div className="text-[11px] text-[#a89476] border-t border-[#594732] pt-3 flex flex-wrap justify-between gap-2">
            <span>Сохранение партии в JSON + защита от разрыва связи</span>
            <span>Картонная настолка &amp; Казино «Топс»</span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ROOM LOBBY HUB
  // ============================================================================
  const playerCount = playersList.length;
  const canStartFallout = playerCount >= 1 && playerCount <= 4;
  const canStartHoldem = playerCount >= 2 && playerCount <= 8;

  return (
    <div className="tabletop-surface min-h-screen p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <header className="wood-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <span className="text-[10px] font-display uppercase tracking-widest text-[#cbb896] block">
              КОД ИГРОВОГО СТОЛА
            </span>
            <span className="text-2xl md:text-3xl font-mono font-bold tracking-[0.25em] text-[#e7b53b]">
              {room.roomCode}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="parchment-card px-3 py-2 rounded text-xs font-bold flex items-center gap-2 hover:brightness-105"
          >
            {copiedInvite ? (
              <>
                <Check className="w-4 h-4 text-[#2f6b33]" />
                <span>Ссылка скопирована</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Пригласить (?room={room.roomCode})</span>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center gap-3">
          {room.fallout && (
            <button
              type="button"
              onClick={() => onResumeModule('fallout')}
              className="px-3.5 py-2 rounded bg-[#274c6b] text-white text-xs font-display font-bold uppercase shadow hover:brightness-110"
            >
              Вернуться к карте Fallout
            </button>
          )}
          {room.holdem && (
            <button
              type="button"
              onClick={() => onResumeModule('holdem')}
              className="px-3.5 py-2 rounded bg-[#8b5e1a] text-white text-xs font-display font-bold uppercase shadow hover:brightness-110"
            >
              Вернуться к Холдему
            </button>
          )}
          <div className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded bg-[#1b1510] border border-[#594732]">
            {isConnected ? (
              <Wifi className="w-4 h-4 text-[#6be052]" />
            ) : (
              <WifiOff className="w-4 h-4 text-[#e05b52]" />
            )}
            <span>{me?.nickname ?? '—'}</span>
          </div>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#4f1916] border border-[#d6493f] text-[#ffd4d0] hover:brightness-110 text-xs font-bold uppercase"
          >
            <LogOut className="w-4 h-4" />
            Выйти
          </button>
        </div>
      </header>

      {errorBanner && (
        <div className="parchment-card border-[#9c231c] bg-[#fae8e6] text-[#57120e] px-4 py-2.5 text-sm font-bold rounded">
          {errorBanner}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: PLAYERS AT THE TABLE */}
        <aside className="lg:col-span-4 wood-panel rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-[#594732] pb-2.5">
            <h2 className="font-display text-sm font-bold uppercase tracking-widest text-[#e7b53b] flex items-center gap-2">
              <Users className="w-4 h-4" />
              Игроки за столом ({playerCount}/8)
            </h2>
            <button
              type="button"
              onClick={onToggleReady}
              className={`px-3 py-1 text-xs font-bold uppercase rounded shadow transition ${
                me?.isReady
                  ? 'bg-[#2f6b33] text-white'
                  : 'bg-[#1b1510] border border-[#6b563c] text-[#f3ead8] hover:border-[#e7b53b]'
              }`}
            >
              {me?.isReady ? 'Готов ✓' : 'Готов?'}
            </button>
          </div>

          <div className="space-y-2.5">
            {playersList.map((player) => {
              const char = characters.find((c) => c.id === player.selectedCharacterId);
              const isMe = player.id === currentPlayerId;
              return (
                <div
                  key={player.id}
                  className={`p-3 rounded-lg border transition ${
                    isMe
                      ? 'bg-[#362c22] border-[#e7b53b]'
                      : 'bg-[#1b1510]/80 border-[#594732]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {char && (
                        <Sprite kind="characters" id={char.id} label={char.name} className="h-10 w-10 rounded-full border-2 border-[#8c7049] bg-gradient-to-b from-[#c9a26a] to-[#7a5a32]" />
                      )}
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          player.isConnected ? 'bg-[#6be052]' : 'bg-[#e05b52] animate-pulse'
                        }`}
                      />
                      <span className="font-serif font-bold text-sm text-[#fff4d6]">
                        {player.nickname}
                        {isMe && ' (Вы)'}
                      </span>
                      {player.isHost && (
                        <Crown className="w-4 h-4 text-[#e7b53b]" aria-label="Хост" />
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                        player.isReady
                          ? 'bg-[#2f6b33] text-white'
                          : 'bg-[#2a2219] text-[#a89476]'
                      }`}
                    >
                      {player.isReady ? 'ГОТОВ' : 'ЖДЕТ'}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-[#cbb896] flex items-center justify-between">
                    <span>
                      Персонаж:{' '}
                      <strong className="text-[#f3ead8]">
                        {char ? char.name : 'Не выбран'}
                      </strong>
                    </span>
                    {!player.isConnected && (
                      <span className="text-[#e7b53b]">Реконнект...</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* RIGHT COLUMN: MODULE TABS & BOARD SETUP */}
        <main className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setHubTab('fallout')}
              className={`p-4 rounded-xl border-2 text-left transition flex items-center gap-3 ${
                hubTab === 'fallout'
                  ? 'wood-panel border-[#e7b53b]'
                  : 'bg-[#1b1510]/80 border-[#594732] opacity-70 hover:opacity-100'
              }`}
            >
              <Radiation className="w-7 h-7 text-[#e7b53b] shrink-0" />
              <div>
                <div className="font-serif font-bold text-sm md:text-base text-[#fff4d6]">
                  Fallout: Настольная игра
                </div>
                <div className="text-xs text-[#cbb896]">
                  1–4 игрока • База + Новая Калифорния + Atomic Bonds
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setHubTab('holdem')}
              className={`p-4 rounded-xl border-2 text-left transition flex items-center gap-3 ${
                hubTab === 'holdem'
                  ? 'wood-panel border-[#e7b53b]'
                  : 'bg-[#1b1510]/80 border-[#594732] opacity-70 hover:opacity-100'
              }`}
            >
              <Spade className="w-7 h-7 text-[#e7b53b] shrink-0" />
              <div>
                <div className="font-serif font-bold text-sm md:text-base text-[#fff4d6]">
                  Техасский Холдем (Казино «Топс»)
                </div>
                <div className="text-xs text-[#cbb896]">
                  2–8 игроков • Сайд-поты и таймер хода
                </div>
              </div>
            </button>
          </div>

          {hubTab === 'fallout' && (
            <div className="wood-panel rounded-xl p-5 space-y-6">
              {/* 1. Scenarios */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold uppercase tracking-widest text-[#e7b53b]">
                    1. Выбор листа сценария
                  </h3>
                  {!isHost && (
                    <span className="text-xs text-[#cbb896]">Настраивает хост</span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {scenarios.map((scenario) => {
                    const isSelected = selectedScenario?.id === scenario.id;
                    return (
                      <button
                        key={scenario.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateFalloutSetup({
                            scenarioId: scenario.id,
                            isCooperative: scenario.supportsCoop
                              ? room.falloutSetup.isCooperative
                              : false,
                          })
                        }
                        className={`parchment-card p-3.5 rounded-lg text-left transition ${
                          isSelected
                            ? 'ring-4 ring-[#e7b53b]'
                            : 'opacity-80 hover:opacity-100'
                        } disabled:cursor-default`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-serif font-bold text-sm text-[#241c14]">
                            {scenario.name}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#274c6b] text-white">
                            {scenario.expansion}
                          </span>
                        </div>
                        <p className="text-xs text-[#4e3f2d] mt-1.5 line-clamp-2">
                          {scenario.description}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-bold">
                          <span className="px-1.5 py-0.5 rounded bg-[#d8c5a0] text-[#241c14]">
                            {scenario.recommendedPlayers[0]}–{scenario.recommendedPlayers[1]} игр.
                          </span>
                          {scenario.supportsCoop && (
                            <span className="px-1.5 py-0.5 rounded bg-[#2f6b33] text-white">
                              Atomic Bonds Co-op
                            </span>
                          )}
                          {scenario.supportsCompetitive && (
                            <span className="px-1.5 py-0.5 rounded bg-[#8b5e1a] text-white">
                              Классический
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. Mode & Loyal Faction */}
              {selectedScenario && (
                <section className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#594732] pt-4">
                  <div className="space-y-2">
                    <h3 className="text-xs font-display font-bold uppercase tracking-widest text-[#cbb896]">
                      2. Режим правил
                    </h3>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={!isHost || !selectedScenario.supportsCompetitive}
                        onClick={() => onUpdateFalloutSetup({ isCooperative: false })}
                        className={`px-3 py-2 text-xs font-bold uppercase rounded border transition ${
                          !room.falloutSetup.isCooperative
                            ? 'bg-[#8b5e1a] border-[#e7b53b] text-white'
                            : 'bg-[#1b1510] border-[#594732] text-[#a89476]'
                        } disabled:opacity-40`}
                      >
                        Классический
                      </button>
                      <button
                        type="button"
                        disabled={!isHost || !selectedScenario.supportsCoop}
                        onClick={() => onUpdateFalloutSetup({ isCooperative: true })}
                        className={`px-3 py-2 text-xs font-bold uppercase rounded border transition ${
                          room.falloutSetup.isCooperative
                            ? 'bg-[#2f6b33] border-[#7cf05e] text-white'
                            : 'bg-[#1b1510] border-[#594732] text-[#a89476]'
                        } disabled:opacity-40`}
                      >
                        Atomic Bonds (Co-op)
                      </button>
                    </div>
                  </div>

                  {room.falloutSetup.isCooperative && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-display font-bold uppercase tracking-widest text-[#cbb896] flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-[#e7b53b]" />
                        Лояльная фракция команды
                      </h3>
                      <div className="grid grid-cols-2 gap-2">
                        {selectedScenario.factions.map((fac) => {
                          const active = room.falloutSetup.loyalFactionId === fac.id;
                          return (
                            <button
                              key={fac.id}
                              type="button"
                              disabled={!isHost}
                              onClick={() =>
                                onUpdateFalloutSetup({ loyalFactionId: fac.id })
                              }
                              className={`px-3 py-2 text-xs font-bold rounded border transition truncate ${
                                active
                                  ? 'bg-[#274c6b] border-[#e7b53b] text-white'
                                  : 'bg-[#1b1510] border-[#594732] text-[#a89476]'
                              }`}
                            >
                              {fac.symbol === 'star' ? '★' : '🛡'} {fac.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* 3. Character Standees */}
              <section className="space-y-3 border-t border-[#594732] pt-4">
                <h3 className="font-display text-sm font-bold uppercase tracking-widest text-[#e7b53b]">
                  3. Выбор планшета Выжившего
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {characters.map((char) => {
                    const claimedBy = playersList.find(
                      (p) => p.selectedCharacterId === char.id
                    );
                    const isMine = claimedBy?.id === currentPlayerId;
                    const isLockedByOther = Boolean(claimedBy && !isMine);

                    return (
                      <button
                        key={char.id}
                        type="button"
                        disabled={isLockedByOther}
                        onClick={() => onSelectCharacter(char.id)}
                        className={`parchment-card p-3 rounded-lg text-left transition flex items-start gap-3 ${
                          isMine
                            ? 'ring-4 ring-[#e7b53b]'
                            : isLockedByOther
                            ? 'opacity-45 cursor-not-allowed'
                            : 'hover:brightness-105'
                        }`}
                      >
                        <Sprite
                          kind="characters"
                          id={char.id}
                          label={char.name}
                          className="w-16 h-16 rounded-lg bg-gradient-to-b from-[#c9a26a] to-[#7a5a32] border-[3px] border-[#2a1d12] shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-serif font-bold text-sm text-[#241c14] truncate">
                              {char.name}
                            </span>
                            {isMine ? (
                              <span className="text-[9px] uppercase px-1.5 py-0.5 bg-[#2f6b33] text-white font-bold rounded">
                                Ваш
                              </span>
                            ) : isLockedByOther ? (
                              <span className="text-[9px] uppercase px-1.5 py-0.5 bg-[#9c231c] text-white font-bold rounded">
                                {claimedBy?.nickname}
                              </span>
                            ) : (
                              <span className="text-[9px] uppercase text-[#5b4b38]">
                                {char.origin}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                            <span className="px-1.5 py-0.5 rounded bg-[#9c231c] text-white">
                              HP {char.startingHp - char.startingRadiation}/16
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#241c14] text-[#f7d47c] inline-flex items-center gap-0.5">
                              <NukaCap className="w-3 h-3" />
                              {char.startingCaps}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#274c6b] text-white">
                              {char.startingSpecial
                                .map((s) => `${s} (${SPECIAL_NAMES[s]})`)
                                .join(', ')}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#4e3f2d] line-clamp-2">
                            {char.trait.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className="border-t border-[#594732] pt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#cbb896]">
                  {canStartFallout
                    ? `Готово к раскладке стола (${playerCount} из 4 игроков).`
                    : 'Для Fallout нужно от 1 до 4 игроков.'}
                </span>
                {isHost && (
                  <button
                    type="button"
                    disabled={!canStartFallout}
                    onClick={onStartFallout}
                    className="px-6 py-3 bg-[#e7b53b] text-[#1c1510] border-b-4 border-[#8b5e1a] font-display font-bold uppercase tracking-wider rounded-lg shadow-token hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Разложить игру на столе
                  </button>
                )}
              </div>
            </div>
          )}

          {hubTab === 'holdem' && (
            <div className="wood-panel rounded-xl p-5 space-y-5">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#fff4d6]">
                  Настройки покерного стола
                </h3>
                <p className="text-xs text-[#cbb896] mt-1">
                  Карманные карты передаются строго приватно владельцу через Socket.io.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-xs uppercase text-[#cbb896]">Стартовый стек</span>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    disabled={!isHost}
                    value={room.holdemSetup.startingChips}
                    onChange={(e) =>
                      onUpdateHoldemSetup({ startingChips: Number(e.target.value) })
                    }
                    className="w-full bg-[#1b1510] border border-[#594732] px-3 py-2 rounded text-[#fff4d6]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs uppercase text-[#cbb896]">Small Blind</span>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    disabled={!isHost}
                    value={room.holdemSetup.smallBlind}
                    onChange={(e) =>
                      onUpdateHoldemSetup({ smallBlind: Number(e.target.value) })
                    }
                    className="w-full bg-[#1b1510] border border-[#594732] px-3 py-2 rounded text-[#fff4d6]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs uppercase text-[#cbb896]">Big Blind</span>
                  <input
                    type="number"
                    min={10}
                    step={10}
                    disabled={!isHost}
                    value={room.holdemSetup.bigBlind}
                    onChange={(e) =>
                      onUpdateHoldemSetup({ bigBlind: Number(e.target.value) })
                    }
                    className="w-full bg-[#1b1510] border border-[#594732] px-3 py-2 rounded text-[#fff4d6]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs uppercase text-[#cbb896]">Таймер на ход</span>
                  <select
                    disabled={!isHost}
                    value={room.holdemSetup.turnTimerSeconds}
                    onChange={(e) =>
                      onUpdateHoldemSetup({
                        turnTimerSeconds: Number(e.target.value) as 0 | 30 | 60,
                      })
                    }
                    className="w-full bg-[#1b1510] border border-[#594732] px-3 py-2 rounded text-[#fff4d6]"
                  >
                    <option value={0}>Выкл</option>
                    <option value={30}>30 сек</option>
                    <option value={60}>60 сек</option>
                  </select>
                </label>
              </div>

              <div className="border-t border-[#594732] pt-4 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#cbb896]">
                  {canStartHoldem
                    ? `Игроков за столом: ${playerCount}/8.`
                    : `Нужно минимум 2 игрока (сейчас ${playerCount}).`}
                </span>
                {isHost && (
                  <button
                    type="button"
                    disabled={!canStartHoldem}
                    onClick={onStartHoldem}
                    className="px-6 py-3 bg-[#e7b53b] text-[#1c1510] border-b-4 border-[#8b5e1a] font-display font-bold uppercase tracking-wider rounded-lg shadow-token hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Открыть покерный стол
                  </button>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
