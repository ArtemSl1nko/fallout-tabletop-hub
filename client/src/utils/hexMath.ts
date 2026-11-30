import type { HexCoord } from '@shared/types';
import {
  getEdgeIndexBetween,
  getHexNeighbors,
  hexCoordKey,
  hexDistance,
} from '@shared/hexUtils';

export { getEdgeIndexBetween, getHexNeighbors, hexCoordKey, hexDistance };

export const HEX_RADIUS = 76;

export function axialToPixel(coord: HexCoord, radius = HEX_RADIUS): { x: number; y: number } {
  const x = radius * Math.sqrt(3) * (coord.q + coord.r / 2);
  const y = radius * 1.5 * coord.r;
  return { x, y };
}

export function hexPolygonPoints(cx: number, cy: number, radius = HEX_RADIUS): string {
  const points: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angleRad = (Math.PI / 180) * (60 * i - 30);
    const px = cx + radius * Math.cos(angleRad);
    const py = cy + radius * Math.sin(angleRad);
    points.push(`${px.toFixed(2)},${py.toFixed(2)}`);
  }
  return points.join(' ');
}
