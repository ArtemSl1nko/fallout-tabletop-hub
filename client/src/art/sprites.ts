// ============================================================================
// PROCEDURAL SVG SPRITE LIBRARY
// Every sprite is a plain SVG string (viewBox 0 0 128 128, transparent bg) so it
// can be used both as an <img> in the HUD and as a WebGL texture on the board.
// ============================================================================

export type SpriteKind = 'enemies' | 'characters' | 'loot' | 'tiles';

const OL = '#1b130c';
const S = `stroke="${OL}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const S2 = `stroke="${OL}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

function wrap(body: string, defs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="256" height="256">${
    defs ? `<defs>${defs}</defs>` : ''
  }${body}</svg>`;
}

const shadow = (cx = 64, cy = 119, rx = 30) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="5" fill="#000" opacity="0.35"/>`;

/** Thick outlined stroke (limb / tube). */
function limb(d: string, color: string, width: number): string {
  return `<path d="${d}" fill="none" stroke="${OL}" stroke-width="${width + 5}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ----------------------------------------------------------------------------
// HAND-HELD WEAPONS (drawn horizontally, origin at the grip, pointing +x)
// ----------------------------------------------------------------------------

type HeldWeapon =
  | 'pistol'
  | 'revolver'
  | 'rifle'
  | 'laser'
  | 'plasma'
  | 'bat'
  | 'knife'
  | 'minigun'
  | 'sledge'
  | 'none';

function heldWeapon(kind: HeldWeapon): string {
  switch (kind) {
    case 'pistol':
      return `<path d="M-3 -5 H16 V1 H4 L6 9 H-1 Z" fill="#4b5250" ${S2}/><rect x="13" y="-4" width="5" height="2" fill="#2a2f2e"/>`;
    case 'revolver':
      return `<path d="M-3 -5 H22 V-1 H6 L7 9 H-1 Z" fill="#6d6f68" ${S2}/><circle cx="5" cy="-3" r="3.5" fill="#888a82" ${S2}/>`;
    case 'rifle':
      return `<path d="M-22 -2 L-4 -5 L-4 4 L-20 7 Z" fill="#7a4b26" ${S2}/><rect x="-4" y="-5" width="30" height="8" rx="1" fill="#3e4442" ${S2}/><rect x="26" y="-3" width="22" height="4" fill="#2b302f" ${S2}/><rect x="4" y="-10" width="14" height="4" rx="2" fill="#23282a" ${S2}/>`;
    case 'laser':
      return `<path d="M-20 -2 L-4 -5 L-4 4 L-18 7 Z" fill="#5f3d27" ${S2}/><rect x="-4" y="-6" width="32" height="10" rx="2" fill="#6f7a78" ${S2}/><rect x="28" y="-3" width="18" height="4" fill="#3c4443" ${S2}/><circle cx="48" cy="-1" r="3.5" fill="#ff4b3a"/><circle cx="48" cy="-1" r="6" fill="#ff4b3a" opacity="0.35"/><rect x="4" y="-4" width="16" height="3" fill="#ff7a52"/>`;
    case 'plasma':
      return `<path d="M-20 -2 L-4 -5 L-4 4 L-18 7 Z" fill="#4c4c3a" ${S2}/><rect x="-4" y="-7" width="30" height="12" rx="3" fill="#59685a" ${S2}/><rect x="26" y="-3" width="16" height="4" fill="#3c4443" ${S2}/><circle cx="44" cy="-1" r="4" fill="#7cf05e"/><circle cx="44" cy="-1" r="7" fill="#7cf05e" opacity="0.35"/><circle cx="10" cy="-1" r="4" fill="#7cf05e" ${S2}/>`;
    case 'bat':
      return `<path d="M-6 -2 L46 -6 L48 3 L-6 3 Z" fill="#a8743f" ${S2}/><path d="M14 -4 L18 -12 M26 -5 L30 -13 M38 -6 L42 -14" stroke="#9aa09c" stroke-width="2.5" stroke-linecap="round"/><rect x="-8" y="-3" width="10" height="7" fill="#3b2a1a" ${S2}/>`;
    case 'knife':
      return `<rect x="-6" y="-3" width="10" height="6" fill="#3b2a1a" ${S2}/><path d="M4 -4 H24 L30 0 L24 3 H4 Z" fill="#c9cfcc" ${S2}/>`;
    case 'minigun':
      return `<rect x="-10" y="-9" width="24" height="18" rx="3" fill="#4a4f4c" ${S2}/><rect x="14" y="-7" width="34" height="4" fill="#2d3231" ${S2}/><rect x="14" y="-2" width="34" height="4" fill="#2d3231" ${S2}/><rect x="14" y="3" width="34" height="4" fill="#2d3231" ${S2}/><rect x="36" y="-9" width="5" height="18" fill="#5c625e" ${S2}/>`;
    case 'sledge':
      return `<rect x="-8" y="-2.5" width="52" height="5" fill="#6b4a2a" ${S2}/><rect x="40" y="-12" width="14" height="24" rx="2" fill="#5d6461" ${S2}/><rect x="42" y="-10" width="10" height="4" fill="#848c88"/>`;
    default:
      return '';
  }
}

// ----------------------------------------------------------------------------
// PARAMETRIC HUMANOID FIGURE
// ----------------------------------------------------------------------------

type HeadGear =
  | 'bare'
  | 'hair'
  | 'helmet'
  | 'pa'
  | 'enclave'
  | 'cowboy'
  | 'ranger'
  | 'hood'
  | 'mohawk'
  | 'cap'
  | 'bandana'
  | 'goggles'
  | 'synth'
  | 'mutant'
  | 'spikehelm';

interface HumanoidOpts {
  skin: string;
  shirt: string;
  pants: string;
  boots?: string;
  belt?: string;
  hair?: string;
  head?: HeadGear;
  weapon?: HeldWeapon;
  build?: 'normal' | 'bulky' | 'mutant' | 'thin' | 'giant';
  coat?: string;
  stripe?: string;
  emblem?: 'vault' | 'bos' | 'star' | 'atom' | 'none';
  eyes?: string;
  aura?: string;
  scars?: boolean;
  gloves?: string;
  pauldron?: string;
  spikes?: boolean;
}

interface BuildDims {
  sh: number;
  wa: number;
  headR: number;
  headY: number;
  top: number;
  waistY: number;
  arm: number;
}

const BUILDS: Record<NonNullable<HumanoidOpts['build']>, BuildDims> = {
  thin: { sh: 18, wa: 14, headR: 12, headY: 29, top: 45, waistY: 80, arm: 8 },
  normal: { sh: 21, wa: 16, headR: 13, headY: 29, top: 46, waistY: 81, arm: 10 },
  bulky: { sh: 28, wa: 22, headR: 15, headY: 27, top: 45, waistY: 82, arm: 13 },
  mutant: { sh: 31, wa: 23, headR: 12, headY: 31, top: 45, waistY: 84, arm: 14 },
  giant: { sh: 36, wa: 27, headR: 13, headY: 27, top: 41, waistY: 84, arm: 17 },
};

function emblemSvg(kind: HumanoidOpts['emblem'], cx: number, cy: number): string {
  switch (kind) {
    case 'vault':
      return `<circle cx="${cx}" cy="${cy}" r="7" fill="#e7b53b" ${S2}/><text x="${cx}" y="${cy + 3.5}" font-size="9" font-family="Arial Black,Arial" font-weight="900" text-anchor="middle" fill="#1f3b5c">V</text>`;
    case 'bos':
      return `<path d="M${cx - 8} ${cy - 4} L${cx} ${cy + 7} L${cx + 8} ${cy - 4} Z" fill="#b8322a" ${S2}/><circle cx="${cx}" cy="${cy - 3}" r="3" fill="#e7b53b"/>`;
    case 'star':
      return `<path d="M${cx} ${cy - 7} L${cx + 2} ${cy - 2} L${cx + 7} ${cy - 2} L${cx + 3} ${cy + 1} L${cx + 5} ${cy + 7} L${cx} ${cy + 3} L${cx - 5} ${cy + 7} L${cx - 3} ${cy + 1} L${cx - 7} ${cy - 2} L${cx - 2} ${cy - 2} Z" fill="#e7b53b" ${S2}/>`;
    case 'atom':
      return `<ellipse cx="${cx}" cy="${cy}" rx="8" ry="3" fill="none" stroke="#7cf05e" stroke-width="1.8"/><ellipse cx="${cx}" cy="${cy}" rx="8" ry="3" fill="none" stroke="#7cf05e" stroke-width="1.8" transform="rotate(60 ${cx} ${cy})"/><ellipse cx="${cx}" cy="${cy}" rx="8" ry="3" fill="none" stroke="#7cf05e" stroke-width="1.8" transform="rotate(-60 ${cx} ${cy})"/><circle cx="${cx}" cy="${cy}" r="2" fill="#7cf05e"/>`;
    default:
      return '';
  }
}

function headSvg(o: HumanoidOpts, d: BuildDims): string {
  const cx = 64;
  const cy = d.headY;
  const r = d.headR;
  const gear = o.head ?? 'hair';
  const eyes = o.eyes ?? '#1b130c';
  let out = '';

  // Base head
  if (gear === 'pa' || gear === 'enclave') {
    const col = o.shirt;
    out += `<path d="M${cx - r - 2} ${cy + r} L${cx - r - 1} ${cy - r + 2} Q${cx} ${cy - r - 8} ${cx + r + 1} ${cy - r + 2} L${cx + r + 2} ${cy + r} Q${cx} ${cy + r + 6} ${cx - r - 2} ${cy + r} Z" fill="${col}" ${S}/>`;
    out += `<path d="M${cx - r + 2} ${cy - 3} H${cx + r - 2} V${cy + 3} H${cx - r + 2} Z" fill="#1a1d1c" ${S2}/>`;
    out += `<rect x="${cx - r + 4}" y="${cy - 2}" width="${r * 2 - 8}" height="3" fill="${eyes}"/>`;
    out += `<rect x="${cx - 6}" y="${cy + 6}" width="12" height="7" rx="2" fill="#3a3f3d" ${S2}/>`;
    out += `<path d="M${cx - 4} ${cy + 8} V${cy + 12} M${cx} ${cy + 8} V${cy + 12} M${cx + 4} ${cy + 8} V${cy + 12}" stroke="#151817" stroke-width="1.5"/>`;
    if (gear === 'enclave') {
      out += `<path d="M${cx - r - 2} ${cy + 2} L${cx - r - 10} ${cy + 10} M${cx + r + 2} ${cy + 2} L${cx + r + 10} ${cy + 10}" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>`;
      out += `<circle cx="${cx - 5}" cy="${cy - 1}" r="3.5" fill="${eyes}"/><circle cx="${cx + 5}" cy="${cy - 1}" r="3.5" fill="${eyes}"/>`;
    }
    return out;
  }

  if (gear === 'synth') {
    out += `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r + 2}" fill="#d6d8d2" ${S}/>`;
    out += `<circle cx="${cx - 5}" cy="${cy - 1}" r="4" fill="#1b130c"/><circle cx="${cx + 5}" cy="${cy - 1}" r="4" fill="#1b130c"/>`;
    out += `<circle cx="${cx - 5}" cy="${cy - 1}" r="1.6" fill="#ffcf4a"/><circle cx="${cx + 5}" cy="${cy - 1}" r="1.6" fill="#ffcf4a"/>`;
    out += `<path d="M${cx - 6} ${cy + 8} H${cx + 6} M${cx - 4} ${cy + 6} V${cy + 10} M${cx} ${cy + 6} V${cy + 10} M${cx + 4} ${cy + 6} V${cy + 10}" stroke="${OL}" stroke-width="1.5"/>`;
    return out;
  }

  out += `<rect x="${cx - 5}" y="${cy + r - 4}" width="10" height="8" fill="${o.skin}" ${S2}/>`;
  out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${o.skin}" ${S}/>`;
  if (o.scars) {
    out += `<circle cx="${cx - 6}" cy="${cy - 6}" r="3" fill="#6b5a43" opacity="0.8"/><circle cx="${cx + 7}" cy="${cy + 4}" r="2.5" fill="#6b5a43" opacity="0.8"/><path d="M${cx + 2} ${cy - 10} L${cx + 6} ${cy - 4}" stroke="#4b3c2b" stroke-width="1.5"/>`;
  }
  // Face
  if (gear === 'mutant') {
    out += `<path d="M${cx - r + 1} ${cy - 4} Q${cx} ${cy - 10} ${cx + r - 1} ${cy - 4}" fill="none" stroke="${OL}" stroke-width="4"/>`;
    out += `<circle cx="${cx - 5}" cy="${cy}" r="2" fill="${o.eyes ?? '#f0b030'}"/><circle cx="${cx + 5}" cy="${cy}" r="2" fill="${o.eyes ?? '#f0b030'}"/>`;
    out += `<path d="M${cx - 6} ${cy + 7} H${cx + 6}" stroke="${OL}" stroke-width="2.5"/><path d="M${cx - 4} ${cy + 7} L${cx - 3} ${cy + 4} L${cx - 2} ${cy + 7} M${cx + 2} ${cy + 7} L${cx + 3} ${cy + 4} L${cx + 4} ${cy + 7}" fill="#f2ead8" stroke="${OL}" stroke-width="1"/>`;
  } else if (gear !== 'ranger' && gear !== 'goggles') {
    out += `<circle cx="${cx - 5}" cy="${cy}" r="1.9" fill="${eyes}"/><circle cx="${cx + 5}" cy="${cy}" r="1.9" fill="${eyes}"/>`;
    out += `<path d="M${cx - 7} ${cy - 5} L${cx - 3} ${cy - 4} M${cx + 3} ${cy - 4} L${cx + 7} ${cy - 5}" stroke="${OL}" stroke-width="1.6"/>`;
    out += `<path d="M${cx - 4} ${cy + 6} Q${cx} ${cy + 8} ${cx + 4} ${cy + 6}" fill="none" stroke="${OL}" stroke-width="1.6"/>`;
  }

  // Head gear
  switch (gear) {
    case 'hair':
      out += `<path d="M${cx - r} ${cy - 1} Q${cx - r} ${cy - r - 4} ${cx} ${cy - r - 3} Q${cx + r + 2} ${cy - r - 2} ${cx + r} ${cy - 2} L${cx + r - 4} ${cy - 6} Q${cx} ${cy - 9} ${cx - r + 4} ${cy - 5} Z" fill="${o.hair ?? '#4a2f1a'}" ${S2}/>`;
      break;
    case 'helmet':
      out += `<path d="M${cx - r - 3} ${cy - 1} Q${cx} ${cy - r - 12} ${cx + r + 3} ${cy - 1} Z" fill="${o.hair ?? '#556048'}" ${S}/>`;
      break;
    case 'cowboy':
      out += `<ellipse cx="${cx}" cy="${cy - r + 4}" rx="${r + 11}" ry="4.5" fill="${o.hair ?? '#5a3a1e'}" ${S2}/><path d="M${cx - r + 2} ${cy - r + 3} Q${cx - r + 2} ${cy - r - 12} ${cx} ${cy - r - 10} Q${cx + r - 2} ${cy - r - 12} ${cx + r - 2} ${cy - r + 3} Z" fill="${o.hair ?? '#5a3a1e'}" ${S2}/><rect x="${cx - r + 2}" y="${cy - r}" width="${r * 2 - 4}" height="3" fill="#2a1a0e"/>`;
      break;
    case 'ranger':
      out += `<path d="M${cx - r - 1} ${cy + 4} Q${cx - r - 2} ${cy - r - 6} ${cx} ${cy - r - 5} Q${cx + r + 2} ${cy - r - 6} ${cx + r + 1} ${cy + 4} Q${cx} ${cy + r + 4} ${cx - r - 1} ${cy + 4} Z" fill="#2c2b27" ${S}/>`;
      out += `<circle cx="${cx - 5}" cy="${cy - 1}" r="4.2" fill="#ff3a2c" ${S2}/><circle cx="${cx + 5}" cy="${cy - 1}" r="4.2" fill="#ff3a2c" ${S2}/>`;
      out += `<circle cx="${cx}" cy="${cy + 9}" r="4" fill="#4c4a43" ${S2}/>`;
      break;
    case 'hood':
      out += `<path d="M${cx - r - 5} ${cy + r + 4} Q${cx - r - 6} ${cy - r - 8} ${cx} ${cy - r - 8} Q${cx + r + 6} ${cy - r - 8} ${cx + r + 5} ${cy + r + 4} L${cx + r - 3} ${cy + r - 2} Q${cx + r - 1} ${cy - r + 2} ${cx} ${cy - r + 1} Q${cx - r + 1} ${cy - r + 2} ${cx - r + 3} ${cy + r - 2} Z" fill="${o.hair ?? '#5b3f6b'}" ${S}/>`;
      break;
    case 'mohawk':
      out += `<path d="M${cx - 3} ${cy - r + 1} L${cx - 6} ${cy - r - 12} L${cx - 1} ${cy - r - 5} L${cx} ${cy - r - 15} L${cx + 3} ${cy - r - 5} L${cx + 7} ${cy - r - 11} L${cx + 4} ${cy - r + 1} Z" fill="${o.hair ?? '#c23b2c'}" ${S2}/>`;
      out += `<path d="M${cx - r + 1} ${cy - 2} L${cx + r - 1} ${cy - 2}" stroke="#2a1a0e" stroke-width="3" opacity="0.7"/>`;
      break;
    case 'cap':
      out += `<path d="M${cx - r} ${cy - 3} Q${cx} ${cy - r - 9} ${cx + r} ${cy - 3} Z" fill="${o.hair ?? '#7a2e24'}" ${S2}/><path d="M${cx + r - 2} ${cy - 4} L${cx + r + 9} ${cy - 2} L${cx + r - 2} ${cy}" fill="${o.hair ?? '#7a2e24'}" ${S2}/>`;
      break;
    case 'bandana':
      out += `<path d="M${cx - r + 1} ${cy + 3} H${cx + r - 1} L${cx + r - 3} ${cy + 9} Q${cx} ${cy + r + 3} ${cx - r + 3} ${cy + 9} Z" fill="${o.hair ?? '#9b2f25'}" ${S2}/>`;
      out += `<path d="M${cx - r} ${cy - 3} Q${cx} ${cy - r - 7} ${cx + r} ${cy - 3} L${cx + r - 1} ${cy - 6} Q${cx} ${cy - 11} ${cx - r + 1} ${cy - 6} Z" fill="#3b2a1a" ${S2}/>`;
      break;
    case 'goggles':
      out += `<path d="M${cx - r} ${cy - 2} H${cx + r}" stroke="#3a2a1a" stroke-width="4"/><circle cx="${cx - 5}" cy="${cy - 2}" r="4.5" fill="#d98b2b" ${S2}/><circle cx="${cx + 5}" cy="${cy - 2}" r="4.5" fill="#d98b2b" ${S2}/>`;
      out += `<path d="M${cx - 4} ${cy + 7} H${cx + 4}" stroke="${OL}" stroke-width="1.8"/>`;
      out += `<path d="M${cx - r} ${cy - 5} Q${cx} ${cy - r - 9} ${cx + r} ${cy - 5}" fill="#2a1a0e" ${S2}/>`;
      break;
    case 'spikehelm':
      out += `<path d="M${cx - r - 2} ${cy - 1} Q${cx} ${cy - r - 10} ${cx + r + 2} ${cy - 1} Z" fill="#5a5f5b" ${S}/><path d="M${cx - 8} ${cy - r - 2} L${cx - 10} ${cy - r - 12} L${cx - 4} ${cy - r - 4} M${cx} ${cy - r - 5} L${cx} ${cy - r - 16} M${cx + 8} ${cy - r - 2} L${cx + 10} ${cy - r - 12} L${cx + 4} ${cy - r - 4}" fill="#9aa09c" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
      break;
    default:
      break;
  }
  return out;
}

function humanoid(o: HumanoidOpts): string {
  const d = BUILDS[o.build ?? 'normal'];
  const cx = 64;
  const boots = o.boots ?? '#2e2218';
  const belt = o.belt ?? '#3b2a1a';
  const weapon = o.weapon ?? 'none';
  const sleeve = o.coat ?? o.shirt;
  const hands = o.gloves ?? o.skin;
  let out = '';
  let defs = '';

  if (o.aura) {
    defs += `<radialGradient id="aura"><stop offset="0%" stop-color="${o.aura}" stop-opacity="0.75"/><stop offset="100%" stop-color="${o.aura}" stop-opacity="0"/></radialGradient>`;
    out += `<circle cx="64" cy="64" r="62" fill="url(#aura)"/>`;
  }
  out += shadow(64, 119, d.sh + 8);

  // Coat back panel
  if (o.coat) {
    out += `<path d="M${cx - d.sh + 1} ${d.top + 2} L${cx - d.sh - 9} ${112} L${cx + d.sh + 9} ${112} L${cx + d.sh - 1} ${d.top + 2} Z" fill="${o.coat}" ${S}/>`;
    out += `<path d="M${cx - d.sh - 9} 112 L${cx - d.sh - 4} 104 L${cx - d.sh + 2} 112 M${cx + d.sh + 9} 112 L${cx + d.sh + 4} 104 L${cx + d.sh - 2} 112" fill="none" stroke="${OL}" stroke-width="2"/>`;
  }

  // Legs
  const legW = d.wa - 3;
  const legTop = d.waistY - 2;
  out += `<rect x="${cx - d.wa + 1}" y="${legTop}" width="${legW}" height="${116 - legTop}" rx="3" fill="${o.pants}" ${S}/>`;
  out += `<rect x="${cx + 2}" y="${legTop}" width="${legW}" height="${116 - legTop}" rx="3" fill="${o.pants}" ${S}/>`;
  out += `<path d="M${cx - d.wa - 1} 104 H${cx - 1} V117 H${cx - d.wa - 4} Q${cx - d.wa - 4} 108 ${cx - d.wa - 1} 104 Z" fill="${boots}" ${S}/>`;
  out += `<path d="M${cx + 1} 104 H${cx + d.wa + 1} Q${cx + d.wa + 4} 108 ${cx + d.wa + 4} 117 H${cx + 1} Z" fill="${boots}" ${S}/>`;
  if (o.build === 'bulky') {
    out += `<rect x="${cx - d.wa}" y="${d.waistY + 10}" width="${legW - 2}" height="8" rx="2" fill="${o.shirt}" ${S2}/><rect x="${cx + 3}" y="${d.waistY + 10}" width="${legW - 2}" height="8" rx="2" fill="${o.shirt}" ${S2}/>`;
  }

  // Torso
  out += `<path d="M${cx - d.sh} ${d.top} Q${cx} ${d.top - 5} ${cx + d.sh} ${d.top} L${cx + d.wa} ${d.waistY} L${cx - d.wa} ${d.waistY} Z" fill="${o.shirt}" ${S}/>`;
  out += `<path d="M${cx + 2} ${d.top - 2} Q${cx + d.sh * 0.6} ${d.top - 3} ${cx + d.sh - 1} ${d.top + 1} L${cx + d.wa - 1} ${d.waistY - 1} L${cx + 2} ${d.waistY - 1} Z" fill="#000" opacity="0.16"/>`;
  if (o.stripe) {
    out += `<path d="M${cx - 2.5} ${d.top - 2} H${cx + 2.5} V${d.waistY} H${cx - 2.5} Z" fill="${o.stripe}"/>`;
    out += `<path d="M${cx - d.sh + 2} ${d.top + 1} Q${cx} ${d.top + 7} ${cx + d.sh - 2} ${d.top + 1}" fill="none" stroke="${o.stripe}" stroke-width="3"/>`;
  }
  if (o.build === 'bulky') {
    out += `<rect x="${cx - d.wa + 4}" y="${d.top + 12}" width="${d.wa * 2 - 8}" height="16" rx="4" fill="#000" opacity="0.18"/>`;
    out += `<path d="M${cx - d.wa + 4} ${d.top + 20} H${cx + d.wa - 4}" stroke="${OL}" stroke-width="1.6" opacity="0.6"/>`;
  }
  if (o.build === 'mutant' || o.build === 'giant') {
    out += `<path d="M${cx - 10} ${d.top + 8} Q${cx - 4} ${d.top + 14} ${cx - 2} ${d.top + 8} M${cx + 2} ${d.top + 8} Q${cx + 4} ${d.top + 14} ${cx + 10} ${d.top + 8}" fill="none" stroke="${OL}" stroke-width="1.8" opacity="0.7"/>`;
    out += `<path d="M${cx - d.sh + 4} ${d.top + 2} L${cx + d.wa - 2} ${d.waistY - 6}" stroke="#4a3522" stroke-width="5"/>`;
  }
  if (o.coat) {
    out += `<path d="M${cx - d.sh} ${d.top} L${cx - d.sh + 11} ${d.top - 1} L${cx - 3} ${110} L${cx - d.wa - 8} ${110} Z" fill="${o.coat}" ${S}/>`;
    out += `<path d="M${cx + d.sh} ${d.top} L${cx + d.sh - 11} ${d.top - 1} L${cx + 3} ${110} L${cx + d.wa + 8} ${110} Z" fill="${o.coat}" ${S}/>`;
  }
  out += `<rect x="${cx - d.wa - 1}" y="${d.waistY - 7}" width="${(d.wa + 1) * 2}" height="7" fill="${belt}" ${S2}/><rect x="${cx - 4}" y="${d.waistY - 6}" width="8" height="5" fill="#c9a24a" ${S2}/>`;
  if (o.spikes) {
    out += `<path d="M${cx - d.sh} ${d.top + 2} L${cx - d.sh - 8} ${d.top - 6} L${cx - d.sh + 4} ${d.top - 2} M${cx + d.sh} ${d.top + 2} L${cx + d.sh + 8} ${d.top - 6} L${cx + d.sh - 4} ${d.top - 2}" fill="#b9bdb8" stroke="${OL}" stroke-width="2.5" stroke-linejoin="round"/>`;
    out += `<path d="M${cx - d.wa + 2} ${d.top + 14} L${cx + d.wa - 2} ${d.top + 26} M${cx + d.wa - 2} ${d.top + 14} L${cx - d.wa + 2} ${d.top + 26}" stroke="#5c4a36" stroke-width="3"/>`;
  }
  out += emblemSvg(o.emblem, cx - d.sh * 0.42, d.top + 11);

  // Arms & weapon pose
  const lsx = cx - d.sh + 3;
  const rsx = cx + d.sh - 3;
  const sy = d.top + 5;
  let armsSvg = '';
  let weaponSvg = '';
  let handsSvg = '';
  const twoHanded = ['rifle', 'laser', 'plasma', 'minigun', 'sledge', 'bat'].includes(weapon);

  if (twoHanded) {
    const lh = { x: cx - 12, y: d.waistY - 4 };
    const rh = { x: cx + 14, y: d.top + 16 };
    if (weapon === 'sledge' || weapon === 'bat') {
      lh.x = cx + 10;
      lh.y = d.waistY - 6;
      rh.x = cx + 20;
      rh.y = d.top + 4;
    }
    armsSvg += limb(`M${lsx} ${sy} Q${lsx - 6} ${sy + 20} ${lh.x} ${lh.y}`, sleeve, d.arm);
    armsSvg += limb(`M${rsx} ${sy} Q${rsx + 6} ${sy + 16} ${rh.x} ${rh.y}`, sleeve, d.arm);
    let angle: number;
    let ox: number;
    let oy: number;
    if (weapon === 'sledge' || weapon === 'bat') {
      angle = -62;
      ox = lh.x;
      oy = lh.y;
    } else {
      angle = (Math.atan2(rh.y - lh.y, rh.x - lh.x) * 180) / Math.PI;
      ox = lh.x + 4;
      oy = lh.y;
    }
    weaponSvg = `<g transform="translate(${ox} ${oy}) rotate(${angle.toFixed(1)})">${heldWeapon(weapon)}</g>`;
    handsSvg += `<circle cx="${lh.x}" cy="${lh.y}" r="${d.arm / 2 + 1.5}" fill="${hands}" ${S2}/><circle cx="${rh.x}" cy="${rh.y}" r="${d.arm / 2 + 1.5}" fill="${hands}" ${S2}/>`;
  } else {
    const lh = { x: lsx - 6, y: d.waistY + 2 };
    const rh = { x: rsx + 8, y: d.waistY - 2 };
    armsSvg += limb(`M${lsx} ${sy} Q${lsx - 7} ${sy + 18} ${lh.x} ${lh.y}`, sleeve, d.arm);
    armsSvg += limb(`M${rsx} ${sy} Q${rsx + 7} ${sy + 16} ${rh.x} ${rh.y}`, sleeve, d.arm);
    if (weapon !== 'none') {
      weaponSvg = `<g transform="translate(${rh.x - 1} ${rh.y + 1}) rotate(-8)">${heldWeapon(weapon)}</g>`;
    }
    handsSvg += `<circle cx="${lh.x}" cy="${lh.y}" r="${d.arm / 2 + 1.5}" fill="${hands}" ${S2}/><circle cx="${rh.x}" cy="${rh.y}" r="${d.arm / 2 + 1.5}" fill="${hands}" ${S2}/>`;
  }
  out += armsSvg;
  if (o.build === 'bulky' || o.pauldron) {
    const pc = o.pauldron ?? o.shirt;
    out += `<ellipse cx="${lsx - 1}" cy="${sy - 1}" rx="${d.arm * 0.95}" ry="${d.arm * 0.75}" fill="${pc}" ${S}/><ellipse cx="${rsx + 1}" cy="${sy - 1}" rx="${d.arm * 0.95}" ry="${d.arm * 0.75}" fill="${pc}" ${S}/>`;
  }
  out += weaponSvg + handsSvg;
  out += headSvg(o, d);
  return wrap(out, defs);
}

// ----------------------------------------------------------------------------
// CREATURES
// ----------------------------------------------------------------------------

function radroach(): string {
  return wrap(`${shadow(66, 106, 44)}
  <path d="M44 82 L30 102 M60 86 L56 108 M78 86 L84 108 M92 80 L108 98 M50 80 L34 96 M86 82 L100 100" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
  <path d="M44 82 L30 102 M60 86 L56 108 M78 86 L84 108 M92 80 L108 98 M50 80 L34 96 M86 82 L100 100" stroke="#5a2f17" stroke-width="2.5" stroke-linecap="round"/>
  <ellipse cx="74" cy="72" rx="40" ry="20" fill="#7a3f1d" ${S}/>
  <path d="M40 70 Q74 54 112 68" fill="none" stroke="${OL}" stroke-width="2"/>
  <path d="M74 54 L74 90" stroke="${OL}" stroke-width="2"/>
  <ellipse cx="88" cy="64" rx="18" ry="6" fill="#a8622f" opacity="0.6"/>
  <ellipse cx="34" cy="76" rx="14" ry="12" fill="#4b2310" ${S}/>
  <circle cx="28" cy="72" r="3.5" fill="#ffcf4a"/>
  <path d="M26 66 Q14 40 4 30 M32 65 Q30 40 22 22" fill="none" stroke="${OL}" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M22 84 L16 88 M26 86 L24 92" stroke="${OL}" stroke-width="2.5"/>`);
}

function moleRat(): string {
  return wrap(`${shadow(66, 110, 44)}
  <path d="M106 80 Q122 84 120 100" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/><path d="M106 80 Q122 84 120 100" fill="none" stroke="#c9927a" stroke-width="2.5" stroke-linecap="round"/>
  <rect x="44" y="90" width="12" height="18" rx="4" fill="#b37c66" ${S}/><rect x="84" y="90" width="12" height="18" rx="4" fill="#b37c66" ${S}/>
  <ellipse cx="74" cy="78" rx="38" ry="22" fill="#d09a82" ${S}/>
  <path d="M60 60 Q64 78 58 98 M76 57 Q80 78 76 99 M92 60 Q96 78 92 96" fill="none" stroke="#9b6450" stroke-width="2"/>
  <ellipse cx="34" cy="76" rx="22" ry="17" fill="#d6a28b" ${S}/>
  <path d="M14 82 Q10 76 16 70" fill="#e9b8a2" ${S2}/>
  <rect x="14" y="84" width="6" height="12" rx="1" fill="#f6efd8" ${S2}/><rect x="21" y="84" width="6" height="11" rx="1" fill="#f6efd8" ${S2}/>
  <circle cx="30" cy="68" r="3" fill="${OL}"/>
  <path d="M40 60 Q46 54 50 60" fill="#b37c66" ${S2}/>
  <path d="M10 90 L26 98 M14 102 L30 104" stroke="#8c5a46" stroke-width="2" opacity="0.6"/>`);
}

function deathclaw(): string {
  return wrap(`${shadow(64, 118, 40)}
  <path d="M52 84 L40 104 L48 116 H34" fill="none" stroke="${OL}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M52 84 L40 104 L48 116 H34" fill="none" stroke="#4f4335" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M76 84 L88 104 L80 116 H94" fill="none" stroke="${OL}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M76 84 L88 104 L80 116 H94" fill="none" stroke="#4f4335" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M36 52 Q64 32 92 52 L86 90 Q64 100 42 90 Z" fill="#5a4c3b" ${S}/>
  <path d="M50 62 H78 M48 70 H80 M48 78 H80 M50 86 H78" stroke="#a8946f" stroke-width="5" stroke-linecap="round"/>
  <path d="M50 62 H78 M48 70 H80 M48 78 H80 M50 86 H78" stroke="${OL}" stroke-width="1" opacity="0.5"/>
  ${limb('M38 54 Q22 70 20 92', '#55493a', 12)}
  ${limb('M90 54 Q106 70 108 92', '#55493a', 12)}
  <path d="M14 90 Q8 104 12 114 M20 92 Q16 108 22 118 M26 90 Q26 104 32 112" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
  <path d="M14 90 Q8 104 12 114 M20 92 Q16 108 22 118 M26 90 Q26 104 32 112" fill="none" stroke="#efe6cf" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M114 90 Q120 104 116 114 M108 92 Q112 108 106 118 M102 90 Q102 104 96 112" fill="none" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
  <path d="M114 90 Q120 104 116 114 M108 92 Q112 108 106 118 M102 90 Q102 104 96 112" fill="none" stroke="#efe6cf" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M46 36 Q64 18 82 36 L78 54 Q64 62 50 54 Z" fill="#4a3e30" ${S}/>
  <path d="M52 32 Q38 22 34 4 Q46 16 58 26 Z M76 32 Q90 22 94 4 Q82 16 70 26 Z" fill="#ddd2b6" ${S2}/>
  <circle cx="56" cy="42" r="3.2" fill="#ffd23a"/><circle cx="72" cy="42" r="3.2" fill="#ffd23a"/>
  <path d="M54 54 L57 49 L60 54 L64 49 L68 54 L71 49 L74 54" fill="#f2ead8" stroke="${OL}" stroke-width="1.5"/>`);
}

function bloatfly(): string {
  return wrap(`${shadow(64, 112, 30)}
  <ellipse cx="46" cy="40" rx="22" ry="12" fill="#cfe3e6" opacity="0.75" ${S2} transform="rotate(-25 46 40)"/>
  <ellipse cx="84" cy="38" rx="22" ry="12" fill="#cfe3e6" opacity="0.75" ${S2} transform="rotate(25 84 38)"/>
  <ellipse cx="66" cy="70" rx="34" ry="24" fill="#d9c79a" ${S}/>
  <path d="M40 60 Q66 52 94 62 M36 72 Q66 66 98 74 M40 84 Q66 80 92 86" fill="none" stroke="#a48c5d" stroke-width="2"/>
  <circle cx="56" cy="74" r="5" fill="#c77b2f" opacity="0.8"/><circle cx="80" cy="66" r="4" fill="#c77b2f" opacity="0.8"/><circle cx="74" cy="84" r="3" fill="#c77b2f" opacity="0.8"/>
  <circle cx="30" cy="70" r="12" fill="#6b5a3a" ${S}/>
  <circle cx="25" cy="66" r="5" fill="#b8322a" ${S2}/><circle cx="33" cy="64" r="4" fill="#b8322a" ${S2}/>
  <path d="M96 72 L110 76 L98 80" fill="#8f7a4f" ${S2}/>`);
}

function mosquito(body: string, accent: string): string {
  return wrap(`${shadow(64, 114, 26)}
  <path d="M54 76 L36 106 M62 80 L56 112 M72 80 L80 112 M80 76 L98 104" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="44" cy="36" rx="26" ry="10" fill="#d8eef2" opacity="0.7" ${S2} transform="rotate(-30 44 36)"/>
  <ellipse cx="86" cy="36" rx="26" ry="10" fill="#d8eef2" opacity="0.7" ${S2} transform="rotate(30 86 36)"/>
  <ellipse cx="80" cy="70" rx="26" ry="13" fill="${body}" ${S} transform="rotate(18 80 70)"/>
  <path d="M68 62 L64 80 M80 64 L76 82 M92 68 L88 84" stroke="${accent}" stroke-width="3"/>
  <ellipse cx="52" cy="62" rx="12" ry="10" fill="${body}" ${S}/>
  <circle cx="38" cy="58" r="8" fill="#3a2a1a" ${S}/><circle cx="35" cy="56" r="3" fill="#ff5a3a"/>
  <path d="M32 62 L10 76" stroke="${OL}" stroke-width="3.5" stroke-linecap="round"/><path d="M32 62 L10 76" stroke="${accent}" stroke-width="1.5"/>`);
}

function fireAnt(): string {
  return wrap(`${shadow(64, 108, 44)}
  <path d="M50 76 L36 100 M62 78 L58 104 M72 78 L82 104 M44 74 L26 92 M78 76 L98 96" stroke="${OL}" stroke-width="3.5" stroke-linecap="round"/>
  <ellipse cx="92" cy="70" rx="24" ry="16" fill="#b83a1f" ${S}/>
  <path d="M100 58 Q112 52 118 60" fill="#ff9b38" opacity="0.8"/><path d="M96 56 Q108 40 116 48 Q112 54 104 58 Z" fill="#ffb347" opacity="0.85"/>
  <ellipse cx="62" cy="70" rx="12" ry="9" fill="#a3311a" ${S}/>
  <ellipse cx="36" cy="66" rx="14" ry="12" fill="#8f2b16" ${S}/>
  <circle cx="32" cy="62" r="3" fill="#ffd23a"/>
  <path d="M26 74 Q18 82 24 86 M32 76 Q30 86 36 88" fill="none" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>
  <path d="M30 56 Q20 34 8 30 M38 55 Q40 34 30 22" fill="none" stroke="${OL}" stroke-width="2.5" stroke-linecap="round"/>`);
}

function radscorpion(): string {
  return wrap(`${shadow(64, 110, 48)}
  <path d="M50 84 L34 104 M60 86 L52 108 M74 86 L82 108 M84 84 L100 104" stroke="${OL}" stroke-width="4" stroke-linecap="round"/>
  <path d="M84 70 Q112 66 112 42 Q112 18 88 18" fill="none" stroke="${OL}" stroke-width="15" stroke-linecap="round"/>
  <path d="M84 70 Q112 66 112 42 Q112 18 88 18" fill="none" stroke="#5c4b6e" stroke-width="10" stroke-linecap="round"/>
  <path d="M100 66 L104 60 M110 52 L116 52 M110 34 L116 30 M100 22 L102 15" stroke="${OL}" stroke-width="2"/>
  <path d="M88 18 Q78 18 76 30 Q84 26 92 26 Z" fill="#c9c1a8" ${S2}/>
  <ellipse cx="64" cy="76" rx="28" ry="14" fill="#4b3c5b" ${S}/>
  <path d="M50 66 V86 M64 62 V90 M78 66 V86" stroke="${OL}" stroke-width="1.8" opacity="0.6"/>
  ${limb('M42 70 Q28 64 22 54', '#4b3c5b', 7)}
  <path d="M8 46 Q14 36 28 44 L24 54 Q14 58 8 46 Z" fill="#5c4b6e" ${S}/><path d="M8 46 L20 50" stroke="${OL}" stroke-width="2"/>
  ${limb('M44 82 Q30 90 24 96', '#4b3c5b', 7)}
  <path d="M10 96 Q14 86 28 92 L26 102 Q14 106 10 96 Z" fill="#5c4b6e" ${S}/>
  <circle cx="40" cy="72" r="2.5" fill="#ffd23a"/><circle cx="40" cy="80" r="2.5" fill="#ffd23a"/>`);
}

function yaoGuai(): string {
  return wrap(`${shadow(64, 114, 46)}
  <rect x="30" y="80" width="14" height="32" rx="5" fill="#3d2c20" ${S}/><rect x="84" y="80" width="14" height="32" rx="5" fill="#3d2c20" ${S}/>
  <path d="M24 82 Q20 48 54 44 Q92 38 106 56 Q116 74 104 92 L28 96 Z" fill="#4f3a2a" ${S}/>
  <path d="M60 50 Q80 46 96 56" fill="none" stroke="#6e5340" stroke-width="4"/>
  <circle cx="74" cy="68" r="6" fill="#7a5a3a" opacity="0.5"/>
  <rect x="44" y="84" width="14" height="28" rx="5" fill="#4a3627" ${S}/><rect x="98" y="82" width="12" height="28" rx="5" fill="#4a3627" ${S}/>
  <path d="M14 66 Q10 44 30 40 Q46 38 48 58 Q48 72 34 76 Q18 78 14 66 Z" fill="#5a4231" ${S}/>
  <circle cx="22" cy="40" r="6" fill="#5a4231" ${S2}/><circle cx="42" cy="38" r="6" fill="#5a4231" ${S2}/>
  <ellipse cx="18" cy="64" rx="8" ry="6" fill="#8a6a4f" ${S2}/><circle cx="14" cy="61" r="2.5" fill="${OL}"/>
  <circle cx="28" cy="52" r="2.5" fill="#ffcf4a"/><circle cx="38" cy="52" r="2.5" fill="#ffcf4a"/>
  <path d="M14 70 L16 74 L18 70 L20 74 L22 70" fill="#f2ead8" stroke="${OL}" stroke-width="1"/>
  <path d="M60 60 L68 70 M80 52 L86 64" stroke="#6b2a1e" stroke-width="2.5" opacity="0.8"/>`);
}

function mirelurk(): string {
  return wrap(`${shadow(64, 112, 52)}
  <path d="M34 90 L20 108 M46 94 L40 112 M82 94 L88 112 M94 90 L108 108" stroke="${OL}" stroke-width="5" stroke-linecap="round"/>
  <path d="M34 90 L20 108 M46 94 L40 112 M82 94 L88 112 M94 90 L108 108" stroke="#7a4a2a" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M18 84 Q20 34 64 30 Q108 34 110 84 Q64 100 18 84 Z" fill="#5f6b45" ${S}/>
  <path d="M30 70 Q64 44 98 70 M40 50 L48 76 M64 36 V78 M88 50 L80 76" fill="none" stroke="#3e4630" stroke-width="3"/>
  <path d="M40 40 L36 28 L46 36 M64 30 L64 18 L70 30 M88 40 L94 28 L84 36" fill="#8a9466" stroke="${OL}" stroke-width="2"/>
  ${limb('M24 76 Q8 66 10 50', '#a6522c', 8)}
  <path d="M2 40 Q6 26 20 34 L18 46 Q6 50 2 40 Z" fill="#c25e32" ${S}/>
  ${limb('M104 76 Q120 66 118 50', '#a6522c', 8)}
  <path d="M126 40 Q122 26 108 34 L110 46 Q122 50 126 40 Z" fill="#c25e32" ${S}/>
  <ellipse cx="64" cy="86" rx="20" ry="9" fill="#c4865c" ${S}/>
  <circle cx="56" cy="82" r="3" fill="#ffd23a"/><circle cx="72" cy="82" r="3" fill="#ffd23a"/>`);
}

function genericBeast(): string {
  return wrap(`${shadow(64, 112, 40)}
  <ellipse cx="68" cy="74" rx="36" ry="22" fill="#6b442b" ${S}/>
  <circle cx="34" cy="62" r="16" fill="#573520" ${S}/>
  <path d="M26 50 L18 34 M40 48 L46 32" stroke="#e7d7b8" stroke-width="4" stroke-linecap="round"/>
  <circle cx="30" cy="60" r="3" fill="#ffcf4a"/>
  <rect x="44" y="88" width="12" height="22" rx="4" fill="#4a2c1a" ${S}/><rect x="80" y="88" width="12" height="22" rx="4" fill="#4a2c1a" ${S}/>`);
}

// ----------------------------------------------------------------------------
// ROBOTS
// ----------------------------------------------------------------------------

function misterHandy(body = '#8c9692', military = false): string {
  return wrap(`${shadow(64, 120, 24)}
  <path d="M54 92 Q64 124 74 92 Z" fill="#ff9b38" opacity="0.9"/><path d="M58 92 Q64 112 70 92 Z" fill="#fff0a8"/>
  <path d="M50 88 H78 L74 96 H54 Z" fill="#4a5250" ${S}/>
  ${limb('M40 66 Q22 70 18 90', '#59625f', 5)}
  <circle cx="16" cy="96" r="9" fill="#b9c2be" ${S2}/><path d="M16 87 V105 M7 96 H25 M10 90 L22 102 M22 90 L10 102" stroke="${OL}" stroke-width="1.5"/>
  ${limb('M88 66 Q106 70 110 88', '#59625f', 5)}
  <path d="M104 88 L116 88 L114 98 L106 98 Z" fill="#4a5250" ${S2}/><path d="M108 98 Q110 112 104 118 Q116 110 114 98 Z" fill="#ff7a2a"/>
  ${limb('M64 86 Q66 100 60 108', '#59625f', 4)}
  <path d="M54 108 L60 104 L66 110 M56 112 L62 116" stroke="${OL}" stroke-width="3" stroke-linecap="round"/>
  <circle cx="64" cy="64" r="28" fill="${body}" ${S}/>
  <path d="M40 54 Q64 46 88 54" fill="none" stroke="${OL}" stroke-width="2"/>
  <ellipse cx="56" cy="74" rx="10" ry="6" fill="#fff" opacity="0.22"/>
  ${military ? `<path d="M46 70 L52 78 L58 70 Z" fill="#e7b53b" ${S2}/>` : ''}
  ${limb('M52 42 L44 20', '#59625f', 4)}${limb('M64 38 V14', '#59625f', 4)}${limb('M76 42 L84 20', '#59625f', 4)}
  <circle cx="44" cy="18" r="7" fill="#f2f5f3" ${S2}/><circle cx="44" cy="18" r="3" fill="#2a7fff"/>
  <circle cx="64" cy="12" r="7" fill="#f2f5f3" ${S2}/><circle cx="64" cy="12" r="3" fill="#2a7fff"/>
  <circle cx="84" cy="18" r="7" fill="#f2f5f3" ${S2}/><circle cx="84" cy="18" r="3" fill="#2a7fff"/>`);
}

function protectron(): string {
  return wrap(`${shadow(64, 119, 30)}
  <rect x="46" y="86" width="14" height="28" rx="2" fill="#7f8a6a" ${S}/><rect x="68" y="86" width="14" height="28" rx="2" fill="#7f8a6a" ${S}/>
  <rect x="42" y="108" width="20" height="10" rx="2" fill="#4c5440" ${S}/><rect x="66" y="108" width="20" height="10" rx="2" fill="#4c5440" ${S}/>
  ${limb('M38 52 Q28 70 30 86', '#8f9a76', 9)}${limb('M90 52 Q100 70 98 86', '#8f9a76', 9)}
  <path d="M24 86 H36 L34 94 H26 Z" fill="#4c5440" ${S2}/><path d="M92 86 H104 L102 94 H94 Z" fill="#4c5440" ${S2}/>
  <rect x="36" y="44" width="56" height="46" rx="6" fill="#a7ae86" ${S}/>
  <rect x="44" y="54" width="40" height="22" rx="3" fill="#6d7656" ${S2}/>
  <circle cx="54" cy="65" r="4" fill="#e74c3c"/><circle cx="64" cy="65" r="4" fill="#e7b53b"/><circle cx="74" cy="65" r="4" fill="#46c95b"/>
  <rect x="48" y="30" width="32" height="16" rx="3" fill="#6d7656" ${S}/>
  <path d="M46 32 Q64 0 82 32 Z" fill="#bfe9ff" opacity="0.6" ${S}/>
  <rect x="56" y="16" width="16" height="12" rx="3" fill="#5c6450" ${S2}/>
  <circle cx="64" cy="22" r="3" fill="#ff5a3a"/>
  <path d="M52 40 H76" stroke="#ff8a3a" stroke-width="3"/>`);
}

function sentryBot(): string {
  return wrap(`${shadow(64, 120, 48)}
  <circle cx="36" cy="104" r="12" fill="#2d3130" ${S}/><circle cx="64" cy="108" r="11" fill="#2d3130" ${S}/><circle cx="92" cy="104" r="12" fill="#2d3130" ${S}/>
  <circle cx="36" cy="104" r="4" fill="#7a817e"/><circle cx="64" cy="108" r="4" fill="#7a817e"/><circle cx="92" cy="104" r="4" fill="#7a817e"/>
  <path d="M20 92 Q20 40 64 36 Q108 40 108 92 Z" fill="#7a7f62" ${S}/>
  <path d="M28 70 H100 M34 54 H94" stroke="#56593f" stroke-width="3"/>
  <rect x="50" y="20" width="28" height="22" rx="6" fill="#646850" ${S}/><rect x="54" y="26" width="20" height="8" fill="#1b1d1c" ${S2}/><circle cx="64" cy="30" r="3" fill="#ff3a2c"/>
  <rect x="2" y="56" width="26" height="16" rx="3" fill="#4a4f4c" ${S}/><rect x="0" y="58" width="6" height="4" fill="#2d3231"/><rect x="0" y="66" width="6" height="4" fill="#2d3231"/>
  <rect x="100" y="54" width="26" height="20" rx="4" fill="#4a4f4c" ${S}/><circle cx="110" cy="64" r="4" fill="#2d3231"/><circle cx="120" cy="64" r="4" fill="#2d3231"/>
  <path d="M42 80 L50 88 M86 80 L78 88" stroke="#e7b53b" stroke-width="4"/>`);
}

function robobrain(): string {
  return wrap(`${shadow(64, 120, 34)}
  <rect x="34" y="96" width="60" height="20" rx="8" fill="#2d3130" ${S}/>
  <path d="M40 106 H88" stroke="#7a817e" stroke-width="2" stroke-dasharray="4 4"/>
  <rect x="44" y="56" width="40" height="42" rx="6" fill="#6f7a75" ${S}/>
  <rect x="50" y="66" width="28" height="14" rx="2" fill="#4a5450" ${S2}/><circle cx="58" cy="73" r="3" fill="#46c95b"/><circle cx="70" cy="73" r="3" fill="#e7b53b"/>
  ${limb('M44 64 Q26 72 24 90', '#59625f', 6)}${limb('M84 64 Q102 72 104 90', '#59625f', 6)}
  <path d="M18 90 L24 98 L30 90 M98 90 L104 98 L110 90" fill="none" stroke="${OL}" stroke-width="3"/>
  <path d="M38 58 Q38 16 64 16 Q90 16 90 58 Z" fill="#c8ecff" opacity="0.5" ${S}/>
  <path d="M46 52 Q42 28 60 26 Q64 22 70 26 Q86 28 82 52 Z" fill="#e89aa8" ${S2}/>
  <path d="M52 34 Q58 40 54 46 M64 28 Q60 38 66 46 M74 34 Q70 42 76 48" fill="none" stroke="#b5616f" stroke-width="2"/>
  <rect x="40" y="52" width="48" height="8" rx="2" fill="#4a5450" ${S2}/>`);
}

// ----------------------------------------------------------------------------
// ENEMY / CHARACTER RESOLVERS
// ----------------------------------------------------------------------------

const SKIN = '#d9a77c';
const SKIN_DARK = '#a86f47';
const GHOUL_SKIN = '#9a8462';
const MUTANT_SKIN = '#7c9a4d';

function enemySprite(id: string, category?: string): string {
  const k = `${id} ${category ?? ''}`.toLowerCase();
  if (k.includes('radroach')) return radroach();
  if (k.includes('mole_rat')) return moleRat();
  if (k.includes('deathclaw') || k.includes('goris')) return deathclaw();
  if (k.includes('bloatfly')) return bloatfly();
  if (k.includes('bloodbug')) return mosquito('#9b2f25', '#d6493f');
  if (k.includes('stingwing')) return mosquito('#3f6b6b', '#e7b53b');
  if (k.includes('fire_ant')) return fireAnt();
  if (k.includes('radscorpion')) return radscorpion();
  if (k.includes('yao_guai')) return yaoGuai();
  if (k.includes('mirelurk')) return mirelurk();
  if (k.includes('gutsy')) return misterHandy('#5d6b4a', true);
  if (k.includes('protectron')) return protectron();
  if (k.includes('sentry')) return sentryBot();
  if (k.includes('robobrain')) return robobrain();
  if (k.includes('glowing'))
    return humanoid({ skin: '#7cf05e', shirt: '#4d6b3a', pants: '#3a4a2c', head: 'bare', scars: true, eyes: '#eaffd0', aura: '#7cf05e', build: 'thin' });
  if (k.includes('feral') || k.includes('ghoul'))
    return humanoid({ skin: GHOUL_SKIN, shirt: '#6b5a43', pants: '#4a3c2c', head: 'bare', scars: true, eyes: '#ffcf4a', build: 'thin' });
  if (k.includes('behemoth'))
    return humanoid({ skin: '#6d8a43', shirt: '#6d8a43', pants: '#4a3a28', head: 'mutant', build: 'giant', weapon: 'bat', belt: '#5a3a22' });
  if (k.includes('overlord'))
    return humanoid({ skin: '#5f7f3e', shirt: '#4c4f48', pants: '#3a342a', head: 'spikehelm', build: 'mutant', weapon: 'minigun', pauldron: '#6a6f6a', spikes: true });
  if (k.includes('brute'))
    return humanoid({ skin: MUTANT_SKIN, shirt: '#5c5a52', pants: '#4a3a28', head: 'mutant', build: 'mutant', weapon: 'sledge', pauldron: '#6a6f6a' });
  if (k.includes('mutant'))
    return humanoid({ skin: MUTANT_SKIN, shirt: MUTANT_SKIN, pants: '#5a4a36', head: 'mutant', build: 'mutant', weapon: 'rifle' });
  if (k.includes('synth'))
    return humanoid({ skin: '#c9ccc5', shirt: '#b9bcb5', pants: '#8f938c', boots: '#5a5e58', head: 'synth', build: 'thin', weapon: 'laser', gloves: '#c9ccc5', belt: '#5a5e58' });
  if (k.includes('paladin') || k.includes('brotherhood'))
    return humanoid({ skin: SKIN, shirt: '#7d837f', pants: '#6a706c', head: 'pa', build: 'bulky', weapon: 'laser', eyes: '#ffd36b', gloves: '#5a605c', emblem: 'bos', boots: '#4a504c' });
  if (k.includes('enclave'))
    return humanoid({ skin: SKIN, shirt: '#2f3436', pants: '#262a2c', head: 'enclave', build: 'bulky', weapon: 'plasma', eyes: '#ff8a2a', gloves: '#1e2223', boots: '#1e2223' });
  if (k.includes('psycho'))
    return humanoid({ skin: SKIN, shirt: '#5c4a36', pants: '#3b3226', head: 'mohawk', weapon: 'bat', spikes: true });
  if (k.includes('scum') || k.includes('raider'))
    return humanoid({ skin: SKIN_DARK, shirt: '#6b4e33', pants: '#3e3428', head: 'goggles', weapon: 'pistol', spikes: true });
  if (k.includes('looter'))
    return humanoid({ skin: SKIN, shirt: '#6a5a44', pants: '#4a4034', head: 'hood', hair: '#5a4632', weapon: 'knife', build: 'thin' });
  if (k.includes('slaver'))
    return humanoid({ skin: SKIN, shirt: '#3c3530', pants: '#2c2620', head: 'bandana', hair: '#3b3b3b', weapon: 'rifle' });
  if (k.includes('rebel'))
    return humanoid({ skin: SKIN_DARK, shirt: '#8a7a5e', pants: '#5a4e3c', head: 'bandana', hair: '#b8322a', weapon: 'pistol', build: 'thin' });
  if (k.includes('railroad'))
    return humanoid({ skin: SKIN, shirt: '#3d4a5a', pants: '#2c3440', head: 'cap', hair: '#2c3440', coat: '#4e4436', weapon: 'pistol' });
  if (k.includes('acolyte') || k.includes('unity'))
    return humanoid({ skin: SKIN, shirt: '#3e5b3a', pants: '#2f442c', head: 'hood', hair: '#3e5b3a', coat: '#4f6e3f', weapon: 'rifle', emblem: 'atom' });
  if (k.includes('bounty'))
    return humanoid({ skin: SKIN_DARK, shirt: '#4b3e30', pants: '#3a3026', head: 'cowboy', hair: '#2b2018', coat: '#5c4632', weapon: 'rifle' });
  if (k.includes('regulator'))
    return humanoid({ skin: SKIN, shirt: '#5a5a52', pants: '#3a3830', head: 'cowboy', hair: '#3b3530', coat: '#6b6658', weapon: 'revolver' });
  if (category === 'robot') return misterHandy();
  if (category === 'creature') return genericBeast();
  return humanoid({ skin: SKIN, shirt: '#6b5a44', pants: '#3e3428', head: 'bandana', weapon: 'pistol' });
}

function characterSprite(id: string): string {
  const k = id.toLowerCase();
  if (k.includes('outcast') || k.includes('bos'))
    return humanoid({ skin: SKIN, shirt: '#8a8f86', pants: '#6f746c', head: 'pa', build: 'bulky', weapon: 'laser', eyes: '#ffd36b', gloves: '#5a605c', emblem: 'bos', boots: '#4a504c', stripe: '#b8322a' });
  if (k.includes('ghoul'))
    return humanoid({ skin: GHOUL_SKIN, shirt: '#4e5a3e', pants: '#3a3428', head: 'bare', scars: true, weapon: 'rifle', coat: '#5c4a36' });
  if (k.includes('mutant'))
    return humanoid({ skin: MUTANT_SKIN, shirt: MUTANT_SKIN, pants: '#5a4a36', head: 'mutant', build: 'mutant', weapon: 'sledge', belt: '#5a3a22' });
  if (k.includes('handy')) return misterHandy();
  if (k.includes('vault'))
    return humanoid({ skin: SKIN, shirt: '#2d5c8f', pants: '#2d5c8f', head: 'hair', hair: '#6b3e1e', weapon: 'pistol', stripe: '#e7b53b', emblem: 'vault', gloves: '#3a2a1a' });
  if (k.includes('wastelander') || k.includes('wasteland'))
    return humanoid({ skin: SKIN_DARK, shirt: '#7a6145', pants: '#4e4232', head: 'bandana', hair: '#c7792e', weapon: 'rifle', pauldron: '#5c4a36' });
  if (k.includes('merchant') || k.includes('caravan'))
    return humanoid({ skin: SKIN, shirt: '#7c6a4a', pants: '#4a3e2e', head: 'cap', hair: '#4e6b3a', coat: '#8a6a3c', weapon: 'pistol' });
  if (k.includes('enclave'))
    return humanoid({ skin: SKIN, shirt: '#2f3436', pants: '#262a2c', head: 'enclave', build: 'bulky', weapon: 'plasma', eyes: '#ff8a2a', gloves: '#1e2223', boots: '#1e2223', stripe: '#8a2a22' });
  if (k.includes('gunslinger'))
    return humanoid({ skin: SKIN, shirt: '#6e3d2a', pants: '#3e3428', head: 'cowboy', hair: '#3b2416', coat: '#7a5a3a', weapon: 'revolver' });
  if (k.includes('ranger') || k.includes('ncr'))
    return humanoid({ skin: SKIN, shirt: '#3a3832', pants: '#2c2a26', head: 'ranger', coat: '#2e2c28', weapon: 'rifle', emblem: 'star', boots: '#1e1c18' });
  return humanoid({ skin: SKIN, shirt: '#2d5c8f', pants: '#2d5c8f', head: 'hair', weapon: 'pistol', stripe: '#e7b53b', emblem: 'vault' });
}

// ----------------------------------------------------------------------------
// LOOT ITEMS
// ----------------------------------------------------------------------------

function item(body: string): string {
  return wrap(body);
}

function gunItem(kind: HeldWeapon, scale = 1.6, x = 34, y = 66): string {
  return item(`<g transform="translate(${x} ${y}) rotate(-18) scale(${scale})">${heldWeapon(kind)}</g>`);
}

function launcher(color: string, accent: string, fatman = false): string {
  return item(`<g transform="translate(64 66) rotate(-20)">
    <rect x="-50" y="-11" width="100" height="22" rx="6" fill="${color}" ${S}/>
    <rect x="-56" y="-14" width="10" height="28" rx="2" fill="#3a3f3d" ${S}/>
    <rect x="-14" y="11" width="10" height="18" fill="#3a3f3d" ${S}/><rect x="8" y="11" width="8" height="14" fill="#3a3f3d" ${S}/>
    <rect x="-30" y="-11" width="6" height="22" fill="${accent}"/><rect x="24" y="-11" width="6" height="22" fill="${accent}"/>
    ${fatman ? `<circle cx="52" cy="0" r="16" fill="#e7b53b" ${S}/><path d="M48 -8 L56 0 L48 8" fill="none" stroke="${OL}" stroke-width="2"/>` : `<path d="M50 -9 L64 0 L50 9 Z" fill="#b8322a" ${S}/>`}
  </g>`);
}

function flamer(cryo = false): string {
  const tank = cryo ? '#7fc7e8' : '#b8322a';
  const fire = cryo ? '#cdf3ff' : '#ff9b38';
  return item(`<rect x="18" y="58" width="26" height="40" rx="12" fill="${tank}" ${S}/><rect x="22" y="50" width="18" height="10" rx="3" fill="#3a3f3d" ${S}/>
  <g transform="translate(50 70) rotate(-14)"><rect x="0" y="-7" width="50" height="14" rx="3" fill="#59625f" ${S}/><rect x="48" y="-4" width="14" height="8" fill="#2d3231" ${S2}/>
  <path d="M62 -10 Q86 -16 92 0 Q86 16 62 10 Q72 0 62 -10 Z" fill="${fire}" opacity="0.9"/></g>
  ${limb('M40 74 Q46 80 50 74', '#3a3f3d', 3)}`);
}

function meleeItem(kind: 'bat' | 'knife' | 'sledge' | 'wrench' | 'ripper' | 'sword'): string {
  switch (kind) {
    case 'knife':
      return item(`<g transform="translate(30 92) rotate(-45) scale(2)">${heldWeapon('knife')}</g>`);
    case 'sledge':
      return item(`<g transform="translate(20 104) rotate(-45) scale(1.5)">${heldWeapon('sledge')}</g>`);
    case 'bat':
      return item(`<g transform="translate(22 100) rotate(-45) scale(1.55)">${heldWeapon('bat')}</g>`);
    case 'wrench':
      return item(`<g transform="translate(64 64) rotate(-45)"><rect x="-44" y="-6" width="74" height="12" rx="4" fill="#9aa09c" ${S}/><path d="M28 -18 H48 V-6 H40 V6 H48 V18 H28 Z" fill="#b8bcb8" ${S}/></g>`);
    case 'ripper':
      return item(`<g transform="translate(64 64) rotate(-40)"><rect x="-48" y="-8" width="26" height="16" rx="3" fill="#3a3f3d" ${S}/><rect x="-22" y="-12" width="66" height="24" rx="4" fill="#9aa09c" ${S}/><path d="M-20 -12 L-16 -18 L-12 -12 L-8 -18 L-4 -12 L0 -18 L4 -12 L8 -18 L12 -12 L16 -18 L20 -12 L24 -18 L28 -12 L32 -18 L36 -12 L40 -18 L44 -12" fill="#c9cfcc" stroke="${OL}" stroke-width="1.5"/><circle cx="-30" cy="0" r="3" fill="#e74c3c"/></g>`);
    case 'sword':
      return item(`<g transform="translate(64 64) rotate(-45)"><rect x="-46" y="-6" width="20" height="12" rx="3" fill="#3a3f3d" ${S}/><path d="M-26 -9 H40 L48 0 L40 9 H-26 Z" fill="#8a8f8c" ${S}/><path d="M-20 -16 Q0 -30 20 -16 Q40 -28 52 -10 Q30 -6 10 -12 Q-6 -4 -20 -16 Z" fill="#ff9b38" opacity="0.9"/><path d="M-8 -14 Q8 -22 22 -14" fill="none" stroke="#fff0a8" stroke-width="3"/></g>`);
    default:
      return gunItem('bat');
  }
}

function armorItem(fill: string, trim: string, extra = ''): string {
  return item(`<path d="M38 22 L52 18 Q64 28 76 18 L90 22 L110 40 L98 58 L92 52 L92 108 H36 L36 52 L30 58 L18 40 Z" fill="${fill}" ${S}/>
  <path d="M52 18 Q64 34 76 18" fill="none" stroke="${trim}" stroke-width="4"/>
  <path d="M64 30 V108" stroke="${OL}" stroke-width="2" opacity="0.5"/>
  <path d="M36 80 H92" stroke="${trim}" stroke-width="5"/>${extra}`);
}

function powerArmorItem(color: string, visor: string): string {
  return item(`${shadow(64, 118, 36)}
  <path d="M30 70 Q28 112 44 114 H84 Q100 112 98 70 Z" fill="${color}" ${S}/>
  <path d="M40 84 H88 M44 98 H84" stroke="${OL}" stroke-width="2" opacity="0.6"/>
  <ellipse cx="26" cy="74" rx="14" ry="11" fill="${color}" ${S}/><ellipse cx="102" cy="74" rx="14" ry="11" fill="${color}" ${S}/>
  <path d="M40 70 L40 26 Q64 4 88 26 L88 70 Q64 78 40 70 Z" fill="${color}" ${S}/>
  <rect x="44" y="34" width="40" height="12" rx="2" fill="#1a1d1c" ${S2}/><rect x="48" y="38" width="32" height="4" fill="${visor}"/>
  <rect x="52" y="52" width="24" height="14" rx="3" fill="#3a3f3d" ${S2}/><path d="M58 54 V64 M64 54 V64 M70 54 V64" stroke="#151817" stroke-width="2"/>`);
}

function bottle(liquid: string, label: string, glow = false): string {
  return item(`${glow ? `<circle cx="64" cy="70" r="44" fill="${liquid}" opacity="0.25"/>` : ''}
  <path d="M56 10 H72 V30 Q86 40 86 60 V108 Q86 118 76 118 H52 Q42 118 42 108 V60 Q42 40 56 30 Z" fill="#cfe6ea" opacity="0.9" ${S}/>
  <path d="M46 58 Q46 46 58 38 H70 Q82 46 82 58 V108 Q82 114 76 114 H52 Q46 114 46 108 Z" fill="${liquid}"/>
  <rect x="44" y="66" width="40" height="22" fill="${label}" ${S2}/>
  <path d="M50 77 Q64 70 78 77" fill="none" stroke="#fff" stroke-width="3"/>
  <rect x="54" y="4" width="20" height="8" rx="2" fill="#b8322a" ${S2}/>
  <path d="M52 44 V100" stroke="#fff" stroke-width="3" opacity="0.5"/>`);
}

function syringe(): string {
  return item(`<g transform="translate(64 64) rotate(-40)">
  <rect x="-40" y="-10" width="56" height="20" rx="3" fill="#e8f2f0" ${S}/><rect x="-34" y="-7" width="40" height="14" fill="#d6493f"/>
  <path d="M-34 -7 H6" stroke="#fff" stroke-width="2" opacity="0.6"/>
  <rect x="-54" y="-3" width="14" height="6" fill="#9aa09c" ${S2}/><rect x="-60" y="-12" width="6" height="24" rx="2" fill="#5a605c" ${S2}/>
  <rect x="16" y="-6" width="10" height="12" fill="#5a605c" ${S2}/><path d="M26 0 H52" stroke="${OL}" stroke-width="3"/><path d="M26 0 H52" stroke="#c9cfcc" stroke-width="1.4"/>
  </g><path d="M84 30 V46 M76 38 H92" stroke="#d6493f" stroke-width="5" stroke-linecap="round"/>`);
}

function ivBag(color: string): string {
  return item(`<path d="M36 18 H92 Q100 18 100 28 V78 Q100 96 82 96 H46 Q28 96 28 78 V28 Q28 18 36 18 Z" fill="${color}" opacity="0.9" ${S}/>
  <rect x="40" y="38" width="48" height="26" rx="3" fill="#f2ead8" ${S2}/>
  <circle cx="64" cy="51" r="9" fill="none" stroke="${OL}" stroke-width="2"/><circle cx="64" cy="51" r="2.5" fill="${OL}"/>
  <path d="M64 42 L60 49 H68 Z M56 56 L63 54 L60 60 Z M72 56 L65 54 L68 60 Z" fill="${OL}"/>
  <rect x="58" y="96" width="12" height="8" fill="#9aa09c" ${S2}/><path d="M64 104 Q64 118 80 120" fill="none" stroke="${OL}" stroke-width="3"/>
  <rect x="56" y="10" width="16" height="8" rx="2" fill="#9aa09c" ${S2}/>`);
}

function pillBottle(cap: string, body: string, label: string): string {
  return item(`<rect x="38" y="30" width="52" height="82" rx="8" fill="${body}" ${S}/>
  <rect x="34" y="16" width="60" height="18" rx="4" fill="${cap}" ${S}/>
  <path d="M40 22 H88" stroke="#fff" stroke-width="2" opacity="0.4"/>
  <rect x="38" y="52" width="52" height="34" fill="#f2ead8" ${S2}/>
  <text x="64" y="75" font-size="15" font-family="Arial Black,Arial" font-weight="900" text-anchor="middle" fill="${OL}">${label}</text>
  <path d="M46 40 V104" stroke="#fff" stroke-width="4" opacity="0.35"/>`);
}

function tin(color: string, label: string): string {
  return item(`<rect x="22" y="38" width="84" height="56" rx="10" fill="${color}" ${S}/>
  <rect x="22" y="38" width="84" height="12" rx="6" fill="#fff" opacity="0.25"/>
  <rect x="32" y="56" width="64" height="26" rx="4" fill="#f2ead8" ${S2}/>
  <text x="64" y="75" font-size="13" font-family="Arial Black,Arial" font-weight="900" text-anchor="middle" fill="${OL}">${label}</text>`);
}

function inhaler(color: string): string {
  return item(`<path d="M44 30 H76 V90 H44 Z" fill="${color}" ${S}/><path d="M76 66 H104 V90 H76" fill="#3a3f3d" ${S}/>
  <rect x="48" y="20" width="24" height="12" rx="3" fill="#9aa09c" ${S2}/><path d="M50 40 V82" stroke="#fff" stroke-width="3" opacity="0.4"/>
  <path d="M104 72 Q114 70 118 76 M104 82 Q116 84 120 90" stroke="#bfe9ff" stroke-width="2.5" fill="none" opacity="0.8"/>`);
}

function book(cover: string, title: string): string {
  return item(`<path d="M24 20 H96 Q104 20 104 28 V108 H32 Q24 108 24 100 Z" fill="${cover}" ${S}/>
  <path d="M32 108 Q24 108 24 100 Q24 94 32 94 H104" fill="#efe3c8" ${S2}/>
  <rect x="34" y="30" width="60" height="38" fill="#efe3c8" opacity="0.9" ${S2}/>
  <text x="64" y="54" font-size="12" font-family="Georgia,serif" font-weight="700" text-anchor="middle" fill="${OL}">${title}</text>
  <path d="M40 78 H88 M40 84 H80" stroke="#efe3c8" stroke-width="3" opacity="0.6"/>`);
}

function grenade(color: string): string {
  return item(`<ellipse cx="62" cy="76" rx="30" ry="34" fill="${color}" ${S}/>
  <path d="M34 66 H90 M34 86 H90 M52 44 V108 M72 44 V108" stroke="${OL}" stroke-width="2" opacity="0.55"/>
  <rect x="52" y="30" width="22" height="16" rx="3" fill="#9aa09c" ${S}/><circle cx="84" cy="30" r="9" fill="none" stroke="${OL}" stroke-width="3"/><path d="M74 34 L92 22" stroke="#9aa09c" stroke-width="4"/>`);
}

function companionItem(id: string): string {
  const k = id.toLowerCase();
  if (k.includes('goris')) return deathclaw();
  if (k.includes('marcus')) return humanoid({ skin: MUTANT_SKIN, shirt: '#6b5a44', pants: '#4a3a28', head: 'mutant', build: 'mutant', weapon: 'minigun' });
  if (k.includes('harold')) return humanoid({ skin: GHOUL_SKIN, shirt: '#6b5a43', pants: '#4a3c2c', head: 'bare', scars: true, coat: '#5a6b3a' });
  if (k.includes('tycho')) return humanoid({ skin: SKIN, shirt: '#4a4034', pants: '#3a3026', head: 'cowboy', coat: '#6b5a44', weapon: 'rifle' });
  if (k.includes('cassidy')) return humanoid({ skin: SKIN, shirt: '#6b4a32', pants: '#3a3026', head: 'cowboy', hair: '#2b2018', weapon: 'rifle' });
  if (k.includes('ian')) return humanoid({ skin: SKIN, shirt: '#7a6a4e', pants: '#4a3e2e', head: 'hair', hair: '#3b2416', weapon: 'pistol' });
  // Lady Butterheart & generic: a loyal dog
  return item(`${shadow(64, 112, 36)}
  <path d="M96 64 Q114 52 116 40" fill="none" stroke="${OL}" stroke-width="8" stroke-linecap="round"/><path d="M96 64 Q114 52 116 40" fill="none" stroke="#8a5a32" stroke-width="4" stroke-linecap="round"/>
  <rect x="44" y="80" width="10" height="30" rx="4" fill="#7a4e2a" ${S}/><rect x="84" y="80" width="10" height="30" rx="4" fill="#7a4e2a" ${S}/>
  <ellipse cx="72" cy="72" rx="30" ry="16" fill="#9a6a3c" ${S}/>
  <path d="M60 62 Q72 58 86 64" fill="none" stroke="#5a3a1e" stroke-width="4"/>
  <rect x="58" y="80" width="10" height="30" rx="4" fill="#8a5a32" ${S}/><rect x="96" y="78" width="10" height="30" rx="4" fill="#8a5a32" ${S}/>
  <path d="M26 60 Q24 38 42 36 Q56 36 56 54 Q56 66 44 68 L30 70 Q20 70 20 62 Z" fill="#a8743f" ${S}/>
  <path d="M40 38 L48 22 L54 40 Z" fill="#6b4422" ${S2}/>
  <circle cx="22" cy="60" r="4" fill="${OL}"/><circle cx="38" cy="48" r="2.5" fill="${OL}"/>
  <path d="M34 68 Q36 76 42 72" fill="#d6493f" ${S2}/>
  <path d="M46 64 Q56 72 54 80" fill="none" stroke="#b8322a" stroke-width="4"/>`);
}

function lootSprite(id: string, category?: string): string {
  const k = id.toLowerCase();
  // Weapons
  if (k.includes('fat_man')) return launcher('#6b7a52', '#e7b53b', true);
  if (k.includes('missile')) return launcher('#5c6a4c', '#e7b53b');
  if (k.includes('big_frigger')) return launcher('#8a5a32', '#c9a24a');
  if (k.includes('cryolator')) return flamer(true);
  if (k.includes('flamer')) return flamer();
  if (k.includes('minigun')) return gunItem('minigun', 1.5, 30, 70);
  if (k.includes('laser') || k.includes('gamma')) return gunItem('laser', 1.25, 18, 76);
  if (k.includes('plasma') || k.includes('alien') || k.includes('tesla_rifle')) return gunItem('plasma', 1.25, 18, 76);
  if (k.includes('rifle') || k.includes('harpoon')) return gunItem('rifle', 1.2, 22, 76);
  if (k.includes('44') ) return gunItem('revolver', 2.2, 34, 66);
  if (k.includes('pistol') || k.includes('sidearm')) return gunItem('pistol', 2.6, 34, 64);
  if (k.includes('knife')) return meleeItem('knife');
  if (k.includes('ripper')) return meleeItem('ripper');
  if (k.includes('shishkebab')) return meleeItem('sword');
  if (k.includes('sledge')) return meleeItem('sledge');
  if (k.includes('slugger')) return meleeItem('bat');
  if (k.includes('wrench') || k.includes('tire_iron')) return meleeItem('wrench');
  // Power armor & armor
  if (k.includes('advanced_power')) return powerArmorItem('#2f3436', '#ff8a2a');
  if (k.includes('t_60e')) return powerArmorItem('#6a7a8a', '#9ad0f5');
  if (k.includes('t_60')) return powerArmorItem('#7d837f', '#ffd36b');
  if (k.includes('power_armor')) return powerArmorItem('#8a8f86', '#ffd36b');
  if (k.includes('vault_suit')) return armorItem('#2d5c8f', '#e7b53b', emblemSvg('vault', 64, 52));
  if (k.includes('vault_security')) return armorItem('#2d5c8f', '#5a605c', `<rect x="44" y="40" width="40" height="30" rx="4" fill="#6a706c" ${S2}/>`);
  if (k.includes('hazmat')) return armorItem('#d9b43a', '#3a3f3d', `<circle cx="64" cy="54" r="10" fill="#3a3f3d"/>`);
  if (k.includes('lab_coat')) return armorItem('#ecebe4', '#9aa09c');
  if (k.includes('formal')) return armorItem('#2c2a30', '#f2ead8', `<path d="M60 30 L64 60 L68 30" fill="#b8322a" ${S2}/>`);
  if (k.includes('duster') || k.includes('coat')) return armorItem('#7a5a3a', '#4a3424');
  if (k.includes('raider')) return armorItem('#6b4e33', '#9aa09c', `<path d="M40 40 L88 70 M88 40 L40 70" stroke="#5c4a36" stroke-width="5"/>`);
  if (k.includes('tesla')) return armorItem('#59625f', '#46a8ff', `<path d="M56 40 L68 54 L60 56 L72 72" fill="none" stroke="#9ad0f5" stroke-width="4"/>`);
  if (k.includes('flight_helmet')) return item(`<path d="M28 82 Q26 26 64 24 Q102 26 100 82 Z" fill="#5c6a4c" ${S}/><rect x="34" y="50" width="60" height="22" rx="10" fill="#d98b2b" ${S}/><path d="M28 82 H100" stroke="${OL}" stroke-width="3"/>`);
  if (k.includes('metal') || k.includes('exoplating')) return armorItem('#8a8f8c', '#5a605c', `<path d="M42 44 H86 M42 60 H86" stroke="${OL}" stroke-width="2"/>`);
  if (k.includes('combat_armor') || category === 'armor' || category === 'apparel') return armorItem('#4e5a3e', '#2c3324');
  // Companions
  if (category === 'companion') return companionItem(k);
  // Consumables
  if (k.includes('quantum')) return bottle('#2a9dff', '#1b4a7a', true);
  if (k.includes('nuka')) return bottle('#6b1a14', '#b8322a');
  if (k.includes('purified')) return bottle('#9ad0f5', '#2d5c8f');
  if (k.includes('water')) return bottle('#b9d8c0', '#6b7a52');
  if (k.includes('stimpak')) return syringe();
  if (k.includes('med_x')) return pillBottle('#9aa09c', '#c94a3a', 'MED-X');
  if (k.includes('radaway')) return ivBag('#e08a2c');
  if (k.includes('rad_x')) return pillBottle('#e08a2c', '#f2c94a', 'RAD-X');
  if (k.includes('buffout')) return pillBottle('#3a6b9a', '#d6493f', 'BUFF');
  if (k.includes('calmex')) return pillBottle('#7a9a6a', '#cfe6d6', 'CALM');
  if (k.includes('day_tripper')) return pillBottle('#d6493f', '#f2a64a', 'TRIP');
  if (k.includes('psycho')) return syringe();
  if (k.includes('ultra_jet')) return inhaler('#46c95b');
  if (k.includes('jet')) return inhaler('#d6493f');
  if (k.includes('grape')) return tin('#6b3a8a', 'MENTATS');
  if (k.includes('berry')) return tin('#b8322a', 'MENTATS');
  if (k.includes('orange')) return tin('#e08a2c', 'MENTATS');
  if (k.includes('mentats')) return tin('#3a6b9a', 'MENTATS');
  if (k.includes('cryo_grenade')) return grenade('#7fc7e8');
  if (k.includes('grenade')) return grenade('#5c6a4c');
  if (k.includes('steak')) return item(`<path d="M22 70 Q18 36 56 30 Q100 26 106 60 Q110 96 70 100 Q30 104 22 70 Z" fill="#a8432c" ${S}/><path d="M40 60 Q60 48 86 58" fill="none" stroke="#f2c9a8" stroke-width="6"/><circle cx="84" cy="80" r="10" fill="#f2ead8" ${S2}/><path d="M34 46 L50 70 M60 40 L74 66" stroke="#5a1e12" stroke-width="3"/>`);
  if (k.includes('g_e_c_k')) return item(`<rect x="18" y="40" width="92" height="64" rx="8" fill="#9a8a6a" ${S}/><rect x="48" y="28" width="32" height="14" rx="4" fill="none" stroke="${OL}" stroke-width="5"/><rect x="30" y="56" width="68" height="28" fill="#2d5c8f" ${S2}/><text x="64" y="76" font-size="14" font-family="Arial Black,Arial" font-weight="900" text-anchor="middle" fill="#e7b53b">G.E.C.K.</text>`);
  if (k.includes('junk')) return item(`<circle cx="46" cy="70" r="22" fill="#9aa09c" ${S}/><circle cx="46" cy="70" r="8" fill="#3a3f3d" ${S2}/><path d="M46 44 V40 M46 100 V96 M20 70 H24 M68 70 H72" stroke="${OL}" stroke-width="6"/><rect x="64" y="34" width="40" height="18" rx="3" fill="#b8743f" ${S}/><path d="M70 66 L104 98 M80 62 L110 88" stroke="#6b7a52" stroke-width="7" stroke-linecap="round"/>`);
  if (k.includes('pip_boy')) return item(`<rect x="20" y="40" width="90" height="56" rx="10" fill="#6b6a4a" ${S}/><rect x="34" y="50" width="44" height="36" rx="3" fill="#123a1a" ${S2}/><path d="M40 72 Q50 58 60 72 T76 66" fill="none" stroke="#7cf05e" stroke-width="2.5"/><circle cx="92" cy="58" r="6" fill="#b8322a" ${S2}/><circle cx="92" cy="78" r="6" fill="#d6b43a" ${S2}/>`);
  if (k.includes('stealth')) return item(`<rect x="38" y="24" width="52" height="84" rx="10" fill="#4a5a6a" ${S}/><circle cx="64" cy="56" r="16" fill="#9ad0f5" ${S2}/><circle cx="64" cy="56" r="26" fill="#9ad0f5" opacity="0.25"/><rect x="48" y="84" width="32" height="10" rx="3" fill="#2d3231"/>`);
  if (k.includes('map')) return item(`<path d="M16 30 L46 20 L82 30 L112 20 V98 L82 108 L46 98 L16 108 Z" fill="#e7d7b0" ${S}/><path d="M46 20 V98 M82 30 V108" stroke="${OL}" stroke-width="2" opacity="0.6"/><path d="M26 82 Q44 50 64 70 T100 44" fill="none" stroke="#b8322a" stroke-width="3" stroke-dasharray="6 4"/><path d="M94 40 L104 50 M104 40 L94 50" stroke="#b8322a" stroke-width="4"/>`);
  if (k.includes('bobby_pin')) return item(`<path d="M24 92 L96 36 Q106 28 100 22 Q94 18 86 26 L22 84" fill="none" stroke="${OL}" stroke-width="8" stroke-linecap="round"/><path d="M24 92 L96 36 Q106 28 100 22 Q94 18 86 26 L22 84" fill="none" stroke="#9aa09c" stroke-width="4" stroke-linecap="round"/>`);
  if (k.includes('bear_trap')) return item(`<ellipse cx="64" cy="84" rx="48" ry="18" fill="#5a605c" ${S}/><path d="M20 80 Q64 20 108 80" fill="none" stroke="${OL}" stroke-width="8"/><path d="M20 80 Q64 20 108 80" fill="none" stroke="#8a8f8c" stroke-width="4"/><path d="M30 70 L36 60 L40 66 L46 54 L50 62 L56 50 L60 58 L64 48 L68 58 L72 50 L78 62 L82 54 L88 66 L92 60 L98 70" fill="none" stroke="#c9cfcc" stroke-width="3"/>`);
  if (k.includes('bottlecap_mine')) return item(`<rect x="28" y="44" width="72" height="56" rx="8" fill="#b8322a" ${S}/><circle cx="64" cy="72" r="16" fill="#e7b53b" ${S2}/><circle cx="64" cy="72" r="5" fill="#d6493f"/><circle cx="86" cy="52" r="4" fill="#ff4b3a"/>`);
  if (k.includes('guide') || k.includes('tales') || k.includes('training') || k.includes('grognak') || k.includes('guns_bullets') || k.includes('live_love') || k.includes('tesla_science') || k.includes('unstoppables') || k.includes('special')) {
    const covers: Record<string, [string, string]> = {
      tales: ['#5a3a8a', 'TALES'],
      training: ['#2c3324', 'COVERT'],
      grognak: ['#b8322a', 'GROGNAK'],
      guns: ['#5c4a36', 'GUNS'],
      live_love: ['#d65a8a', 'LIVE♥'],
      tesla: ['#2d5c8f', 'TESLA'],
      unstoppables: ['#e08a2c', 'POW!'],
      special: ['#2d5c8f', 'S.P.E.C.I.A.L.'],
      guide: ['#6b7a52', 'SURVIVAL'],
    };
    const hit = Object.entries(covers).find(([key]) => k.includes(key));
    const [c, t] = hit ? hit[1] : ['#6b7a52', 'BOOK'];
    return book(c, t);
  }
  if (category === 'weapon') return gunItem('rifle', 1.2, 22, 76);
  return pillBottle('#9aa09c', '#c94a3a', '+');
}

// ----------------------------------------------------------------------------
// LOCATION ICONS (printed on tile faces)
// ----------------------------------------------------------------------------

function locationSprite(id: string, category?: string): string {
  const k = `${id} ${category ?? ''}`.toLowerCase();
  if (k.includes('vault'))
    return wrap(`<circle cx="64" cy="64" r="50" fill="#5a605c" ${S}/><circle cx="64" cy="64" r="42" fill="#8a8f8c" ${S}/>
      ${Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return `<circle cx="${(64 + Math.cos(a) * 47).toFixed(1)}" cy="${(64 + Math.sin(a) * 47).toFixed(1)}" r="5" fill="#3a3f3d" ${S2}/>`;
      }).join('')}
      <circle cx="64" cy="64" r="28" fill="#e7b53b" ${S}/><text x="64" y="74" font-size="26" font-family="Arial Black,Arial" font-weight="900" text-anchor="middle" fill="#1f3b5c">${(id.match(/\d+/) ?? ['V'])[0]}</text>`);
  if (k.includes('crossroads'))
    return wrap(`<path d="M14 100 L50 34 L86 100 Z" fill="#8a6a3c" ${S}/><path d="M50 34 L50 100 M38 100 L50 70 L62 100" fill="#3b2a1a" ${S2}/>
      <path d="M80 104 L118 104" stroke="${OL}" stroke-width="6" stroke-linecap="round"/><path d="M84 100 L114 108 M84 108 L114 100" stroke="#6b4a2a" stroke-width="6" stroke-linecap="round"/>
      <path d="M99 98 Q86 80 96 64 Q100 76 104 72 Q112 84 99 98 Z" fill="#ff7a2a" ${S2}/><path d="M99 96 Q94 86 99 78 Q104 86 99 96 Z" fill="#fff0a8"/>`);
  if (k.includes('airship'))
    return wrap(`<ellipse cx="64" cy="50" rx="56" ry="24" fill="#8a8f86" ${S}/><path d="M12 50 H116 M30 32 Q64 44 98 32 M30 68 Q64 56 98 68" fill="none" stroke="${OL}" stroke-width="2" opacity="0.5"/><path d="M110 50 L124 34 V66 Z" fill="#6a706c" ${S}/><rect x="44" y="72" width="40" height="14" rx="3" fill="#5a605c" ${S}/><path d="M40 50 L46 40 L52 50" fill="#b8322a" ${S2}/>`);
  if (k.includes('bomb'))
    return wrap(`<g transform="rotate(-30 64 64)"><ellipse cx="60" cy="64" rx="40" ry="22" fill="#5c6a4c" ${S}/><path d="M98 64 L120 46 V82 Z" fill="#4a5640" ${S}/><path d="M40 44 V84" stroke="#e7b53b" stroke-width="6"/></g><circle cx="64" cy="64" r="9" fill="#e7b53b" ${S2}/>`);
  if (k.includes('rocket'))
    return wrap(`<path d="M64 6 Q86 30 84 80 H44 Q42 30 64 6 Z" fill="#c9cfcc" ${S}/><path d="M64 6 Q74 18 78 34 H50 Q54 18 64 6 Z" fill="#b8322a" ${S2}/><path d="M44 66 L24 96 H46 Z M84 66 L104 96 H82 Z" fill="#b8322a" ${S}/><circle cx="64" cy="50" r="9" fill="#9ad0f5" ${S2}/><path d="M52 82 Q64 120 76 82 Z" fill="#ff9b38"/>`);
  if (k.includes('mothership'))
    return wrap(`<ellipse cx="64" cy="70" rx="58" ry="18" fill="#8a9a9a" ${S}/><path d="M34 62 Q64 18 94 62 Z" fill="#9ad0f5" opacity="0.8" ${S}/><circle cx="34" cy="74" r="4" fill="#7cf05e"/><circle cx="64" cy="80" r="4" fill="#7cf05e"/><circle cx="94" cy="74" r="4" fill="#7cf05e"/><path d="M44 88 L30 120 H98 L84 88 Z" fill="#7cf05e" opacity="0.3"/>`);
  if (k.includes('vertibird'))
    return wrap(`<path d="M20 70 Q30 46 70 50 L110 58 L112 72 L70 80 Q30 84 20 70 Z" fill="#5c6a4c" ${S}/><path d="M6 40 H74 M58 30 H124" stroke="${OL}" stroke-width="5" stroke-linecap="round"/><path d="M40 50 V40 M92 56 V30" stroke="${OL}" stroke-width="4"/><path d="M28 64 Q34 56 46 58 V70 H28 Z" fill="#9ad0f5" ${S2}/><path d="M60 92 L110 108" stroke="#ff7a2a" stroke-width="4" opacity="0.7"/>`);
  if (k.includes('oil_rig'))
    return wrap(`<path d="M30 116 L46 40 H82 L98 116" fill="none" stroke="${OL}" stroke-width="5"/><path d="M36 90 H92 M40 70 H88" stroke="${OL}" stroke-width="4"/><rect x="38" y="30" width="52" height="14" fill="#8a5a32" ${S}/><path d="M58 30 L64 4 L70 30" fill="none" stroke="${OL}" stroke-width="4"/><path d="M0 112 Q32 104 64 112 T128 112" fill="none" stroke="#2d5c8f" stroke-width="5"/>`);
  if (k.includes('factory') || k.includes('robco') || k.includes('mill') || k.includes('machine'))
    return wrap(`<path d="M10 112 V60 L36 76 V60 L62 76 V60 L88 76 V40 H112 V112 Z" fill="#6a5a4a" ${S}/><rect x="94" y="14" width="12" height="28" fill="#5a4a3a" ${S}/><path d="M100 12 Q92 0 104 -4 Q118 2 108 12" fill="#9aa09c" opacity="0.7"/><rect x="20" y="88" width="14" height="14" fill="#e7b53b" ${S2}/><rect x="46" y="88" width="14" height="14" fill="#e7b53b" ${S2}/><rect x="72" y="88" width="14" height="14" fill="#1b130c" ${S2}/>`);
  if (k.includes('farm'))
    return wrap(`<path d="M24 112 V60 L64 28 L104 60 V112 Z" fill="#9b2f25" ${S}/><path d="M24 60 L64 28 L104 60" fill="none" stroke="#efe3c8" stroke-width="4"/><rect x="50" y="76" width="28" height="36" fill="#6b1a14" ${S}/><path d="M50 76 L78 112 M78 76 L50 112" stroke="#efe3c8" stroke-width="3"/><circle cx="64" cy="54" r="7" fill="#efe3c8" ${S2}/>`);
  if (k.includes('bridge'))
    return wrap(`<path d="M0 84 Q64 30 128 84" fill="none" stroke="${OL}" stroke-width="6"/><path d="M0 84 H128" stroke="${OL}" stroke-width="7"/><path d="M20 70 V84 M42 58 V84 M64 52 V84 M86 58 V84 M108 70 V84" stroke="${OL}" stroke-width="3"/><path d="M0 104 Q32 96 64 104 T128 104" fill="none" stroke="#2d5c8f" stroke-width="5"/><path d="M70 84 L76 100 L82 84" fill="#6b5a43" ${S2}/>`);
  if (k.includes('boxcar') || k.includes('railroad'))
    return wrap(`<rect x="12" y="40" width="104" height="54" rx="4" fill="#8a4a2a" ${S}/><path d="M30 40 V94 M98 40 V94" stroke="${OL}" stroke-width="2"/><rect x="48" y="50" width="32" height="44" fill="#6b3a20" ${S2}/><circle cx="32" cy="102" r="10" fill="#2d3231" ${S}/><circle cx="96" cy="102" r="10" fill="#2d3231" ${S}/><path d="M0 112 H128" stroke="${OL}" stroke-width="4"/>`);
  if (k.includes('cathedral') || k.includes('sepulcher'))
    return wrap(`<path d="M30 116 V56 L64 18 L98 56 V116 Z" fill="#7a6a5a" ${S}/><path d="M64 0 V20 M56 8 H72" stroke="${OL}" stroke-width="5"/><path d="M54 116 V80 Q64 66 74 80 V116 Z" fill="#2a1a10" ${S2}/><circle cx="64" cy="50" r="10" fill="#7cf05e" ${S2}/><circle cx="64" cy="50" r="18" fill="#7cf05e" opacity="0.25"/>`);
  if (k.includes('tower') || k.includes('signal'))
    return wrap(`<path d="M44 116 L58 20 H70 L84 116 Z" fill="#7a7f7d" ${S}/><path d="M50 80 H78 M54 50 H74" stroke="${OL}" stroke-width="3"/><path d="M64 20 V4" stroke="${OL}" stroke-width="4"/><circle cx="64" cy="4" r="4" fill="#ff3a2c"/><path d="M40 12 Q30 22 40 32 M88 12 Q98 22 88 32 M30 4 Q14 22 30 40 M98 4 Q114 22 98 40" fill="none" stroke="#e7b53b" stroke-width="3"/>`);
  if (k.includes('diamond'))
    return wrap(`<path d="M8 112 V60 Q64 20 120 60 V112 Z" fill="#2c6b3a" ${S}/><path d="M8 60 Q64 20 120 60" fill="none" stroke="#efe3c8" stroke-width="5"/><path d="M20 112 V72 M40 112 V60 M64 112 V54 M88 112 V60 M108 112 V72" stroke="${OL}" stroke-width="2.5" opacity="0.6"/><path d="M64 70 L76 84 L64 98 L52 84 Z" fill="#9ad0f5" ${S}/>`);
  if (k.includes('mall') || k.includes('mart'))
    return wrap(`<rect x="10" y="44" width="108" height="68" fill="#9a8a6a" ${S}/><rect x="10" y="30" width="108" height="20" fill="#b8322a" ${S}/><text x="64" y="45" font-size="13" font-family="Arial Black,Arial" font-weight="900" text-anchor="middle" fill="#efe3c8">MART</text><rect x="22" y="62" width="30" height="30" fill="#9ad0f5" ${S2}/><rect x="76" y="62" width="30" height="30" fill="#9ad0f5" ${S2}/><rect x="56" y="76" width="16" height="36" fill="#3b2a1a" ${S2}/>`);
  if (k.includes('raider_camp') || k.includes('mutant_camp') || k.includes('palisades') || k.includes('hole'))
    return wrap(`<path d="M10 112 L20 50 L30 112 M34 112 L44 40 L54 112 M74 112 L84 40 L94 112 M98 112 L108 50 L118 112" fill="#6b4a2a" ${S}/><circle cx="64" cy="62" r="18" fill="#efe3c8" ${S}/><circle cx="57" cy="60" r="5" fill="${OL}"/><circle cx="71" cy="60" r="5" fill="${OL}"/><path d="M56 74 H72 M60 70 V78 M64 70 V78 M68 70 V78" stroke="${OL}" stroke-width="2"/><path d="M0 112 H128" stroke="${OL}" stroke-width="4"/>`);
  if (k.includes('ruins') || k.includes('downtown') || k.includes('wreck'))
    return wrap(`<path d="M8 112 V48 L22 40 V60 L30 52 V112 Z" fill="#6a6058" ${S}/><path d="M38 112 V20 L56 14 V40 L62 34 V112 Z" fill="#7a7068" ${S}/><path d="M70 112 V50 L86 56 L92 44 L106 52 V112 Z" fill="#5a5048" ${S}/><path d="M44 30 H52 M44 46 H52 M44 62 H52 M44 78 H52 M78 66 H98 M78 82 H98" stroke="#2a221c" stroke-width="5"/><path d="M0 112 H128" stroke="${OL}" stroke-width="4"/>`);
  if (k.includes('settlement'))
    return wrap(`<path d="M10 112 V66 L34 50 L56 66 V112 Z" fill="#8a6a4a" ${S}/><path d="M50 112 V48 L76 32 L100 48 V112 Z" fill="#9a7a52" ${S}/><path d="M96 112 V72 H122 V112 Z" fill="#6a5a44" ${S}/><path d="M18 76 H48 M58 60 H92 M58 80 H92" stroke="#5a4632" stroke-width="3"/><rect x="66" y="86" width="16" height="26" fill="#3b2a1a" ${S2}/><rect x="22" y="84" width="12" height="12" fill="#e7b53b" ${S2}/><path d="M76 32 V14 L92 20 L76 24" fill="#b8322a" ${S2}/><path d="M0 112 H128" stroke="${OL}" stroke-width="4"/>`);
  if (k.includes('irradiated'))
    return wrap(`<g transform="translate(26 50)"><rect width="34" height="52" rx="4" fill="#d9b43a" ${S}/><path d="M0 14 H34 M0 38 H34" stroke="${OL}" stroke-width="2"/><circle cx="17" cy="26" r="7" fill="${OL}"/></g><g transform="translate(66 60) rotate(14)"><rect width="34" height="52" rx="4" fill="#c9a032" ${S}/><path d="M0 14 H34 M0 38 H34" stroke="${OL}" stroke-width="2"/></g><ellipse cx="64" cy="112" rx="50" ry="8" fill="#7cf05e" opacity="0.7"/>`);
  // Generic wasteland: dead tree & rocks
  return wrap(`<path d="M58 112 L60 50 Q50 40 40 30 M60 64 Q72 52 84 48 M60 56 Q52 50 46 52 M84 48 L92 36" fill="none" stroke="${OL}" stroke-width="7" stroke-linecap="round"/><path d="M58 112 L60 50 Q50 40 40 30 M60 64 Q72 52 84 48 M60 56 Q52 50 46 52 M84 48 L92 36" fill="none" stroke="#6b4a2a" stroke-width="4" stroke-linecap="round"/><path d="M76 112 Q84 92 102 96 Q118 98 120 112 Z" fill="#7a6a58" ${S}/><path d="M8 112 Q14 100 28 102 Q40 104 40 112 Z" fill="#6a5a48" ${S}/>`);
}

// ----------------------------------------------------------------------------
// PUBLIC API
// ----------------------------------------------------------------------------

const svgCache = new Map<string, string>();
const urlCache = new Map<string, string>();

export function getSpriteSvg(kind: SpriteKind, id: string, category?: string): string {
  const key = `${kind}|${id}|${category ?? ''}`;
  const cached = svgCache.get(key);
  if (cached) return cached;
  let svg: string;
  switch (kind) {
    case 'enemies':
      svg = enemySprite(id, category);
      break;
    case 'characters':
      svg = characterSprite(id);
      break;
    case 'loot':
      svg = lootSprite(id, category);
      break;
    default:
      svg = locationSprite(id, category);
  }
  svgCache.set(key, svg);
  return svg;
}

export function getSpriteUrl(kind: SpriteKind, id: string, category?: string): string {
  const key = `${kind}|${id}|${category ?? ''}`;
  const cached = urlCache.get(key);
  if (cached) return cached;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(getSpriteSvg(kind, id, category))}`;
  urlCache.set(key, url);
  return url;
}
