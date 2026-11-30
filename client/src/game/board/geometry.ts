import * as THREE from 'three';
export { axialToWorld, HEX_R } from './coords';

export const TILE_R = 0.965; // physical tile radius (leaves a hairline gap)
export const TILE_H = 0.13; // tile thickness
export const MAT_Y = 0.02; // play mat surface height

function hexShape(r: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = ((90 + 60 * i) * Math.PI) / 180;
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/** Flat hex face in the XZ plane with planar UVs spanning [-r, r]. */
function hexFace(r: number, facingUp: boolean): THREE.BufferGeometry {
  const geo = new THREE.ShapeGeometry(hexShape(r));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / (2 * r) + 0.5, pos.getY(i) / (2 * r) + 0.5);
  }
  uv.needsUpdate = true;
  geo.rotateX(facingUp ? -Math.PI / 2 : Math.PI / 2);
  return geo;
}

export const tileTopGeometry = hexFace(TILE_R, true);
tileTopGeometry.translate(0, TILE_H / 2, 0);

export const tileBottomGeometry = hexFace(TILE_R, false);
tileBottomGeometry.translate(0, -TILE_H / 2, 0);

export const tileSideGeometry = new THREE.CylinderGeometry(TILE_R, TILE_R, TILE_H, 6, 1, true);

/** Hex outline ring lying on top of a tile, used for highlights. */
export function hexRingGeometry(inner: number, outer: number): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(inner, outer, 6, 1, Math.PI / 2);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export const highlightRingGeometry = hexRingGeometry(0.8, 0.93);
export const hoverFillGeometry = (() => {
  const g = new THREE.CircleGeometry(0.93, 6, Math.PI / 2);
  g.rotateX(-Math.PI / 2);
  return g;
})();

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const matCache = new Map<string, THREE.MeshStandardMaterial>();
/** Shared painted-plastic material per colour. */
export function paint(color: string, opts: { metal?: number; rough?: number; emissive?: string } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.metal ?? 0}|${opts.rough ?? 0.6}|${opts.emissive ?? ''}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      metalness: opts.metal ?? 0.05,
      roughness: opts.rough ?? 0.6,
      flatShading: true,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color('#000'),
      emissiveIntensity: opts.emissive ? 1.4 : 0,
    });
    matCache.set(key, m);
  }
  return m;
}
