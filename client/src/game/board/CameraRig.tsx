import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { BoardBounds } from './Props';

export type CameraCommand = { type: 'zoomIn' | 'zoomOut' | 'center' | 'overview' | 'focus'; nonce: number; target?: [number, number] };

export interface CameraRigProps {
  bounds: BoardBounds;
  command: CameraCommand | null;
  initialFocus: [number, number];
}

/** Orbit / pan / zoom camera that never dips below the table. */
export const CameraRig: React.FC<CameraRigProps> = ({ bounds, command, initialFocus }) => {
  const { camera, gl } = useThree();
  const controls = useMemo(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.09;
    c.minDistance = 3.2;
    c.maxDistance = 24;
    c.minPolarAngle = 0.12;
    c.maxPolarAngle = 1.2;
    c.screenSpacePanning = false;
    c.zoomSpeed = 0.9;
    c.rotateSpeed = 0.6;
    c.panSpeed = 0.9;
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    return c;
  }, [camera, gl]);

  const fly = useRef<{ from: THREE.Vector3; to: THREE.Vector3; camFrom: THREE.Vector3; camTo: THREE.Vector3; t: number } | null>(null);

  const flyTo = (target: THREE.Vector3, distance?: number, polar?: number) => {
    const offset = camera.position.clone().sub(controls.target);
    const dist = distance ?? offset.length();
    const sph = new THREE.Spherical().setFromVector3(offset);
    if (polar !== undefined) sph.phi = polar;
    sph.radius = dist;
    const camTo = target.clone().add(new THREE.Vector3().setFromSpherical(sph));
    fly.current = { from: controls.target.clone(), to: target, camFrom: camera.position.clone(), camTo, t: 0 };
  };

  const boardCenter = () =>
    new THREE.Vector3((bounds.minX + bounds.maxX) / 2, 0, (bounds.minZ + bounds.maxZ) / 2);
  const overviewDistance = () => Math.max(9, Math.max(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) * 1.15 + 5);

  // Initial framing: the whole map, nudged up so the bottom HUD doesn't cover it
  useEffect(() => {
    const c = boardCenter();
    const target = new THREE.Vector3(
      THREE.MathUtils.lerp(c.x, initialFocus[0], 0.25),
      0,
      THREE.MathUtils.lerp(c.z, initialFocus[1], 0.25) + 1.1
    );
    const dist = overviewDistance();
    controls.target.copy(target);
    camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(new THREE.Spherical(dist, 0.72, 0)));
    camera.lookAt(target);
    controls.update();
    return () => controls.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls]);

  useEffect(() => {
    if (!command) return;
    const offset = camera.position.clone().sub(controls.target);
    switch (command.type) {
      case 'zoomIn':
        flyTo(controls.target.clone(), Math.max(controls.minDistance, offset.length() * 0.75));
        break;
      case 'zoomOut':
        flyTo(controls.target.clone(), Math.min(controls.maxDistance, offset.length() * 1.3));
        break;
      case 'overview':
        flyTo(boardCenter().add(new THREE.Vector3(0, 0, 1.1)), overviewDistance(), 0.72);
        break;
      case 'center':
      case 'focus':
        if (command.target) flyTo(new THREE.Vector3(command.target[0], 0, command.target[1]), command.type === 'center' ? 8 : undefined, command.type === 'center' ? 0.85 : undefined);
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command?.nonce]);

  useFrame((_, dt) => {
    const f = fly.current;
    if (f) {
      f.t = Math.min(1, f.t + dt / 0.7);
      const e = 1 - Math.pow(1 - f.t, 3);
      controls.target.lerpVectors(f.from, f.to, e);
      camera.position.lerpVectors(f.camFrom, f.camTo, e);
      if (f.t >= 1) fly.current = null;
    }
    // Keep the pivot over the board
    const pad = 3;
    const t = controls.target;
    const cx = THREE.MathUtils.clamp(t.x, bounds.minX - pad, bounds.maxX + pad);
    const cz = THREE.MathUtils.clamp(t.z, bounds.minZ - pad, bounds.maxZ + pad);
    if (cx !== t.x || cz !== t.z) {
      camera.position.x += cx - t.x;
      camera.position.z += cz - t.z;
      t.set(cx, 0, cz);
    }
    t.y = 0;
    controls.update();
  });

  return null;
};

