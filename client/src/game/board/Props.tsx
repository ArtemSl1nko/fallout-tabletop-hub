import React, { useMemo } from 'react';
import * as THREE from 'three';
import { MAT_Y, paint } from './geometry';
import { getCapTexture, getDeckTopTexture, getWoodTexture, makeMatTexture } from './textures';

export interface BoardBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const Table: React.FC = () => {
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: getWoodTexture(), roughness: 0.68, metalness: 0.02 }), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow material={mat}>
      <planeGeometry args={[70, 70]} />
    </mesh>
  );
};

export const PlayMat: React.FC<{ bounds: BoardBounds }> = ({ bounds }) => {
  const w = bounds.maxX - bounds.minX + 3.4;
  const d = bounds.maxZ - bounds.minZ + 3.4;
  const cx = (bounds.maxX + bounds.minX) / 2;
  const cz = (bounds.maxZ + bounds.minZ) / 2;
  const tex = useMemo(() => makeMatTexture(w, d), [w, d]);
  const geo = useMemo(() => {
    const shape = new THREE.Shape();
    const r = 0.35;
    const hw = w / 2;
    const hd = d / 2;
    shape.moveTo(-hw + r, -hd);
    shape.lineTo(hw - r, -hd);
    shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    shape.lineTo(hw, hd - r);
    shape.quadraticCurveTo(hw, hd, hw - r, hd);
    shape.lineTo(-hw + r, hd);
    shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    shape.lineTo(-hw, -hd + r);
    shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const g = new THREE.ExtrudeGeometry(shape, { depth: MAT_Y, bevelEnabled: false, curveSegments: 6 });
    // planar UVs over the top face
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / d + 0.5);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [w, d]);
  const mats = useMemo(
    () => [new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }), new THREE.MeshStandardMaterial({ color: '#15110d', roughness: 0.9 })],
    [tex]
  );
  return <mesh geometry={geo} material={mats} position={[cx, 0.001, cz]} receiveShadow />;
};

function nukaProfile(): THREE.Vector2[] {
  const pts: [number, number][] = [
    [0, 0],
    [0.11, 0],
    [0.125, 0.02],
    [0.12, 0.08],
    [0.1, 0.13],
    [0.125, 0.2],
    [0.125, 0.3],
    [0.09, 0.38],
    [0.045, 0.46],
    [0.04, 0.55],
    [0.046, 0.56],
    [0.046, 0.58],
    [0, 0.58],
  ];
  return pts.map(([x, y]) => new THREE.Vector2(x * 1.6, y * 1.6));
}

const NukaBottle: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const geo = useMemo(() => new THREE.LatheGeometry(nukaProfile(), 24), []);
  const glass = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#6b1a14',
        roughness: 0.08,
        metalness: 0,
        clearcoat: 1,
        transparent: true,
        opacity: 0.88,
      }),
    []
  );
  return (
    <group position={position}>
      <mesh geometry={geo} material={glass} castShadow />
      <mesh position={[0, 0.4, 0]} material={paint('#efe3c8')}>
        <cylinderGeometry args={[0.202, 0.202, 0.12, 24, 1, true]} />
      </mesh>
      <mesh position={[0, 0.94, 0]} material={paint('#c9a24a', { metal: 0.8, rough: 0.3 })}>
        <cylinderGeometry args={[0.078, 0.078, 0.03, 14]} />
      </mesh>
    </group>
  );
};

const LooseCaps: React.FC<{ position: [number, number, number]; count: number }> = ({ position, count }) => {
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.7, roughness: 0.35 });
    const top = new THREE.MeshStandardMaterial({ map: getCapTexture(), metalness: 0.3, roughness: 0.4 });
    return [side, top, side];
  }, []);
  const caps = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = i * 2.39996;
        const r = Math.sqrt(i) * 0.13;
        return {
          p: [Math.cos(a) * r, 0.013 + (i % 4 === 0 ? 0.025 : 0), Math.sin(a) * r] as [number, number, number],
          rot: [(i % 3) * 0.08, a, (i % 5 === 0 ? Math.PI : 0) + (i % 2) * 0.06] as [number, number, number],
        };
      }),
    [count]
  );
  return (
    <group position={position}>
      {caps.map((c, i) => (
        <mesh key={i} position={c.p} rotation={c.rot} material={mats} castShadow>
          <cylinderGeometry args={[0.075, 0.08, 0.025, 14]} />
        </mesh>
      ))}
    </group>
  );
};

const PropDie: React.FC<{ position: [number, number, number]; rotation: [number, number, number] }> = ({ position, rotation }) => {
  const mats = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#e7d9b4';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1b130c';
    ctx.beginPath();
    ctx.arc(64, 30, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(44, 50, 40, 34);
    ctx.fillRect(46, 88, 14, 28);
    ctx.fillRect(68, 88, 14, 28);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 });
    return [m, m, m, m, m, m];
  }, []);
  return (
    <mesh position={position} rotation={rotation} material={mats} castShadow>
      <boxGeometry args={[0.32, 0.32, 0.32]} />
    </mesh>
  );
};

const DeckStack: React.FC<{ position: [number, number, number]; count: number; label: string; color: string; rotY: number }> = ({
  position,
  count,
  label,
  color,
  rotY,
}) => {
  const h = Math.max(0.02, Math.min(0.5, count * 0.008));
  const mats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: '#d8c8a4', roughness: 0.9 });
    const top = new THREE.MeshStandardMaterial({ map: getDeckTopTexture(label, color), roughness: 0.7 });
    return [side, side, top, side, side, side];
  }, [label, color]);
  return (
    <mesh position={[position[0], h / 2, position[2]]} rotation={[0, rotY, 0]} material={mats} castShadow receiveShadow>
      <boxGeometry args={[0.72, h, 1.0]} />
    </mesh>
  );
};

export interface TablePropsProps {
  bounds: BoardBounds;
  decks: { label: string; count: number; color: string }[];
}

/** Decorative clutter around the board: decks, caps, dice and a cold Nuka-Cola. */
export const TableProps: React.FC<TablePropsProps> = ({ bounds, decks }) => {
  const right = bounds.maxX + 2.6;
  const left = bounds.minX - 2.6;
  const top = bounds.minZ - 1.2;
  const bottom = bounds.maxZ + 1.6;
  return (
    <group>
      {decks.map((d, i) => (
        <DeckStack key={d.label} position={[right + 0.2, 0, top + 0.6 + i * 1.25]} count={d.count} label={d.label} color={d.color} rotY={(i - 1) * 0.04} />
      ))}
      <NukaBottle position={[left - 0.2, 0, top + 0.4]} />
      <LooseCaps position={[left + 0.3, 0, bottom - 0.4]} count={14} />
      <PropDie position={[right - 0.2, 0.16, bottom - 0.2]} rotation={[0, 0.5, 0]} />
      <PropDie position={[right + 0.35, 0.16, bottom + 0.15]} rotation={[0, -0.3, 0]} />
    </group>
  );
};
