import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { GameEvent } from '../events';
import { makeTextTexture } from './textures';

// ----------------------------------------------------------------------------
// Shared soft particle sprite
// ----------------------------------------------------------------------------

let softTex: THREE.CanvasTexture | null = null;
function getSoftTexture(): THREE.CanvasTexture {
  if (softTex) return softTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(c);
  return softTex;
}

// ----------------------------------------------------------------------------
// Ambient dust motes drifting through the lamp light
// ----------------------------------------------------------------------------

export const DustMotes: React.FC<{ count?: number; spread?: number }> = ({ count = 260, spread = 14 }) => {
  const ref = useRef<THREE.Points>(null);
  const { geo, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = 0.3 + Math.random() * 5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
      s[i] = Math.random() * 100;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo: g, seeds: s };
  }, [count, spread]);

  useFrame((_, dt) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const t = performance.now() / 1000;
    for (let i = 0; i < count; i++) {
      arr[i * 3] += Math.sin(t * 0.2 + seeds[i]) * dt * 0.05;
      arr[i * 3 + 1] += dt * 0.04;
      arr[i * 3 + 2] += Math.cos(t * 0.17 + seeds[i]) * dt * 0.05;
      if (arr[i * 3 + 1] > 5.5) arr[i * 3 + 1] = 0.3;
    }
    pos.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial
        size={0.05}
        map={getSoftTexture()}
        color="#ffdca0"
        transparent
        opacity={0.45}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
};

// ----------------------------------------------------------------------------
// Rising radioactive motes over irradiated tiles
// ----------------------------------------------------------------------------

export const RadMist: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const count = 18;
  const { geo, seeds } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.75;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 0.9;
      pos[i * 3 + 2] = Math.sin(a) * r;
      s[i] = Math.random() * 10;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo: g, seeds: s };
  }, []);

  useFrame((_, dt) => {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] += dt * (0.12 + (seeds[i] % 1) * 0.15);
      if (arr[i * 3 + 1] > 0.95) {
        arr[i * 3 + 1] = 0;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.75;
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 2] = Math.sin(a) * r;
      }
    }
    pos.needsUpdate = true;
  });

  return (
    <points geometry={geo} position={position}>
      <pointsMaterial
        size={0.09}
        map={getSoftTexture()}
        color="#8dff6a"
        transparent
        opacity={0.75}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
};

// ----------------------------------------------------------------------------
// One-shot particle bursts
// ----------------------------------------------------------------------------

export type BurstStyle = 'dust' | 'explosion' | 'rad' | 'caps' | 'hit' | 'sparkle' | 'teleport' | 'smoke';

interface BurstConfig {
  count: number;
  colors: string[];
  speed: [number, number];
  up: [number, number];
  gravity: number;
  size: number;
  life: number;
  additive: boolean;
  spread: number;
}

const BURSTS: Record<BurstStyle, BurstConfig> = {
  dust: { count: 34, colors: ['#a88a5c', '#7a6345', '#c9b08a'], speed: [0.4, 1.2], up: [0.2, 0.8], gravity: -0.8, size: 0.16, life: 1.1, additive: false, spread: 0.3 },
  smoke: { count: 26, colors: ['#3a332b', '#55493c', '#2a241e'], speed: [0.1, 0.5], up: [0.5, 1.2], gravity: 0.2, size: 0.32, life: 1.8, additive: false, spread: 0.25 },
  explosion: { count: 70, colors: ['#ffdf6b', '#ff9b38', '#ff5a2a', '#fff4c0'], speed: [1.2, 3.2], up: [0.6, 2.6], gravity: -3.5, size: 0.14, life: 1.0, additive: true, spread: 0.15 },
  rad: { count: 34, colors: ['#8dff6a', '#c8ff9a', '#46c95b'], speed: [0.1, 0.5], up: [0.6, 1.4], gravity: 0.1, size: 0.12, life: 1.6, additive: true, spread: 0.5 },
  caps: { count: 26, colors: ['#ffe27a', '#e7b53b', '#fff6c8'], speed: [0.3, 1.0], up: [1.2, 2.2], gravity: -2.8, size: 0.1, life: 1.2, additive: true, spread: 0.12 },
  hit: { count: 26, colors: ['#ff4b3a', '#ff8a6a', '#b8231c'], speed: [0.6, 1.8], up: [0.3, 1.3], gravity: -2.5, size: 0.11, life: 0.8, additive: true, spread: 0.1 },
  sparkle: { count: 40, colors: ['#fff4d6', '#ffe066', '#ffffff'], speed: [0.3, 1.2], up: [0.6, 1.8], gravity: -0.6, size: 0.09, life: 1.4, additive: true, spread: 0.7 },
  teleport: { count: 44, colors: ['#9ad0f5', '#e0f4ff', '#4aa0e0'], speed: [0.1, 0.4], up: [0.8, 2.0], gravity: 0, size: 0.1, life: 1.2, additive: true, spread: 0.3 },
};

const Burst: React.FC<{ style: BurstStyle; position: [number, number, number]; onDone: () => void }> = ({ style, position, onDone }) => {
  const cfg = BURSTS[style];
  const mat = useRef<THREE.PointsMaterial>(null);
  const born = useRef(performance.now() / 1000);
  const { geo, vel } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(cfg.count * 3);
    const col = new Float32Array(cfg.count * 3);
    const v = new Float32Array(cfg.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < cfg.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * cfg.spread;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.random() * 0.1;
      pos[i * 3 + 2] = Math.sin(a) * r;
      const sp = cfg.speed[0] + Math.random() * (cfg.speed[1] - cfg.speed[0]);
      v[i * 3] = Math.cos(a) * sp;
      v[i * 3 + 1] = cfg.up[0] + Math.random() * (cfg.up[1] - cfg.up[0]);
      v[i * 3 + 2] = Math.sin(a) * sp;
      c.set(cfg.colors[i % cfg.colors.length]);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return { geo: g, vel: v };
  }, [cfg]);

  useFrame((_, dt) => {
    const age = performance.now() / 1000 - born.current;
    if (age > cfg.life) {
      onDone();
      return;
    }
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const drag = Math.pow(0.35, dt);
    for (let i = 0; i < cfg.count; i++) {
      vel[i * 3] *= drag;
      vel[i * 3 + 2] *= drag;
      vel[i * 3 + 1] += cfg.gravity * dt;
      arr[i * 3] += vel[i * 3] * dt;
      arr[i * 3 + 1] = Math.max(0, arr[i * 3 + 1] + vel[i * 3 + 1] * dt);
      arr[i * 3 + 2] += vel[i * 3 + 2] * dt;
    }
    pos.needsUpdate = true;
    if (mat.current) {
      const k = age / cfg.life;
      mat.current.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      mat.current.size = cfg.size * (style === 'smoke' ? 1 + k * 1.5 : 1);
    }
  });

  return (
    <points geometry={geo} position={position}>
      <pointsMaterial
        ref={mat}
        size={cfg.size}
        map={getSoftTexture()}
        vertexColors
        transparent
        depthWrite={false}
        toneMapped={!cfg.additive}
        blending={cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending}
      />
    </points>
  );
};

// ----------------------------------------------------------------------------
// Floating combat text
// ----------------------------------------------------------------------------

const FloatingText: React.FC<{ text: string; color: string; position: [number, number, number]; delay: number; onDone: () => void }> = ({
  text,
  color,
  position,
  delay,
  onDone,
}) => {
  const ref = useRef<THREE.Sprite>(null);
  const born = useRef(performance.now() / 1000 + delay);
  const tex = useMemo(() => makeTextTexture(text, color), [text, color]);
  const LIFE = 1.9;
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame(() => {
    if (!ref.current) return;
    const age = performance.now() / 1000 - born.current;
    if (age > LIFE) {
      onDone();
      return;
    }
    const m = ref.current.material as THREE.SpriteMaterial;
    if (age < 0) {
      m.opacity = 0;
      return;
    }
    const k = age / LIFE;
    ref.current.position.set(position[0], position[1] + k * 0.9, position[2]);
    const pop = age < 0.15 ? age / 0.15 : 1;
    ref.current.scale.set(1.1 * pop, 0.34 * pop, 1);
    m.opacity = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
  });
  return (
    <sprite ref={ref} position={position} renderOrder={10}>
      <spriteMaterial map={tex} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
};

// ----------------------------------------------------------------------------
// Event → effect translation
// ----------------------------------------------------------------------------

type Fx =
  | { id: string; kind: 'burst'; style: BurstStyle; pos: [number, number, number]; delay: number }
  | { id: string; kind: 'text'; text: string; color: string; pos: [number, number, number]; delay: number };

export interface EffectsLayerProps {
  events: GameEvent[];
  tilePos: (q: number, r: number) => [number, number, number];
  playerPos: (playerId: string) => [number, number, number] | null;
}

export const EffectsLayer: React.FC<EffectsLayerProps> = ({ events, tilePos, playerPos }) => {
  const [fx, setFx] = useState<Fx[]>([]);
  const handled = useRef<Set<number>>(new Set());
  // One persistent flash light (adding/removing lights recompiles every shader).
  const flash = useRef<THREE.PointLight>(null);
  const flashAt = useRef(-10);
  useFrame(() => {
    if (!flash.current) return;
    const age = performance.now() / 1000 - flashAt.current;
    flash.current.intensity = age >= 0 && age < 0.6 ? 16 * (1 - age / 0.6) : 0;
  });

  useEffect(() => {
    const add: Fx[] = [];
    const textStack: Record<string, number> = {};
    for (const ev of events) {
      if (handled.current.has(ev.id)) continue;
      handled.current.add(ev.id);
      const id = (s: string) => `${ev.id}_${s}`;
      const at = (pid: string): [number, number, number] | null => playerPos(pid);
      const text = (pid: string, t: string, color: string) => {
        const p = at(pid);
        if (!p) return;
        const n = (textStack[pid] = (textStack[pid] ?? -1) + 1);
        add.push({ id: id(`t${n}`), kind: 'text', text: t, color, pos: [p[0], p[1] + 1.05, p[2]], delay: n * 0.35 });
      };
      switch (ev.type) {
        case 'moved': {
          const to = tilePos(ev.to.q, ev.to.r);
          if (ev.teleport) {
            const from = tilePos(ev.from.q, ev.from.r);
            add.push({ id: id('a'), kind: 'burst', style: 'teleport', pos: from, delay: 0 });
            add.push({ id: id('b'), kind: 'burst', style: 'teleport', pos: to, delay: 0.3 });
          } else {
            add.push({ id: id('d'), kind: 'burst', style: 'dust', pos: to, delay: 0.42 });
          }
          break;
        }
        case 'revealed': {
          const p = tilePos(ev.coord.q, ev.coord.r);
          add.push({ id: id('d'), kind: 'burst', style: 'dust', pos: p, delay: 0.7 });
          add.push({ id: id('s'), kind: 'burst', style: 'sparkle', pos: p, delay: 0.75 });
          if (ev.irradiated) add.push({ id: id('r'), kind: 'burst', style: 'rad', pos: p, delay: 0.85 });
          break;
        }
        case 'enemyDefeated': {
          const p = tilePos(ev.coord.q, ev.coord.r);
          const back: [number, number, number] = [p[0], p[1] + 0.2, p[2] - 0.3];
          add.push({ id: id('e'), kind: 'burst', style: 'explosion', pos: back, delay: 0 });
          add.push({ id: id('s'), kind: 'burst', style: 'smoke', pos: back, delay: 0.1 });
          if (flash.current) {
            flash.current.position.set(back[0], back[1] + 0.6, back[2]);
            flashAt.current = performance.now() / 1000;
          }
          add.push({ id: id('t'), kind: 'text', text: 'ПОВЕРЖЕН!', color: '#ffb347', pos: [p[0], p[1] + 1.2, p[2] - 0.3], delay: 0.1 });
          break;
        }
        case 'enemyHit': {
          const p = tilePos(ev.coord.q, ev.coord.r);
          add.push({ id: id('h'), kind: 'burst', style: 'hit', pos: [p[0], p[1] + 0.35, p[2] - 0.3], delay: 0 });
          add.push({ id: id('t'), kind: 'text', text: `-${ev.amount}`, color: '#ff6b5e', pos: [p[0], p[1] + 1.1, p[2] - 0.3], delay: 0 });
          break;
        }
        case 'enemySpawned': {
          const p = tilePos(ev.coord.q, ev.coord.r);
          add.push({ id: id('s'), kind: 'burst', style: 'smoke', pos: [p[0], p[1], p[2] - 0.3], delay: 0.8 });
          break;
        }
        case 'hp': {
          const p = at(ev.playerId);
          if (ev.delta < 0 && p) add.push({ id: id('h'), kind: 'burst', style: 'hit', pos: [p[0], p[1] + 0.4, p[2]], delay: 0 });
          text(ev.playerId, `${ev.delta > 0 ? '+' : ''}${ev.delta} HP`, ev.delta > 0 ? '#7cf05e' : '#ff5a4a');
          break;
        }
        case 'rad': {
          const p = at(ev.playerId);
          if (ev.delta > 0 && p) add.push({ id: id('r'), kind: 'burst', style: 'rad', pos: p, delay: 0.1 });
          text(ev.playerId, `${ev.delta > 0 ? '+' : ''}${ev.delta} РАД`, '#a6ff7a');
          break;
        }
        case 'caps': {
          const p = at(ev.playerId);
          if (ev.delta > 0 && p) add.push({ id: id('c'), kind: 'burst', style: 'caps', pos: [p[0], p[1] + 0.3, p[2]], delay: 0 });
          text(ev.playerId, `${ev.delta > 0 ? '+' : ''}${ev.delta} КР`, '#ffd76b');
          break;
        }
        case 'xp':
          if (ev.delta > 0) text(ev.playerId, `+${ev.delta} XP`, '#fff0a8');
          break;
        case 'loot':
          if (ev.delta > 0) text(ev.playerId, `+${ev.delta} ДОБЫЧА`, '#9ad0f5');
          break;
        case 'campPlaced': {
          const p = tilePos(ev.coord.q, ev.coord.r);
          add.push({ id: id('c'), kind: 'burst', style: 'teleport', pos: [p[0] + 0.42, p[1], p[2] - 0.42], delay: 0 });
          break;
        }
        default:
          break;
      }
    }
    if (add.length) setFx((cur) => [...cur, ...add]);
  }, [events, tilePos, playerPos]);

  const remove = (id: string) => setFx((cur) => cur.filter((f) => f.id !== id));

  return (
    <>
      <pointLight ref={flash} color="#ff9b38" distance={6} decay={2} intensity={0} />
      {fx.map((f) =>
        f.kind === 'text' ? (
          <FloatingText key={f.id} text={f.text} color={f.color} position={f.pos} delay={f.delay} onDone={() => remove(f.id)} />
        ) : (
          <Delayed key={f.id} delay={f.delay}>
            <Burst style={f.style} position={f.pos} onDone={() => remove(f.id)} />
          </Delayed>
        )
      )}
    </>
  );
};

const Delayed: React.FC<{ delay: number; children: React.ReactNode }> = ({ delay, children }) => {
  const [show, setShow] = useState(delay <= 0);
  useEffect(() => {
    if (delay <= 0) return;
    const t = setTimeout(() => setShow(true), delay * 1000);
    return () => clearTimeout(t);
  }, [delay]);
  return show ? <>{children}</> : null;
};
