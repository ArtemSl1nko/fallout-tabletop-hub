import * as THREE from 'three';
import type { HexTile, TileTier } from '@shared/types';
import { resolveArtUrl } from '../../art/assets';

// ----------------------------------------------------------------------------
// Utilities
// ----------------------------------------------------------------------------

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic RNG so every client paints the same tile the same way. */
export function seededRandom(seed: string): () => number {
  let a = hashString(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  let p = imageCache.get(url);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = url;
    });
    imageCache.set(url, p);
  }
  return p;
}

let fontsReady: Promise<unknown> | null = null;
function ensureFonts(): Promise<unknown> {
  if (!fontsReady) {
    fontsReady =
      typeof document !== 'undefined' && document.fonts
        ? Promise.all([
            document.fonts.load('700 40px "Roboto Slab"'),
            document.fonts.load('700 40px "Oswald"'),
          ]).catch(() => undefined)
        : Promise.resolve();
  }
  return fontsReady;
}

type Ctx = CanvasRenderingContext2D;

function createCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

/**
 * Creates a texture right away; `draw` may be async (e.g. waiting on sprite
 * images and fonts) and the texture refreshes itself when painting finishes.
 */
function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: Ctx, canvas: HTMLCanvasElement) => void | Promise<void>,
  opts: { repeat?: number } = {}
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat, opts.repeat);
  }
  const result = draw(ctx, canvas);
  if (result instanceof Promise) {
    result.then(() => {
      tex.needsUpdate = true;
    });
  } else {
    tex.needsUpdate = true;
  }
  return tex;
}

function hexPath(ctx: Ctx, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = ((90 + 60 * i) * Math.PI) / 180;
    const x = cx + r * Math.cos(a);
    const y = cy - r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function fitText(ctx: Ctx, text: string, maxWidth: number, startSize: number, family: string): number {
  let size = startSize;
  ctx.font = `700 ${size}px ${family}`;
  while (ctx.measureText(text).width > maxWidth && size > 12) {
    size -= 1;
    ctx.font = `700 ${size}px ${family}`;
  }
  return size;
}

function noise(ctx: Ctx, rnd: () => number, w: number, h: number, count: number, light: string, dark: string): void {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = 0.05 + rnd() * 0.12;
    ctx.fillStyle = rnd() > 0.5 ? light : dark;
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, 2 + rnd() * 16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ----------------------------------------------------------------------------
// Table & play mat
// ----------------------------------------------------------------------------

let woodTex: THREE.CanvasTexture | null = null;
export function getWoodTexture(): THREE.CanvasTexture {
  if (woodTex) return woodTex;
  woodTex = canvasTexture(
    1024,
    1024,
    (ctx) => {
      const rnd = seededRandom('wood');
      const planks = 4;
      const pw = 1024 / planks;
      for (let p = 0; p < planks; p++) {
        const x0 = p * pw;
        const base = ['#5b3a22', '#64412a', '#553520', '#5f3d25'][p % 4];
        ctx.fillStyle = base;
        ctx.fillRect(x0, 0, pw, 1024);
        for (let g = 0; g < 46; g++) {
          const gx = x0 + rnd() * pw;
          const amp = 3 + rnd() * 10;
          const freq = 0.004 + rnd() * 0.01;
          const phase = rnd() * 10;
          ctx.strokeStyle = rnd() > 0.5 ? 'rgba(40,22,10,0.35)' : 'rgba(140,96,58,0.22)';
          ctx.lineWidth = 1 + rnd() * 2.5;
          ctx.beginPath();
          for (let y = 0; y <= 1024; y += 16) {
            const x = gx + Math.sin(y * freq + phase) * amp;
            if (y === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // Knot
        if (rnd() > 0.35) {
          const kx = x0 + pw * (0.3 + rnd() * 0.4);
          const ky = rnd() * 1024;
          for (let r = 22; r > 2; r -= 4) {
            ctx.strokeStyle = `rgba(35,18,8,${0.15 + (22 - r) / 60})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(kx, ky, r * 0.6, r * 1.4, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.fillStyle = 'rgba(15,8,3,0.85)';
        ctx.fillRect(x0, 0, 3, 1024);
        ctx.fillStyle = 'rgba(180,130,80,0.12)';
        ctx.fillRect(x0 + 3, 0, 2, 1024);
      }
    },
    { repeat: 5 }
  );
  return woodTex;
}

export function makeMatTexture(widthUnits: number, depthUnits: number): THREE.CanvasTexture {
  const ppu = 96;
  const w = Math.min(2048, Math.round(widthUnits * ppu));
  const h = Math.min(2048, Math.round(depthUnits * ppu));
  return canvasTexture(w, h, async (ctx) => {
    const rnd = seededRandom(`mat${w}x${h}`);
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, Math.max(w, h) * 0.7);
    g.addColorStop(0, '#3a3327');
    g.addColorStop(1, '#1f1b15');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    noise(ctx, rnd, w, h, 2500, '#4a4234', '#15120e');

    // Faded topographic survey lines
    ctx.strokeStyle = 'rgba(176,146,98,0.07)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 7; c++) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      for (let r = 30; r < 360; r += 26) {
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.2) {
          const rr = r + Math.sin(a * 3 + c) * r * 0.12;
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr * 0.8;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    // Survey grid
    ctx.strokeStyle = 'rgba(176,146,98,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += ppu) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += ppu) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    // Stitched border
    ctx.strokeStyle = '#8a6a3c';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = 'rgba(201,162,74,0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, w - 80, h - 80);
    ctx.setLineDash([]);

    // Compass rose
    const cr = Math.min(w, h) * 0.07;
    const ccx = w - cr * 2;
    const ccy = h - cr * 2;
    ctx.save();
    ctx.translate(ccx, ccy);
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = '#c9a24a';
    ctx.fillStyle = '#c9a24a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, cr, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -cr * 1.3);
      ctx.lineTo(cr * 0.18, 0);
      ctx.lineTo(-cr * 0.18, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    await ensureFonts();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = '#c9a24a';
    ctx.font = `700 ${Math.round(ppu * 0.17)}px "Oswald", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText('VAULT-TEC · ГЕОДЕЗИЧЕСКАЯ КАРТА ПУСТОШИ · СЕКТОР 7', 60, h - 50);
    ctx.globalAlpha = 1;
  });
}

// ----------------------------------------------------------------------------
// Hex tile faces
// ----------------------------------------------------------------------------

const TERRAIN_PALETTE = {
  normal: { inner: '#b0915f', outer: '#6a5133', light: '#d1b585', dark: '#4d3a24' },
  difficult: { inner: '#8f806b', outer: '#4a4035', light: '#b3a48d', dark: '#2e2720' },
  irradiated: { inner: '#7f8c4a', outer: '#3a4524', light: '#a7c066', dark: '#26301a' },
} as const;

const TIER_COLORS: Record<TileTier, string> = {
  crossroads: '#e7b53b',
  green: '#5fae4a',
  red: '#c8392d',
  vault: '#3d7fc0',
};

function drawRock(ctx: Ctx, rnd: () => number, x: number, y: number, s: number): void {
  ctx.beginPath();
  const pts = 6 + Math.floor(rnd() * 3);
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const r = s * (0.7 + rnd() * 0.4);
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r * 0.7;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#6f6556';
  ctx.fill();
  ctx.strokeStyle = '#2a241d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,240,210,0.18)';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.2, y - s * 0.25, s * 0.4, s * 0.2, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

const faceCache = new Map<string, THREE.CanvasTexture>();

export function getTileFaceTexture(tile: HexTile): THREE.CanvasTexture {
  const cacheKey = `${tile.id}|${tile.q},${tile.r}`;
  const hit = faceCache.get(cacheKey);
  if (hit) return hit;

  const tex = canvasTexture(512, 512, async (ctx) => {
    const rnd = seededRandom(tile.id);
    const C = 256;
    const pal = TERRAIN_PALETTE[tile.terrain] ?? TERRAIN_PALETTE.normal;

    ctx.save();
    hexPath(ctx, C, C, 256);
    ctx.clip();

    const g = ctx.createRadialGradient(C, C * 0.9, 20, C, C, 300);
    g.addColorStop(0, pal.inner);
    g.addColorStop(1, pal.outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    if (tile.tier === 'red') {
      ctx.fillStyle = 'rgba(150,40,25,0.14)';
      ctx.fillRect(0, 0, 512, 512);
    } else if (tile.tier === 'vault') {
      ctx.fillStyle = 'rgba(40,80,130,0.16)';
      ctx.fillRect(0, 0, 512, 512);
    }
    noise(ctx, rnd, 512, 512, 420, pal.light, pal.dark);

    // Cracked earth
    ctx.strokeStyle = 'rgba(30,20,10,0.35)';
    for (let i = 0; i < 16; i++) {
      ctx.lineWidth = 1 + rnd() * 2;
      let x = rnd() * 512;
      let y = rnd() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rnd() - 0.5) * 60;
        y += (rnd() - 0.5) * 60;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Dirt roads toward 2-3 edges
    const roads = 2 + Math.floor(rnd() * 2);
    const used = new Set<number>();
    for (let i = 0; i < roads; i++) {
      let e = Math.floor(rnd() * 6);
      while (used.has(e)) e = (e + 1) % 6;
      used.add(e);
      const a = (60 * e * Math.PI) / 180;
      const ex = C + Math.cos(a) * 230;
      const ey = C - Math.sin(a) * 230;
      const mx = (C + ex) / 2 + (rnd() - 0.5) * 50;
      const my = (C + ey) / 2 + (rnd() - 0.5) * 50;
      ctx.strokeStyle = 'rgba(60,40,20,0.45)';
      ctx.lineWidth = 34;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(C, C);
      ctx.quadraticCurveTo(mx, my, ex, ey);
      ctx.stroke();
      ctx.strokeStyle = tile.terrain === 'irradiated' ? '#8f9a62' : '#c4a877';
      ctx.lineWidth = 26;
      ctx.stroke();
      ctx.setLineDash([10, 12]);
      ctx.strokeStyle = 'rgba(80,58,30,0.45)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Terrain features
    if (tile.terrain === 'difficult') {
      for (let i = 0; i < 22; i++) drawRock(ctx, rnd, rnd() * 512, rnd() * 512, 8 + rnd() * 18);
      ctx.strokeStyle = 'rgba(25,18,10,0.5)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const x = rnd() * 512;
        const y = rnd() * 512;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 20, y - 30);
        ctx.lineTo(x + 40, y);
        ctx.stroke();
      }
    } else if (tile.terrain === 'irradiated') {
      for (let i = 0; i < 6; i++) {
        const x = 60 + rnd() * 390;
        const y = 60 + rnd() * 390;
        const r = 20 + rnd() * 34;
        const pg = ctx.createRadialGradient(x, y, 2, x, y, r);
        pg.addColorStop(0, 'rgba(190,255,120,0.95)');
        pg.addColorStop(0.5, 'rgba(110,220,70,0.6)');
        pg.addColorStop(1, 'rgba(60,120,30,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * 0.6, rnd(), 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = 'rgba(90,100,40,0.55)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 60; i++) {
        const x = rnd() * 512;
        const y = rnd() * 512;
        for (let b = 0; b < 4; b++) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rnd() - 0.5) * 12, y - 6 - rnd() * 8);
          ctx.stroke();
        }
      }
      for (let i = 0; i < 8; i++) drawRock(ctx, rnd, rnd() * 512, rnd() * 512, 4 + rnd() * 8);
    }

    // Vignette
    const v = ctx.createRadialGradient(C, C, 150, C, C, 270);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 512, 512);

    // Location artwork
    const category = `${tile.pointOfInterest?.type ?? 'wasteland'} ${tile.terrain}`;
    try {
      const img = await loadImage(resolveArtUrl('tiles', tile.id, category));
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 8;
      const size = tile.pointOfInterest ? 236 : 190;
      ctx.drawImage(img, C - size / 2, C - size / 2 - 26, size, size);
      ctx.restore();
    } catch {
      // keep bare terrain
    }

    await ensureFonts();

    // Name ribbon
    const by = 384;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#9c8155';
    ctx.beginPath();
    ctx.moveTo(78, by - 18);
    ctx.lineTo(108, by - 26);
    ctx.lineTo(108, by + 26);
    ctx.lineTo(78, by + 34);
    ctx.lineTo(92, by + 6);
    ctx.closePath();
    ctx.moveTo(434, by - 18);
    ctx.lineTo(404, by - 26);
    ctx.lineTo(404, by + 26);
    ctx.lineTo(434, by + 34);
    ctx.lineTo(420, by + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#efe3c8';
    ctx.fillRect(100, by - 30, 312, 52);
    ctx.restore();
    ctx.strokeStyle = '#6e5534';
    ctx.lineWidth = 3;
    ctx.strokeRect(100, by - 30, 312, 52);
    ctx.fillStyle = '#241c14';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitText(ctx, tile.name, 290, 30, '"Roboto Slab", Georgia, serif');
    ctx.fillText(tile.name, C, by - 3);

    // Top badges: move cost & radiation
    const cost = tile.terrain === 'difficult' ? Math.max(2, tile.moveCost) : tile.moveCost;
    const drawBadge = (x: number, color: string, text: string, ring: string) => {
      ctx.beginPath();
      ctx.arc(x, 112, 27, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = ring;
      ctx.stroke();
      ctx.fillStyle = '#fff6df';
      ctx.font = '700 25px "Oswald", sans-serif';
      ctx.fillText(text, x, 113);
    };
    drawBadge(C - 92, cost > 1 ? '#7a4a1e' : '#3e3326', `${cost}`, '#e7b53b');
    ctx.font = '700 13px "Oswald", sans-serif';
    ctx.fillStyle = '#efe3c8';
    ctx.fillText('MP', C - 92, 152);
    if (tile.terrain === 'irradiated' || tile.radiationAmount > 0) {
      drawBadge(C + 92, '#2f5e1e', `☢${Math.max(1, tile.radiationAmount)}`, '#9df985');
    }

    ctx.restore();

    // Printed border, tier band & bevel highlight
    hexPath(ctx, C, C, 246);
    ctx.lineWidth = 10;
    ctx.strokeStyle = TIER_COLORS[tile.tier];
    ctx.stroke();
    hexPath(ctx, C, C, 239);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20,12,6,0.8)';
    ctx.stroke();
    hexPath(ctx, C, C, 253);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#2a1e12';
    ctx.stroke();
  });

  faceCache.set(cacheKey, tex);
  return tex;
}

const backCache = new Map<TileTier, THREE.CanvasTexture>();

export function getTileBackTexture(tier: TileTier): THREE.CanvasTexture {
  const hit = backCache.get(tier);
  if (hit) return hit;
  const tex = canvasTexture(512, 512, async (ctx) => {
    const C = 256;
    const rnd = seededRandom(`back${tier}`);
    // Drawn rotated 180° because the back faces up after a flip around Z.
    ctx.translate(C, C);
    ctx.rotate(Math.PI);
    ctx.translate(-C, -C);
    ctx.save();
    hexPath(ctx, C, C, 256);
    ctx.clip();
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, '#46514d');
    g.addColorStop(1, '#1d2321');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let i = -512; i < 512; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 512, 512);
      ctx.stroke();
    }
    noise(ctx, rnd, 512, 512, 140, '#66736e', '#0f1312');

    // Vault-Tec gear emblem
    ctx.save();
    ctx.translate(C, C - 18);
    ctx.fillStyle = '#2a3230';
    ctx.strokeStyle = '#9aa8a3';
    ctx.lineWidth = 6;
    for (let i = 0; i < 12; i++) {
      ctx.save();
      ctx.rotate((i / 12) * Math.PI * 2);
      ctx.fillStyle = '#7d8a85';
      ctx.fillRect(-14, -118, 28, 26);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 98, 0, Math.PI * 2);
    ctx.fillStyle = '#2a3230';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.strokeStyle = TIER_COLORS[tier];
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = TIER_COLORS[tier];
    ctx.fill();
    ctx.restore();

    await ensureFonts();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(96, 352, 320, 54);
    ctx.fillStyle = TIER_COLORS[tier];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 34px "Oswald", sans-serif';
    const label =
      tier === 'red' ? 'КРАСНАЯ ЗОНА' : tier === 'vault' ? 'УБЕЖИЩЕ' : tier === 'crossroads' ? 'ПЕРЕКРЁСТОК' : 'ЗЕЛЁНАЯ ЗОНА';
    ctx.fillText(label, C, 380);
    ctx.font = '700 20px "Oswald", sans-serif';
    ctx.fillStyle = '#9aa8a3';
    ctx.fillText('? НЕИЗВЕДАННЫЙ СЕКТОР ?', C, 140);
    ctx.restore();

    // Rivets & border
    for (let i = 0; i < 6; i++) {
      const a = ((90 + 60 * i) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(C + Math.cos(a) * 218, C - Math.sin(a) * 218, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#8a9692';
      ctx.fill();
      ctx.strokeStyle = '#1b2120';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    hexPath(ctx, C, C, 246);
    ctx.lineWidth = 10;
    ctx.strokeStyle = TIER_COLORS[tier];
    ctx.stroke();
    hexPath(ctx, C, C, 253);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#111514';
    ctx.stroke();
  });
  backCache.set(tier, tex);
  return tex;
}

let edgeTex: THREE.CanvasTexture | null = null;
/** Layered grey-board edge for tile sides. */
export function getCardboardEdgeTexture(): THREE.CanvasTexture {
  if (edgeTex) return edgeTex;
  edgeTex = canvasTexture(256, 32, (ctx) => {
    ctx.fillStyle = '#b9a27a';
    ctx.fillRect(0, 0, 256, 32);
    ctx.fillStyle = '#7d6a4c';
    ctx.fillRect(0, 0, 256, 4);
    ctx.fillRect(0, 28, 256, 4);
    ctx.fillStyle = 'rgba(90,70,40,0.35)';
    for (let y = 8; y < 28; y += 5) ctx.fillRect(0, y, 256, 1);
  });
  return edgeTex;
}

// ----------------------------------------------------------------------------
// Enemy standee cards
// ----------------------------------------------------------------------------

const LEVEL_THEME: Record<number, { bg1: string; bg2: string; rim: string }> = {
  1: { bg1: '#e6d4a8', bg2: '#a88c5c', rim: '#5fae4a' },
  2: { bg1: '#f0c27a', bg2: '#a8662a', rim: '#e09338' },
  3: { bg1: '#e88a72', bg2: '#7a2a20', rim: '#d6493f' },
};

const standeeCache = new Map<string, THREE.CanvasTexture>();

export function getStandeeTexture(enemyId: string, category: string, level: number): THREE.CanvasTexture {
  const key = `${enemyId}|${level}`;
  const hit = standeeCache.get(key);
  if (hit) return hit;
  const theme = LEVEL_THEME[level] ?? LEVEL_THEME[1];
  const tex = canvasTexture(256, 320, async (ctx) => {
    const r = 22;
    ctx.beginPath();
    ctx.roundRect(4, 4, 248, 312, r);
    ctx.fillStyle = '#1b130c';
    ctx.fill();
    const g = ctx.createRadialGradient(128, 130, 20, 128, 160, 200);
    g.addColorStop(0, theme.bg1);
    g.addColorStop(1, theme.bg2);
    ctx.beginPath();
    ctx.roundRect(14, 14, 228, 292, r - 6);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = theme.rim;
    ctx.stroke();
    // Halftone dots
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 20; y < 300; y += 10) for (let x = 20; x < 240; x += 10) {
      ctx.beginPath();
      ctx.arc(x + ((y / 10) % 2) * 5, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    try {
      const img = await loadImage(resolveArtUrl('enemies', enemyId, category));
      ctx.drawImage(img, 18, 30, 220, 220);
    } catch {
      // ignore
    }
    ctx.fillStyle = '#1b130c';
    ctx.beginPath();
    ctx.roundRect(40, 262, 176, 36, 10);
    ctx.fill();
    ctx.fillStyle = theme.rim;
    ctx.font = '700 30px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★'.repeat(level), 128, 281);
  });
  standeeCache.set(key, tex);
  return tex;
}

// ----------------------------------------------------------------------------
// Misc textures
// ----------------------------------------------------------------------------

export function makeTextTexture(text: string, color: string): THREE.CanvasTexture {
  return canvasTexture(512, 160, (ctx) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 96px "Oswald", Arial, sans-serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 16;
    ctx.strokeStyle = '#120c07';
    ctx.strokeText(text, 256, 84);
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 84);
  });
}

let capTex: THREE.CanvasTexture | null = null;
export function getCapTexture(): THREE.CanvasTexture {
  if (capTex) return capTex;
  capTex = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(0, 0, 128, 128);
    ctx.beginPath();
    ctx.arc(64, 64, 50, 0, Math.PI * 2);
    ctx.fillStyle = '#b8231c';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#f0d9b5';
    ctx.stroke();
    ctx.fillStyle = '#f5ebd6';
    ctx.fillRect(18, 52, 92, 24);
    ctx.fillStyle = '#b8231c';
    ctx.font = '900 24px Arial Black, Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NUKA', 64, 65);
  });
  return capTex;
}

const deckCache = new Map<string, THREE.CanvasTexture>();
export function getDeckTopTexture(label: string, color: string): THREE.CanvasTexture {
  const hit = deckCache.get(label);
  if (hit) return hit;
  const tex = canvasTexture(256, 360, async (ctx) => {
    ctx.fillStyle = '#1b130c';
    ctx.fillRect(0, 0, 256, 360);
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 340, 18);
    const g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, color);
    g.addColorStop(1, '#1b130c');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#e7b53b';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 150, 62, 0, Math.PI * 2);
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#e7b53b';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 150, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#e7b53b';
    ctx.fill();
    await ensureFonts();
    ctx.fillStyle = '#efe3c8';
    ctx.font = '700 30px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 128, 284);
  });
  deckCache.set(label, tex);
  return tex;
}
