import type { HexCoord } from '@shared/types';

// Kept free of three.js imports so HUD code can use it without pulling the 3D bundle.
export const HEX_R = 1; // centre-to-corner spacing of the hex grid

export function axialToWorld(c: HexCoord): [number, number] {
  return [HEX_R * Math.sqrt(3) * (c.q + c.r / 2), HEX_R * 1.5 * c.r];
}
