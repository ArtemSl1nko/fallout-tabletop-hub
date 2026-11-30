import { useCallback, useEffect, useRef, useState } from 'react';
import type { VatsDieRoll } from '@shared/types';

/**
 * Bumps a per-die "roll key" whenever that die is (re)rolled so the 3D die
 * replays its tumble — including rerolls that land on the same face.
 */
export function useRollKeys(dice: readonly VatsDieRoll[] | null, rerollsRemaining: number, sessionId: string) {
  const [keys, setKeys] = useState<number[]>([1, 1, 1]);
  const prev = useRef<{ faces: number[]; rr: number; id: string } | null>(null);
  const pending = useRef<number[]>([]);
  const facesSig = dice ? dice.map((d) => d.face.faceIndex).join(',') : '';

  useEffect(() => {
    if (!dice) return;
    const faces = dice.map((d) => d.face.faceIndex);
    const p = prev.current;
    if (!p || p.id !== sessionId) {
      setKeys((k) => k.map((x) => x + 1));
    } else if (rerollsRemaining !== p.rr || faces.some((f, i) => f !== p.faces[i])) {
      setKeys((k) => k.map((x, i) => (faces[i] !== p.faces[i] || pending.current.includes(i) ? x + 1 : x)));
      pending.current = [];
    }
    prev.current = { faces, rr: rerollsRemaining, id: sessionId };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facesSig, rerollsRemaining, sessionId]);

  const markPending = useCallback((indices: number[]) => {
    pending.current = indices;
  }, []);

  return { keys, markPending };
}
