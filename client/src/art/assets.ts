import { useEffect, useState } from 'react';
import { getSpriteUrl, type SpriteKind } from './sprites';

/**
 * Optional PNG artwork overrides. Only ids listed in /assets/manifest.json are
 * requested, so a missing scan never produces a 404 storm; everything else
 * uses the procedural SVG sprite.
 */
type Manifest = Partial<Record<SpriteKind, string[]>>;

let manifest: Manifest | null = null;
let manifestPromise: Promise<Manifest> | null = null;
const listeners = new Set<() => void>();

function loadManifest(): Promise<Manifest> {
  if (!manifestPromise) {
    manifestPromise = fetch('/assets/manifest.json')
      .then((r) => (r.ok ? (r.json() as Promise<Manifest>) : {}))
      .catch(() => ({}))
      .then((m) => {
        manifest = m ?? {};
        listeners.forEach((fn) => fn());
        return manifest;
      });
  }
  return manifestPromise;
}

export function resolveArtUrl(kind: SpriteKind, id: string, category?: string): string {
  if (manifest?.[kind]?.includes(id)) {
    return `/assets/${kind}/${id}.png`;
  }
  return getSpriteUrl(kind, id, category);
}

/** Re-renders the caller once the override manifest has loaded. */
export function useArtManifest(): number {
  const [version, setVersion] = useState(manifest ? 1 : 0);
  useEffect(() => {
    const fn = () => setVersion((v) => v + 1);
    listeners.add(fn);
    void loadManifest();
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return version;
}

export function useArtUrl(kind: SpriteKind, id: string, category?: string): string {
  useArtManifest();
  return resolveArtUrl(kind, id, category);
}
