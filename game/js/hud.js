// HUD: top stat bar, left objectives/keys/charms/medals/run-log panel,
// right labyrinth map (fills as explored) with threat, escape streak,
// ghost-rival race and the six-zone descent, bottom oil gauge + eight
// tool hotbar, boss guard bar, medal toasts, shrine dilemma modal, and
// the big centre callouts. Every element sits in its own aligned cell.

import { LAYOUT, ZONES, LEVELS, TUNING, formatTime, formatScore } from './config.js';
import {
  FONTS, drawPanel, panelHeader, roundRect,
  drawLanternIcon, drawGemIcon, drawHeartIcon, drawKeyIcon, drawToolIcon,
  drawCharmIcon, drawMedalIcon,
} from './render.js';
import { TOOLS } from './player.js';
import { nearestSentry, SENTRY_NAMES, bossSentry } from './sentries.js';
import { CHARM_BY_ID } from './charms.js';
import { MEDALS } from './medals.js';
import { BOSS_MAX_GUARD } from './bosses.js';
import { MODE_BY_ID, stageLabel } from './modes.js';
import { gateCountdown } from './gates.js';

const ZONE_SHORT = ['Ember', 'Verdant', 'Flooded', 'Crystal', 'Observatory', 'Void'];

function statCell(ctx, x, y, label, value, sub, valueColor = '#f2e7c9') {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.75)';
  ctx.fillText(label, x, y);
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = valueColor;
  ctx.fillText(value, x, y + 19);
  if (sub) {
    const w = ctx.measureText(value).width;
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = 'rgba(200,190,160,0.8)';
    ctx.fillText(sub, x + w + 5, y + 19);
  }
  ctx.restore();
}

function divider(ctx, x, y, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(201,164,92,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + h); ctx.stroke();
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.10)') {
  ctx.save();
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.01) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(201,164,92,0.4)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  ctx.restore();
}

function truncate(ctx, text, maxW) {
  let t = text;
  while (t.length > 3 && ctx.measureText(t).width > maxW) t = t.slice(0, -2);
  return t === text ? t : `${t.trimEnd()}…`;
}

function drawTopBar(ctx, G) {
  const barBox = LAYOUT.topBar;
  const zone = ZONES[G.def.zone];
  drawPanel(ctx, barBox.x, barBox.y, barBox.w, barBox.h, zone.panelAccent);
  drawLanternIcon(ctx, barBox.x + 30, barBox.y + 24, 13);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '700 19px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('LANTERNFALL', barBox.x + 52, barBox.y + 22);
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.fillText('4 MODES · 24 LEVELS · 6 BOSSES · 8 TOOLS', barBox.x + 53, barBox.y + 37);
  ctx.restore();
  divider(ctx, barBox.x + 252, barBox.y + 8, 32);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.tiny;
  ctx.fillStyle = zone.accent;
  const tag = G.def.boss ? ' · BOSS GATE' : G.def.rival ? ' · RIVAL RACE' : '';
  ctx.fillText(`${stageLabel(G.mode, G.stage)} — ${zone.name.toUpperCase()}${tag}`, barBox.x + 268, barBox.y + 16);
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2e7c9';
  ctx.fillText(G.def.name, barBox.x + 268, barBox.y + 36);
  ctx.restore();
  divider(ctx, barBox.x + 508, barBox.y + 8, 32);

  statCell(ctx, barBox.x + 524, barBox.y + 15, 'TIME', formatTime(G.levelTime), `/ par ${formatTime(G.maze.parTime)}`,
    G.levelTime > G.maze.parTime ? '#ffb3b3' : '#f2e7c9');
  divider(ctx, barBox.x + 662, barBox.y + 8, 32);
  statCell(ctx, barBox.x + 678, barBox.y + 15, 'MOVES', String(G.moves), `/ par ${G.maze.parMoves}`);
  divider(ctx, barBox.x + 800, barBox.y + 8, 32);
  statCell(ctx, barBox.x + 816, barBox.y + 15, 'SCORE', formatScore(G.score), '', '#ffe9a8');
  divider(ctx, barBox.x + 938, barBox.y + 8, 32);

  drawGemIcon(ctx, barBox.x + 962, barBox.y + 25, 10);
  statCell(ctx, barBox.x + 978, barBox.y + 15, 'GEMS', `${G.gemsGot}`, `/ ${G.maze.gems.length}`);
  divider(ctx, barBox.x + 1064, barBox.y + 8, 32);

  ctx.save();
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', barBox.x + 1080, barBox.y + 15);
  const slots = Math.max(TUNING.startLives, Math.min(6, G.lives));
  for (let i = 0; i < slots; i++) {
    drawHeartIcon(ctx, barBox.x + 1090 + i * 21, barBox.y + 32, 8.5, i < G.lives);
  }
  ctx.restore();
}

function checkbox(ctx, x, y, done, main) {
  ctx.save();
  ctx.strokeStyle = done ? '#8fe388' : 'rgba(220,205,170,0.7)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y - 7, 14, 14, 3);
  ctx.stroke();
  if (done) {
    ctx.strokeStyle = '#8fe388';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 2.6, y);
    ctx.lineTo(x + 5.8, y + 3.6);
    ctx.lineTo(x + 11.6, y - 4.2);
    ctx.stroke();
  } else if (main) {
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(x + 7, y, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function toolStatus(G, id) {
  if (id === 'compass') {
    if (G.compassT > 0) return { text: `ACTIVE ${G.compassT.toFixed(0)}s`, frac: G.compassT / TUNING.compassSeconds, ready: true, active: true };
    return G.compassCd > 0
      ? { text: `${Math.ceil(G.compassCd)}s`, frac: 1 - G.compassCd / TUNING.compassCooldown, ready: false }
      : { text: 'READY', frac: 1, ready: true };
  }
  if (id === 'crumbs') return { text: `x${G.crumbsLeft}`, frac: Math.min(1, G.crumbsLeft / 14), ready: G.crumbsLeft > 0 };
  if (id === 'breaker') return { text: `x${G.breakerCharges}`, frac: Math.min(1, G.breakerCharges / 3), ready: G.breakerCharges > 0 };
  if (id === 'flash') return { text: `${TUNING.flashOilCost} OIL`, frac: Math.min(1, G.oil / 100), ready: G.oil >= TUNING.flashOilCost };
  const charges = G.toolCharges[id] ?? 0;
  const cd = G.toolCd[id] ?? 0;
  if (id === 'smoke' && G.smokeT > 0) return { text: `ACTIVE ${G.smokeT.toFixed(0)}s`, frac: G.smokeT / TUNING.smokeSeconds, ready: true, active: true };
  if (id === 'echo' && G.echoT > 0) return { text: `ACTIVE ${G.echoT.toFixed(0)}s`, frac: G.echoT / TUNING.echoSeconds, ready: true, active: true };
  if (cd > 0) return { text: `${Math.ceil(cd)}s`, frac: 0.4, ready: false };
  return { text: `x${charges}`, frac: Math.min(1, charges / 4), ready: charges > 0 };
}

function drawLeftPanel(ctx, G) {
  const p = LAYOUT.left;
  const zone = ZONES[G.def.zone];
  drawPanel(ctx, p.x, p.y, p.w, p.h, zone.panelAccent);
  const innerX = p.x + 16;
  const innerW = p.w - 32;
  let y = p.y + 24;

  panelHeader(ctx, innerX, y, innerW, 'OBJECTIVES', zone.accent);
  y += 22;
  for (const obj of G.objectives) {
    checkbox(ctx, innerX, y, obj.done, obj.main);
    ctx.save();
    ctx.font = obj.main ? FONTS.hud : FONTS.hudSmall;
    ctx.fillStyle = obj.done ? 'rgba(160,200,160,0.75)' : obj.main ? '#ffe9a8' : '#e8ddc9';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(truncate(ctx, obj.label, innerW - 24), innerX + 22, y + 0.5);
    ctx.restore();
    y += obj.main ? 26 : 21;
  }

  y += 6;
  panelHeader(ctx, innerX, y, innerW, 'KEYS TO THE EXIT', zone.accent);
  y += 24;
  G.maze.keys.forEach((key, i) => {
    const kx = innerX + 18 + i * 44;
    ctx.save();
    ctx.globalAlpha = key.taken ? 1 : 0.32;
    drawKeyIcon(ctx, kx, y, 13, G.keyColors[i]);
    ctx.restore();
    ctx.save();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = key.taken ? '#ffe9a8' : 'rgba(200,190,160,0.6)';
    ctx.textAlign = 'center';
    ctx.fillText(G.keyNames[i].split(' ')[0].toUpperCase(), kx, y + 21);
    ctx.restore();
  });
  ctx.save();
  ctx.font = FONTS.hud;
  ctx.fillStyle = G.exitOpen ? '#8fe388' : '#ffb3b3';
  ctx.textAlign = 'right';
  ctx.fillText(G.exitOpen ? 'EXIT OPEN' : 'EXIT LOCKED', innerX + innerW, y - 2);
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.8)';
  ctx.fillText(`${G.keysGot} of ${G.maze.keys.length} keys`, innerX + innerW, y + 13);
  ctx.restore();

  // Equipped charms: icon + name chips, two tidy columns.
  y += 42;
  panelHeader(ctx, innerX, y, innerW, `CHARMS ${G.charms.length}/18`, zone.accent);
  y += 13;
  if (G.charms.length === 0) {
    ctx.save();
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = 'rgba(200,190,160,0.75)';
    ctx.textAlign = 'left';
    ctx.fillText('Dead ends hide relics…', innerX, y + 12);
    ctx.restore();
    y += 26;
  } else {
    const shown = G.charms.slice(0, 6);
    shown.forEach((id, i) => {
      const charm = CHARM_BY_ID[id];
      if (!charm) return;
      const cxp = innerX + (i % 2) * 98;
      const cyp = y + Math.floor(i / 2) * 27;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      roundRect(ctx, cxp, cyp, 94, 24, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(201,164,92,0.4)';
      ctx.lineWidth = 1;
      roundRect(ctx, cxp, cyp, 94, 24, 6);
      ctx.stroke();
      ctx.restore();
      drawCharmIcon(ctx, charm, cxp + 13, cyp + 12, 8.5, true);
      ctx.save();
      ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#f2e7c9';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(truncate(ctx, charm.name, 66), cxp + 25, cyp + 12.5);
      ctx.restore();
    });
    y += Math.ceil(shown.length / 2) * 27 + 2;
    if (G.charms.length > 6) {
      ctx.save();
      ctx.font = FONTS.tiny;
      ctx.fillStyle = 'rgba(200,190,160,0.85)';
      ctx.textAlign = 'left';
      ctx.fillText(`+ ${G.charms.length - 6} more charms carried`, innerX, y + 6);
      ctx.restore();
      y += 14;
    }
  }

  // Medals earned so far: a lit/dim row of the first nine, count beside.
  y += 6;
  panelHeader(ctx, innerX, y, innerW, `MEDALS ${G.medals.length}/24`, zone.accent);
  y += 22;
  MEDALS.slice(0, 9).forEach((medal, i) => {
    drawMedalIcon(ctx, medal, innerX + 12 + i * 21, y, 8, G.medals.includes(medal.id));
  });
  y += 20;
  ctx.save();
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.textAlign = 'left';
  const latest = G.medals.length ? MEDALS.find((m) => m.id === G.medals[G.medals.length - 1]) : null;
  ctx.fillText(latest ? `Latest: ${latest.name}` : 'Earn medals as you escape', innerX, y);
  ctx.restore();

  y += 14;
  panelHeader(ctx, innerX, y, innerW, 'THIS RUN', zone.accent);
  y += 14;
  const runStats = [
    ['Near miss', String(G.nearMissTotal)],
    ['Boss stuns', String(G.bossStuns)],
    ['Portals', String(G.portalUses || 0)],
    ['Gate slips', String(G.gateSlips || 0)],
  ];
  runStats.forEach(([label, value], i) => {
    const sx = innerX + (i % 2) * 98;
    const sy = y + Math.floor(i / 2) * 24;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    roundRect(ctx, sx, sy, 94, 21, 5);
    ctx.fill();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(label.toUpperCase(), sx + 7, sy + 14);
    ctx.font = FONTS.hud;
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'right';
    ctx.fillText(value, sx + 87, sy + 15);
    ctx.restore();
  });
  y += 56;
  panelHeader(ctx, innerX, y, innerW, 'RUN LOG', zone.accent);
  y += 17;
  const lines = G.log.slice(-6);
  ctx.save();
  ctx.font = FONTS.log;
  ctx.textAlign = 'left';
  for (const entry of lines) {
    ctx.fillStyle = 'rgba(232,200,122,0.85)';
    ctx.fillText(entry.t, innerX, y);
    ctx.fillStyle = 'rgba(232,221,201,0.92)';
    ctx.fillText(truncate(ctx, entry.text, innerW - 36), innerX + 34, y);
    y += 15.5;
  }
  ctx.restore();
}

// The labyrinth map: explored cells ink in as the keeper walks. Echo Bell
// lights keys, traps, shrines, charms and the exit through the dark.
export function drawMinimap(ctx, G, box) {
  const maze = G.maze;
  const zone = ZONES[G.def.zone];
  ctx.save();
  ctx.fillStyle = '#0a0d1c';
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.fill();
  ctx.strokeStyle = G.echoT > 0 ? 'rgba(127,232,255,0.9)' : 'rgba(201,164,92,0.5)';
  ctx.lineWidth = G.echoT > 0 ? 2 : 1.2;
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.stroke();
  ctx.beginPath();
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.clip();

  const cs = Math.min((box.w - 10) / maze.w, (box.h - 10) / maze.h);
  const ox = box.x + (box.w - cs * maze.w) / 2;
  const oy = box.y + (box.h - cs * maze.h) / 2;

  ctx.fillStyle = 'rgba(120,130,180,0.10)';
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      if (G.explored[cy * maze.w + cx]) continue;
      ctx.fillRect(ox + cx * cs + cs / 2 - 0.8, oy + cy * cs + cs / 2 - 0.8, 1.6, 1.6);
    }
  }
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      if (!G.explored[cy * maze.w + cx]) continue;
      ctx.globalAlpha = (cx + cy) % 2 === 0 ? 0.34 : 0.24;
      ctx.fillStyle = zone.accent;
      ctx.fillRect(ox + cx * cs, oy + cy * cs, cs, cs);
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(240,230,205,0.92)';
  ctx.lineWidth = Math.max(1.4, cs * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      if (!G.explored[cy * maze.w + cx]) continue;
      const cell = maze.cells[cy * maze.w + cx];
      const x0 = ox + cx * cs, y0 = oy + cy * cs;
      if (cell.walls.N) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
      if (cell.walls.S) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
      if (cell.walls.W) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
      if (cell.walls.E) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
    }
  }
  ctx.stroke();

  const dot = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cs, oy + (cy + 0.5) * cs, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const ring = (cx, cy, r, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cs, oy + (cy + 0.5) * cs, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  for (const b of maze.braziers) {
    if (G.explored[b.y * maze.w + b.x]) dot(b.x, b.y, Math.max(2, cs * 0.22), '#ff9a3c');
  }
  // Shifting gates on their corridor edges: green open, red shut.
  for (const gate of maze.gates || []) {
    const gx = ox + ((gate.ax + gate.bx) / 2 + 0.5) * cs;
    const gy = oy + ((gate.ay + gate.by) / 2 + 0.5) * cs;
    ctx.fillStyle = gate.open ? '#8fe388' : '#ff5a5a';
    const gw = gate.ax !== gate.bx ? Math.max(2.4, cs * 0.3) : cs * 0.92;
    const gh = gate.ax !== gate.bx ? cs * 0.92 : Math.max(2.4, cs * 0.3);
    ctx.fillRect(gx - gw / 2, gy - gh / 2, gw, gh);
  }
  // Portal pair: cyan and magenta rings, always charted once explored.
  for (const portal of maze.portals || []) {
    if (!G.explored[portal.y * maze.w + portal.x] && G.echoT <= 0) continue;
    const color = portal.color === 'cyan' ? '#35e0ff' : '#ff5fd2';
    ring(portal.x, portal.y, Math.max(4.4, cs * 0.5), color);
    dot(portal.x, portal.y, Math.max(2.2, cs * 0.26), color);
  }
  for (const crumb of G.breadcrumbs) dot(crumb.x, crumb.y, Math.max(1.8, cs * 0.2), '#7fe8ff');
  for (const sh of maze.shrines || []) {
    if (!sh.used && (G.explored[sh.y * maze.w + sh.x] || G.echoT > 0)) {
      dot(sh.x, sh.y, Math.max(2.6, cs * 0.3), '#b18cff');
      ring(sh.x, sh.y, Math.max(4, cs * 0.46), 'rgba(177,140,255,0.8)');
    }
  }
  for (const ch of maze.charms || []) {
    if (!ch.taken && (G.explored[ch.y * maze.w + ch.x] || G.echoT > 0)) {
      ring(ch.x, ch.y, Math.max(3.6, cs * 0.42), '#ffe9a8');
      dot(ch.x, ch.y, Math.max(1.8, cs * 0.2), '#ffe9a8');
    }
  }
  for (const fly of maze.fireflies || []) {
    if (!fly.taken && (G.explored[fly.y * maze.w + fly.x] || G.echoT > 0)) {
      ring(fly.x, fly.y, Math.max(3.8, cs * 0.44), 'rgba(216,255,138,0.9)');
      dot(fly.x, fly.y, Math.max(2, cs * 0.22), '#d8ff8a');
    }
  }
  if (G.echoT > 0) {
    for (const trap of maze.traps) dot(trap.x, trap.y, Math.max(2, cs * 0.24), '#ff5a5a');
  }
  maze.keys.forEach((key, i) => {
    if (!key.taken && (G.explored[key.y * maze.w + key.x] || G.echoT > 0)) {
      dot(key.x, key.y, Math.max(2.8, cs * 0.32), G.keyColors[i]);
      ring(key.x, key.y, Math.max(4.2, cs * 0.48), G.keyColors[i]);
    }
  });
  const exitKnown = G.exitOpen || G.echoT > 0 || G.explored[maze.exit.y * maze.w + maze.exit.x];
  if (exitKnown) {
    const ex = ox + (maze.exit.x + 0.5) * cs;
    const ey = oy + (maze.exit.y + 0.5) * cs;
    const r = Math.max(3.8, cs * 0.44) * (1 + Math.sin(G.time * 4) * 0.12);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(ex, ey - r); ctx.lineTo(ex + r, ey); ctx.lineTo(ex, ey + r); ctx.lineTo(ex - r, ey);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(84,58,8,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (G.rival && !G.rival.done) {
    dot(G.rival.px, G.rival.py, Math.max(2.6, cs * 0.3), '#7fe8ff');
    ring(G.rival.px, G.rival.py, Math.max(4.4, cs * 0.5), 'rgba(127,232,255,0.85)');
  }
  for (const s of G.sentries) {
    if (s.banished) continue;
    const d = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (s.kind === 'boss' || d <= 6.5) {
      const blink = Math.floor(G.time * 3) % 2 === 0;
      dot(s.px, s.py, Math.max(s.kind === 'boss' ? 3.6 : 2.4, cs * (s.kind === 'boss' ? 0.42 : 0.28)),
        blink ? '#ff5a5a' : '#c23b3b');
      if (s.kind === 'boss') ring(s.px, s.py, Math.max(5.4, cs * 0.62), 'rgba(255,90,90,0.9)');
    }
  }
  const px = ox + (G.player.px + 0.5) * cs;
  const py = oy + (G.player.py + 0.5) * cs;
  ctx.strokeStyle = 'rgba(255,233,168,0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4.5, cs * 0.55) + Math.sin(G.time * 4.5) * 1.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, Math.max(2.8, cs * 0.32), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, cs * 0.18), 0, Math.PI * 2); ctx.fill();

  ctx.restore();
  return { exploredFrac: exploredFraction(G) };
}

export function exploredFraction(G) {
  let count = 0;
  for (let i = 0; i < G.explored.length; i++) count += G.explored[i];
  return G.explored.length ? count / G.explored.length : 0;
}

function drawRightPanel(ctx, G) {
  const p = LAYOUT.right;
  const zone = ZONES[G.def.zone];
  drawPanel(ctx, p.x, p.y, p.w, p.h, zone.panelAccent);
  const innerX = p.x + 16;
  const innerW = p.w - 32;
  let y = p.y + 24;

  panelHeader(ctx, innerX, y, innerW - 52, 'LABYRINTH MAP', zone.accent);
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(exploredFraction(G) * 100)}% inked`, innerX + innerW, y + 0.5);
  ctx.restore();
  y += 13;
  drawMinimap(ctx, G, { x: innerX, y, w: innerW, h: 128 });
  y += 138;

  const legend = [
    ['#ffffff', 'You'], ['#ffd76a', 'Exit'], ['#ffb347', 'Key'],
    ['#ff5a5a', 'Hunter'], ['#8fe388', 'Gate'], ['#ff5fd2', 'Portal'],
  ];
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.textAlign = 'left';
  legend.forEach(([color, label], i) => {
    const lx = innerX + (i % 3) * 66;
    const ly = y + Math.floor(i / 3) * 18;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(lx + 4, ly - 3.5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(232,221,201,0.92)';
    ctx.fillText(label, lx + 12, ly);
  });
  ctx.restore();
  y += 38;

  panelHeader(ctx, innerX, y, innerW, 'THREAT', zone.accent);
  y += 13;
  const near = nearestSentry(G);
  const dist = near ? near.dist : 99;
  const frac = Math.max(0, Math.min(1, 1 - (dist - 1) / 9));
  const grad = ctx.createLinearGradient(innerX, 0, innerX + innerW, 0);
  grad.addColorStop(0, '#8fe388');
  grad.addColorStop(0.55, '#ffb347');
  grad.addColorStop(1, '#ff5a5a');
  bar(ctx, innerX, y, innerW, 12, frac, grad);
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.textAlign = 'left';
  ctx.fillStyle = dist < 3 ? '#ffb3b3' : 'rgba(232,221,201,0.92)';
  const nearName = near
    ? (near.sentry.kind === 'boss' && G.bossDef ? 'Boss' : SENTRY_NAMES[near.sentry.kind])
    : null;
  const threatText = !near ? 'No hunter in this maze'
    : dist < 2.2 ? `${nearName} is on you — RUN!`
    : dist < 5 ? `${nearName} ${dist.toFixed(1)} cells away`
    : 'The corridors feel quiet… for now';
  ctx.fillText(truncate(ctx, threatText, innerW), innerX, y + 26);
  ctx.restore();
  y += 38;

  // Escape streak: grows while a hunter breathes down your neck.
  panelHeader(ctx, innerX, y, innerW - 44, 'ESCAPE STREAK', zone.accent);
  ctx.save();
  ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = G.streakCount >= 3 ? '#ffd76a' : '#f2e7c9';
  ctx.textAlign = 'right';
  ctx.fillText(`x${G.streakCount}`, innerX + innerW, y + 1);
  ctx.restore();
  y += 12;
  bar(ctx, innerX, y, innerW, 11, Math.min(1, G.streakCount / 8),
    G.streakCount >= 5 ? '#ffd76a' : '#e08a3c');
  ctx.save();
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText(`Near misses ${G.nearMissTotal} · best streak x${G.bestStreak}`, innerX, y + 24);
  ctx.restore();
  y += 36;

  // Combo multiplier + firefly rescue: the two R3 systems, one tidy block.
  panelHeader(ctx, innerX, y, innerW - 52, 'COMBO', zone.accent);
  ctx.save();
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = (G.comboMult || 1) >= 5 ? '#ffd76a'
    : (G.comboMult || 1) >= 2 ? '#ffb3d9' : '#f2e7c9';
  ctx.textAlign = 'right';
  ctx.fillText(`×${G.comboMult || 1}`, innerX + innerW, y + 1);
  ctx.restore();
  y += 11;
  bar(ctx, innerX, y, innerW, 11,
    Math.max(0, Math.min(1, (G.comboT || 0) / TUNING.comboWindow)),
    (G.comboMult || 1) >= 5 ? '#ffd76a' : '#e08ab8');
  y += 25;
  ctx.save();
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#d8ff8a';
  ctx.textAlign = 'left';
  const flyTotal = (G.maze.fireflies || []).length || TUNING.firefliesPerLevel;
  ctx.fillText(`FIREFLIES ${G.firefliesGot || 0}/${flyTotal}`, innerX, y + 4);
  for (let i = 0; i < flyTotal; i++) {
    const fx = innerX + innerW - 10 - (flyTotal - 1 - i) * 19;
    const lit = i < (G.firefliesGot || 0);
    if (lit) {
      const glow = ctx.createRadialGradient(fx, y, 1, fx, y, 11);
      glow.addColorStop(0, 'rgba(230,255,160,0.9)');
      glow.addColorStop(1, 'rgba(216,255,138,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(fx, y, 11, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = lit ? '#f4ffb8' : 'rgba(170,180,204,0.45)';
    ctx.beginPath(); ctx.arc(fx, y, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = lit ? 'rgba(216,255,138,0.9)' : 'rgba(140,150,175,0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(fx, y, 7, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  y += 18;

  // Ghost rival race.
  panelHeader(ctx, innerX, y, innerW, 'GHOST RIVAL', zone.accent);
  y += 12;
  if (G.rival) {
    ctx.save();
    ctx.font = FONTS.tiny;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('YOU', innerX, y + 9);
    ctx.fillStyle = '#aee6ff';
    ctx.fillText('WREN', innerX, y + 27);
    ctx.restore();
    bar(ctx, innerX + 34, y, innerW - 70, 10, G.playerProgress || 0, '#ffd76a');
    bar(ctx, innerX + 34, y + 18, innerW - 70, 10, G.rival.progress, '#7fe8ff');
    ctx.save();
    ctx.font = FONTS.hudSmall;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`${Math.round((G.playerProgress || 0) * 100)}%`, innerX + innerW, y + 9);
    ctx.fillStyle = '#aee6ff';
    ctx.fillText(G.rival.done ? 'OUT!' : `${Math.round(G.rival.progress * 100)}%`, innerX + innerW, y + 27);
    ctx.restore();
    y += 40;
  } else {
    ctx.save();
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(G.def.boss ? 'The boss holds this gate alone' : 'No rival on this level — breathe', innerX, y + 12);
    ctx.restore();
    y += 28;
  }

  panelHeader(ctx, innerX, y, innerW, 'THE DESCENT — 6 ZONES', zone.accent);
  y += 19;
  ZONES.forEach((z, zi) => {
    const levelsHere = LEVELS.map((l, i) => [l, i]).filter(([l]) => l.zone === zi);
    ctx.save();
    ctx.font = zi === G.def.zone ? FONTS.hud : FONTS.hudSmall;
    ctx.fillStyle = zi === G.def.zone ? z.accent : 'rgba(210,200,180,0.62)';
    ctx.textAlign = 'left';
    ctx.fillText(ZONE_SHORT[zi], innerX, y);
    ctx.restore();
    levelsHere.forEach(([lvl, li], k) => {
      const pxp = innerX + innerW - 10 - (levelsHere.length - 1 - k) * 21;
      ctx.save();
      ctx.beginPath(); ctx.arc(pxp, y - 4, 7.6, 0, Math.PI * 2);
      ctx.fillStyle = li < G.levelIndex ? z.panelAccent
        : li === G.levelIndex ? '#ffd76a' : 'rgba(255,255,255,0.10)';
      ctx.fill();
      ctx.strokeStyle = lvl.boss ? '#ff8a8a' : li === G.levelIndex ? '#fff3c4' : 'rgba(201,164,92,0.45)';
      ctx.lineWidth = lvl.boss || li === G.levelIndex ? 1.8 : 1;
      ctx.stroke();
      ctx.font = FONTS.tiny;
      ctx.fillStyle = li <= G.levelIndex ? '#1a1408' : 'rgba(232,221,201,0.8)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(li < G.levelIndex ? '✓' : lvl.boss ? '♛' : String(li + 1), pxp, y - 3.5);
      ctx.restore();
    });
    y += 20;
  });
}

function drawBottomBar(ctx, G) {
  const barBox = LAYOUT.bottom;
  const zone = ZONES[G.def.zone];
  drawPanel(ctx, barBox.x, barBox.y, barBox.w, barBox.h, zone.panelAccent);

  const oilX = barBox.x + 18;
  drawLanternIcon(ctx, oilX + 14, barBox.y + 36, 15);
  ctx.save();
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN OIL', oilX + 36, barBox.y + 22);
  ctx.restore();
  const oilGrad = ctx.createLinearGradient(oilX + 36, 0, oilX + 176, 0);
  oilGrad.addColorStop(0, '#e05a2e');
  oilGrad.addColorStop(0.5, '#ffb347');
  oilGrad.addColorStop(1, '#ffd76a');
  bar(ctx, oilX + 36, barBox.y + 29, 140, 14, Math.max(0, Math.min(1, G.oil / 100)), oilGrad);
  ctx.save();
  ctx.font = FONTS.hud;
  ctx.fillStyle = G.oil < 25 ? '#ffb3b3' : '#ffe9a8';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(G.oil)}%`, oilX + 184, barBox.y + 41);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.8)';
  ctx.fillText(G.oil < 25 ? 'Find a brazier!' : 'Braziers refill oil', oilX + 36, barBox.y + 62);
  ctx.restore();
  divider(ctx, barBox.x + 252, barBox.y + 12, 64);

  // Eight-tool hotbar.
  const slot = 56;
  const startX = barBox.x + 268;
  TOOLS.forEach((tool, i) => {
    const sx = startX + i * (slot + 8);
    const sy = barBox.y + 14;
    const status = toolStatus(G, tool.id);
    ctx.save();
    ctx.fillStyle = status.active ? 'rgba(127,232,255,0.20)'
      : status.ready ? 'rgba(255,215,106,0.10)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, sx, sy, slot, slot + 4, 9);
    ctx.fill();
    ctx.strokeStyle = status.active ? '#7fe8ff'
      : status.ready ? 'rgba(232,200,122,0.85)' : 'rgba(140,140,160,0.35)';
    ctx.lineWidth = status.ready || status.active ? 2 : 1.2;
    roundRect(ctx, sx, sy, slot, slot + 4, 9);
    ctx.stroke();
    ctx.restore();
    drawToolIcon(ctx, tool.id, sx + slot / 2, sy + 21, 13.5);
    ctx.save();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = '#f2e7c9';
    ctx.textAlign = 'center';
    ctx.fillText(tool.short, sx + slot / 2, sy + 44);
    ctx.fillStyle = status.active ? '#7fe8ff' : status.ready ? '#8fe388' : '#ffb3b3';
    ctx.fillText(status.text, sx + slot / 2, sy + 55);
    ctx.fillStyle = '#1c2440';
    roundRect(ctx, sx + 3, sy + 3, 14, 14, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,200,122,0.7)';
    ctx.lineWidth = 1;
    roundRect(ctx, sx + 3, sy + 3, 14, 14, 4);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = FONTS.hudSmall;
    ctx.fillText(String(i + 1), sx + 10, sy + 14);
    ctx.restore();
  });
  const ctrlX = startX + 8 * (slot + 8) + 6;
  divider(ctx, ctrlX - 12, barBox.y + 12, 64);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('CONTROLS', ctrlX, barBox.y + 24);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(232,221,201,0.92)';
  ctx.fillText('WASD / Arrows move · Q compass · E crumbs · SPACE breaker · F flash', ctrlX, barBox.y + 44);
  ctx.fillText('R leap · V smoke · B echo bell · X oil slick · 1–8 tools · P pause · M mute', ctrlX, barBox.y + 62);
  ctx.restore();
}

// Boss guard bar across the top of the maze viewport.
export function drawBossBar(ctx, G) {
  if (!G.def.boss || !G.bossDef) return;
  const boss = bossSentry(G);
  const view = LAYOUT.maze;
  const w = 468, h = 48;
  const x = view.x + (view.w - w) / 2;
  const y = view.y + 10;
  ctx.save();
  ctx.fillStyle = 'rgba(10,8,20,0.88)';
  roundRect(ctx, x, y, w, h, 9);
  ctx.fill();
  ctx.strokeStyle = '#ff8a8a';
  ctx.lineWidth = 1.8;
  roundRect(ctx, x, y, w, h, 9);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '700 15px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#ffd7d7';
  ctx.fillText(boss ? G.bossDef.name : `${G.bossDef.name} — BANISHED!`, view.x + view.w / 2, y + 19);
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(232,221,201,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('GUARD', x + 14, y + 38);
  const guard = boss ? boss.guard : 0;
  const phase = boss ? boss.bossPhase : 3;
  bar(ctx, x + 58, y + 28, w - 170, 12, guard / BOSS_MAX_GUARD,
    guard > 66 ? '#ff5a5a' : guard > 33 ? '#ffb347' : '#ffd76a',
    'rgba(255,255,255,0.12)');
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = '#ffb3b3';
  ctx.textAlign = 'right';
  ctx.fillText(`PHASE ${phase}/3`, x + w - 14, y + 38);
  ctx.restore();
}

// Medal / charm toasts stacked at the maze viewport's lower left.
export function drawToasts(ctx, G) {
  const view = LAYOUT.maze;
  const toasts = (G.toasts || []).slice(-3);
  toasts.forEach((toast, i) => {
    const w = 318, h = 46;
    const x = view.x + 14;
    const y = view.y + view.h - 14 - h - i * (h + 8);
    const alpha = Math.min(1, toast.t / 0.25, Math.max(0, (toast.dur - toast.t) / 0.4));
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(12,14,28,0.92)';
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = toast.color || '#ffd76a';
    ctx.lineWidth = 1.8;
    roundRect(ctx, x, y, w, h, 8);
    ctx.stroke();
    if (toast.medal) drawMedalIcon(ctx, toast.medal, x + 28, y + 25, 13, true);
    else if (toast.charm) drawCharmIcon(ctx, toast.charm, x + 28, y + 23, 13, true);
    ctx.textAlign = 'left';
    ctx.font = FONTS.hud;
    ctx.fillStyle = toast.color || '#ffe9a8';
    ctx.fillText(truncate(ctx, toast.title, w - 66), x + 54, y + 20);
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = 'rgba(232,221,201,0.92)';
    ctx.fillText(truncate(ctx, toast.sub || '', w - 66), x + 54, y + 37);
    ctx.restore();
  });
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// Shrine dilemma: two choice cards across the BOTTOM of the live maze
// (R3) — the chase stays visible and bright above them, no dark modal.
export function drawShrineModal(ctx, G) {
  const modal = G.shrineModal;
  if (!modal) return;
  const view = LAYOUT.maze;
  ctx.save();
  const w = view.w - 28, h = 196;
  const x = view.x + 14;
  const y = view.y + view.h - h - 12;
  ctx.fillStyle = 'rgba(10,10,24,0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = '#b18cff';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '700 21px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#e9dcff';
  ctx.fillText(`✦ ${modal.dilemma.title}`, x + 20, y + 32);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(232,221,201,0.92)';
  ctx.textAlign = 'right';
  ctx.fillText('Every blessing is chained to a curse — press 1 or 2', x + w - 20, y + 31);

  modal.dilemma.choices.forEach((choice, i) => {
    const cw = (w - 52) / 2, ch = 132;
    const cxp = x + 16 + i * (cw + 20);
    const cyp = y + 48;
    const hover = G.mouse.x >= cxp && G.mouse.x <= cxp + cw && G.mouse.y >= cyp && G.mouse.y <= cyp + ch;
    G.buttons.push({ x: cxp, y: cyp, w: cw, h: ch, action: `shrine${i}` });
    ctx.save();
    ctx.fillStyle = hover ? 'rgba(90,67,144,0.42)' : 'rgba(255,255,255,0.05)';
    roundRect(ctx, cxp, cyp, cw, ch, 10);
    ctx.fill();
    ctx.strokeStyle = hover ? '#d9c6ff' : 'rgba(177,140,255,0.65)';
    ctx.lineWidth = hover ? 2.4 : 1.6;
    roundRect(ctx, cxp, cyp, cw, ch, 10);
    ctx.stroke();
    // key badge
    ctx.fillStyle = '#2a1850';
    roundRect(ctx, cxp + 12, cyp + 12, 30, 30, 7);
    ctx.fill();
    ctx.strokeStyle = '#b18cff';
    ctx.lineWidth = 1.4;
    roundRect(ctx, cxp + 12, cyp + 12, 30, 30, 7);
    ctx.stroke();
    ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e9dcff';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), cxp + 27, cyp + 33);
    ctx.font = '700 15px Georgia, "Times New Roman", serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(i === 0 ? 'THE EMBER PATH' : 'THE SHADOW PATH', cxp + cw / 2 + 12, cyp + 33);

    ctx.textAlign = 'left';
    ctx.font = FONTS.tiny;
    ctx.fillStyle = '#8fe388';
    ctx.fillText('✦ BLESSING', cxp + 20, cyp + 58);
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#eaffea';
    wrapText(ctx, choice.blessing, cw - 40).slice(0, 2).forEach((line, li) => {
      ctx.fillText(line, cxp + 20, cyp + 78 + li * 18);
    });
    ctx.font = FONTS.tiny;
    ctx.fillStyle = '#ff8a8a';
    ctx.fillText('† CURSE', cxp + 20, cyp + 104);
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffe3e3';
    wrapText(ctx, choice.curse, cw - 40).slice(0, 1).forEach((line) => {
      ctx.fillText(line, cxp + 20, cyp + 123);
    });
    ctx.restore();
  });

  ctx.restore();
}

// Big centre callout with a ribbon banner, SQUALL LINE style. Drops below
// the boss bar on boss gates so nothing overlaps.
export function drawCallout(ctx, G) {
  const c = G.callout;
  if (!c) return;
  const view = LAYOUT.maze;
  const age = c.t;
  const scaleIn = Math.min(1, age / 0.22);
  const ease = 1 - Math.pow(1 - scaleIn, 3);
  const fadeOut = c.dur - age < 0.35 ? Math.max(0, (c.dur - age) / 0.35) : 1;
  const cx = view.x + view.w / 2;
  const cy = view.y + (G.def.boss ? 106 : 80);
  ctx.save();
  ctx.globalAlpha = fadeOut;
  ctx.translate(cx, cy);
  ctx.scale(0.82 + ease * 0.18, 0.82 + ease * 0.18);
  ctx.font = FONTS.callout;
  const tw = ctx.measureText(c.text).width;
  ctx.font = FONTS.hud;
  const subW = c.sub ? ctx.measureText(c.sub).width : 0;
  ctx.font = FONTS.callout;
  const bw = Math.min(view.w - 70, Math.max(tw, subW) + 92);
  const bh = c.sub ? 84 : 66;
  ctx.fillStyle = 'rgba(84,58,8,0.92)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * (bw / 2 - 6), -bh / 2 + 8);
    ctx.lineTo(side * (bw / 2 + 30), -bh / 2 + 16);
    ctx.lineTo(side * (bw / 2 + 20), 0);
    ctx.lineTo(side * (bw / 2 + 30), bh / 2 - 16);
    ctx.lineTo(side * (bw / 2 - 6), bh / 2 - 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(12,14,28,0.88)';
  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 10);
  ctx.fill();
  ctx.strokeStyle = c.color || '#ffd76a';
  ctx.lineWidth = 2.2;
  roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 10);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1;
  roundRect(ctx, -bw / 2 + 4, -bh / 2 + 4, bw - 8, bh - 8, 8);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillText(c.text, 0, (c.sub ? -14 : 1) + 3);
  ctx.fillStyle = c.color || '#ffe9a8';
  ctx.fillText(c.text, 0, c.sub ? -14 : 1);
  if (c.sub) {
    ctx.font = FONTS.hud;
    ctx.fillStyle = 'rgba(242,231,201,0.95)';
    ctx.fillText(c.sub, 0, 20);
  }
  ctx.restore();
}

// Mode chip (top-left of the viewport) and the shifting-gate / portal
// chips (top-right): the R4 systems, always readable at a glance.
function drawChips(ctx, G) {
  const view = LAYOUT.maze;
  const mode = MODE_BY_ID[G.mode] || MODE_BY_ID.campaign;
  const chip = (x, y, text, fg, border, alignRight = false) => {
    ctx.save();
    ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(text).width + 24;
    const cxp = alignRight ? x - w : x;
    ctx.fillStyle = 'rgba(10,12,24,0.88)';
    roundRect(ctx, cxp, y, w, 27, 13);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.6;
    roundRect(ctx, cxp, y, w, 27, 13);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cxp + w / 2, y + 14);
    ctx.restore();
    return w;
  };
  chip(view.x + 12, view.y + 12,
    `${mode.glyph} ${mode.short} · ${stageLabel(G.mode, G.stage).replace(/^(LEVEL|DAILY GATE|BOSS RUSH GATE|DEPTH) /, (m) => (m === 'DEPTH ' ? 'DEPTH ' : ''))}`,
    '#ffe9a8', 'rgba(232,200,122,0.85)');
  let chipY = view.y + 12;
  if ((G.maze.gates || []).length > 0) {
    const secs = Math.ceil(gateCountdown(G));
    chip(view.x + view.w - 12, chipY, `⚿ GATES SHIFT 0:0${secs}`,
      secs <= 2 ? '#ffb347' : '#8fe388', secs <= 2 ? '#ffb347' : 'rgba(143,227,136,0.8)', true);
    chipY += 34;
  }
  if (G.maze.portals) {
    const ready = (G.portalCd || 0) <= 0;
    chip(view.x + view.w - 12, chipY,
      ready ? '◐ PORTAL READY' : `◐ PORTAL ${Math.ceil(G.portalCd)}s`,
      ready ? '#aef4ff' : 'rgba(200,190,160,0.85)',
      ready ? 'rgba(53,224,255,0.85)' : 'rgba(140,140,160,0.5)', true);
  }
}

export function drawHUD(ctx, G) {
  drawTopBar(ctx, G);
  drawLeftPanel(ctx, G);
  drawRightPanel(ctx, G);
  drawBottomBar(ctx, G);
  drawBossBar(ctx, G);
  drawChips(ctx, G);
  if (!G.shrineModal) drawCallout(ctx, G);
  drawToasts(ctx, G);
  drawShrineModal(ctx, G);
  if (G.paused) {
    ctx.save();
    ctx.fillStyle = 'rgba(6,8,18,0.62)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.font = FONTS.callout;
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', 640, 340);
    ctx.font = FONTS.hud;
    ctx.fillStyle = '#f2e7c9';
    ctx.fillText('Press P to keep descending', 640, 378);
    ctx.restore();
  }
}
