import React, { useEffect, useState } from 'react';
import { VATS_DIE_FACES } from '@shared/constants';
import type { VatsDieFace, VatsZone } from '@shared/types';
import { VatsSilhouette } from '../../art/Art';

// Which cube side each of the 6 die faces is printed on, and the cube rotation that shows it.
const SIDES = [
  { place: 'rotateY(0deg)', show: [0, 0] },
  { place: 'rotateY(90deg)', show: [0, -90] },
  { place: 'rotateY(180deg)', show: [0, 180] },
  { place: 'rotateY(-90deg)', show: [0, 90] },
  { place: 'rotateX(90deg)', show: [-90, 0] },
  { place: 'rotateX(-90deg)', show: [90, 0] },
] as const;

const DieFaceArt: React.FC<{ face: VatsDieFace; vulnerable: VatsZone[]; size: number }> = ({ face, vulnerable, size }) => (
  <div className="relative w-full h-full flex items-center justify-center">
    <VatsSilhouette zones={face.zones} vulnerable={vulnerable} className="h-[78%] w-[66%]" />
    {face.enemyHits > 0 && (
      <span
        className="absolute top-[6%] right-[8%] flex gap-[2px]"
        style={{ fontSize: Math.max(9, size * 0.17) }}
      >
        {Array.from({ length: face.enemyHits }).map((_, i) => (
          <span key={i} className="text-[#b8231c] leading-none drop-shadow-[0_1px_0_#fff]">
            ✸
          </span>
        ))}
      </span>
    )}
  </div>
);

export interface Dice3DProps {
  face: VatsDieFace;
  vulnerable: VatsZone[];
  rollKey: string | number;
  size?: number;
  selected?: boolean;
  hit?: boolean;
  disabled?: boolean;
  delay?: number;
  onClick?: () => void;
}

export const Dice3D: React.FC<Dice3DProps> = ({
  face,
  vulnerable,
  rollKey,
  size = 76,
  selected,
  hit,
  disabled,
  delay = 0,
  onClick,
}) => {
  const [spin, setSpin] = useState(1);
  const [tossKey, setTossKey] = useState(0);
  useEffect(() => {
    setSpin((s) => s + 2);
    setTossKey((k) => k + 1);
  }, [rollKey]);

  const [bx, by] = SIDES[face.faceIndex].show;
  const transform = `rotateX(${bx + 360 * spin}deg) rotateY(${by + 360 * spin}deg) rotateZ(${spin * 360}deg)`;
  const half = size / 2;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`die-scene relative transition-transform duration-200 ${selected ? '-translate-y-3' : ''} ${
        disabled ? 'cursor-default' : 'cursor-pointer hover:-translate-y-1'
      }`}
      style={{ width: size, height: size }}
      aria-label={`Кубик: ${face.zones.join(', ')}`}
    >
      <div key={tossKey} className="animate-die-toss w-full h-full" style={{ animationDelay: `${delay}ms`, transformStyle: 'preserve-3d' }}>
        {/* Resting tilt so the top and a side face read as a real cube */}
        <div className="w-full h-full" style={{ transformStyle: 'preserve-3d', transform: 'rotateX(-22deg) rotateY(-28deg)' }}>
        <div className="die-cube w-full h-full" style={{ transform, transitionDelay: `${delay}ms` }}>
          {VATS_DIE_FACES.map((f, i) => (
            <div
              key={i}
              className="die-face"
              style={{
                transform: `${SIDES[i].place} translateZ(${half}px)`,
                boxShadow: selected
                  ? 'inset 0 0 0 3px #e7b53b, inset 0 0 14px rgba(231,181,59,0.6)'
                  : hit && f.faceIndex === face.faceIndex
                    ? 'inset 0 0 0 3px #46c95b, inset 0 0 14px rgba(70,201,91,0.5)'
                    : undefined,
              }}
            >
              <DieFaceArt face={f} vulnerable={vulnerable} size={size} />
            </div>
          ))}
        </div>
        </div>
      </div>
      {/* contact shadow */}
      <div
        className="absolute left-1/2 -translate-x-1/2 rounded-[50%] bg-black/50 blur-[3px] pointer-events-none"
        style={{ bottom: -10, width: size * 0.9, height: size * 0.16 }}
      />
    </button>
  );
};
