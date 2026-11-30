import React, { useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { EnemyInstance, MapToken } from '@shared/types';
import { paint } from './geometry';
import { getCapTexture, getStandeeTexture } from './textures';

const disc = new THREE.CylinderGeometry(1, 1, 1, 28);
const torus = new THREE.TorusGeometry(1, 0.1, 8, 36);
const cardGeo = new THREE.BoxGeometry(0.5, 0.625, 0.022);
const cube = new THREE.BoxGeometry(1, 1, 1);

const LEVEL_RING = ['#5fae4a', '#e09338', '#d6493f'];

function useHoverCursor(enabled: boolean) {
  const [hover, setHover] = useState(false);
  return {
    hover,
    bind: {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        setHover(true);
        if (enabled) document.body.style.cursor = 'pointer';
      },
      onPointerOut: () => {
        setHover(false);
        document.body.style.cursor = '';
      },
    },
  };
}

// ----------------------------------------------------------------------------
// Enemy standee
// ----------------------------------------------------------------------------

export interface EnemyStandeeProps {
  enemy: EnemyInstance;
  attackable: boolean;
  onAttack: () => void;
  onHoverInfo: (enemy: EnemyInstance | null) => void;
}

export const EnemyStandee: React.FC<EnemyStandeeProps> = ({ enemy, attackable, onAttack, onHoverInfo }) => {
  const card = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const { hover, bind } = useHoverCursor(attackable);
  const tex = useMemo(() => getStandeeTexture(enemy.enemyId, enemy.category, enemy.level), [enemy.enemyId, enemy.category, enemy.level]);
  const mats = useMemo(() => {
    const edge = new THREE.MeshStandardMaterial({ color: '#cbb48a', roughness: 0.9 });
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
    return [edge, edge, edge, edge, face, face];
  }, [tex]);
  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ff4b3a', transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }),
    []
  );
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const remaining = Math.max(0, enemy.hitsToDefeat - enemy.currentDamageTaken);

  useFrame((state, dt) => {
    if (card.current) {
      // Yaw toward the camera so the art stays readable from any orbit angle.
      card.current.getWorldPosition(tmp);
      const cam = state.camera.position;
      // Board pieces never yaw, so world yaw == local yaw.
      const desired = Math.atan2(cam.x - tmp.x, cam.z - tmp.z);
      let diff = desired - card.current.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      card.current.rotation.y += diff * Math.min(1, dt * 6);
      const s = hover && attackable ? 1.12 : 1;
      card.current.scale.lerp(tmp.set(s, s, s), Math.min(1, dt * 10));
    }
    if (ring.current) {
      ring.current.visible = attackable;
      ringMat.opacity = hover ? 1 : 0.45 + Math.sin(state.clock.elapsedTime * 5) * 0.3;
      ring.current.scale.setScalar(hover ? 0.3 : 0.27);
    }
  });

  return (
    <group
      {...bind}
      onPointerOver={(e) => {
        bind.onPointerOver(e);
        onHoverInfo(enemy);
      }}
      onPointerOut={() => {
        bind.onPointerOut();
        onHoverInfo(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 8) return;
        if (attackable) onAttack();
      }}
    >
      <mesh geometry={disc} material={paint('#16110c', { rough: 0.35 })} position={[0, 0.025, 0]} scale={[0.22, 0.05, 0.22]} castShadow receiveShadow />
      <mesh geometry={torus} material={paint(LEVEL_RING[enemy.level - 1] ?? LEVEL_RING[0], { rough: 0.4 })} position={[0, 0.05, 0]} scale={[0.21, 0.21, 0.21]} rotation={[Math.PI / 2, 0, 0]} />
      <mesh ref={ring} geometry={torus} material={ringMat} position={[0, 0.012, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {/* Wound markers */}
      {Array.from({ length: enemy.currentDamageTaken }).map((_, i) => (
        <mesh key={i} geometry={cube} material={paint('#b8231c')} position={[-0.12 + i * 0.07, 0.065, 0.15]} scale={0.045} castShadow />
      ))}
      <group ref={card} position={[0, 0.05, 0]}>
        <mesh geometry={cardGeo} material={mats} position={[0, 0.3125, 0]} castShadow />
        <mesh geometry={cube} material={paint('#16110c')} position={[0, 0.02, 0]} scale={[0.16, 0.04, 0.05]} />
      </group>
      {remaining > 0 && enemy.hitsToDefeat > 1 && (
        <group position={[0, 0.78, 0]}>
          {Array.from({ length: enemy.hitsToDefeat }).map((_, i) => (
            <mesh
              key={i}
              geometry={cube}
              material={paint(i < remaining ? '#e33b32' : '#3a2a20', { emissive: i < remaining ? '#a01810' : undefined })}
              position={[(i - (enemy.hitsToDefeat - 1) / 2) * 0.06, 0, 0]}
              scale={0.04}
            />
          ))}
        </group>
      )}
    </group>
  );
};

// ----------------------------------------------------------------------------
// Map tokens
// ----------------------------------------------------------------------------

function starShape(outer: number, inner: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

const starGeo = new THREE.ExtrudeGeometry(starShape(0.16, 0.07), {
  depth: 0.04,
  bevelEnabled: true,
  bevelSize: 0.012,
  bevelThickness: 0.012,
  bevelSegments: 1,
});
starGeo.center();

const capGeo = new THREE.CylinderGeometry(0.075, 0.08, 0.025, 14);

export const CapsStash: React.FC<{ value: number }> = ({ value }) => {
  const capMats = useMemo(() => {
    const side = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.7, roughness: 0.35 });
    const top = new THREE.MeshStandardMaterial({ map: getCapTexture(), metalness: 0.3, roughness: 0.4 });
    return [side, top, side];
  }, []);
  const count = Math.min(6, 2 + value);
  return (
    <group>
      {Array.from({ length: count }).map((_, i) => {
        const a = i * 2.4;
        const r = i === 0 ? 0 : 0.07 + (i % 2) * 0.03;
        return (
          <mesh
            key={i}
            geometry={capGeo}
            material={capMats}
            position={[Math.cos(a) * r, 0.013 + (i > 2 ? 0.026 : 0), Math.sin(a) * r]}
            rotation={[(i % 3) * 0.12, a, (i % 2) * 0.1]}
            castShadow
          />
        );
      })}
    </group>
  );
};

export const QuestStar: React.FC<{ clickable: boolean; onClick: () => void; label: string }> = ({ clickable, onClick }) => {
  const g = useRef<THREE.Group>(null);
  const { hover, bind } = useHoverCursor(clickable);
  useFrame((state) => {
    if (g.current) {
      const t = state.clock.elapsedTime;
      g.current.position.y = 0.42 + Math.sin(t * 2.2) * 0.05;
      g.current.rotation.y = t * 1.2;
      g.current.scale.setScalar(hover && clickable ? 1.3 : 1);
    }
  });
  return (
    <group
      {...bind}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 8) return;
        if (clickable) onClick();
      }}
    >
      <mesh geometry={disc} material={paint('#16110c')} position={[0, 0.01, 0]} scale={[0.09, 0.02, 0.09]} />
      <mesh geometry={disc} material={paint('#c9a24a', { metal: 0.6 })} position={[0, 0.2, 0]} scale={[0.008, 0.38, 0.008]} />
      <group ref={g}>
        <mesh geometry={starGeo} material={paint('#e7b53b', { metal: 0.5, rough: 0.3, emissive: clickable ? '#b8860b' : undefined })} castShadow />
      </group>
    </group>
  );
};

export const CampTent: React.FC<{ clickable: boolean; onClick: () => void }> = ({ clickable, onClick }) => {
  const { hover, bind } = useHoverCursor(clickable);
  return (
    <group
      {...bind}
      scale={hover && clickable ? 1.2 : 1}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 8) return;
        if (clickable) onClick();
      }}
    >
      <mesh material={paint('#2d5c8f')} position={[0, 0.11, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.2, 0.22, 4]} />
      </mesh>
      <mesh material={paint('#1b130c')} position={[0, 0.07, 0.1]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[0.06, 0.1, 4]} />
      </mesh>
      <mesh geometry={disc} material={paint('#6b4a2a')} position={[0.12, 0.2, -0.1]} scale={[0.008, 0.4, 0.008]} />
      <mesh material={paint('#e7b53b')} position={[0.17, 0.36, -0.1]} castShadow>
        <boxGeometry args={[0.1, 0.06, 0.005]} />
      </mesh>
      {clickable && (
        <mesh geometry={torus} material={paint('#9ad0f5', { emissive: '#4aa0e0' })} position={[0, 0.01, 0]} scale={[0.25, 0.25, 0.25]} rotation={[Math.PI / 2, 0, 0]} />
      )}
    </group>
  );
};

export const RadBarrel: React.FC = () => {
  const glow = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (glow.current) {
      const m = glow.current.material as THREE.MeshBasicMaterial;
      m.opacity = 0.35 + Math.sin(state.clock.elapsedTime * 3) * 0.15;
    }
  });
  return (
    <group>
      <mesh ref={glow} position={[0.05, 0.004, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.18, 20]} />
        <meshBasicMaterial color="#7cf05e" transparent opacity={0.4} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh material={paint('#d9b43a', { rough: 0.5, metal: 0.3 })} position={[0, 0.11, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.075, 0.2, 14]} />
      </mesh>
      {[0.05, 0.17].map((y) => (
        <mesh key={y} material={paint('#2a2418')} position={[0, y, 0]}>
          <cylinderGeometry args={[0.078, 0.078, 0.018, 14]} />
        </mesh>
      ))}
      <mesh material={paint('#7cf05e', { emissive: '#4cc02e' })} position={[0, 0.212, 0]}>
        <cylinderGeometry args={[0.06, 0.06, 0.006, 14]} />
      </mesh>
    </group>
  );
};

export interface TileTokensProps {
  tokens: MapToken[];
  canClickQuest: boolean;
  canFastTravel: boolean;
  onQuest: (questId?: string) => void;
  onFastTravel: () => void;
}

const TOKEN_SLOTS: Record<string, [number, number]> = {
  caps_stash: [0.5, 0.18],
  quest_marker: [-0.5, -0.12],
  camp: [0.42, -0.42],
  rad_barrel: [-0.46, 0.34],
};

export const TileTokens: React.FC<TileTokensProps> = ({ tokens, canClickQuest, canFastTravel, onQuest, onFastTravel }) => {
  const seen: Record<string, number> = {};
  return (
    <>
      {tokens.map((tok) => {
        const slot = TOKEN_SLOTS[tok.type];
        if (!slot) return null;
        const n = (seen[tok.type] = (seen[tok.type] ?? -1) + 1);
        const pos: [number, number, number] = [slot[0] - n * 0.16, 0, slot[1] + n * 0.08];
        let node: React.ReactNode = null;
        if (tok.type === 'caps_stash') node = <CapsStash value={tok.value ?? 1} />;
        else if (tok.type === 'quest_marker') node = <QuestStar clickable={canClickQuest} label={tok.label} onClick={() => onQuest(tok.refId)} />;
        else if (tok.type === 'camp') node = <CampTent clickable={canFastTravel} onClick={onFastTravel} />;
        else if (tok.type === 'rad_barrel') node = <RadBarrel />;
        return (
          <group key={tok.instanceId} position={pos}>
            {node}
          </group>
        );
      })}
    </>
  );
};
