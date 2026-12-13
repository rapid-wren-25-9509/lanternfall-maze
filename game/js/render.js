// World rendering: stone-block maze with depth, zone props and floor
// patterns (floodwater, constellation inlay, rugs, petals), the keeper,
// hunters and oversized boss wardens, shrine altars, charm relics, oil
// slicks, the ghost rival, exit portal, lantern fog, particles, and the
// shared icon/panel painters the HUD and screens reuse.

import { LAYOUT, TILE, CELL, ZONES, TUNING, tileHash } from './config.js';
import { CHARM_BY_ID, hasCharm } from './charms.js';
import { gateCountdown } from './gates.js';

export const FONTS = {
  title: '700 64px Georgia, "Times New Roman", serif',
  callout: '700 50px Georgia, "Times New Roman", serif',
  heading: '700 15px "Segoe UI", system-ui, sans-serif',
  hud: '700 13px "Segoe UI", system-ui, sans-serif',
  hudSmall: '600 11px "Segoe UI", system-ui, sans-serif',
  tiny: '700 9px "Segoe UI", system-ui, sans-serif',
  log: '600 10.5px "Segoe UI", system-ui, sans-serif',
};

// Cell units -> world pixels (cell centres sit on odd tiles).
export function cellToWorldX(cx) { return (2 * cx + 1.5) * TILE; }
export function cellToWorldY(cy) { return (2 * cy + 1.5) * TILE; }

// ---------- particles ----------
export function burst(G, x, y, count, color, speed = 2, life = 0.7, size = 2.4) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random() * 0.95);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25,
      life: life * (0.5 + Math.random() * 0.8), maxLife: life,
      color, size: size * (0.6 + Math.random() * 0.9), grav: 2.6,
    });
  }
}

export function ringFx(G, x, y, maxR, color) {
  G.rings.push({ x, y, r: 0.2, maxR, life: 0.55, maxLife: 0.55, color });
}

export function floater(G, x, y, text, color = '#ffe9a8') {
  G.floaters.push({ x, y, text, color, life: 1.25 });
}

function spawnAmbient(G, dt) {
  const zone = ZONES[G.def.zone];
  const view = LAYOUT.maze;
  const left = (G.cam.x / TILE - 1.5) / 2;
  const top = (G.cam.y / TILE - 1.5) / 2;
  const wCells = view.w / CELL + 2;
  const hCells = view.h / CELL + 2;
  // R4 ambient life, bigger: ember rain falling through the warm halls,
  // rain streaks over the flooded crypt, crystal motes, star drift.
  const rate = zone.particle === 'ember' ? 44 : zone.particle === 'ripple' ? 40 : 26;
  if (Math.random() < rate * dt && G.particles.length < 640) {
    const x = left + Math.random() * wCells;
    const y = top + Math.random() * hCells;
    let kind = zone.particle;
    if (kind === 'ripple' && Math.random() < 0.55) kind = 'rain';
    const colors = {
      ember: '#ffb347', petal: '#ffb3d9', ripple: '#5ff2d8', rain: '#aee6ff',
      sparkle: '#aee6ff', starmote: '#ffe9a8', mote: '#e6ccff',
    };
    const emberFall = kind === 'ember' && Math.random() < 0.6;
    G.particles.push({
      x, y: kind === 'rain' || emberFall ? top - 0.4 : y, kind,
      vx: kind === 'rain' ? -0.9 : kind === 'ember' ? (Math.random() - 0.5) * 0.3
        : kind === 'ripple' ? 0 : (Math.random() - 0.5) * 0.4,
      vy: kind === 'rain' ? 5.2 + Math.random() * 1.6
        : emberFall ? 0.85 + Math.random() * 0.7
        : kind === 'ember' ? -0.6 - Math.random() * 0.55
        : kind === 'petal' ? 0.26 + Math.random() * 0.3
        : kind === 'ripple' ? 0 : (Math.random() - 0.5) * 0.36,
      life: kind === 'ripple' ? 1.8 : kind === 'rain' ? 1.6 : 2.6 + Math.random() * 2.4,
      maxLife: 4,
      color: colors[kind] || '#e6ccff',
      size: kind === 'petal' ? 4.6 : kind === 'ember' ? 3.7
        : kind === 'starmote' || kind === 'sparkle' ? 3.4 : 3,
      grav: kind === 'ember' && !emberFall ? -0.35 : 0,
      ambient: true, twinkle: Math.random() * Math.PI * 2,
    });
  }
}

export function updateParticles(G, dt) {
  spawnAmbient(G, dt);
  for (const p of G.particles) {
    p.life -= dt;
    p.vy += (p.grav || 0) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.ambient) p.x += Math.sin(G.time * 1.7 + (p.twinkle || 0)) * dt * 0.22;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
  for (const r of G.rings) {
    r.life -= dt;
    r.r += (r.maxR - r.r) * Math.min(1, dt * 9);
  }
  G.rings = G.rings.filter((r) => r.life > 0);
  for (const f of G.floaters) { f.life -= dt; f.y -= dt * 0.55; }
  G.floaters = G.floaters.filter((f) => f.life > 0);
}

// ---------- shared panel / label painters ----------
export function drawPanel(ctx, x, y, w, h, accent = '#c9a45c') {
  ctx.save();
  ctx.fillStyle = '#0d1020';
  ctx.strokeStyle = 'rgba(201,164,92,0.55)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 3.5, y + 3.5, w - 7, h - 7, 6);
  ctx.stroke();
  // corner rivets
  ctx.fillStyle = accent;
  for (const [rx, ry] of [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function panelHeader(ctx, x, y, w, text, accent = '#e8c87a') {
  ctx.save();
  ctx.font = FONTS.hud;
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  const tw = ctx.measureText(text).width;
  ctx.strokeStyle = 'rgba(201,164,92,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + tw + 8, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  ctx.restore();
}

export function drawPill(ctx, cx, cy, text, { bg = 'rgba(10,12,24,0.82)', fg = '#f2e7c9', font = FONTS.tiny } = {}) {
  ctx.save();
  ctx.font = font;
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = bg;
  ctx.strokeStyle = 'rgba(201,164,92,0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx - w / 2, cy - 8, w, 16, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 0.5);
  ctx.restore();
  return w;
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// ---------- icons (centred at x,y; size = half-extent) ----------
export function drawKeyIcon(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = size * 0.30;
  ctx.beginPath(); ctx.arc(-size * 0.45, 0, size * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.05, 0); ctx.lineTo(size * 0.95, 0);
  ctx.stroke();
  ctx.fillRect(size * 0.55, 0, size * 0.24, size * 0.5);
  ctx.fillRect(size * 0.86, 0, size * 0.22, size * 0.68);
  ctx.restore();
}

export function drawGemIcon(ctx, x, y, size, color = '#6ee7ff') {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.78, -size * 0.25);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.78, -size * 0.25);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.78, -size * 0.25);
  ctx.lineTo(-size * 0.78, -size * 0.25);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,20,40,0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size * 0.78, -size * 0.25);
  ctx.lineTo(0, size); ctx.lineTo(-size * 0.78, -size * 0.25);
  ctx.closePath(); ctx.stroke();
  ctx.restore();
}

export function drawHeartIcon(ctx, x, y, size, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.85);
  ctx.bezierCurveTo(-size * 1.25, -size * 0.1, -size * 0.72, -size * 1.05, 0, -size * 0.42);
  ctx.bezierCurveTo(size * 0.72, -size * 1.05, size * 1.25, -size * 0.1, 0, size * 0.85);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5a6e' : 'rgba(120,90,110,0.35)';
  ctx.fill();
  if (filled) {
    ctx.beginPath();
    ctx.ellipse(-size * 0.38, -size * 0.42, size * 0.26, size * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fill();
  }
  ctx.restore();
}

export function drawOilIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#7a4a22';
  roundRect(ctx, -size * 0.55, -size * 0.25, size * 1.1, size * 1.25, size * 0.3);
  ctx.fill();
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, -size * 0.42, size * 0.08, size * 0.84, size * 0.8, size * 0.22);
  ctx.fill();
  ctx.fillStyle = '#5d3a1a';
  ctx.fillRect(-size * 0.22, -size * 0.72, size * 0.44, size * 0.5);
  ctx.fillStyle = '#e8c87a';
  ctx.fillRect(-size * 0.3, -size * 0.95, size * 0.6, size * 0.26);
  ctx.restore();
}

export function drawHammerIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.7);
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(-size * 0.14, -size * 0.1, size * 0.28, size * 1.15);
  ctx.fillStyle = '#9fb4cc';
  roundRect(ctx, -size * 0.85, -size * 0.95, size * 1.7, size * 0.85, size * 0.18);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(-size * 0.85, -size * 0.95, size * 1.7, size * 0.26);
  ctx.restore();
}

export function drawCompassIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fillStyle = '#1c2440'; ctx.fill();
  ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = size * 0.16; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.78); ctx.lineTo(size * 0.26, 0); ctx.lineTo(0, size * 0.78);
  ctx.lineTo(-size * 0.26, 0); ctx.closePath();
  ctx.fillStyle = '#ff5a6e'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, size * 0.78); ctx.lineTo(size * 0.26, 0); ctx.lineTo(-size * 0.26, 0);
  ctx.closePath();
  ctx.fillStyle = '#dfe6f2'; ctx.fill();
  ctx.restore();
}

export function drawCrumbIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#7fe8ff';
  for (const [dx, dy, r] of [[-0.55, 0.35, 0.34], [0.05, -0.05, 0.42], [0.6, -0.5, 0.3]]) {
    ctx.beginPath(); ctx.arc(dx * size, dy * size, r * size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.arc(-0.05 * size, -0.18 * size, 0.14 * size, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawLanternIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.7);
  glow.addColorStop(0, 'rgba(255,190,90,0.55)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, size * 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = size * 0.16;
  ctx.strokeRect(-size * 0.55, -size * 0.75, size * 1.1, size * 1.55);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(-size * 0.38, -size * 0.5, size * 0.76, size * 1.05);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(0, size * 0.05, size * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(-size * 0.68, -size * 0.95, size * 1.36, size * 0.24);
  ctx.fillRect(-size * 0.68, size * 0.8, size * 1.36, size * 0.24);
  ctx.restore();
}

export function drawHourglassIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#e8c87a';
  ctx.lineWidth = size * 0.18;
  ctx.beginPath();
  ctx.moveTo(-size * 0.6, -size * 0.9); ctx.lineTo(size * 0.6, -size * 0.9);
  ctx.lineTo(-size * 0.6, size * 0.9); ctx.lineTo(size * 0.6, size * 0.9);
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(-size * 0.34, size * 0.82); ctx.lineTo(size * 0.34, size * 0.82);
  ctx.lineTo(0, size * 0.18); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawBootIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5d8a3c';
  ctx.beginPath();
  ctx.moveTo(-size * 0.35, -size * 0.95);
  ctx.lineTo(size * 0.3, -size * 0.95);
  ctx.lineTo(size * 0.3, size * 0.25);
  ctx.quadraticCurveTo(size * 1.0, size * 0.45, size * 0.95, size * 0.8);
  ctx.lineTo(-size * 0.35, size * 0.8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a8e88a';
  ctx.fillRect(-size * 0.35, -size * 0.95, size * 0.65, size * 0.3);
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(-size * 0.4, size * 0.8, size * 1.4, size * 0.22);
  ctx.strokeStyle = 'rgba(168,232,138,0.9)';
  ctx.lineWidth = size * 0.14;
  ctx.beginPath();
  ctx.moveTo(-size * 0.95, size * 0.55);
  ctx.quadraticCurveTo(-size * 0.5, size * 0.1, -size * 0.85, -size * 0.35);
  ctx.stroke();
  ctx.restore();
}

export function drawSmokeIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const puffs = [[-0.45, 0.3, 0.55], [0.1, -0.15, 0.7], [0.55, 0.35, 0.5], [0, 0.55, 0.6]];
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath(); ctx.arc(dx * size, dy * size, r * size, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(201,214,234,0.82)'; ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.arc(-size * 0.12, -size * 0.32, size * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawBellIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(127,232,255,0.85)';
  ctx.lineWidth = size * 0.13;
  for (const r of [0.95, 1.25]) {
    ctx.beginPath(); ctx.arc(0, -size * 0.1, r * size, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-size * 0.62, size * 0.55);
  ctx.quadraticCurveTo(-size * 0.62, -size * 0.55, 0, -size * 0.65);
  ctx.quadraticCurveTo(size * 0.62, -size * 0.55, size * 0.62, size * 0.55);
  ctx.closePath();
  ctx.fillStyle = '#e8c87a'; ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.fillRect(-size * 0.62, size * 0.38, size * 1.24, size * 0.2);
  ctx.beginPath(); ctx.arc(0, size * 0.78, size * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6a34'; ctx.fill();
  ctx.restore();
}

export function drawSlickIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(0, size * 0.35, size * 0.95, size * 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2c2438'; ctx.fill();
  const sheens = ['rgba(255,179,217,0.75)', 'rgba(127,232,255,0.75)', 'rgba(255,215,106,0.8)'];
  sheens.forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = size * 0.13;
    ctx.beginPath();
    ctx.ellipse(0, size * 0.35, size * (0.72 - i * 0.2), size * (0.36 - i * 0.1), -0.25, Math.PI * 0.15, Math.PI * 0.95);
    ctx.stroke();
  });
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.95);
  ctx.quadraticCurveTo(size * 0.5, -size * 0.25, size * 0.34, size * 0.08);
  ctx.quadraticCurveTo(0, size * 0.34, -size * 0.34, size * 0.08);
  ctx.quadraticCurveTo(-size * 0.5, -size * 0.25, 0, -size * 0.95);
  ctx.fill();
  ctx.restore();
}

export function drawToolIcon(ctx, kind, x, y, size) {
  if (kind === 'compass') drawCompassIcon(ctx, x, y, size);
  else if (kind === 'crumbs') drawCrumbIcon(ctx, x, y, size);
  else if (kind === 'breaker') drawHammerIcon(ctx, x, y, size);
  else if (kind === 'flash') drawLanternIcon(ctx, x, y, size);
  else if (kind === 'leap') drawBootIcon(ctx, x, y, size);
  else if (kind === 'smoke') drawSmokeIcon(ctx, x, y, size);
  else if (kind === 'echo') drawBellIcon(ctx, x, y, size);
  else if (kind === 'slick') drawSlickIcon(ctx, x, y, size);
}

// A charm relic: a ringed disc with the charm's glyph, dim when unearned.
export function drawCharmIcon(ctx, charm, x, y, size, lit = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = lit ? 1 : 0.3;
  if (lit) {
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 1.8);
    glow.addColorStop(0, 'rgba(255,233,168,0.4)');
    glow.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, size * 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fillStyle = '#1c2440'; ctx.fill();
  ctx.strokeStyle = charm.color; ctx.lineWidth = Math.max(1.4, size * 0.16); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, size * 0.78, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.font = `700 ${Math.round(size * 1.05)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = charm.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(charm.glyph, 0, size * 0.06);
  ctx.restore();
}

export function drawMedalIcon(ctx, medal, x, y, size, lit = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = lit ? 1 : 0.28;
  ctx.fillStyle = lit ? '#8e2f26' : '#3a3f52';
  ctx.beginPath();
  ctx.moveTo(-size * 0.55, -size * 0.4); ctx.lineTo(-size * 0.1, -size * 0.15);
  ctx.lineTo(-size * 0.28, -size * 1.15); ctx.lineTo(-size * 0.8, -size * 1.05);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size * 0.55, -size * 0.4); ctx.lineTo(size * 0.1, -size * 0.15);
  ctx.lineTo(size * 0.28, -size * 1.15); ctx.lineTo(size * 0.8, -size * 1.05);
  ctx.closePath(); ctx.fill();
  const grad = ctx.createRadialGradient(-size * 0.3, -size * 0.3, 1, 0, 0, size);
  grad.addColorStop(0, lit ? '#fff3c4' : '#6a748c');
  grad.addColorStop(1, lit ? medal.color : '#3d4457');
  ctx.beginPath(); ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(84,58,8,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.font = `700 ${Math.round(size * 0.95)}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = lit ? '#4a3208' : '#aab4cc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(medal.glyph, 0, size * 0.05);
  ctx.restore();
}

// ---------- characters ----------
function shadow(ctx, x, y, rx) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawKeeper(ctx, x, y, s, opts = {}) {
  const { facing = 'E', bob = 0, time = 0, blink = false, lanternSwing = 0,
    ghost = false, smoke = false, leapK = 0 } = opts;
  const flip = facing === 'W' ? -1 : 1;
  shadow(ctx, x, y + 19 * s, 15 * s * (1 - leapK * 0.35));
  ctx.save();
  ctx.translate(x, y + bob - Math.sin(leapK * Math.PI) * 26 * s);
  ctx.scale(flip * s, s);
  if (blink) ctx.globalAlpha = 0.45;
  if (ghost) ctx.globalAlpha = 0.55;
  if (smoke) ctx.globalAlpha = 0.78;
  const cloakTop = ghost ? '#3fb3d8' : '#2e6f8e';
  const cloakBot = ghost ? '#1a5c7a' : '#173d57';
  // flowing cape behind the cloak, billowing as the keeper runs
  const sway = Math.sin(time * 5) * 1.6;
  ctx.beginPath();
  ctx.moveTo(-6, -9);
  ctx.quadraticCurveTo(-20 - sway * 2.2, 2, -17 - sway * 2.6, 17 + Math.sin(time * 6.5) * 2);
  ctx.quadraticCurveTo(-10, 13, -8, 19);
  ctx.quadraticCurveTo(-4, 4, -3, -6);
  ctx.closePath();
  ctx.fillStyle = ghost ? 'rgba(63,179,216,0.75)' : '#8e2f26';
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,16,28,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // cloak
  ctx.beginPath();
  ctx.moveTo(-11, 19);
  ctx.quadraticCurveTo(-13 + sway, 2, -8, -8);
  ctx.quadraticCurveTo(0, -14, 8, -8);
  ctx.quadraticCurveTo(13 - sway, 2, 11, 19);
  ctx.quadraticCurveTo(0, 22, -11, 19);
  ctx.closePath();
  const cloakGrad = ctx.createLinearGradient(0, -14, 0, 20);
  cloakGrad.addColorStop(0, cloakTop);
  cloakGrad.addColorStop(1, cloakBot);
  ctx.fillStyle = cloakGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,16,28,0.7)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // gold trim + belt
  ctx.strokeStyle = '#e8c87a';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-9.5, 15.5); ctx.quadraticCurveTo(0, 18.5, 9.5, 15.5); ctx.stroke();
  ctx.fillStyle = '#7a4a22';
  ctx.fillRect(-8, 6, 16, 3.4);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(-2, 6.4, 4, 2.6);
  // scarf tail
  ctx.fillStyle = '#e05a4e';
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.quadraticCurveTo(-16 - sway * 2, -2 + Math.sin(time * 6) * 2, -14 - sway * 2, 5);
  ctx.quadraticCurveTo(-9, 3, -5, 0);
  ctx.closePath(); ctx.fill();
  // hood + face
  ctx.beginPath(); ctx.arc(0, -12, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = '#245a76'; ctx.fill();
  ctx.strokeStyle = 'rgba(6,16,28,0.7)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(1.5, -11, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = '#10131f'; ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(3.6, -11.5, 1.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-0.6, -11.5, 1.15, 0, Math.PI * 2); ctx.fill();
  // hood point + trim
  ctx.beginPath();
  ctx.moveTo(-7, -18); ctx.quadraticCurveTo(2, -27, 9, -19);
  ctx.quadraticCurveTo(1, -21.5, -7, -18);
  ctx.closePath();
  ctx.fillStyle = '#2e6f8e'; ctx.fill();
  ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(0, -12, 9.5, Math.PI * 0.95, Math.PI * 1.75); ctx.stroke();
  // arm + lantern
  const lx = 15 + Math.sin(lanternSwing) * 2.4;
  const ly = 6 + Math.cos(lanternSwing * 1.3) * 1.6;
  ctx.strokeStyle = '#245a76';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, -2); ctx.quadraticCurveTo(12, 1, lx - 1, ly - 6); ctx.stroke();
  drawLanternIcon(ctx, lx, ly, 7.5);
  ctx.restore();
}

function stunnedStars(ctx, x, y, time, s) {
  ctx.save();
  ctx.fillStyle = '#ffe9a8';
  for (let i = 0; i < 3; i++) {
    const a = time * 4 + (i * Math.PI * 2) / 3;
    const sx = x + Math.cos(a) * 13 * s;
    const sy = y + Math.sin(a) * 4.5 * s;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const r = k % 2 === 0 ? 4.4 * s : 1.9 * s;
      const ang = (k * Math.PI) / 4;
      if (k === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function drawWarden(ctx, x, y, s, opts = {}) {
  const { facing = 'W', time = 0, chasing = false, stunned = false } = opts;
  const flip = facing === 'E' ? -1 : 1;
  shadow(ctx, x, y + 20 * s, 16 * s);
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 7) * 0.9 * s);
  ctx.scale(flip * s, s);
  if (stunned) ctx.rotate(0.07);
  // spear
  ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(14, 18); ctx.lineTo(14, -26); ctx.stroke();
  ctx.fillStyle = '#c9d6ea';
  ctx.beginPath(); ctx.moveTo(14, -34); ctx.lineTo(10.5, -24); ctx.lineTo(17.5, -24); ctx.closePath(); ctx.fill();
  // crimson cape streaming behind the armour
  ctx.beginPath();
  ctx.moveTo(6, -8);
  ctx.quadraticCurveTo(19 + Math.sin(time * 7) * 2, 4, 16, 19);
  ctx.quadraticCurveTo(9, 14, 8, 19);
  ctx.quadraticCurveTo(6, 4, 4, -6);
  ctx.closePath();
  ctx.fillStyle = '#7a2430';
  ctx.fill();
  // armoured body
  const grad = ctx.createLinearGradient(0, -12, 0, 20);
  grad.addColorStop(0, '#5a6a86'); grad.addColorStop(1, '#33405a');
  ctx.beginPath();
  ctx.moveTo(-11, 19); ctx.lineTo(-12, -4); ctx.quadraticCurveTo(0, -11, 12, -4);
  ctx.lineTo(11, 19); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(8,12,24,0.75)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#e05a4e';
  ctx.fillRect(-11.5, 3, 23, 4.5);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(0, 5.2, 2.6, 0, Math.PI * 2); ctx.fill();
  // shield
  ctx.beginPath();
  ctx.moveTo(-17, -6); ctx.lineTo(-7, -6); ctx.lineTo(-7, 8);
  ctx.quadraticCurveTo(-12, 15, -17, 8); ctx.closePath();
  ctx.fillStyle = '#46587a'; ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#e8c87a';
  ctx.beginPath(); ctx.arc(-12, 1, 2.8, 0, Math.PI * 2); ctx.fill();
  // helmet + plume
  ctx.beginPath(); ctx.arc(0, -13, 9, Math.PI, 0); ctx.lineTo(9, -8); ctx.lineTo(-9, -8); ctx.closePath();
  ctx.fillStyle = '#6a7c9c'; ctx.fill();
  ctx.strokeStyle = 'rgba(8,12,24,0.75)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.fillStyle = '#141a2c';
  ctx.fillRect(-7.5, -11.5, 15, 4.6);
  ctx.fillStyle = chasing ? '#ff4040' : '#ffb347';
  ctx.beginPath(); ctx.arc(-3.4, -9.2, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3.4, -9.2, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e05a4e';
  ctx.beginPath();
  ctx.moveTo(-2, -21.5);
  ctx.quadraticCurveTo(4, -28, 11, -24 + Math.sin(time * 8) * 1.4);
  ctx.quadraticCurveTo(4, -23.5, -2, -19.5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  if (stunned) stunnedStars(ctx, x, y - 30 * s, time, s);
}

export function drawStalker(ctx, x, y, s, opts = {}) {
  const { facing = 'W', time = 0, stunned = false } = opts;
  const flip = facing === 'E' ? -1 : 1;
  shadow(ctx, x, y + 17 * s, 17 * s);
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 9) * 1.1 * s);
  ctx.scale(flip * s, s);
  if (stunned) ctx.rotate(-0.06);
  // tail
  ctx.strokeStyle = '#241a3d'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(13, 8);
  ctx.quadraticCurveTo(22, 2 + Math.sin(time * 7) * 3, 20, -8 + Math.sin(time * 7 + 1) * 3);
  ctx.stroke();
  // hunched body
  const grad = ctx.createLinearGradient(0, -14, 0, 18);
  grad.addColorStop(0, '#3d2c63'); grad.addColorStop(1, '#1d1433');
  ctx.beginPath();
  ctx.moveTo(-15, 16);
  ctx.quadraticCurveTo(-17, -2, -8, -10);
  ctx.quadraticCurveTo(4, -17, 13, -8);
  ctx.quadraticCurveTo(18, 2, 15, 16);
  ctx.quadraticCurveTo(0, 20, -15, 16);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(10,6,24,0.8)'; ctx.lineWidth = 1.4; ctx.stroke();
  // back spines
  ctx.fillStyle = '#5a4390';
  for (let i = 0; i < 4; i++) {
    const bx = -6 + i * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 2.6, -11 + Math.abs(i - 1.5) * 1.6);
    ctx.lineTo(bx + 0.5, -19 + Math.abs(i - 1.5) * 2.2);
    ctx.lineTo(bx + 3.4, -10.5 + Math.abs(i - 1.5) * 1.6);
    ctx.closePath(); ctx.fill();
  }
  // head, ears, eyes, fangs
  ctx.beginPath(); ctx.ellipse(-11, -6, 8.5, 7.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2c1f4d'; ctx.fill();
  ctx.fillStyle = '#241a3d';
  ctx.beginPath(); ctx.moveTo(-17, -11); ctx.lineTo(-19, -20); ctx.lineTo(-12.5, -13.5); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-8, -12.5); ctx.lineTo(-7, -21); ctx.lineTo(-3.5, -13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c99aff';
  ctx.beginPath(); ctx.arc(-14.5, -7, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-8.5, -7.6, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2e7c9';
  ctx.beginPath(); ctx.moveTo(-16.5, -1); ctx.lineTo(-14.8, 3.6); ctx.lineTo(-13.2, -1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-10.5, -0.6); ctx.lineTo(-9.2, 3.2); ctx.lineTo(-7.8, -0.6); ctx.closePath(); ctx.fill();
  // claws
  ctx.strokeStyle = '#d9d2f2'; ctx.lineWidth = 1.8;
  for (const cx of [-12, 9]) {
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 3.4, 16.5);
      ctx.lineTo(cx + i * 4.4, 20.5);
      ctx.stroke();
    }
  }
  ctx.restore();
  if (stunned) stunnedStars(ctx, x, y - 26 * s, time, s);
}

export function drawWraith(ctx, x, y, s, opts = {}) {
  const { time = 0, stunned = false } = opts;
  shadow(ctx, x, y + 20 * s, 12 * s);
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 2.6) * 2.6 * s);
  ctx.scale(s, s);
  if (stunned) ctx.rotate(0.09);
  ctx.globalAlpha = 0.88;
  const grad = ctx.createLinearGradient(0, -24, 0, 22);
  grad.addColorStop(0, 'rgba(190,240,255,0.95)');
  grad.addColorStop(0.55, 'rgba(110,190,240,0.75)');
  grad.addColorStop(1, 'rgba(70,120,220,0.12)');
  ctx.beginPath();
  ctx.moveTo(-12, 16);
  ctx.quadraticCurveTo(-15, -6, -8, -17);
  ctx.quadraticCurveTo(0, -25, 8, -17);
  ctx.quadraticCurveTo(15, -6, 12, 16);
  for (let i = 0; i < 4; i++) {
    const wx = 12 - i * 6;
    ctx.quadraticCurveTo(wx - 3, 22 + Math.sin(time * 5 + i * 1.7) * 3.4, wx - 6, 16);
  }
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(190,240,255,0.65)'; ctx.lineWidth = 1.3; ctx.stroke();
  // hollow eyes + mouth
  ctx.fillStyle = '#0a1a33';
  ctx.beginPath(); ctx.ellipse(-4.4, -11, 2.5, 3.6, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4.4, -11, 2.5, 3.6, -0.15, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -3.4, 2.7, 3.8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#aee6ff';
  ctx.beginPath(); ctx.arc(-4.4, -12, 1.05, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4.4, -12, 1.05, 0, Math.PI * 2); ctx.fill();
  // wispy arms
  ctx.strokeStyle = 'rgba(160,225,255,0.8)';
  ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(-19, 3 + Math.sin(time * 4) * 2.4, -17, 10); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, 0); ctx.quadraticCurveTo(19, 3 + Math.cos(time * 4) * 2.4, 17, 10); ctx.stroke();
  ctx.restore();
  if (stunned) stunnedStars(ctx, x, y - 32 * s, time, s);
}

// The zone boss: an oversized warden in zone colours — horned helm,
// sweeping cape, a great bell-staff, and eyes that flare per phase.
export function drawBoss(ctx, x, y, s, boss, opts = {}) {
  const { facing = 'W', time = 0, stunned = false, phase = 1 } = opts;
  const flip = facing === 'E' ? -1 : 1;
  shadow(ctx, x, y + 24 * s, 24 * s);
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 5.2) * 1.2 * s);
  ctx.scale(flip * s, s);
  if (stunned) ctx.rotate(0.05);
  // aura ring at its feet, hotter each phase
  ctx.save();
  ctx.globalAlpha = 0.35 + phase * 0.14;
  ctx.strokeStyle = boss.trim;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 23, 24 + Math.sin(time * 4) * 2, 7.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // great cape
  ctx.beginPath();
  ctx.moveTo(4, -14);
  ctx.quadraticCurveTo(30 + Math.sin(time * 6) * 3, 6, 25, 26);
  ctx.quadraticCurveTo(14, 19, 12, 26);
  ctx.quadraticCurveTo(8, 6, 2, -10);
  ctx.closePath();
  ctx.fillStyle = boss.cape;
  ctx.fill();
  ctx.strokeStyle = boss.trim;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // bell-staff
  ctx.strokeStyle = '#5d3a24'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-19, 24); ctx.lineTo(-19, -30); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-27, -18);
  ctx.quadraticCurveTo(-27, -34, -19, -35);
  ctx.quadraticCurveTo(-11, -34, -11, -18);
  ctx.closePath();
  ctx.fillStyle = boss.trim; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(-27, -21, 16, 3.4);
  ctx.beginPath(); ctx.arc(-19, -14.5, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2c18'; ctx.fill();
  // massive armoured body
  const grad = ctx.createLinearGradient(0, -16, 0, 26);
  grad.addColorStop(0, boss.body);
  grad.addColorStop(1, boss.cape);
  ctx.beginPath();
  ctx.moveTo(-16, 25); ctx.lineTo(-18, -6);
  ctx.quadraticCurveTo(0, -16, 18, -6);
  ctx.lineTo(16, 25); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(5,6,14,0.8)'; ctx.lineWidth = 1.8; ctx.stroke();
  // chest plate + trim bands
  ctx.fillStyle = boss.trim;
  ctx.fillRect(-17, 2, 34, 5);
  ctx.fillRect(-16.5, 13, 33, 3.4);
  ctx.beginPath(); ctx.arc(0, -4, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = boss.trim; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -4, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = boss.eye; ctx.fill();
  // pauldrons
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * 16, -9, 8, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = boss.body; ctx.fill();
    ctx.strokeStyle = boss.trim; ctx.lineWidth = 1.8; ctx.stroke();
  }
  // horned helm
  ctx.beginPath(); ctx.arc(0, -19, 12.5, Math.PI, 0); ctx.lineTo(12.5, -12); ctx.lineTo(-12.5, -12); ctx.closePath();
  ctx.fillStyle = boss.body; ctx.fill();
  ctx.strokeStyle = 'rgba(5,6,14,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = boss.trim; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 10, -26);
    ctx.quadraticCurveTo(side * 22, -34, side * 20, -20);
    ctx.stroke();
  }
  ctx.fillStyle = boss.trim;
  ctx.beginPath();
  ctx.moveTo(-3, -31); ctx.lineTo(0, -40); ctx.lineTo(3, -31);
  ctx.closePath(); ctx.fill();
  // burning eyes behind the visor slit
  ctx.fillStyle = '#0a0d1c';
  ctx.fillRect(-10.5, -17.5, 21, 6);
  ctx.fillStyle = boss.eye;
  const eyeR = 1.9 + phase * 0.35;
  ctx.beginPath(); ctx.arc(-4.8, -14.5, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(4.8, -14.5, eyeR, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (stunned) stunnedStars(ctx, x, y - 46 * s, time, s * 1.25);
}

// ---------- maze tiles ----------
function isWallTile(maze, tx, ty) {
  const tw = maze.w * 2 + 1, th = maze.h * 2 + 1;
  if (tx < 0 || ty < 0 || tx >= tw || ty >= th) return true;
  const xOdd = tx % 2 === 1, yOdd = ty % 2 === 1;
  if (xOdd && yOdd) return false;                    // cell centre
  if (!xOdd && !yOdd) return true;                   // corner post
  if (!xOdd) {                                       // vertical wall segment
    const cy = (ty - 1) / 2;
    const left = tx / 2 - 1;
    if (left < 0) return true;
    return maze.cells[cy * maze.w + left].walls.E;
  }
  const cx = (tx - 1) / 2;                           // horizontal wall segment
  const above = ty / 2 - 1;
  if (above < 0) return true;
  return maze.cells[above * maze.w + cx].walls.S;
}

function drawFloorTile(ctx, zone, tx, ty, px, py) {
  const cellTile = tx % 2 === 1 && ty % 2 === 1;
  const h = tileHash(tx, ty, 7);
  // Large soft variation: colour shifts in broad 2x2-cell patches, not a
  // per-tile checkerboard — the floor reads as ground, not graph paper.
  const patch = tileHash(Math.floor(tx / 4), Math.floor(ty / 4), 21);
  ctx.fillStyle = patch < 0.52 ? zone.floorA : zone.floorB;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = patch < 0.52 ? 'rgba(255,235,200,0.045)' : 'rgba(0,0,0,0.10)';
  ctx.fillRect(px, py, TILE, TILE);

  // Zone floor character, baked per tile so no two screens look flat:
  // floodwater channels, constellation inlay, rugs, petals, facets.
  if (zone.id === 'flooded') {
    if (cellTile && h < 0.34) {
      // one broad teal water pool with a reflective sheen and ripple arcs
      const grad = ctx.createRadialGradient(
        px + TILE / 2, py + TILE / 2, 2, px + TILE / 2, py + TILE / 2, TILE * 0.72);
      grad.addColorStop(0, '#23939a');
      grad.addColorStop(0.65, '#146a73');
      grad.addColorStop(1, 'rgba(10,69,80,0.25)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(px + TILE / 2, py + TILE / 2, TILE * 0.72, TILE * 0.5, h * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(210,255,248,0.20)';
      ctx.beginPath();
      ctx.ellipse(px + TILE * 0.4, py + TILE * 0.38, TILE * 0.3, TILE * 0.13, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(160,250,236,0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE / 2, 11, 5.4, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE / 2, 5.6, 2.8, 0, 0, Math.PI * 2); ctx.stroke();
      if (h < 0.13) {
        // lily pad with a pink bloom
        ctx.fillStyle = '#2e9e5b';
        ctx.beginPath(); ctx.arc(px + TILE * 0.7, py + TILE * 0.32, 7.6, 0.5, Math.PI * 2 - 0.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffb3d9';
        ctx.beginPath(); ctx.arc(px + TILE * 0.7, py + TILE * 0.28, 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (cellTile && h > 0.9) {
      // gold mosaic inlay on the dry stone
      ctx.strokeStyle = 'rgba(255,215,106,0.5)';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(px + 4.5, py + 4.5, TILE - 9, TILE - 9);
      ctx.fillStyle = 'rgba(255,215,106,0.65)';
      ctx.save();
      ctx.translate(px + TILE / 2, py + TILE / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
      ctx.restore();
    }
  } else if (zone.id === 'observatory') {
    if (cellTile && h < 0.38) {
      // constellation inlay: gold stars joined by hairlines
      const stars = [[0.24, 0.3], [0.52, 0.18], [0.78, 0.42], [0.58, 0.74], [0.3, 0.66]];
      const n = 3 + Math.floor(h * 6) % 3;
      ctx.strokeStyle = 'rgba(255,215,106,0.38)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const sx = px + stars[i][0] * TILE, sy = py + stars[i][1] * TILE;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      for (let i = 0; i < n; i++) {
        ctx.beginPath();
        ctx.arc(px + stars[i][0] * TILE, py + stars[i][1] * TILE, i === 1 ? 2 : 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h > 0.92) {
      // brass orrery ring set into the floor
      ctx.strokeStyle = 'rgba(201,164,92,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 8, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 4.6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath(); ctx.arc(px + TILE / 2 + 8, py + TILE / 2, 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (zone.id === 'ember') {
    if (cellTile && h < 0.24) {
      // patterned carpet runner, deep red with gold border
      ctx.fillStyle = '#6e2430';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(232,200,122,0.7)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px + 4.5, py + 4.5, TILE - 9, TILE - 9);
      ctx.fillStyle = 'rgba(255,215,106,0.55)';
      ctx.save();
      ctx.translate(px + TILE / 2, py + TILE / 2);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
  } else if (zone.id === 'verdant') {
    if (cellTile && h < 0.4) {
      // broad moss patch and fallen petals
      ctx.fillStyle = 'rgba(90,160,80,0.32)';
      ctx.beginPath(); ctx.ellipse(px + TILE / 2, py + TILE / 2, TILE * 0.66, TILE * 0.44, h * 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,179,217,0.7)';
      ctx.beginPath(); ctx.ellipse(px + 6 + h * 22, py + 7 + ((h * 61) % 10), 2.4, 1.4, h * 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(px + 14 + ((h * 37) % 7), py + 15, 2, 1.2, h * 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (zone.id === 'crystal') {
    if (cellTile && h < 0.3) {
      // faceted crystal floor shard
      ctx.fillStyle = 'rgba(127,212,255,0.20)';
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 3);
      ctx.lineTo(px + TILE - 4, py + TILE * 0.62);
      ctx.lineTo(px + TILE / 2, py + TILE - 3);
      ctx.lineTo(px + 4, py + TILE * 0.62);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(174,230,255,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (zone.id === 'void') {
    if (h < 0.4) {
      // starfield dust in the stone
      ctx.fillStyle = 'rgba(230,204,255,0.8)';
      ctx.fillRect(px + 4 + h * 26, py + 5 + ((h * 83) % 12), 1.7, 1.7);
      ctx.fillRect(px + 13 + ((h * 47) % 8), py + 14 + ((h * 29) % 6), 1.3, 1.3);
      if (h < 0.12) {
        ctx.strokeStyle = 'rgba(255,215,106,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 6, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }

  // No per-tile grout grid (R3/R4): only a whisper of a seam on cell
  // centres, so corridors read as one continuous floor at the new zoom.
  if (cellTile) {
    ctx.strokeStyle = 'rgba(0,0,0,0.07)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  if (h >= 0.5 && h < 0.6) {
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(px + 4 + h * 24, py + 5 + ((h * 97) % 20), 4, 4);
  }
  if (cellTile && h > 0.96) {
    // worn rune circle decal
    ctx.strokeStyle = 'rgba(232,200,122,0.20)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 7.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 3.4, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawWallTile(ctx, G, zone, tx, ty, px, py, torchSpots, bakeFlames = true) {
  const h = tileHash(tx, ty, 3);
  const topH = TILE * 0.58;
  // Drop shadow the wall casts onto the floor to its south.
  const shadowGrad = ctx.createLinearGradient(0, py + TILE - 4, 0, py + TILE + 7);
  shadowGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
  shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(px - 1, py + TILE - 4, TILE + 2, 11);
  // Front face: dark vertical gradient with brick courses — the wall's
  // shaded side, clearly darker than the lit top.
  const front = ctx.createLinearGradient(0, py + topH, 0, py + TILE);
  front.addColorStop(0, zone.wallFront);
  front.addColorStop(1, 'rgba(6,8,16,0.55)');
  ctx.fillStyle = zone.wallFront;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.fillStyle = front;
  ctx.fillRect(px, py + topH, TILE, TILE - topH);
  ctx.strokeStyle = 'rgba(0,0,0,0.30)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px + 2, py + topH + (TILE - topH) * 0.52);
  ctx.lineTo(px + TILE - 2, py + topH + (TILE - topH) * 0.52);
  const jointX = px + TILE * (0.3 + h * 0.4);
  ctx.moveTo(jointX, py + topH + 2);
  ctx.lineTo(jointX, py + TILE - 2);
  ctx.stroke();
  // Raised top face with a bevel: bright rim on the north/west edges,
  // a shaded lip where it meets the front, zone trim along the edge.
  ctx.fillStyle = zone.wallTop;
  ctx.fillRect(px + 1.5, py + 1.5, TILE - 3, topH);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(px + 1.5, py + 1.5, TILE - 3, 3);
  ctx.fillRect(px + 1.5, py + 1.5, 3, topH);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.fillRect(px + 1.5, py + topH - 2.5, TILE - 3, 3.4);
  ctx.fillRect(px + TILE - 4.5, py + 1.5, 3, topH);
  ctx.fillStyle = zone.wallEdge;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(px + 1.5, py + topH + 1.2, TILE - 3, 2.4);
  ctx.globalAlpha = 1;
  // A few stone flecks on the top face only — no busy speckle field.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(px + 5 + h * 16, py + 5 + ((h * 71) % 8), 3.6, 2.2);
  if (h > 0.55) ctx.fillRect(px + 14 + ((h * 43) % 8), py + 9 + ((h * 29) % 5), 2.8, 2);
  if (h > 0.86) {
    // crack
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(px + 5 + h * 10, py + 2);
    ctx.lineTo(px + 8 + h * 8, py + 9);
    ctx.lineTo(px + 5 + h * 11, py + 15);
    ctx.stroke();
  }
  // props sit on wall tiles that face a corridor to the south
  const southOpen = !isWallTile(G.maze, tx, ty + 1);
  if (!southOpen) return;
  const propRoll = tileHash(tx, ty, 11);
  const cxp = px + TILE / 2;
  if (propRoll < 0.07) {
    // torch sconce
    torchSpots.push({ x: cxp, y: py + TILE * 0.52 });
    ctx.fillStyle = '#3a2c18';
    ctx.fillRect(cxp - 2, py + TILE * 0.52, 4, 10);
    if (bakeFlames) drawFlame(ctx, cxp, py + TILE * 0.44, 8.5, G.time + h * 9);
  } else if (propRoll < 0.17) {
    drawWallProp(ctx, zone, cxp, py + TILE * 0.42, h, G.time);
  }
}

function drawWallProp(ctx, zone, x, y, h, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.75, 1.75); // props grew with the R4 zoom
  if (zone.id === 'flooded') {
    if (h < 0.5) {
      // drowned statue head with gold circlet, weeping water
      ctx.fillStyle = '#7fa8a0';
      ctx.beginPath(); ctx.ellipse(0, -2, 6.5, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -6, 6.2, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = '#12333a';
      ctx.beginPath(); ctx.ellipse(-2.4, -2.5, 1.3, 1.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(2.4, -2.5, 1.3, 1.9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(95,242,216,0.75)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(-2.4, 0); ctx.lineTo(-2.4, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.4, 0); ctx.lineTo(2.4, 6); ctx.stroke();
      ctx.fillStyle = '#1a5c60';
      ctx.fillRect(-7, 6, 14, 3.4);
    } else {
      // gold candle cluster in a wall niche
      ctx.fillStyle = '#0e3d45';
      ctx.beginPath(); ctx.arc(0, 2, 8.5, Math.PI, 0); ctx.lineTo(8.5, 8); ctx.lineTo(-8.5, 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.3; ctx.stroke();
      for (const [dx, hh] of [[-4, 7], [0, 10], [4, 6]]) {
        ctx.fillStyle = '#f2e7c9';
        ctx.fillRect(dx - 1.5, 8 - hh, 3, hh);
        drawFlame(ctx, dx, 6 - hh, 3.2, time + dx * 2.7);
      }
    }
  } else if (zone.id === 'observatory') {
    if (h < 0.45) {
      // brass telescope silhouette on its tripod
      ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(-6, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(6, 10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, 10); ctx.stroke();
      ctx.save();
      ctx.rotate(-0.62);
      ctx.fillStyle = '#8a6a34';
      roundRect(ctx, -3, -13, 6, 17, 2.5); ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(-3.6, -14.5, 7.2, 3.4);
      ctx.fillStyle = '#aee6ff';
      ctx.beginPath(); ctx.arc(0, -12.8, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (h < 0.75) {
      // pinned star chart with a constellation
      ctx.fillStyle = '#e8ddc0';
      ctx.fillRect(-8, -9, 16, 17);
      ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 1.2;
      ctx.strokeRect(-8, -9, 16, 17);
      ctx.strokeStyle = 'rgba(90,79,163,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-5, 4); ctx.lineTo(-1, -3); ctx.lineTo(3, 0); ctx.lineTo(6, -6);
      ctx.stroke();
      ctx.fillStyle = '#5a4fa3';
      for (const [dx, dy] of [[-5, 4], [-1, -3], [3, 0], [6, -6]]) {
        ctx.beginPath(); ctx.arc(dx, dy, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#c9a45c';
      ctx.beginPath(); ctx.arc(0, -9, 1.8, 0, Math.PI * 2); ctx.fill();
    } else {
      // stack of astronomy tomes
      const books = [['#5a2c4a', -7, 3, 14], ['#2c3a6e', -6, -2, 12], ['#6e4a22', -5, -7, 10]];
      for (const [color, bx, by, bw] of books) {
        ctx.fillStyle = color;
        ctx.fillRect(bx, by, bw, 5);
        ctx.fillStyle = '#ffd76a';
        ctx.fillRect(bx + 1.5, by + 1, 2, 3);
      }
    }
  } else if (zone.id === 'verdant') {
    if (h >= 0.62) {
      // hanging vines with leaves and a flower
      ctx.strokeStyle = '#3a7a44'; ctx.lineWidth = 1.8;
      for (const dx of [-6, 0, 6]) {
        ctx.beginPath();
        ctx.moveTo(dx, -10);
        ctx.quadraticCurveTo(dx + 3, -2, dx - 1, 7 + (dx === 0 ? 4 : 0));
        ctx.stroke();
        ctx.fillStyle = '#5da85c';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.ellipse(dx + (i % 2 ? 3 : -3), -6 + i * 6, 3.2, 1.8, i, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#ffb3d9';
      ctx.beginPath(); ctx.arc(0, 9, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }
    // mushrooms
    for (const [dx, s] of [[-5, 0.8], [3.5, 1.1], [8, 0.65]]) {
      ctx.fillStyle = '#e8dcc0';
      ctx.fillRect(dx - 1.4 * s, 0, 2.8 * s, 5 * s);
      ctx.beginPath(); ctx.arc(dx, 0, 5 * s, Math.PI, 0); ctx.closePath();
      ctx.fillStyle = '#d95f4e'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(dx - 1.6 * s, -2.4 * s, 1.1 * s, 0, Math.PI * 2); ctx.fill();
    }
  } else if (zone.id === 'crystal' || zone.id === 'void') {
    // crystal cluster
    const cols = zone.id === 'crystal' ? ['#7fd4ff', '#b18cff'] : ['#c99aff', '#ffd76a'];
    for (let i = 0; i < 3; i++) {
      const dx = (i - 1) * 5.5;
      const hh = 11 - Math.abs(i - 1) * 3.5 + h * 3;
      ctx.beginPath();
      ctx.moveTo(dx - 3, 4); ctx.lineTo(dx, -hh); ctx.lineTo(dx + 3, 4);
      ctx.closePath();
      ctx.fillStyle = cols[i % 2];
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(dx, -hh); ctx.lineTo(dx + 3, 4); ctx.lineTo(dx + 0.6, 4);
      ctx.closePath(); ctx.fill();
    }
  } else {
    // ember banner
    ctx.fillStyle = '#8e2f26';
    ctx.fillRect(-5.5, -8, 11, 15);
    ctx.beginPath();
    ctx.moveTo(-5.5, 7); ctx.lineTo(0, 11.5); ctx.lineTo(5.5, 7);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8c87a'; ctx.lineWidth = 1.2;
    ctx.strokeRect(-5.5, -8, 11, 15);
    drawLanternIcon(ctx, 0, -0.5, 3.6);
  }
  ctx.restore();
}

export function drawFlame(ctx, x, y, size, time) {
  const flick = 1 + Math.sin(time * 11) * 0.12 + Math.sin(time * 23 + 1.7) * 0.08;
  ctx.save();
  ctx.translate(x, y);
  const layers = [
    ['rgba(255,120,40,0.9)', 1],
    ['rgba(255,180,70,0.95)', 0.68],
    ['rgba(255,240,190,1)', 0.4],
  ];
  for (const [color, k] of layers) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.7 * k * flick);
    ctx.quadraticCurveTo(size * 0.75 * k, -size * 0.4 * k, size * 0.55 * k, size * 0.35 * k);
    ctx.quadraticCurveTo(0, size * 0.8 * k, -size * 0.55 * k, size * 0.35 * k);
    ctx.quadraticCurveTo(-size * 0.75 * k, -size * 0.4 * k, 0, -size * 1.7 * k * flick);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

// ---------- world pieces ----------
function drawExitPortal(ctx, G, zone) {
  const { exit } = G.maze;
  const x = cellToWorldX(exit.x), y = cellToWorldY(exit.y);
  const open = G.exitOpen;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.85, 1.85);
  if (open) {
    // light pillar — tall and bright so the exit reads from anywhere
    const beam = ctx.createLinearGradient(0, -260, 0, 10);
    beam.addColorStop(0, 'rgba(255,215,106,0)');
    beam.addColorStop(0.6, 'rgba(255,215,106,0.34)');
    beam.addColorStop(1, 'rgba(255,215,106,0.68)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-15, 8); ctx.lineTo(-34, -260); ctx.lineTo(34, -260); ctx.lineTo(15, 8);
    ctx.closePath(); ctx.fill();
    const core = ctx.createLinearGradient(0, -260, 0, 10);
    core.addColorStop(0, 'rgba(255,246,216,0)');
    core.addColorStop(1, 'rgba(255,246,216,0.55)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(-6, 8); ctx.lineTo(-11, -260); ctx.lineTo(11, -260); ctx.lineTo(6, 8);
    ctx.closePath(); ctx.fill();
    const glow = ctx.createRadialGradient(0, -6, 2, 0, -6, 92);
    glow.addColorStop(0, 'rgba(255,215,106,0.55)');
    glow.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -6, 92, 0, Math.PI * 2); ctx.fill();
    // rising sparkles inside the pillar
    ctx.fillStyle = '#fff3c4';
    for (let i = 0; i < 7; i++) {
      const rise = ((G.time * 46 + i * 41) % 190);
      const sx = Math.sin(i * 2.4 + G.time * 2) * 11;
      ctx.globalAlpha = 0.9 - rise / 220;
      ctx.beginPath(); ctx.arc(sx, 4 - rise, 2.1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // stone arch
  ctx.fillStyle = '#4a4258';
  ctx.fillRect(-21, -30, 9, 50);
  ctx.fillRect(12, -30, 9, 50);
  ctx.fillRect(-23, -38, 46, 10);
  ctx.fillStyle = '#655a7a';
  ctx.fillRect(-21, -30, 9, 5);
  ctx.fillRect(12, -30, 9, 5);
  ctx.fillRect(-23, -38, 46, 4);
  ctx.strokeStyle = open ? '#ffd76a' : 'rgba(160,150,180,0.6)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-23, -38, 46, 10);
  // portal disc + swirl
  ctx.beginPath();
  ctx.ellipse(0, -4, 12.5, 24, 0, 0, Math.PI * 2);
  const disc = ctx.createRadialGradient(0, -4, 1, 0, -4, 26);
  if (open) {
    disc.addColorStop(0, '#fff6d8');
    disc.addColorStop(0.45, '#ffd76a');
    disc.addColorStop(1, '#e08a3c');
  } else {
    disc.addColorStop(0, '#3d4457');
    disc.addColorStop(1, '#1c2130');
  }
  ctx.fillStyle = disc;
  ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, -4, 12.5, 24, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = open ? 'rgba(255,255,255,0.75)' : 'rgba(150,160,190,0.35)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 3; i++) {
    const a0 = G.time * (open ? 2.4 : 0.5) + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.ellipse(0, -4, 8.5, 17, 0, a0, a0 + 1.9);
    ctx.stroke();
  }
  ctx.restore();
  if (!open) {
    // chains + lock
    ctx.strokeStyle = '#9aa4b8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-19, -22); ctx.lineTo(19, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(19, -22); ctx.lineTo(-19, 12); ctx.stroke();
    ctx.fillStyle = '#c9a45c';
    roundRect(ctx, -6.5, -9, 13, 12, 2.5); ctx.fill();
    ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, -9, 4.6, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#3a2c18';
    ctx.beginPath(); ctx.arc(0, -3.4, 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  const view = LAYOUT.maze;
  const pillX = Math.max(G.cam.x + 56, Math.min(G.cam.x + view.w - 56, x));
  drawPill(ctx, pillX, y - 62, open ? 'EXIT OPEN' : 'EXIT LOCKED', {
    bg: open ? 'rgba(84,58,8,0.92)' : 'rgba(16,18,32,0.88)',
    fg: open ? '#ffe9a8' : '#aab4cc',
    font: FONTS.hudSmall,
  });
}

function drawTrap(ctx, G, trap) {
  const x = cellToWorldX(trap.x), y = cellToWorldY(trap.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.6, 1.6);
  if (trap.kind === 'spikes') {
    ctx.fillStyle = trap.armed ? '#3d4457' : '#2c3142';
    roundRect(ctx, -16, -12, 32, 24, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(200,210,235,0.5)'; ctx.lineWidth = 1;
    roundRect(ctx, -16, -12, 32, 24, 4); ctx.stroke();
    ctx.fillStyle = trap.armed ? '#c9d6ea' : '#6a748c';
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        const sx = -11 + i * 7.4, sy = -7 + j * 7.4;
        ctx.beginPath();
        ctx.moveTo(sx - 2.8, sy + 3.4); ctx.lineTo(sx, sy - 4.6); ctx.lineTo(sx + 2.8, sy + 3.4);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (trap.kind === 'goo') {
    ctx.fillStyle = 'rgba(90,200,90,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(140,240,130,0.55)';
    ctx.beginPath(); ctx.ellipse(-5, -1, 8, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, 5, 6, 4, -0.3, 0, Math.PI * 2); ctx.fill();
    const bubble = (Math.sin(G.time * 3 + trap.x * 2.1 + trap.y) + 1) / 2;
    ctx.strokeStyle = 'rgba(200,255,190,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(2, 0, 1.6 + bubble * 2.2, 0, Math.PI * 2); ctx.stroke();
  } else {
    // alarm bell on a post
    ctx.fillStyle = '#5d3a24';
    ctx.fillRect(-2, -2, 4, 20);
    ctx.fillRect(-9, -16, 18, 4);
    const swing = trap.cooldown > 0 ? Math.sin(G.time * 16) * 0.4 : Math.sin(G.time * 1.6 + trap.x) * 0.06;
    ctx.save();
    ctx.translate(0, -12);
    ctx.rotate(swing);
    ctx.beginPath();
    ctx.moveTo(-7, 6);
    ctx.quadraticCurveTo(-7, -6, 0, -7);
    ctx.quadraticCurveTo(7, -6, 7, 6);
    ctx.closePath();
    ctx.fillStyle = '#e8c87a'; ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(-7, 4.4, 14, 2.6);
    ctx.beginPath(); ctx.arc(0, 8.6, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#8a6a34'; ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawPickup(ctx, G, item) {
  const x = cellToWorldX(item.x);
  const y = cellToWorldY(item.y) + Math.sin(G.time * 3 + item.x * 1.7 + item.y * 2.3) * 2.2;
  ctx.save();
  ctx.fillStyle = 'rgba(255,233,168,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 21, 21, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  if (item.kind === 'gem') {
    const colors = ['#6ee7ff', '#c99aff', '#7fe8a8', '#ffb3d9'];
    drawGemIcon(ctx, x, y, 17.5, colors[Math.abs(item.x * 3 + item.y) % colors.length]);
  } else if (item.kind === 'heart') drawHeartIcon(ctx, x, y, 17);
  else if (item.kind === 'oil') drawOilIcon(ctx, x, y, 18);
  else if (item.kind === 'breaker') drawHammerIcon(ctx, x, y, 18);
  else if (item.kind === 'crumbs') drawCrumbIcon(ctx, x, y, 18);
  else if (item.kind === 'hourglass') drawHourglassIcon(ctx, x, y, 18);
  else if (item.kind === 'leap') drawBootIcon(ctx, x, y, 18);
  else if (item.kind === 'smoke') drawSmokeIcon(ctx, x, y, 18);
  else if (item.kind === 'echo') drawBellIcon(ctx, x, y, 18);
  else if (item.kind === 'slick') drawSlickIcon(ctx, x, y, 18);
  ctx.restore();
}

// A shrine altar: stone plinth, floating dilemma orb, blessing/curse
// flames. Dim and cracked once its bargain has been taken.
export function drawShrine(ctx, G, shrine, zone) {
  const x = cellToWorldX(shrine.x), y = cellToWorldY(shrine.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.5, 1.5);
  shadow(ctx, 0, 17, 18);
  if (!shrine.used) {
    const glow = ctx.createRadialGradient(0, -8, 2, 0, -8, 46);
    glow.addColorStop(0, 'rgba(177,140,255,0.45)');
    glow.addColorStop(1, 'rgba(177,140,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -8, 46, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#4a4258';
  ctx.beginPath();
  ctx.moveTo(-17, 17); ctx.lineTo(-12, -4); ctx.lineTo(12, -4); ctx.lineTo(17, 17);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#655a7a';
  ctx.fillRect(-15, -9, 30, 6);
  ctx.strokeStyle = shrine.used ? 'rgba(140,140,160,0.5)' : '#b18cff';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-15, -9, 30, 6);
  // twin pillars
  ctx.fillStyle = '#55496e';
  ctx.fillRect(-19, -24, 5.5, 26);
  ctx.fillRect(13.5, -24, 5.5, 26);
  ctx.fillStyle = '#e8c87a';
  ctx.fillRect(-20, -27, 7.5, 3.6);
  ctx.fillRect(12.5, -27, 7.5, 3.6);
  if (!shrine.used) {
    const bobY = -20 + Math.sin(G.time * 2.6 + shrine.x) * 2.4;
    const orb = ctx.createRadialGradient(-2, bobY - 3, 1, 0, bobY, 11);
    orb.addColorStop(0, '#ffffff');
    orb.addColorStop(0.45, '#b18cff');
    orb.addColorStop(1, '#5a4390');
    ctx.beginPath(); ctx.arc(0, bobY, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = orb; ctx.fill();
    ctx.strokeStyle = 'rgba(232,200,122,0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, bobY, 15, 5, -0.35 + Math.sin(G.time * 1.8) * 0.12, 0, Math.PI * 2);
    ctx.stroke();
    drawFlame(ctx, -16.2, -30, 4.6, G.time + shrine.x * 2);
    drawFlame(ctx, 16.2, -30, 4.6, G.time + shrine.y * 3);
  } else {
    ctx.strokeStyle = 'rgba(10,10,20,0.6)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(0, 6); ctx.lineTo(-3, 15); ctx.stroke();
  }
  ctx.restore();
  if (!shrine.used) {
    const view = LAYOUT.maze;
    const pillX = Math.max(G.cam.x + 44, Math.min(G.cam.x + view.w - 44, x));
    drawPill(ctx, pillX, y - 58, 'SHRINE', {
      bg: 'rgba(42,24,74,0.92)', fg: '#d9c6ff', font: FONTS.hudSmall,
    });
  }
}

export function drawCharmPickup(ctx, G, spot) {
  const charm = CHARM_BY_ID[spot.id];
  if (!charm) return;
  const x = cellToWorldX(spot.x);
  const y = cellToWorldY(spot.y) + Math.sin(G.time * 3 + spot.x * 1.9) * 2.4;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,233,168,0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.ellipse(x, y + 19, 18, 6.4, 0, 0, Math.PI * 2); ctx.stroke();
  drawCharmIcon(ctx, charm, x, y, 16, true);
  ctx.restore();
  // No floating name label (R3): the glowing relic icon reads on its own.
}

export function drawSlick(ctx, G, slick) {
  const x = cellToWorldX(slick.x), y = cellToWorldY(slick.y);
  ctx.save();
  ctx.translate(x, y + 8);
  ctx.globalAlpha = Math.min(1, slick.t / 3);
  ctx.beginPath(); ctx.ellipse(0, 0, 21, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(24,18,36,0.88)'; ctx.fill();
  const sheens = ['rgba(255,179,217,0.8)', 'rgba(127,232,255,0.8)', 'rgba(255,215,106,0.85)'];
  sheens.forEach((color, i) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16 - i * 4.4, 8 - i * 2.2, -0.18, Math.PI * (0.1 + i * 0.08), Math.PI * (0.95 - i * 0.05));
    ctx.stroke();
  });
  ctx.restore();
}

// A caged firefly in a dead end: iron bars, a warm green glow inside,
// tiny wings beating against the cage. Freeing it (walk into the cell)
// adds it to the swarm orbiting the keeper.
export function drawFireflyCage(ctx, G, fly) {
  const x = cellToWorldX(fly.x);
  const y = cellToWorldY(fly.y) + Math.sin(G.time * 2.2 + fly.x * 1.9) * 1.6;
  ctx.save();
  const glow = ctx.createRadialGradient(x, y - 4, 2, x, y - 4, 44);
  glow.addColorStop(0, 'rgba(216,255,138,0.5)');
  glow.addColorStop(1, 'rgba(216,255,138,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 4, 44, 0, Math.PI * 2); ctx.fill();
  shadow(ctx, x, y + 22, 17);
  // the firefly itself, pulsing
  const pulse = 0.75 + Math.sin(G.time * 6 + fly.x * 3) * 0.25;
  ctx.fillStyle = `rgba(240,255,180,${pulse})`;
  ctx.beginPath(); ctx.arc(x, y - 4, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const flap = Math.sin(G.time * 22 + fly.y) * 3;
  ctx.beginPath(); ctx.ellipse(x - 7, y - 11 - flap * 0.4, 6, 2.8, -0.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 7, y - 11 + flap * 0.4, 6, 2.8, 0.7, 0, Math.PI * 2); ctx.fill();
  // cage: dome, bars, base ring and a hanging hook
  ctx.strokeStyle = '#8a94a8';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(x, y - 2, 17, Math.PI, 0); ctx.stroke();
  for (const dx of [-12, -6, 0, 6, 12]) {
    const topY = y - 2 - Math.sqrt(Math.max(0, 17 * 17 - dx * dx));
    ctx.beginPath(); ctx.moveTo(x + dx, topY); ctx.lineTo(x + dx, y + 18); ctx.stroke();
  }
  ctx.strokeStyle = '#c9a45c';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(x, y + 18, 18, 5.4, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y - 24, 4.4, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

// Freed fireflies orbit the keeper as a living swarm of light.
export function drawFireflySwarm(ctx, G, keeperX, keeperY) {
  const count = Math.min(8, G.firefliesGot || 0);
  for (let i = 0; i < count; i++) {
    const a = G.time * 1.9 + (i * Math.PI * 2) / Math.max(1, count);
    const rx = 58 + Math.sin(G.time * 2.6 + i * 1.7) * 8;
    const fx = keeperX + Math.cos(a) * rx;
    const fy = keeperY - 32 + Math.sin(a) * 25 + Math.sin(G.time * 5 + i * 2.3) * 5;
    const glow = ctx.createRadialGradient(fx, fy, 1, fx, fy, 24);
    glow.addColorStop(0, 'rgba(230,255,160,0.85)');
    glow.addColorStop(1, 'rgba(216,255,138,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(fx, fy, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4ffb8';
    ctx.beginPath(); ctx.arc(fx, fy, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    const flap = Math.sin(G.time * 24 + i * 2) * 2;
    ctx.beginPath(); ctx.ellipse(fx - 4.6, fy - 4 - flap * 0.3, 4.4, 2, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(fx + 4.6, fy - 4 + flap * 0.3, 4.4, 2, 0.7, 0, Math.PI * 2); ctx.fill();
  }
}

// Hunter alert badge: a red "!" when it is on you, a watching eye while
// it prowls, stars when stunned. Replaces the old floating name labels.
export function drawAlertBadge(ctx, x, y, kind, time) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 5) * 1.6);
  if (kind === 'alert') {
    ctx.fillStyle = '#c22727';
    ctx.strokeStyle = '#ffd7d7';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 1);
  } else if (kind === 'stunned') {
    ctx.fillStyle = 'rgba(42,32,8,0.92)';
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', 0, 0.5);
  } else {
    // prowling eye
    ctx.fillStyle = 'rgba(12,14,28,0.88)';
    ctx.strokeStyle = 'rgba(232,200,122,0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2e7c9';
    ctx.beginPath(); ctx.ellipse(0, 0, 8.6, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8e2f26';
    ctx.beginPath(); ctx.arc(Math.sin(time * 2.2) * 2.6, 0, 2.9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawKeyPickup(ctx, G, key, color, name) {
  const x = cellToWorldX(key.x);
  const y = cellToWorldY(key.y) + Math.sin(G.time * 2.6 + key.id * 2) * 2.6;
  ctx.save();
  const glow = ctx.createRadialGradient(x, y, 1, x, y, 30);
  glow.addColorStop(0, 'rgba(255,215,106,0.4)');
  glow.addColorStop(1, 'rgba(255,215,106,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(x, y + 18, 18, 6.4, 0, 0, Math.PI * 2); ctx.stroke();
  drawKeyIcon(ctx, x, y, 17, color);
  ctx.restore();
  // Short key tag only — the big glowing key does the talking.
  const view = LAYOUT.maze;
  const pillX = Math.max(G.cam.x + 40, Math.min(G.cam.x + view.w - 40, x));
  drawPill(ctx, pillX, y - 34, name.split(' ')[0].toUpperCase(), { font: FONTS.hudSmall });
}

function drawBrazier(ctx, G, brazier) {
  const x = cellToWorldX(brazier.x), y = cellToWorldY(brazier.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.55, 1.55);
  // flame glow halo so braziers read as warm beacons across the maze
  const halo = ctx.createRadialGradient(0, -10, 2, 0, -10, 44);
  halo.addColorStop(0, 'rgba(255,176,86,0.55)');
  halo.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, -10, 44, 0, Math.PI * 2); ctx.fill();
  shadow(ctx, 0, 15, 15);
  ctx.fillStyle = '#4a4258';
  ctx.beginPath();
  ctx.moveTo(-14, -2); ctx.lineTo(14, -2); ctx.lineTo(8, 9); ctx.lineTo(-8, 9);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#655a7a';
  ctx.fillRect(-15, -6, 30, 5);
  ctx.fillStyle = '#3a3348';
  ctx.fillRect(-3, 9, 6, 8);
  drawFlame(ctx, 0, -8, 10.5, G.time + brazier.x * 3.1);
  ctx.restore();
}

// A shifting gate: iron portcullis bars across the corridor mouth,
// floor chevrons pointing through while open, and a countdown ring
// showing the seconds until the flip (green open, amber closing soon,
// red shut). Bars slide with gate.anim so the flip is a visible event.
export function drawGate(ctx, G, gate) {
  const mx = cellToWorldX((gate.ax + gate.bx) / 2);
  const my = cellToWorldY((gate.ay + gate.by) / 2);
  const vertical = gate.ax !== gate.bx; // gate across an east-west corridor
  const span = CELL * 0.96;
  const closed = 1 - gate.anim;
  const countdown = gateCountdown(G);
  const closingSoon = gate.open && countdown <= 2;
  const barColor = gate.open ? (closingSoon ? '#ffb347' : '#8fe388') : '#ff8a8a';
  ctx.save();
  ctx.translate(mx, my);
  if (!vertical) ctx.rotate(Math.PI / 2);
  // floor chevrons: the way through, lit while the gate stands open
  ctx.save();
  ctx.globalAlpha = gate.open ? 0.9 : 0.25;
  ctx.strokeStyle = closingSoon ? '#ffb347' : '#8fe388';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const cxp = side * (CELL * 0.34 + i * 17);
      ctx.beginPath();
      ctx.moveTo(cxp - side * 8, -13);
      ctx.lineTo(cxp + side * 6, 0);
      ctx.lineTo(cxp - side * 8, 13);
      ctx.stroke();
    }
  }
  ctx.restore();
  // stone posts with gold caps
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#4a4258';
    ctx.fillRect(-8, side * span / 2 - 9, 16, 18);
    ctx.fillStyle = '#655a7a';
    ctx.fillRect(-8, side * span / 2 - 9, 16, 5);
    ctx.fillStyle = '#e8c87a';
    ctx.fillRect(-9.5, side * span / 2 - 11, 19, 4);
  }
  // iron bars sliding in from both posts as the gate closes
  if (closed > 0.02) {
    const reach = (span / 2) * closed;
    ctx.strokeStyle = '#2c3142';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const bx of [-13, 0, 13]) {
      ctx.beginPath(); ctx.moveTo(bx, -span / 2); ctx.lineTo(bx, -span / 2 + reach); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, span / 2); ctx.lineTo(bx, span / 2 - reach); ctx.stroke();
    }
    ctx.strokeStyle = barColor;
    ctx.lineWidth = 3;
    for (const bx of [-13, 0, 13]) {
      ctx.beginPath(); ctx.moveTo(bx, -span / 2); ctx.lineTo(bx, -span / 2 + reach); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx, span / 2); ctx.lineTo(bx, span / 2 - reach); ctx.stroke();
    }
    // cross rail joining the bar tips
    ctx.fillStyle = '#3d4457';
    ctx.fillRect(-19, -span / 2 + reach - 4, 38, 8);
    ctx.fillRect(-19, span / 2 - reach - 4, 38, 8);
    ctx.fillStyle = barColor;
    ctx.fillRect(-19, -span / 2 + reach - 4, 38, 2.6);
    ctx.fillRect(-19, span / 2 - reach - 4, 38, 2.6);
  }
  ctx.restore();
  // countdown ring + seconds, always upright above the gate
  const ringY = my - CELL * 0.72;
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,24,0.88)';
  ctx.beginPath(); ctx.arc(mx, ringY, 17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(mx, ringY, 14.5, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = barColor;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(mx, ringY, 14.5, -Math.PI / 2,
    -Math.PI / 2 + (countdown / TUNING.gatePeriod) * Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f2e7c9';
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(countdown)), mx, ringY + 0.5);
  ctx.restore();
}

// A portal fold: swirling cyan or magenta ellipse in a stone ring,
// sparkles rising, dimmed while the pair recharges.
export function drawPortal(ctx, G, portal) {
  const x = cellToWorldX(portal.x), y = cellToWorldY(portal.y);
  const cyan = portal.color === 'cyan';
  const main = cyan ? '#35e0ff' : '#ff5fd2';
  const deep = cyan ? '#0e6e8e' : '#8e1e6e';
  const ready = (G.portalCd || 0) <= 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = ready ? 1 : 0.45;
  const glow = ctx.createRadialGradient(0, -8, 2, 0, -8, 84);
  glow.addColorStop(0, cyan ? 'rgba(53,224,255,0.5)' : 'rgba(255,95,210,0.5)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, -8, 84, 0, Math.PI * 2); ctx.fill();
  shadow(ctx, 0, 26, 24);
  // stone ring
  ctx.strokeStyle = '#4a4258';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(0, -8, 25, 36, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = main;
  ctx.lineWidth = 3.4;
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -G.time * (cyan ? 34 : -34);
  ctx.beginPath(); ctx.ellipse(0, -8, 25, 36, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // swirling disc
  const disc = ctx.createRadialGradient(0, -8, 1, 0, -8, 34);
  disc.addColorStop(0, '#ffffff');
  disc.addColorStop(0.4, main);
  disc.addColorStop(1, deep);
  ctx.fillStyle = disc;
  ctx.beginPath(); ctx.ellipse(0, -8, 19, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, -8, 19, 30, 0, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 3; i++) {
    const a0 = G.time * (cyan ? 2.8 : -2.8) + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.ellipse(0, -8, 13, 22, 0, a0, a0 + 2);
    ctx.stroke();
  }
  ctx.restore();
  // rising sparkles
  ctx.fillStyle = main;
  for (let i = 0; i < 5; i++) {
    const rise = ((G.time * 38 + i * 29) % 64);
    ctx.globalAlpha = (ready ? 0.9 : 0.4) * (1 - rise / 72);
    ctx.beginPath();
    ctx.arc(Math.sin(i * 2.7 + G.time * 2.4) * 15, 16 - rise, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const view = LAYOUT.maze;
  const pillX = Math.max(G.cam.x + 52, Math.min(G.cam.x + view.w - 52, x));
  drawPill(ctx, pillX, y - 62, ready ? 'PORTAL ⇄' : 'PORTAL …', {
    bg: cyan ? 'rgba(6,52,74,0.92)' : 'rgba(74,10,58,0.92)',
    fg: cyan ? '#aef4ff' : '#ffd2f2', font: FONTS.hudSmall,
  });
}

// ---------- fog / lighting ----------
let fogCanvas = null;
function drawFog(ctx, G, zone) {
  const view = LAYOUT.maze;
  // Fog is soft light, so it renders at half resolution and scales up.
  if (!fogCanvas) {
    fogCanvas = document.createElement('canvas');
    fogCanvas.width = view.w / 2;
    fogCanvas.height = view.h / 2;
  }
  const f = fogCanvas.getContext('2d');
  f.setTransform(0.5, 0, 0, 0.5, 0, 0);
  f.globalCompositeOperation = 'source-over';
  f.clearRect(0, 0, view.w, view.h);
  f.fillStyle = `rgba(${zone.fog},0.80)`;
  f.fillRect(0, 0, view.w, view.h);
  f.globalCompositeOperation = 'destination-out';

  const toViewX = (wx) => wx - G.cam.x;
  const toViewY = (wy) => wy - G.cam.y;

  // Explored cells stay clearly visible — the map you have earned.
  f.fillStyle = 'rgba(0,0,0,0.82)';
  const minCx = Math.max(0, Math.floor((G.cam.x / TILE - 1.5) / 2) - 1);
  const maxCx = Math.min(G.maze.w - 1, minCx + Math.ceil(view.w / CELL) + 2);
  const minCy = Math.max(0, Math.floor((G.cam.y / TILE - 1.5) / 2) - 1);
  const maxCy = Math.min(G.maze.h - 1, minCy + Math.ceil(view.h / CELL) + 2);
  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      if (!G.explored[cy * G.maze.w + cx]) continue;
      f.fillRect(
        toViewX(cellToWorldX(cx) - CELL / 2), toViewY(cellToWorldY(cy) - CELL / 2),
        CELL, CELL,
      );
    }
  }

  const punch = (wx, wy, radius, alpha) => {
    const vx = toViewX(wx), vy = toViewY(wy);
    const grad = f.createRadialGradient(vx, vy, radius * 0.25, vx, vy, radius);
    grad.addColorStop(0, `rgba(0,0,0,${alpha})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = grad;
    f.beginPath(); f.arc(vx, vy, radius, 0, Math.PI * 2); f.fill();
  };

  for (const t of G.torchSpots) {
    if (t.x < G.cam.x - 110 || t.x > G.cam.x + view.w + 110
      || t.y < G.cam.y - 110 || t.y > G.cam.y + view.h + 110) continue;
    punch(t.x, t.y, 128, 0.66);
  }
  for (const b of G.maze.braziers) punch(cellToWorldX(b.x), cellToWorldY(b.y), 192, 0.82);
  for (const gate of G.maze.gates || []) {
    punch(cellToWorldX((gate.ax + gate.bx) / 2), cellToWorldY((gate.ay + gate.by) / 2), 104, 0.62);
  }
  for (const portal of G.maze.portals || []) {
    punch(cellToWorldX(portal.x), cellToWorldY(portal.y), 132, 0.78);
  }
  for (const k of G.maze.keys) if (!k.taken) punch(cellToWorldX(k.x), cellToWorldY(k.y), 88, 0.6);
  for (const sh of G.maze.shrines || []) {
    if (!sh.used) punch(cellToWorldX(sh.x), cellToWorldY(sh.y), 94, 0.64);
  }
  for (const ch of G.maze.charms || []) {
    if (!ch.taken) punch(cellToWorldX(ch.x), cellToWorldY(ch.y), 68, 0.6);
  }
  for (const fly of G.maze.fireflies || []) {
    if (!fly.taken) punch(cellToWorldX(fly.x), cellToWorldY(fly.y), 76, 0.62);
  }
  if (G.rival && !G.rival.done) {
    punch(cellToWorldX(G.rival.px), cellToWorldY(G.rival.py), 86, 0.55);
  }
  punch(cellToWorldX(G.maze.exit.x), cellToWorldY(G.maze.exit.y), G.exitOpen ? 268 : 116, G.exitOpen ? 0.92 : 0.5);

  // The lantern itself: radius follows the oil, charms and curses.
  const oilFrac = Math.max(0, Math.min(1, G.oil / 100));
  const lanternR = (1.35 + oilFrac * 4.65) * CELL * (1 + Math.sin(G.time * 9) * 0.012)
    * (hasCharm(G, 'deep-lantern') ? 1.14 : 1) * (G.lightMul || 1);
  const px = cellToWorldX(G.player.px), py = cellToWorldY(G.player.py);
  punch(px, py, lanternR, 1);
  if (G.flashFx > 0) punch(px, py, lanternR + G.flashFx * 420, 0.9);

  ctx.drawImage(fogCanvas, view.x, view.y, view.w, view.h);

  // Warm lantern tint over the lit area.
  ctx.save();
  ctx.beginPath(); ctx.rect(view.x, view.y, view.w, view.h); ctx.clip();
  const warm = ctx.createRadialGradient(
    view.x + toViewX(px), view.y + toViewY(py), 6,
    view.x + toViewX(px), view.y + toViewY(py), lanternR,
  );
  warm.addColorStop(0, 'rgba(255,196,96,0.30)');
  warm.addColorStop(0.55, 'rgba(255,180,80,0.14)');
  warm.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Gentle vignette so the zoomed viewport edges fall into the dark.
  const vig = ctx.createRadialGradient(
    view.x + view.w / 2, view.y + view.h / 2, view.h * 0.42,
    view.x + view.w / 2, view.y + view.h / 2, view.w * 0.62,
  );
  vig.addColorStop(0, 'rgba(4,5,12,0)');
  vig.addColorStop(1, 'rgba(4,5,12,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  if (G.flashFx > 0) {
    ctx.fillStyle = `rgba(255,246,214,${G.flashFx * 0.5})`;
    ctx.fillRect(view.x, view.y, view.w, view.h);
  }
  ctx.restore();
}

// The static maze (floor, walls, props) is baked once per level into an
// offscreen layer; only flames, entities and effects redraw each frame.
// A wall-breaker smash marks the layer dirty and it rebakes.
function buildMazeLayer(G, zone) {
  const maze = G.maze;
  const layer = document.createElement('canvas');
  layer.width = (maze.w * 2 + 1) * TILE;
  layer.height = (maze.h * 2 + 1) * TILE;
  const c = layer.getContext('2d');
  for (let ty = 0; ty <= maze.h * 2; ty++) {
    for (let tx = 0; tx <= maze.w * 2; tx++) {
      if (!isWallTile(maze, tx, ty)) drawFloorTile(c, zone, tx, ty, tx * TILE, ty * TILE);
    }
  }
  G.torchSpots = [];
  for (let ty = 0; ty <= maze.h * 2; ty++) {
    for (let tx = 0; tx <= maze.w * 2; tx++) {
      if (isWallTile(maze, tx, ty)) drawWallTile(c, G, zone, tx, ty, tx * TILE, ty * TILE, G.torchSpots, false);
    }
  }
  G._mazeLayer = layer;
  G._layerMaze = maze;
  G._layerDirty = false;
}

// ---------- main world draw ----------
export function drawWorld(ctx, G) {
  const view = LAYOUT.maze;
  const zone = ZONES[G.def.zone];
  const maze = G.maze;

  // viewport backdrop (visible when the maze is smaller than the frame)
  ctx.save();
  ctx.beginPath(); ctx.rect(view.x, view.y, view.w, view.h); ctx.clip();
  const bg = ctx.createRadialGradient(
    view.x + view.w / 2, view.y + view.h / 2, 80,
    view.x + view.w / 2, view.y + view.h / 2, 620,
  );
  bg.addColorStop(0, `rgba(${zone.fog},0.55)`);
  bg.addColorStop(1, '#0a0c1a');
  ctx.fillStyle = bg;
  ctx.fillRect(view.x, view.y, view.w, view.h);

  const shakeX = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 14 : 0;
  const shakeY = G.shake > 0 ? (Math.random() - 0.5) * G.shake * 14 : 0;
  ctx.translate(view.x - G.cam.x + shakeX, view.y - G.cam.y + shakeY);

  if (!G._mazeLayer || G._layerMaze !== G.maze || G._layerDirty) buildMazeLayer(G, zone);
  ctx.drawImage(G._mazeLayer, 0, 0);

  // Cull everything outside the zoomed viewport (plus a margin for
  // glows and the exit pillar) so big mazes stay cheap to draw.
  const inView = (cx, cy, margin = 2) => {
    const wx = cellToWorldX(cx), wy = cellToWorldY(cy);
    return wx > G.cam.x - margin * CELL && wx < G.cam.x + view.w + margin * CELL
      && wy > G.cam.y - margin * CELL && wy < G.cam.y + view.h + margin * CELL;
  };

  for (const slick of G.slicks || []) if (inView(slick.x, slick.y)) drawSlick(ctx, G, slick);
  for (const portal of maze.portals || []) if (inView(portal.x, portal.y, 3)) drawPortal(ctx, G, portal);
  for (const gate of maze.gates || []) {
    if (inView((gate.ax + gate.bx) / 2, (gate.ay + gate.by) / 2, 3)) drawGate(ctx, G, gate);
  }
  for (const trap of maze.traps) if (inView(trap.x, trap.y)) drawTrap(ctx, G, trap);
  for (const shrine of maze.shrines || []) if (inView(shrine.x, shrine.y, 3)) drawShrine(ctx, G, shrine, zone);
  for (const spot of maze.charms || []) if (!spot.taken && inView(spot.x, spot.y)) drawCharmPickup(ctx, G, spot);
  for (const fly of maze.fireflies || []) if (!fly.taken && inView(fly.x, fly.y)) drawFireflyCage(ctx, G, fly);
  for (const crumb of G.breadcrumbs) {
    const x = cellToWorldX(crumb.x), y = cellToWorldY(crumb.y);
    ctx.fillStyle = 'rgba(127,232,255,0.85)';
    ctx.beginPath(); ctx.arc(x - 5, y + 6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 3, y + 9, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 7, y + 3, 2, 0, Math.PI * 2); ctx.fill();
  }
  for (const gem of maze.gems) if (!gem.taken && inView(gem.x, gem.y)) drawPickup(ctx, G, { ...gem, kind: 'gem' });
  for (const item of maze.pickups) if (!item.taken && inView(item.x, item.y)) drawPickup(ctx, G, item);
  for (const brazier of maze.braziers) {
    if (!inView(brazier.x, brazier.y, 3)) continue;
    // warm light pool spilling from every brazier
    const bx = cellToWorldX(brazier.x), by = cellToWorldY(brazier.y);
    const pool = ctx.createRadialGradient(bx, by + 6, 2, bx, by + 6, 110);
    pool.addColorStop(0, 'rgba(255,176,86,0.42)');
    pool.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.arc(bx, by + 6, 110, 0, Math.PI * 2); ctx.fill();
    drawBrazier(ctx, G, brazier);
  }
  if (inView(maze.exit.x, maze.exit.y, 5)) drawExitPortal(ctx, G, zone);

  // torch flames flicker over the baked sconces
  for (const t of G.torchSpots) {
    if (t.x < G.cam.x - 40 || t.x > G.cam.x + view.w + 40
      || t.y < G.cam.y - 40 || t.y > G.cam.y + view.h + 40) continue;
    drawFlame(ctx, t.x, t.y - TILE * 0.06, 11, G.time + t.x * 0.37 + t.y * 0.11);
  }
  // keys float above the walls' front faces so they always read
  maze.keys.forEach((key, i) => {
    if (!key.taken && inView(key.x, key.y, 3)) drawKeyPickup(ctx, G, key, G.keyColors[i], G.keyNames[i]);
  });

  // the ghost rival, racing its own translucent route to the exit
  if (G.rival && !G.rival.done) {
    const rx = cellToWorldX(G.rival.px), ry = cellToWorldY(G.rival.py);
    const pool = ctx.createRadialGradient(rx, ry + 8, 2, rx, ry + 8, 66);
    pool.addColorStop(0, 'rgba(127,232,255,0.38)');
    pool.addColorStop(1, 'rgba(127,232,255,0)');
    ctx.fillStyle = pool;
    ctx.beginPath(); ctx.arc(rx, ry + 8, 66, 0, Math.PI * 2); ctx.fill();
    drawKeeper(ctx, rx, ry, 2.45, {
      facing: G.rival.dir || 'E', ghost: true, time: G.time + 3,
      bob: Math.abs(Math.sin(G.time * 7)) * -3,
      lanternSwing: G.time * 5,
    });
    const pillX = Math.max(G.cam.x + 52, Math.min(G.cam.x + view.w - 52, rx));
    drawPill(ctx, pillX, ry - 92, `RIVAL ${Math.round(G.rival.progress * 100)}%`, {
      bg: 'rgba(10,44,64,0.92)', fg: '#aee6ff', font: FONTS.hudSmall,
    });
  }

  // hunters, then the keeper — big silhouettes that read at a glance
  for (const s of G.sentries) {
    if (s.banished || !inView(s.px, s.py, 3)) continue;
    const x = cellToWorldX(s.px), y = cellToWorldY(s.py);
    const opts = { facing: s.dir, time: G.time + s.phase, chasing: s.state === 'chase', stunned: s.stunT > 0 };
    if (s.kind === 'boss' && G.bossDef) {
      drawBoss(ctx, x, y, 2.95, G.bossDef, { ...opts, phase: s.bossPhase });
      // Only the boss keeps a name plate (clamped so it can never clip).
      const plate = s.stunT > 0 ? `${G.bossDef.name} — STUNNED` : G.bossDef.name;
      const halfW = plate.length * 3.6 + 14;
      const pillX = Math.max(G.cam.x + halfW, Math.min(G.cam.x + view.w - halfW, x));
      drawPill(ctx, pillX, y - 146, plate, {
        bg: 'rgba(74,16,24,0.94)', fg: '#ffd7d7', font: FONTS.hudSmall,
      });
      if (s.stunT > 0) drawAlertBadge(ctx, x + 44, y - 84, 'stunned', G.time);
      continue;
    }
    if (s.kind === 'warden') drawWarden(ctx, x, y, 2.45, opts);
    else if (s.kind === 'stalker') drawStalker(ctx, x, y, 2.45, opts);
    else drawWraith(ctx, x, y, 2.45, opts);
    // Icon pip, not a name label: "!" when hunting you, eye when prowling.
    const dist = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    const hunting = s.state === 'chase' || (s.kind !== 'warden' && dist < 6.5 && G.smokeT <= 0);
    const badge = s.stunT > 0 ? 'stunned' : hunting ? 'alert' : 'eye';
    const badgeX = Math.max(G.cam.x + 18, Math.min(G.cam.x + view.w - 18, x + 30));
    drawAlertBadge(ctx, badgeX, y - 84, badge, G.time + s.phase);
  }

  const p = G.player;
  const bob = p.moving ? Math.abs(Math.sin(p.stepPhase * Math.PI)) * -3.4 : Math.sin(G.time * 2.4) * 1;
  // warm pool of lantern light under the keeper so he always reads first
  const keeperX = cellToWorldX(p.px), keeperY = cellToWorldY(p.py);
  const pool = ctx.createRadialGradient(keeperX, keeperY + 10, 2, keeperX, keeperY + 10, 98);
  pool.addColorStop(0, 'rgba(255,212,120,0.48)');
  pool.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.arc(keeperX, keeperY + 10, 98, 0, Math.PI * 2); ctx.fill();
  drawKeeper(ctx, keeperX, keeperY, 2.55, {
    facing: p.facing, bob, time: G.time,
    blink: p.invulnT > 0 && Math.floor(G.time * 14) % 2 === 0,
    lanternSwing: p.moving ? p.stepPhase * Math.PI : G.time * 1.8,
    smoke: G.smokeT > 0,
    leapK: p.leap ? Math.min(1, p.leap.t) : 0,
  });
  drawFireflySwarm(ctx, G, keeperX, keeperY);
  if (G.smokeT > 0) {
    // smoke veil: a drifting cloud hiding the keeper
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const a = G.time * 1.7 + (i * Math.PI * 2) / 7;
      const sx = keeperX + Math.cos(a) * 34;
      const sy = keeperY + Math.sin(a * 1.3) * 21 - 4;
      ctx.fillStyle = 'rgba(201,214,234,0.20)';
      ctx.beginPath(); ctx.arc(sx, sy, 20 + Math.sin(G.time * 3 + i) * 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    drawPill(ctx, keeperX, keeperY - 104, `SMOKE VEIL ${G.smokeT.toFixed(1)}s`, {
      bg: 'rgba(28,36,64,0.92)', fg: '#c9d6ea', font: FONTS.hudSmall,
    });
  }
  if (G.echoT > 0) {
    drawPill(ctx, keeperX, keeperY - (G.smokeT > 0 ? 132 : 104), `ECHO BELL ${G.echoT.toFixed(1)}s`, {
      bg: 'rgba(10,44,64,0.92)', fg: '#aee6ff', font: FONTS.hudSmall,
    });
  }

  // compass arrow orbiting the keeper toward its target
  if (G.compassT > 0 && G.compassTarget) {
    const px = cellToWorldX(p.px), py = cellToWorldY(p.py);
    const txp = cellToWorldX(G.compassTarget.x), typ = cellToWorldY(G.compassTarget.y);
    const ang = Math.atan2(typ - py, txp - px);
    const orbit = 78 + Math.sin(G.time * 6) * 5;
    const ax = px + Math.cos(ang) * orbit;
    const ay = py + Math.sin(ang) * orbit;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    const chevGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
    chevGlow.addColorStop(0, 'rgba(255,215,106,0.55)');
    chevGlow.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = chevGlow;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(17, 0); ctx.lineTo(-9, -10.5); ctx.lineTo(-4, 0); ctx.lineTo(-9, 10.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = 'rgba(255,215,106,0.4)';
    ctx.setLineDash([4, 7]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(ang) * 18, py + Math.sin(ang) * 18);
    ctx.lineTo(px + Math.cos(ang) * (orbit - 12), py + Math.sin(ang) * (orbit - 12));
    ctx.stroke();
    ctx.restore();
  }

  // particles + rings + floaters
  for (const r of G.rings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.85;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(cellToWorldX(r.x), cellToWorldY(r.y), r.r * CELL, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const pt of G.particles) {
    const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    const pxp = cellToWorldX(pt.x), pyp = cellToWorldY(pt.y);
    ctx.save();
    ctx.globalAlpha = pt.ambient ? a * (0.45 + 0.55 * Math.abs(Math.sin(G.time * 2.4 + (pt.twinkle || 0)))) : a;
    if (pt.kind === 'rain') {
      // slanted rain streak over the flooded crypt
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = a * 0.55;
      ctx.beginPath();
      ctx.moveTo(pxp, pyp);
      ctx.lineTo(pxp + 5, pyp - 17);
      ctx.stroke();
    } else if (pt.kind === 'ripple') {
      // expanding floodwater ripple ring
      const k = 1 - pt.life / 1.8;
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = Math.max(0, 0.75 * (1 - k));
      ctx.beginPath();
      ctx.ellipse(pxp, pyp, 4 + k * 20, 2 + k * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'petal') {
      ctx.fillStyle = pt.color;
      ctx.translate(pxp, pyp);
      ctx.rotate(G.time * 2.2 + (pt.twinkle || 0));
      ctx.beginPath(); ctx.ellipse(0, 0, pt.size * 1.5, pt.size * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    } else if (pt.kind === 'starmote') {
      ctx.fillStyle = pt.color;
      ctx.translate(pxp, pyp);
      ctx.rotate(G.time * 1.6 + (pt.twinkle || 0));
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? pt.size * 2.1 : pt.size * 0.8;
        const ang = (i * Math.PI) / 4;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pxp, pyp, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(8,10,20,0.85)';
    ctx.lineWidth = 3;
    const fx = cellToWorldX(f.x), fy = cellToWorldY(f.y);
    ctx.strokeText(f.text, fx, fy);
    ctx.fillText(f.text, fx, fy);
    ctx.restore();
  }

  ctx.restore(); // un-clip / un-translate

  drawFog(ctx, G, zone);

  // Red threat arrow pinned to the viewport edge, pointing at the nearest
  // hunter whenever it is off-screen or closing from beyond 4.5 cells.
  {
    let nearest = null;
    let nearestDist = Infinity;
    for (const s of G.sentries) {
      if (s.banished || s.stunT > 0) continue;
      const d = Math.hypot(s.px - G.player.px, s.py - G.player.py);
      if (d < nearestDist) { nearestDist = d; nearest = s; }
    }
    if (nearest && nearestDist < 9) {
      const hx = view.x + (cellToWorldX(nearest.px) - G.cam.x);
      const hy = view.y + (cellToWorldY(nearest.py) - G.cam.y);
      const offScreen = hx < view.x + 30 || hx > view.x + view.w - 30
        || hy < view.y + 30 || hy > view.y + view.h - 30;
      if (offScreen || nearestDist > 4.5) {
        const px = view.x + (cellToWorldX(G.player.px) - G.cam.x);
        const py = view.y + (cellToWorldY(G.player.py) - G.cam.y);
        const ang = Math.atan2(hy - py, hx - px);
        const ax = Math.max(view.x + 34, Math.min(view.x + view.w - 34, px + Math.cos(ang) * 330));
        const ay = Math.max(view.y + 34, Math.min(view.y + view.h - 34, py + Math.sin(ang) * 228));
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        const pulse = 1 + Math.sin(G.time * 7) * 0.1;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#e03232';
        ctx.strokeStyle = '#ffd7d7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.fillStyle = '#ffb3b3';
        ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${nearestDist.toFixed(0)}`, ax, ay + 30);
        ctx.restore();
      }
    }
  }

  // viewport frame
  ctx.save();
  ctx.strokeStyle = 'rgba(201,164,92,0.75)';
  ctx.lineWidth = 2;
  roundRect(ctx, view.x, view.y, view.w, view.h, 8);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  roundRect(ctx, view.x + 3.5, view.y + 3.5, view.w - 7, view.h - 7, 6);
  ctx.stroke();
  ctx.fillStyle = '#e8c87a';
  for (const [cx, cy] of [[view.x, view.y], [view.x + view.w, view.y], [view.x, view.y + view.h], [view.x + view.w, view.y + view.h]]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4.5, -4.5, 9, 9);
    ctx.restore();
  }
  ctx.restore();
}
