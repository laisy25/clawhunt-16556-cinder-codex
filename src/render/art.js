// Procedural art: every pixel in CINDER CODEX is generated in the browser with
// Canvas 2D. No external images, fonts or audio are shipped with this repo.

import { cardCost, cardDef, cardName } from '../core/index.js';

const RARITY_COLOR = {
  basic: '#a9997e',
  common: '#7fa7c2',
  uncommon: '#68c6ae',
  rare: '#e0ad55',
  status: '#c25a43'
};

const TYPE_COLOR = {
  attack: '#e0764a',
  skill: '#5fb8b4',
  power: '#b58de0',
  status: '#d05642'
};

const RARITY_LABEL = {
  basic: 'Basic',
  common: 'Common',
  uncommon: 'Uncommon',
  rare: 'Rare',
  status: 'Status'
};

function makeCanvas(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  return canvas;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function hashString(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) {
      line = candidate;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function fitFont(ctx, text, weight, size, maxWidth, family = 'Georgia, "Times New Roman", serif') {
  let current = size;
  while (current > 16) {
    ctx.font = `${weight} ${current}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    current -= 2;
  }
  ctx.font = `${weight} ${current}px ${family}`;
  return current;
}

function glow(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

function noGlow(ctx) {
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
}

const cardCanvasCache = new Map();
const cardDataUrlCache = new Map();
const enemyCanvasCache = new Map();

export function makeCardCanvas(card) {
  const key = `${card.id}|${card.upgraded ? 1 : 0}`;
  if (cardCanvasCache.has(key)) return cardCanvasCache.get(key);
  const def = cardDef(card);
  const upgraded = !!card.upgraded;
  const title = cardName(card);
  const cost = cardCost(card);
  const accent = RARITY_COLOR[def.rarity] || RARITY_COLOR.common;
  const typeColor = TYPE_COLOR[def.type] || TYPE_COLOR.skill;
  const seed = hashString(`${def.id}|${upgraded ? 'plus' : 'base'}`);

  const canvas = makeCanvas(512, 720, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const outer = ctx.createLinearGradient(0, 0, 0, h);
    outer.addColorStop(0, upgraded ? '#2f2418' : '#241b16');
    outer.addColorStop(1, '#07070a');
    ctx.fillStyle = outer;
    roundRect(ctx, 4, 4, w - 8, h - 8, 32);
    ctx.fill();

    glow(ctx, upgraded ? '#ffd27a' : accent, upgraded ? 26 : 14);
    ctx.lineWidth = 8;
    ctx.strokeStyle = upgraded ? '#ffd27a' : accent;
    roundRect(ctx, 16, 16, w - 32, h - 32, 28);
    ctx.stroke();
    noGlow(ctx);

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 235, 190, 0.25)';
    roundRect(ctx, 27, 27, w - 54, h - 54, 22);
    ctx.stroke();

    if (upgraded) {
      const shine = ctx.createLinearGradient(0, 0, w, h);
      shine.addColorStop(0, 'rgba(255, 211, 110, 0.14)');
      shine.addColorStop(0.42, 'rgba(255, 211, 110, 0)');
      shine.addColorStop(1, 'rgba(255, 211, 110, 0.1)');
      ctx.fillStyle = shine;
      roundRect(ctx, 17, 17, w - 34, h - 34, 27);
      ctx.fill();
    }

    // Title
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f6e7c8';
    fitFont(ctx, title, 'bold', 44, 392);
    ctx.fillText(title, 258, 118);

    // Type + rarity
    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = accent;
    const typeLabel = `${def.type.toUpperCase()} · ${(RARITY_LABEL[def.rarity] || '').toUpperCase()}`;
    ctx.fillText(typeLabel, 258, 164);

    // Cost orb
    const orb = ctx.createRadialGradient(70, 68, 4, 70, 70, 48);
    orb.addColorStop(0, '#3c2a17');
    orb.addColorStop(1, '#0a0807');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(70, 70, 46, 0, Math.PI * 2);
    ctx.fill();
    glow(ctx, typeColor, 18);
    ctx.lineWidth = 5;
    ctx.strokeStyle = upgraded ? '#ffd27a' : typeColor;
    ctx.beginPath();
    ctx.arc(70, 70, 46, 0, Math.PI * 2);
    ctx.stroke();
    noGlow(ctx);
    ctx.fillStyle = '#f7e8c6';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText(cost < 0 ? '—' : String(cost), 70, 72);

    // Art panel
    const artX = 46;
    const artY = 196;
    const artW = 420;
    const artH = 226;
    ctx.save();
    roundRect(ctx, artX, artY, artW, artH, 18);
    ctx.clip();
    const artBg = ctx.createLinearGradient(artX, artY, artX + artW, artY + artH);
    artBg.addColorStop(0, '#0b1217');
    artBg.addColorStop(0.5, '#15202a');
    artBg.addColorStop(1, '#060709');
    ctx.fillStyle = artBg;
    ctx.fillRect(artX, artY, artW, artH);
    drawCardSigil(ctx, artX + artW / 2, artY + artH / 2, 94, seed, def.type);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255, 225, 170, 0.45)';
    ctx.lineWidth = 3;
    roundRect(ctx, artX, artY, artW, artH, 18);
    ctx.stroke();

    // Description
    ctx.fillStyle = '#efe2c8';
    ctx.font = '30px Georgia, "Times New Roman", serif';
    const lines = wrapText(ctx, def.text(upgraded), 404);
    const lineHeight = 38;
    const startY = 468 + (4 - lines.length) * lineHeight * 0.4;
    lines.slice(0, 5).forEach((line, index) => {
      ctx.fillText(line, w / 2, startY + index * lineHeight);
    });

    // Footer
    ctx.fillStyle = 'rgba(236, 201, 139, 0.5)';
    ctx.font = '600 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('CINDER CODEX', w / 2, 682);
  });
  cardCanvasCache.set(key, canvas);
  return canvas;
}

function drawCardSigil(ctx, cx, cy, radius, seed, type) {
  const rand = seeded(seed);
  const color = TYPE_COLOR[type] || '#d6a55f';
  const secondary = type === 'attack' ? '#f3b56b' : type === 'skill' ? '#8be0d2' : type === 'power' ? '#dbb7ff' : '#f08a6a';

  const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, radius * 2.1);
  bg.addColorStop(0, 'rgba(90, 150, 160, 0.25)');
  bg.addColorStop(0.45, 'rgba(10, 20, 28, 0.2)');
  bg.addColorStop(1, 'rgba(0, 0, 0, 0.8)');
  ctx.fillStyle = bg;
  ctx.fillRect(cx - radius * 2.2, cy - radius * 2.2, radius * 4.4, radius * 4.4);

  // Rune circle
  glow(ctx, color, 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Radial marks
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2 + rand() * 0.2;
    const inner = radius * 0.86;
    const outer = radius * (0.94 + rand() * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.stroke();
  }

  if (type === 'attack') {
    // Blade with a slash arc
    ctx.fillStyle = '#e8e3d2';
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.78);
    ctx.lineTo(cx + radius * 0.16, cy - radius * 0.25);
    ctx.lineTo(cx + radius * 0.13, cy + radius * 0.42);
    ctx.lineTo(cx - radius * 0.13, cy + radius * 0.42);
    ctx.lineTo(cx - radius * 0.16, cy - radius * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = secondary;
    ctx.fillRect(cx - radius * 0.36, cy + radius * 0.22, radius * 0.72, radius * 0.12);
    ctx.strokeStyle = '#1b1210';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.72);
    ctx.lineTo(cx, cy + radius * 0.4);
    ctx.stroke();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx - radius * 0.05, cy + radius * 0.25, radius * 0.85, -1.2, 0.35);
    ctx.stroke();
  } else if (type === 'skill') {
    // Shield
    ctx.fillStyle = 'rgba(37, 86, 93, 0.9)';
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.85);
    ctx.lineTo(cx + radius * 0.62, cy - radius * 0.55);
    ctx.lineTo(cx + radius * 0.48, cy + radius * 0.2);
    ctx.quadraticCurveTo(cx + radius * 0.2, cy + radius * 0.72, cx, cy + radius * 0.9);
    ctx.quadraticCurveTo(cx - radius * 0.2, cy + radius * 0.72, cx - radius * 0.48, cy + radius * 0.2);
    ctx.lineTo(cx - radius * 0.62, cy - radius * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#d9f6f0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.6);
    ctx.lineTo(cx, cy + radius * 0.65);
    ctx.moveTo(cx - radius * 0.35, cy - radius * 0.1);
    ctx.lineTo(cx + radius * 0.35, cy - radius * 0.1);
    ctx.stroke();
  } else if (type === 'power') {
    // Flame
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.95);
    ctx.bezierCurveTo(cx + radius * 0.28, cy - radius * 0.44, cx + radius * 0.6, cy - radius * 0.2, cx + radius * 0.42, cy + radius * 0.32);
    ctx.bezierCurveTo(cx + radius * 0.32, cy + radius * 0.72, cx - radius * 0.32, cy + radius * 0.72, cx - radius * 0.42, cy + radius * 0.32);
    ctx.bezierCurveTo(cx - radius * 0.6, cy - radius * 0.16, cx - radius * 0.2, cy - radius * 0.52, cx, cy - radius * 0.95);
    ctx.fill();
    ctx.fillStyle = '#ffe8b0';
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.42);
    ctx.bezierCurveTo(cx + radius * 0.2, cy - radius * 0.1, cx + radius * 0.23, cy + radius * 0.28, cx, cy + radius * 0.5);
    ctx.bezierCurveTo(cx - radius * 0.23, cy + radius * 0.28, cx - radius * 0.2, cy - radius * 0.1, cx, cy - radius * 0.42);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 232, 176, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.05, 0.3, 2.4);
    ctx.stroke();
  } else {
    // Status: broken seal
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.45, cy - radius * 0.45);
    ctx.lineTo(cx + radius * 0.45, cy + radius * 0.45);
    ctx.moveTo(cx + radius * 0.45, cy - radius * 0.45);
    ctx.lineTo(cx - radius * 0.45, cy + radius * 0.45);
    ctx.stroke();
    ctx.fillStyle = 'rgba(240, 138, 106, 0.25)';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  noGlow(ctx);
}

export function cardImageDataUrl(card) {
  const key = `${card.id}|${card.upgraded ? 1 : 0}`;
  if (!cardDataUrlCache.has(key)) {
    cardDataUrlCache.set(key, makeCardCanvas(card).toDataURL('image/png'));
  }
  return cardDataUrlCache.get(key);
}

export function cardImageDataUrlById(id, upgraded = false) {
  return cardImageDataUrl({ id, upgraded });
}

export function makeCardBackCanvas() {
  return makeCanvas(512, 720, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#23160f');
    bg.addColorStop(0.5, '#100c0b');
    bg.addColorStop(1, '#060608');
    ctx.fillStyle = bg;
    roundRect(ctx, 4, 4, w - 8, h - 8, 32);
    ctx.fill();

    glow(ctx, '#e3ad5b', 22);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#d9a453';
    roundRect(ctx, 20, 20, w - 40, h - 40, 26);
    ctx.stroke();
    noGlow(ctx);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(245, 214, 155, 0.3)';
    roundRect(ctx, 36, 36, w - 72, h - 72, 18);
    ctx.stroke();

    // Diagonal binding pattern
    ctx.save();
    roundRect(ctx, 40, 40, w - 80, h - 80, 16);
    ctx.clip();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#f0c67d';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 34) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + h, h);
      ctx.stroke();
    }
    ctx.restore();

    // Central sigil
    glow(ctx, '#f1bd63', 28);
    ctx.strokeStyle = '#e9b455';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 126, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 90, 0, Math.PI * 2);
    ctx.stroke();
    noGlow(ctx);
    ctx.fillStyle = '#edbd63';
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - 105);
    ctx.bezierCurveTo(w / 2 + 55, h / 2 - 30, w / 2 + 62, h / 2 + 34, w / 2, h / 2 + 94);
    ctx.bezierCurveTo(w / 2 - 62, h / 2 + 34, w / 2 - 55, h / 2 - 30, w / 2, h / 2 - 105);
    ctx.fill();
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - 45);
    ctx.bezierCurveTo(w / 2 + 24, h / 2 - 5, w / 2 + 24, h / 2 + 28, w / 2, h / 2 + 56);
    ctx.bezierCurveTo(w / 2 - 24, h / 2 + 28, w / 2 - 24, h / 2 - 5, w / 2, h / 2 - 45);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(243, 208, 146, 0.85)';
    ctx.font = '600 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText('CINDER CODEX', w / 2, h - 82);
    ctx.font = '500 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PLAYCANVAS', w / 2, h - 52);
  });
}

export function makeEnemyCanvas(enemyId) {
  if (enemyCanvasCache.has(enemyId)) return enemyCanvasCache.get(enemyId);
  const palettes = {
    cinder_mote: { glow: '#ff9b4f', body: '#8a341e', dark: '#180b08' },
    margin_sentry: { glow: '#7fb7c8', body: '#244a58', dark: '#071014' },
    gilt_hunter: { glow: '#e7b451', body: '#59421a', dark: '#140e06' },
    blight_leech: { glow: '#7bd46e', body: '#23532c', dark: '#061006' },
    page_wraith: { glow: '#a995e8', body: '#352858', dark: '#0b0714' },
    ash_warden: { glow: '#ff7b45', body: '#5a2018', dark: '#120605' },
    quire_golem: { glow: '#b6d4ea', body: '#34566d', dark: '#070d12' },
    the_archivist: { glow: '#f4c66f', body: '#51351d', dark: '#120a06' }
  };
  const palette = palettes[enemyId] || palettes.cinder_mote;
  const art = enemyId;
  const rand = seeded(hashString(enemyId));

  const canvas = makeCanvas(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#050508';
    ctx.fillRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, w * 0.7);
    bg.addColorStop(0, palette.dark);
    bg.addColorStop(0.55, '#090b12');
    bg.addColorStop(1, '#020204');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Halo runes
    glow(ctx, palette.glow, 32);
    ctx.strokeStyle = palette.glow;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    for (let r = 170; r <= 235; r += 34) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    noGlow(ctx);

    ctx.save();
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 26;

    if (art === 'cinder_mote') {
      drawFlame(ctx, w / 2, h / 2 + 20, 120, palette.body, palette.glow);
      for (let i = 0; i < 7; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = 145 + rand() * 70;
        ctx.fillStyle = palette.glow;
        ctx.globalAlpha = 0.35 + rand() * 0.5;
        ctx.beginPath();
        ctx.arc(w / 2 + Math.cos(angle) * dist, h / 2 + Math.sin(angle) * dist, 3 + rand() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (art === 'margin_sentry') {
      // Shield body
      ctx.fillStyle = palette.body;
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(256, 80);
      ctx.lineTo(394, 140);
      ctx.lineTo(370, 330);
      ctx.quadraticCurveTo(325, 416, 256, 448);
      ctx.quadraticCurveTo(187, 416, 142, 330);
      ctx.lineTo(118, 140);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Eye
      ctx.fillStyle = palette.glow;
      ctx.beginPath();
      ctx.ellipse(256, 238, 80, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#091217';
      ctx.beginPath();
      ctx.ellipse(256, 238, 30, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d9f7ff';
      ctx.beginPath();
      ctx.arc(270, 222, 10, 0, Math.PI * 2);
      ctx.fill();
      // Rivets
      ctx.strokeStyle = 'rgba(210, 247, 255, 0.6)';
      ctx.lineWidth = 4;
      for (const [x, y] of [[160, 160], [352, 160], [160, 330], [352, 330]]) {
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (art === 'gilt_hunter') {
      // Crossed spears
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(106, 424);
      ctx.lineTo(406, 118);
      ctx.moveTo(406, 424);
      ctx.lineTo(106, 118);
      ctx.stroke();
      // Mask
      ctx.fillStyle = palette.body;
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(256, 98);
      ctx.lineTo(370, 214);
      ctx.lineTo(326, 386);
      ctx.lineTo(256, 428);
      ctx.lineTo(186, 386);
      ctx.lineTo(142, 214);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Eye slits
      ctx.strokeStyle = '#fff2c6';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(186, 252);
      ctx.lineTo(234, 242);
      ctx.moveTo(278, 242);
      ctx.lineTo(326, 252);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 236, 180, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(256, 300, 40, 0.2, 2.9);
      ctx.stroke();
    } else if (art === 'blight_leech') {
      // Tendrils
      ctx.strokeStyle = palette.body;
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(256 + Math.cos(a) * 70, 270 + Math.sin(a) * 70);
        ctx.quadraticCurveTo(
          w / 2 + Math.cos(a + 0.4) * 170,
          h / 2 + Math.sin(a + 0.4) * 160,
          w / 2 + Math.cos(a + 0.2) * 226,
          h / 2 + Math.sin(a + 0.2) * 210
        );
        ctx.stroke();
      }
      ctx.lineCap = 'butt';
      // Maw
      ctx.fillStyle = palette.body;
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(256, 276, 122, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#040805';
      ctx.beginPath();
      ctx.arc(256, 276, 74, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.glow;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(256 + Math.cos(a) * 72, 276 + Math.sin(a) * 72);
        ctx.lineTo(256 + Math.cos(a + 0.12) * 110, 276 + Math.sin(a + 0.12) * 110);
        ctx.lineTo(256 + Math.cos(a + 0.24) * 72, 276 + Math.sin(a + 0.24) * 72);
        ctx.closePath();
        ctx.fill();
      }
    } else if (art === 'page_wraith') {
      // Hooded silhouette
      ctx.fillStyle = palette.body;
      ctx.beginPath();
      ctx.moveTo(256, 76);
      ctx.bezierCurveTo(376, 112, 424, 256, 388, 400);
      ctx.lineTo(324, 352);
      ctx.lineTo(318, 444);
      ctx.lineTo(256, 398);
      ctx.lineTo(194, 444);
      ctx.lineTo(188, 352);
      ctx.lineTo(124, 400);
      ctx.bezierCurveTo(88, 256, 136, 112, 256, 76);
      ctx.fill();
      ctx.fillStyle = '#090510';
      ctx.beginPath();
      ctx.ellipse(256, 250, 96, 118, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#d8c7ff';
      ctx.beginPath();
      ctx.ellipse(218, 240, 19, 11, -0.2, 0, Math.PI * 2);
      ctx.ellipse(294, 240, 19, 11, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Page shards
      ctx.fillStyle = palette.glow;
      ctx.globalAlpha = 0.65;
      for (let i = 0; i < 8; i++) {
        const px = 90 + rand() * 330;
        const py = 80 + rand() * 360;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate((rand() - 0.5) * 1.4);
        ctx.fillRect(-11, -15, 22, 30);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    } else if (art === 'ash_warden') {
      // Axe
      ctx.strokeStyle = '#9b6b4b';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(400, 92);
      ctx.lineTo(182, 420);
      ctx.stroke();
      ctx.fillStyle = palette.glow;
      ctx.beginPath();
      ctx.moveTo(350, 78);
      ctx.quadraticCurveTo(460, 90, 448, 208);
      ctx.quadraticCurveTo(398, 152, 336, 152);
      ctx.closePath();
      ctx.fill();
      // Helmet
      ctx.fillStyle = palette.body;
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(256, 128);
      ctx.quadraticCurveTo(356, 168, 340, 300);
      ctx.lineTo(300, 374);
      ctx.lineTo(256, 402);
      ctx.lineTo(212, 374);
      ctx.lineTo(172, 300);
      ctx.quadraticCurveTo(156, 168, 256, 128);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Horns
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 15;
      ctx.beginPath();
      ctx.moveTo(190, 158);
      ctx.quadraticCurveTo(92, 128, 96, 42);
      ctx.moveTo(322, 158);
      ctx.quadraticCurveTo(420, 128, 416, 42);
      ctx.stroke();
      // Visor
      ctx.fillStyle = '#120504';
      ctx.fillRect(188, 232, 136, 38);
      ctx.fillStyle = '#ffd08b';
      ctx.fillRect(216, 240, 26, 20);
      ctx.fillRect(270, 240, 26, 20);
    } else if (art === 'quire_golem') {
      // Stone stack
      const blocks = [
        [166, 330, 180, 112],
        [120, 258, 272, 96],
        [206, 174, 104, 108],
        [170, 92, 172, 96]
      ];
      for (const [x, y, bw, bh] of blocks) {
        const grad = ctx.createLinearGradient(x, y, x + bw, y + bh);
        grad.addColorStop(0, '#4e6b7d');
        grad.addColorStop(1, palette.body);
        ctx.fillStyle = grad;
        ctx.strokeStyle = palette.glow;
        ctx.lineWidth = 6;
        ctx.beginPath();
        roundRect(ctx, x, y, bw, bh, 12);
        ctx.fill();
        ctx.stroke();
      }
      // Glowing seams
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(130, 300);
      ctx.lineTo(256, 328);
      ctx.lineTo(380, 296);
      ctx.moveTo(256, 190);
      ctx.lineTo(256, 360);
      ctx.stroke();
      // Eyes
      ctx.fillStyle = '#d8f3ff';
      ctx.beginPath();
      ctx.arc(222, 220, 12, 0, Math.PI * 2);
      ctx.arc(290, 220, 12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // The Archivist
      ctx.fillStyle = palette.body;
      ctx.beginPath();
      ctx.moveTo(256, 74);
      ctx.bezierCurveTo(360, 92, 414, 208, 398, 360);
      ctx.lineTo(114, 360);
      ctx.bezierCurveTo(96, 208, 152, 92, 256, 74);
      ctx.fill();
      // Hood
      ctx.fillStyle = 'rgba(9, 5, 3, 0.82)';
      ctx.beginPath();
      ctx.ellipse(256, 238, 92, 124, 0, 0, Math.PI * 2);
      ctx.fill();
      // Eyes
      ctx.fillStyle = '#ffe1a2';
      ctx.beginPath();
      ctx.ellipse(222, 232, 18, 9, -0.2, 0, Math.PI * 2);
      ctx.ellipse(290, 232, 18, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Open book
      ctx.fillStyle = '#d9c6a3';
      ctx.strokeStyle = palette.glow;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(160, 330);
      ctx.quadraticCurveTo(206, 310, 256, 334);
      ctx.quadraticCurveTo(306, 310, 352, 330);
      ctx.lineTo(338, 400);
      ctx.quadraticCurveTo(300, 386, 256, 410);
      ctx.quadraticCurveTo(212, 386, 174, 400);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(70, 45, 22, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(256, 334);
      ctx.lineTo(256, 408);
      ctx.stroke();
      // Crown of paper shards
      ctx.fillStyle = palette.glow;
      for (let i = 0; i < 5; i++) {
        const a = -1.2 + i * 0.6;
        ctx.save();
        ctx.translate(256 + Math.sin(a) * 90, 122 - Math.cos(a) * 54);
        ctx.rotate(a * 0.7);
        ctx.fillRect(-9, -26, 18, 52);
        ctx.restore();
      }
    }
    ctx.restore();

    // Ink vignette
    const vignette = ctx.createRadialGradient(w / 2, h / 2, 120, w / 2, h / 2, 340);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  });
  enemyCanvasCache.set(enemyId, canvas);
  return canvas;
}

function drawFlame(ctx, cx, cy, radius, body, glowColor) {
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.bezierCurveTo(cx + radius * 0.5, cy - radius * 0.3, cx + radius * 0.66, cy + radius * 0.34, cx, cy + radius);
  ctx.bezierCurveTo(cx - radius * 0.66, cy + radius * 0.34, cx - radius * 0.5, cy - radius * 0.3, cx, cy - radius);
  ctx.fill();
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.2);
  ctx.bezierCurveTo(cx + radius * 0.36, cy + radius * 0.2, cx + radius * 0.25, cy + radius * 0.7, cx, cy + radius * 0.8);
  ctx.bezierCurveTo(cx - radius * 0.25, cy + radius * 0.7, cx - radius * 0.36, cy + radius * 0.2, cx, cy - radius * 0.2);
  ctx.fill();
  ctx.fillStyle = '#fff2c2';
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.45, radius * 0.13, radius * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();
}

let tableCanvasCache = null;
export function makeTableCanvas() {
  if (tableCanvasCache) return tableCanvasCache;
  tableCanvasCache = makeCanvas(1024, 1024, (ctx, w, h) => {
    const base = ctx.createRadialGradient(w / 2, h / 2, 30, w / 2, h / 2, 720);
    base.addColorStop(0, '#2e2119');
    base.addColorStop(0.4, '#171217');
    base.addColorStop(0.75, '#09090d');
    base.addColorStop(1, '#030305');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    // Faint grain
    const rand = seeded(77);
    ctx.globalAlpha = 0.11;
    for (let i = 0; i < 260; i++) {
      const y = rand() * h;
      ctx.strokeStyle = rand() > 0.5 ? '#b38b5a' : '#5a4a6d';
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.3, y + rand() * 8, w * 0.7, y - rand() * 8, w, y + rand() * 5);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Arcane circles
    ctx.translate(w / 2, h / 2);
    for (const radius of [170, 250, 335]) {
      ctx.strokeStyle = radius === 250 ? 'rgba(233, 166, 82, 0.32)' : 'rgba(214, 146, 72, 0.2)';
      ctx.lineWidth = radius === 250 ? 5 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Rune ticks
    ctx.strokeStyle = 'rgba(240, 184, 95, 0.35)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const inner = i % 4 === 0 ? 220 : 238;
      const outer = 250;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }
    // Center emblem
    ctx.strokeStyle = 'rgba(245, 190, 100, 0.3)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = i % 2 === 0 ? 130 : 62;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210, 235, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 410, 0, Math.PI * 2);
    ctx.stroke();
  });
  return tableCanvasCache;
}

let backdropCanvasCache = null;
export function makeBackdropCanvas() {
  if (backdropCanvasCache) return backdropCanvasCache;
  backdropCanvasCache = makeCanvas(1024, 640, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#05060e');
    bg.addColorStop(0.5, '#0c0b17');
    bg.addColorStop(1, '#030306');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const nebula = ctx.createRadialGradient(w * 0.68, h * 0.35, 10, w * 0.68, h * 0.35, 380);
    nebula.addColorStop(0, 'rgba(211, 129, 59, 0.25)');
    nebula.addColorStop(0.45, 'rgba(92, 62, 138, 0.15)');
    nebula.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = nebula;
    ctx.fillRect(0, 0, w, h);

    const rand = seeded(9165);
    for (let i = 0; i < 220; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = rand() * 1.8 + 0.4;
      ctx.fillStyle = `rgba(255, ${210 + Math.floor(rand() * 40)}, ${150 + Math.floor(rand() * 80)}, ${0.1 + rand() * 0.55})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(231, 172, 86, 0.12)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.68, h * 0.35, 230, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w * 0.68, h * 0.35, 180, 0, Math.PI * 2);
    ctx.stroke();
  });
  return backdropCanvasCache;
}

export function enemyNameFromId(id) {
  return id.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}
