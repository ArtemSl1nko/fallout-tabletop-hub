import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { paint } from './geometry';

// ----------------------------------------------------------------------------
// Painted miniature specs per survivor archetype
// ----------------------------------------------------------------------------

type HeadGear = 'hair' | 'cowboy' | 'ranger' | 'cap' | 'bandana' | 'bald' | 'pa' | 'enclave';
type Weapon = 'pistol' | 'rifle' | 'sledge' | 'laser' | 'plasma' | 'none';

interface MiniSpec {
  body: 'human' | 'power' | 'mutant' | 'handy';
  skin: string;
  torso: string;
  legs: string;
  boots: string;
  head: HeadGear;
  hair?: string;
  coat?: string;
  stripe?: string;
  visor?: string;
  weapon: Weapon;
}

export function miniSpecFor(characterId: string): MiniSpec {
  const k = characterId.toLowerCase();
  if (k.includes('outcast') || k.includes('bos'))
    return { body: 'power', skin: '#d9a77c', torso: '#8a8f86', legs: '#6f746c', boots: '#4a504c', head: 'pa', visor: '#ffd36b', stripe: '#b8322a', weapon: 'laser' };
  if (k.includes('enclave'))
    return { body: 'power', skin: '#d9a77c', torso: '#2f3436', legs: '#262a2c', boots: '#1a1d1e', head: 'enclave', visor: '#ff8a2a', stripe: '#8a2a22', weapon: 'plasma' };
  if (k.includes('ghoul'))
    return { body: 'human', skin: '#9a8462', torso: '#4e5a3e', legs: '#3a3428', boots: '#2a221a', head: 'bald', coat: '#5c4a36', weapon: 'rifle' };
  if (k.includes('mutant'))
    return { body: 'mutant', skin: '#7c9a4d', torso: '#7c9a4d', legs: '#5a4a36', boots: '#3a2e22', head: 'bald', weapon: 'sledge' };
  if (k.includes('handy'))
    return { body: 'handy', skin: '#8c9692', torso: '#8c9692', legs: '#59625f', boots: '#4a5250', head: 'bald', weapon: 'none' };
  if (k.includes('vault'))
    return { body: 'human', skin: '#d9a77c', torso: '#2d5c8f', legs: '#2d5c8f', boots: '#3a2a1a', head: 'hair', hair: '#6b3e1e', stripe: '#e7b53b', weapon: 'pistol' };
  if (k.includes('wastelander'))
    return { body: 'human', skin: '#a86f47', torso: '#7a6145', legs: '#4e4232', boots: '#2e2218', head: 'bandana', hair: '#c7792e', weapon: 'rifle' };
  if (k.includes('merchant'))
    return { body: 'human', skin: '#d9a77c', torso: '#7c6a4a', legs: '#4a3e2e', boots: '#2e2218', head: 'cap', hair: '#4e6b3a', coat: '#8a6a3c', weapon: 'pistol' };
  if (k.includes('gunslinger'))
    return { body: 'human', skin: '#d9a77c', torso: '#6e3d2a', legs: '#3e3428', boots: '#2a1a10', head: 'cowboy', hair: '#3b2416', coat: '#7a5a3a', weapon: 'pistol' };
  if (k.includes('ranger') || k.includes('ncr'))
    return { body: 'human', skin: '#d9a77c', torso: '#3a3832', legs: '#2c2a26', boots: '#1e1c18', head: 'ranger', coat: '#2e2c28', visor: '#ff3a2c', weapon: 'rifle' };
  return { body: 'human', skin: '#d9a77c', torso: '#2d5c8f', legs: '#2d5c8f', boots: '#3a2a1a', head: 'hair', hair: '#6b3e1e', stripe: '#e7b53b', weapon: 'pistol' };
}

// Shared primitive geometries
const G = {
  limb: new THREE.CylinderGeometry(1, 1, 1, 8),
  taper: new THREE.CylinderGeometry(0.85, 1, 1, 8),
  coat: new THREE.CylinderGeometry(0.7, 1, 1, 10, 1, true),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  hemi: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  disc: new THREE.CylinderGeometry(1, 1, 1, 24),
  torus: new THREE.TorusGeometry(1, 0.12, 8, 32),
  cone: new THREE.ConeGeometry(1, 1, 10),
};

type V3 = [number, number, number];

const Part: React.FC<{
  geo: THREE.BufferGeometry;
  color: string;
  pos: V3;
  scale: V3;
  rot?: V3;
  emissive?: string;
  metal?: number;
}> = ({ geo, color, pos, scale, rot, emissive, metal }) => (
  <mesh
    geometry={geo}
    material={paint(color, { emissive, metal })}
    position={pos}
    scale={scale}
    rotation={rot}
    castShadow
  />
);

function WeaponModel({ kind, at, rot }: { kind: Weapon; at: V3; rot: V3 }) {
  if (kind === 'none') return null;
  if (kind === 'pistol')
    return (
      <group position={at} rotation={rot}>
        <Part geo={G.box} color="#3e4442" pos={[0, 0, 0.04]} scale={[0.03, 0.035, 0.1]} metal={0.5} />
        <Part geo={G.box} color="#2a1a10" pos={[0, -0.035, 0.0]} scale={[0.026, 0.06, 0.03]} />
      </group>
    );
  if (kind === 'sledge')
    return (
      <group position={at} rotation={rot}>
        <Part geo={G.limb} color="#6b4a2a" pos={[0, 0.12, 0]} scale={[0.014, 0.42, 0.014]} />
        <Part geo={G.box} color="#5d6461" pos={[0, 0.34, 0]} scale={[0.07, 0.1, 0.14]} metal={0.5} />
      </group>
    );
  const glow = kind === 'laser' ? '#ff4b3a' : kind === 'plasma' ? '#7cf05e' : undefined;
  return (
    <group position={at} rotation={rot}>
      <Part geo={G.box} color={kind === 'rifle' ? '#3e4442' : '#6f7a78'} pos={[0, 0, 0.06]} scale={[0.04, 0.05, 0.24]} metal={0.4} />
      <Part geo={G.box} color="#7a4b26" pos={[0, -0.01, -0.1]} scale={[0.035, 0.05, 0.1]} />
      <Part geo={G.limb} color="#2b302f" pos={[0, 0.005, 0.22]} scale={[0.012, 0.12, 0.012]} rot={[Math.PI / 2, 0, 0]} />
      {glow && <Part geo={G.sphere} color={glow} emissive={glow} pos={[0, 0.005, 0.29]} scale={[0.018, 0.018, 0.018]} />}
    </group>
  );
}

function HeadModel({ s, y }: { s: MiniSpec; y: number }) {
  const r = 0.075;
  if (s.head === 'pa' || s.head === 'enclave') {
    return (
      <group position={[0, y, 0]}>
        <Part geo={G.box} color={s.torso} pos={[0, 0, 0]} scale={[0.16, 0.16, 0.16]} metal={0.4} />
        <Part geo={G.hemi} color={s.torso} pos={[0, 0.07, 0]} scale={[0.085, 0.05, 0.085]} metal={0.4} />
        <Part geo={G.box} color={s.visor ?? '#ffd36b'} emissive={s.visor ?? '#ffd36b'} pos={[0, 0.02, 0.082]} scale={[0.12, 0.03, 0.01]} />
        <Part geo={G.box} color="#3a3f3d" pos={[0, -0.045, 0.085]} scale={[0.06, 0.04, 0.02]} />
      </group>
    );
  }
  return (
    <group position={[0, y, 0]}>
      <Part geo={G.sphere} color={s.skin} pos={[0, 0, 0]} scale={[r, r * 1.05, r]} />
      {s.head === 'hair' && <Part geo={G.hemi} color={s.hair ?? '#4a2f1a'} pos={[0, 0.012, -0.006]} scale={[r * 1.08, r * 0.95, r * 1.08]} />}
      {s.head === 'cowboy' && (
        <>
          <Part geo={G.disc} color={s.hair ?? '#5a3a1e'} pos={[0, 0.05, 0]} scale={[0.14, 0.012, 0.14]} />
          <Part geo={G.taper} color={s.hair ?? '#5a3a1e'} pos={[0, 0.09, 0]} scale={[0.065, 0.075, 0.065]} />
        </>
      )}
      {s.head === 'cap' && (
        <>
          <Part geo={G.hemi} color={s.hair ?? '#7a2e24'} pos={[0, 0.02, 0]} scale={[r * 1.08, r * 0.8, r * 1.08]} />
          <Part geo={G.box} color={s.hair ?? '#7a2e24'} pos={[0, 0.025, 0.08]} scale={[0.1, 0.012, 0.07]} />
        </>
      )}
      {s.head === 'bandana' && (
        <>
          <Part geo={G.limb} color={s.hair ?? '#9b2f25'} pos={[0, -0.03, 0.005]} scale={[r * 1.04, 0.04, r * 1.04]} />
          <Part geo={G.hemi} color="#3b2a1a" pos={[0, 0.015, 0]} scale={[r * 1.06, r * 0.9, r * 1.06]} />
        </>
      )}
      {s.head === 'ranger' && (
        <>
          <Part geo={G.sphere} color="#2c2b27" pos={[0, 0.005, 0]} scale={[r * 1.15, r * 1.12, r * 1.15]} />
          <Part geo={G.sphere} color="#ff3a2c" emissive={s.visor ?? '#ff3a2c'} pos={[-0.03, 0.01, 0.07]} scale={[0.022, 0.022, 0.012]} />
          <Part geo={G.sphere} color="#ff3a2c" emissive={s.visor ?? '#ff3a2c'} pos={[0.03, 0.01, 0.07]} scale={[0.022, 0.022, 0.012]} />
          <Part geo={G.limb} color="#4c4a43" pos={[0, -0.05, 0.065]} scale={[0.025, 0.04, 0.025]} rot={[Math.PI / 2, 0, 0]} />
        </>
      )}
      {s.head === 'bald' && s.body !== 'mutant' && (
        <Part geo={G.sphere} color="#6b5a43" pos={[0.035, 0.035, 0.05]} scale={[0.018, 0.018, 0.01]} />
      )}
      {s.body === 'mutant' && <Part geo={G.box} color="#4f6b33" pos={[0, 0.03, 0.06]} scale={[0.12, 0.022, 0.03]} />}
      {s.head !== 'ranger' && (
        <>
          <Part geo={G.sphere} color="#1b130c" pos={[-0.026, 0.008, 0.068]} scale={[0.01, 0.012, 0.008]} />
          <Part geo={G.sphere} color="#1b130c" pos={[0.026, 0.008, 0.068]} scale={[0.01, 0.012, 0.008]} />
        </>
      )}
    </group>
  );
}

function HumanoidModel({ s }: { s: MiniSpec }) {
  const power = s.body === 'power';
  const mutant = s.body === 'mutant';
  const legR = power ? 0.06 : mutant ? 0.06 : 0.042;
  const legX = power ? 0.07 : mutant ? 0.075 : 0.052;
  const legH = 0.26;
  const torsoW = power ? 0.15 : mutant ? 0.16 : 0.1;
  const torsoH = power ? 0.26 : mutant ? 0.27 : 0.24;
  const hipY = legH + 0.02;
  const torsoY = hipY + torsoH / 2;
  const shoulderY = hipY + torsoH - 0.03;
  const armR = power ? 0.05 : mutant ? 0.055 : 0.032;
  const armX = torsoW + armR * 0.6;
  const headY = shoulderY + (power ? 0.11 : 0.1);
  const twoHanded = s.weapon !== 'pistol';

  return (
    <group>
      {/* Legs & boots */}
      {[-legX, legX].map((lx) => (
        <group key={lx}>
          <Part geo={G.limb} color={s.legs} pos={[lx, legH / 2 + 0.02, 0]} scale={[legR, legH, legR]} />
          <Part geo={G.box} color={s.boots} pos={[lx, 0.04, 0.02]} scale={[legR * 2.1, 0.07, legR * 2.8]} />
        </group>
      ))}
      {/* Long coat */}
      {s.coat && <Part geo={G.coat} color={s.coat} pos={[0, hipY + 0.02, 0]} scale={[torsoW * 1.25, 0.34, torsoW * 1.1]} />}
      {/* Torso */}
      {power ? (
        <Part geo={G.box} color={s.torso} pos={[0, torsoY, 0]} scale={[torsoW * 2, torsoH, torsoW * 1.5]} metal={0.4} />
      ) : (
        <Part geo={G.taper} color={s.torso} pos={[0, torsoY, 0]} scale={[torsoW, torsoH, torsoW * 0.8]} />
      )}
      {s.stripe && <Part geo={G.box} color={s.stripe} pos={[0, torsoY, torsoW * (power ? 0.76 : 0.78)]} scale={[0.025, torsoH * 0.95, 0.01]} />}
      <Part geo={G.limb} color="#3b2a1a" pos={[0, hipY + 0.02, 0]} scale={[torsoW * (power ? 1.4 : 0.92), 0.035, torsoW * (power ? 1.1 : 0.8)]} />
      {mutant && <Part geo={G.box} color="#4a3522" pos={[0, torsoY + 0.02, torsoW * 0.75]} scale={[0.05, torsoH * 1.1, 0.02]} rot={[0, 0, 0.6]} />}
      {/* Shoulder pads */}
      {power && [-armX, armX].map((ax) => <Part key={ax} geo={G.sphere} color={s.torso} pos={[ax, shoulderY + 0.02, 0]} scale={[0.075, 0.06, 0.075]} metal={0.4} />)}
      {/* Arms */}
      <Part
        geo={G.limb}
        color={s.coat ?? s.torso}
        pos={[-armX, shoulderY - 0.1, twoHanded ? 0.05 : 0]}
        scale={[armR, 0.22, armR]}
        rot={twoHanded ? [-0.7, 0, 0.35] : [0, 0, 0.12]}
      />
      <Part
        geo={G.limb}
        color={s.coat ?? s.torso}
        pos={[armX, shoulderY - 0.1, 0.05]}
        scale={[armR, 0.22, armR]}
        rot={twoHanded ? [-0.9, 0, -0.2] : [-1.1, 0, -0.1]}
      />
      <Part geo={G.sphere} color={power ? '#4a504c' : s.skin} pos={[armX - 0.01, shoulderY - 0.15, 0.15]} scale={[armR * 1.1, armR * 1.1, armR * 1.1]} />
      {twoHanded && <Part geo={G.sphere} color={power ? '#4a504c' : s.skin} pos={[-armX + 0.05, shoulderY - 0.18, 0.12]} scale={[armR * 1.1, armR * 1.1, armR * 1.1]} />}
      <WeaponModel
        kind={s.weapon}
        at={twoHanded ? [0.02, shoulderY - 0.15, 0.17] : [armX, shoulderY - 0.15, 0.2]}
        rot={s.weapon === 'sledge' ? [0.2, 0, -0.5] : twoHanded ? [-0.1, -0.35, 0] : [0, 0, 0]}
      />
      {/* Neck & head */}
      <Part geo={G.limb} color={s.skin} pos={[0, shoulderY + 0.03, 0]} scale={[0.035, 0.05, 0.035]} />
      <HeadModel s={s} y={headY} />
    </group>
  );
}

function HandyModel({ s }: { s: MiniSpec }) {
  const body = useRef<THREE.Group>(null);
  const flame = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (body.current) body.current.position.y = 0.42 + Math.sin(t * 2.4) * 0.03;
    if (flame.current) flame.current.scale.y = 0.14 + Math.sin(t * 30) * 0.03;
  });
  return (
    <group ref={body} position={[0, 0.42, 0]}>
      <mesh ref={flame} geometry={G.cone} material={paint('#ff9b38', { emissive: '#ff7a1a' })} position={[0, -0.22, 0]} scale={[0.06, 0.14, 0.06]} rotation={[Math.PI, 0, 0]} />
      <Part geo={G.limb} color="#4a5250" pos={[0, -0.15, 0]} scale={[0.09, 0.05, 0.09]} metal={0.4} />
      <Part geo={G.sphere} color={s.torso} pos={[0, 0, 0]} scale={[0.17, 0.15, 0.17]} metal={0.6} />
      <Part geo={G.torus} color="#59625f" pos={[0, 0.02, 0]} scale={[0.17, 0.17, 0.17]} rot={[Math.PI / 2, 0, 0]} metal={0.5} />
      {[-0.7, 0, 0.7].map((a) => (
        <group key={a} rotation={[0, a, 0]}>
          <Part geo={G.limb} color="#59625f" pos={[0, 0.2, 0.06]} scale={[0.012, 0.12, 0.012]} rot={[0.4, 0, 0]} />
          <Part geo={G.sphere} color="#f2f5f3" pos={[0, 0.27, 0.09]} scale={[0.035, 0.035, 0.035]} />
          <Part geo={G.sphere} color="#2a7fff" emissive="#2a7fff" pos={[0, 0.27, 0.12]} scale={[0.015, 0.015, 0.01]} />
        </group>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Part geo={G.limb} color="#59625f" pos={[side * 0.2, -0.05, 0.04]} scale={[0.012, 0.16, 0.012]} rot={[0.3, 0, side * 0.9]} />
          <Part geo={G.disc} color="#b9c2be" pos={[side * 0.27, -0.1, 0.07]} scale={[0.045, 0.01, 0.045]} rot={[Math.PI / 2, 0, 0]} metal={0.6} />
        </group>
      ))}
    </group>
  );
}

export interface MiniatureProps {
  characterId: string;
  seatColor: string;
  isActive: boolean;
}

/** A painted plastic figure on a coloured seat base. */
export const Miniature: React.FC<MiniatureProps> = ({ characterId, seatColor, isActive }) => {
  const spec = useMemo(() => miniSpecFor(characterId), [characterId]);
  const marker = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const haloMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: seatColor, transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false }),
    [seatColor]
  );
  const scale = spec.body === 'mutant' ? 1.12 : 1;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (marker.current) {
      marker.current.position.y = 1.05 + Math.sin(t * 3) * 0.06;
      marker.current.rotation.y = t * 1.6;
    }
    if (halo.current) {
      const p = (t * 0.8) % 1;
      halo.current.scale.setScalar(0.32 + p * 0.25);
      haloMat.opacity = (1 - p) * 0.7;
    }
  });

  return (
    <group>
      {/* Base */}
      <mesh geometry={G.disc} material={paint('#1b1510', { rough: 0.4 })} position={[0, 0.02, 0]} scale={[0.27, 0.04, 0.27]} castShadow receiveShadow />
      <mesh geometry={G.disc} material={paint(seatColor, { rough: 0.35, metal: 0.2 })} position={[0, 0.045, 0]} scale={[0.25, 0.02, 0.25]} />
      <mesh geometry={G.torus} material={paint('#c9a24a', { metal: 0.7, rough: 0.3 })} position={[0, 0.042, 0]} scale={[0.26, 0.26, 0.26]} rotation={[Math.PI / 2, 0, 0]} />
      <group position={[0, 0.055, 0]} scale={scale}>
        {spec.body === 'handy' ? <HandyModel s={spec} /> : <HumanoidModel s={spec} />}
      </group>
      {isActive && (
        <>
          <mesh ref={halo} geometry={G.torus} material={haloMat} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <group ref={marker}>
            <mesh geometry={G.cone} material={paint(seatColor, { emissive: seatColor })} rotation={[Math.PI, 0, 0]} scale={[0.07, 0.13, 0.07]} />
          </group>
        </>
      )}
    </group>
  );
};
