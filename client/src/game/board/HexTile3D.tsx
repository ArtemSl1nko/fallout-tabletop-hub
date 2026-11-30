import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { HexTile } from '@shared/types';
import type { TileAffordance } from '../rules';
import {
  axialToWorld,
  easeInOutCubic,
  easeOutBack,
  highlightRingGeometry,
  hoverFillGeometry,
  MAT_Y,
  TILE_H,
  tileBottomGeometry,
  tileSideGeometry,
  tileTopGeometry,
} from './geometry';
import { getCardboardEdgeTexture, getTileBackTexture, getTileFaceTexture } from './textures';

export interface HexTile3DProps {
  tile: HexTile;
  aff?: TileAffordance;
  dealIndex: number;
  hovered: boolean;
  onHover: (key: string | null) => void;
  onActivate: (tile: HexTile) => void;
  children?: React.ReactNode;
}

const FLIP_TIME = 0.85;

export const HexTile3D: React.FC<HexTile3DProps> = ({ tile, aff, dealIndex, hovered, onHover, onActivate, children }) => {
  const key = `${tile.q},${tile.r}`;
  const [x, z] = axialToWorld(tile);
  const outer = useRef<THREE.Group>(null);
  const flip = useRef<THREE.Group>(null);
  const contents = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const fill = useRef<THREE.Mesh>(null);

  const anim = useRef({
    born: performance.now() / 1000 + dealIndex * 0.07,
    flipStart: -1,
    lift: 0,
    wasRevealed: tile.isRevealed,
  });

  useEffect(() => {
    if (tile.isRevealed && !anim.current.wasRevealed) {
      anim.current.flipStart = performance.now() / 1000;
    }
    anim.current.wasRevealed = tile.isRevealed;
  }, [tile.isRevealed]);

  const faceTex = useMemo(() => (tile.isRevealed ? getTileFaceTexture(tile) : null), [tile.isRevealed, tile.id]);
  const backTex = useMemo(() => getTileBackTexture(tile.tier), [tile.tier]);
  const edgeTex = useMemo(() => getCardboardEdgeTexture(), []);

  const topMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: faceTex ?? backTex,
        roughness: 0.82,
        metalness: 0,
      }),
    [faceTex, backTex]
  );
  const bottomMat = useMemo(() => new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.55, metalness: 0.25 }), [backTex]);
  const sideMat = useMemo(() => new THREE.MeshStandardMaterial({ map: edgeTex, roughness: 0.9 }), [edgeTex]);

  const interactive = Boolean(aff && (aff.canMove || aff.canExplore));
  const ringColor = aff?.canMove ? '#ffe066' : aff?.canExplore ? '#ff9f2e' : aff?.isCurrent ? '#fff4d6' : null;

  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, toneMapped: false, depthWrite: false }),
    []
  );
  const fillMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0, toneMapped: false, depthWrite: false }),
    []
  );

  useFrame((state, dt) => {
    const now = performance.now() / 1000;
    const a = anim.current;
    if (!outer.current || !flip.current) return;

    // Deal-in drop
    const dealT = Math.min(1, Math.max(0, (now - a.born) / 0.6));
    const dropY = (1 - easeOutBack(dealT)) * 3.2;
    outer.current.visible = now >= a.born - 0.05;

    // Hover lift
    const targetLift = hovered && interactive ? 0.07 : 0;
    a.lift += (targetLift - a.lift) * Math.min(1, dt * 12);

    // Reveal flip
    let flipY = 0;
    let rotZ = tile.isRevealed ? 0 : Math.PI;
    let contentScale = 1;
    if (a.flipStart > 0) {
      const t = Math.min(1, (now - a.flipStart) / FLIP_TIME);
      const e = easeInOutCubic(t);
      rotZ = Math.PI * (1 - e);
      flipY = Math.sin(t * Math.PI) * 0.9;
      contentScale = t < 0.75 ? 0 : easeOutBack((t - 0.75) / 0.25);
      // Show the back on the top face until the tile passes vertical
      topMat.map = t < 0.5 ? backTex : faceTex ?? backTex;
      if (t >= 1) a.flipStart = -1;
    }
    flip.current.rotation.z = rotZ;
    outer.current.position.y = MAT_Y + TILE_H / 2 + dropY + flipY + a.lift;
    if (contents.current) contents.current.scale.setScalar(Math.max(0.0001, contentScale));

    if (ring.current) {
      ring.current.visible = Boolean(ringColor);
      if (ringColor) {
        ringMat.color.set(ringColor);
        const pulse = interactive ? 0.55 + Math.sin(state.clock.elapsedTime * 4) * 0.3 : 0.35;
        ringMat.opacity = hovered ? 1 : pulse;
      }
    }
    if (fill.current) {
      fillMat.color.set(ringColor ?? '#ffe066');
      const target = hovered && interactive ? 0.22 : 0;
      fillMat.opacity += (target - fillMat.opacity) * Math.min(1, dt * 10);
      fill.current.visible = fillMat.opacity > 0.01;
    }
  });

  const handleOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    onHover(key);
    if (interactive) document.body.style.cursor = 'pointer';
  };
  const handleOut = () => {
    onHover(null);
    document.body.style.cursor = '';
  };
  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 8) return;
    onActivate(tile);
  };

  return (
    <group ref={outer} position={[x, MAT_Y + TILE_H / 2, z]}>
      <group ref={flip} onPointerOver={handleOver} onPointerOut={handleOut} onClick={handleClick}>
        <mesh geometry={tileTopGeometry} material={topMat} receiveShadow />
        <mesh geometry={tileSideGeometry} material={sideMat} castShadow receiveShadow />
        <mesh geometry={tileBottomGeometry} material={bottomMat} />
      </group>
      <mesh ref={fill} geometry={hoverFillGeometry} material={fillMat} position={[0, TILE_H / 2 + 0.006, 0]} renderOrder={2} />
      <mesh ref={ring} geometry={highlightRingGeometry} material={ringMat} position={[0, TILE_H / 2 + 0.008, 0]} renderOrder={3} />
      <group ref={contents} position={[0, TILE_H / 2, 0]}>
        {children}
      </group>
    </group>
  );
};
