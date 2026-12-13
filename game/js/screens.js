// Screens: the title (four modes, eight tools, six zones), the
// between-level descent card with boss/rival warnings, and the results
// screen — grade medal, twelve stat cells, charms row, THE ESCAPE path
// map, the twenty-four-medal wall, per-zone time bars, WHAT HAPPENED log.

import { ZONES, LEVELS, formatTime, formatScore } from './config.js';
import {
  FONTS, drawPanel, panelHeader, roundRect, drawPill,
  drawKeeper, drawWarden, drawStalker, drawWraith, drawBoss,
  drawLanternIcon, drawGemIcon, drawKeyIcon, drawHeartIcon, drawToolIcon,
  drawCharmIcon, drawMedalIcon,
} from './render.js';
import { TOOLS } from './player.js';
import { CHARM_BY_ID } from './charms.js';
import { MEDALS } from './medals.js';
import { bossForZone } from './bosses.js';
import { MODES, MODE_BY_ID, stageLabel } from './modes.js';

export function drawButton(ctx, G, x, y, w, h, label, action, primary = false) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  G.buttons.push({ x, y, w, h, action });
  ctx.save();
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  if (primary) {
    grad.addColorStop(0, hover ? '#ffd76a' : '#e8b84e');
    grad.addColorStop(1, hover ? '#e09a2e' : '#c47f22');
  } else {
    grad.addColorStop(0, hover ? '#2c3557' : '#1c2440');
    grad.addColorStop(1, hover ? '#1c2440' : '#121830');
  }
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = primary ? '#fff3c4' : 'rgba(232,200,122,0.75)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = primary ? '#2a1c04' : '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function truncate(ctx, text, maxW) {
  let t = text;
  while (t.length > 3 && ctx.measureText(t).width > maxW) t = t.slice(0, -2);
  return t === text ? t : `${t.trimEnd()}…`;
}

// Stylised labyrinth emblem: concentric broken rings with a golden path.
function drawLabyrinthEmblem(ctx, cx, cy, radius, time) {
  ctx.save();
  ctx.translate(cx, cy);
  const rings = 6;
  for (let i = rings; i >= 1; i--) {
    const r = (radius / rings) * i;
    const gapAt = (i * 1.93) % (Math.PI * 2);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(94,116,196,0.5)' : 'rgba(201,164,92,0.55)';
    ctx.lineWidth = radius / rings * 0.52;
    ctx.beginPath();
    ctx.arc(0, 0, r, gapAt + 0.42, gapAt + Math.PI * 2 - 0.42);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,215,106,0.9)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.lineDashOffset = -time * 26;
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 7.4; a += 0.08) {
    const r = radius * (1 - a / (Math.PI * 8.6));
    const x = Math.cos(a + 0.8) * r;
    const y = Math.sin(a + 0.8) * r;
    if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 44);
  glow.addColorStop(0, 'rgba(255,215,106,0.75)');
  glow.addColorStop(1, 'rgba(255,215,106,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawTitle(ctx, G) {
  const bg = ctx.createRadialGradient(430, 330, 90, 430, 330, 900);
  bg.addColorStop(0, '#1a2040');
  bg.addColorStop(0.55, '#10142c');
  bg.addColorStop(1, '#07080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);

  drawLabyrinthEmblem(ctx, 356, 352, 272, G.time);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = FONTS.title;
  ctx.fillStyle = 'rgba(84,44,8,0.9)';
  ctx.fillText('LANTERNFALL', 356, 132);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('LANTERNFALL', 356, 128);
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#c9d6ea';
  ctx.fillText('E S C A P E   T H E   S U N K E N   L A B Y R I N T H', 356, 160);
  ctx.strokeStyle = 'rgba(201,164,92,0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(120, 182); ctx.lineTo(592, 182); ctx.stroke();
  ctx.fillStyle = '#e8c87a';
  ctx.save(); ctx.translate(356, 182); ctx.rotate(Math.PI / 4); ctx.fillRect(-5, -5, 10, 10); ctx.restore();
  ctx.restore();

  drawKeeper(ctx, 356, 372, 2.5, {
    facing: 'E', bob: Math.sin(G.time * 2.2) * 3, time: G.time,
    lanternSwing: G.time * 1.6,
  });
  drawPill(ctx, 356, 452, 'THE LANTERN KEEPER');
  drawWarden(ctx, 148, 300, 1.7, { facing: 'E', time: G.time, chasing: true });
  drawPill(ctx, 148, 352, 'WARDEN', { bg: 'rgba(74,16,24,0.88)', fg: '#ffb3b3' });
  drawStalker(ctx, 566, 292, 1.7, { facing: 'W', time: G.time + 2 });
  drawPill(ctx, 566, 344, 'STALKER', { bg: 'rgba(74,16,24,0.88)', fg: '#ffb3b3' });
  drawBoss(ctx, 540, 478, 1.05, bossForZone(2), { facing: 'W', time: G.time, phase: 2 });
  drawPill(ctx, 540, 548, 'DROWNED BELLKEEPER', { bg: 'rgba(74,16,24,0.9)', fg: '#ffd7d7' });
  drawKeyIcon(ctx, 168, 492, 17, '#ffb347');
  drawPill(ctx, 168, 528, 'FIND THE KEYS');
  drawGemIcon(ctx, 262, 540, 13, '#6ee7ff');
  drawGemIcon(ctx, 452, 548, 11, '#c99aff');

  const px = 716, pw = 548;
  drawPanel(ctx, px, 30, pw, 218, '#e8c87a');
  panelHeader(ctx, px + 22, 54, pw - 44, 'HOW TO PLAY', '#ffe9a8');
  const howLines = [
    ['Move', 'WASD / Arrow keys — turns are buffered, reverse is instant'],
    ['Goal', 'Find every key, unlock the golden exit portal, escape'],
    ['Lantern', 'Oil burns as you walk. Braziers and flasks refill it'],
    ['Map', 'The labyrinth map inks in as you explore — trust it'],
    ['Gates', 'Shifting gates flip every 8s — slip through before they shut'],
    ['Portals', 'Cyan ⇄ magenta portal pairs fold dead ends together'],
    ['Danger', 'Wardens patrol, stalkers hunt by scent, wraiths ignore walls'],
    ['Combo', 'Chain gems, keys and near misses for x2 / x3 / x5 score'],
  ];
  ctx.save();
  ctx.textAlign = 'left';
  howLines.forEach(([label, text], i) => {
    const y = 79 + i * 22.5;
    ctx.font = FONTS.hud;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(label, px + 22, y);
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = '#e8ddc9';
    ctx.fillText(text, px + 128, y);
  });
  ctx.restore();

  drawPanel(ctx, px, 258, pw, 196, '#e8c87a');
  panelHeader(ctx, px + 22, 282, pw - 44, 'EIGHT TOOLS THAT CHANGE THE ROUTE', '#ffe9a8');
  TOOLS.forEach((tool, i) => {
    const tx = px + 22 + (i % 4) * 132;
    const ty = 294 + Math.floor(i / 4) * 80;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    roundRect(ctx, tx, ty, 122, 72, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, tx, ty, 122, 72, 8);
    ctx.stroke();
    ctx.restore();
    drawToolIcon(ctx, tool.id, tx + 61, ty + 23, 14);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = '#f2e7c9';
    ctx.fillText(tool.name, tx + 61, ty + 50);
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.9)';
    ctx.fillText(tool.key, tx + 61, ty + 64);
    ctx.restore();
  });

  drawPanel(ctx, px, 464, pw, 118, '#e8c87a');
  panelHeader(ctx, px + 22, 486, pw - 44, 'FOUR MODES — PRESS 1–4 OR CLICK', '#ffe9a8');
  MODES.forEach((mode, mi) => {
    const mx = px + 16 + mi * 132;
    const my = 496;
    const selected = (G.mode || 'campaign') === mode.id;
    const hover = G.mouse.x >= mx && G.mouse.x <= mx + 124 && G.mouse.y >= my && G.mouse.y <= my + 56;
    G.buttons.push({ x: mx, y: my, w: 124, h: 56, action: `mode:${mode.id}` });
    ctx.save();
    ctx.fillStyle = selected ? 'rgba(255,215,106,0.20)' : hover ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.045)';
    roundRect(ctx, mx, my, 124, 56, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd76a' : 'rgba(201,164,92,0.45)';
    ctx.lineWidth = selected ? 2.4 : 1.2;
    roundRect(ctx, mx, my, 124, 56, 8);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = selected ? '#ffe9a8' : '#f2e7c9';
    ctx.fillText(`${mi + 1} ${mode.glyph}`, mx + 62, my + 19);
    ctx.font = '700 11.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(mode.short, mx + 62, my + 36);
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.9)';
    ctx.fillText(truncate(ctx, mode.desc, 116), mx + 62, my + 50);
    ctx.restore();
  });
  ZONES.forEach((z, zi) => {
    const zx = px + 16 + zi * 88;
    ctx.save();
    ctx.fillStyle = z.wallTop;
    roundRect(ctx, zx, 558, 82, 17, 4);
    ctx.fill();
    ctx.fillStyle = z.accent;
    ctx.fillRect(zx, 558, 82, 3);
    ctx.font = '700 8.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(['EMBER', 'VERDANT', 'FLOODED', 'CRYSTAL', 'OBSERVATORY', 'VOID'][zi], zx + 41, 570);
    ctx.restore();
  });

  drawButton(ctx, G, 716, 594, 330, 58, '▶  START THE DESCENT', 'start', true);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#e8ddc9';
  ctx.fillText(G.best > 0 ? `Best score: ${formatScore(G.best)}` : 'No keeper has escaped yet. Be the first.', 716, 682);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.fillText('or press ENTER', 1076, 628);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = FONTS.hud;
  ctx.fillStyle = 'rgba(232,221,201,0.92)';
  ctx.fillText('4 modes · 24 levels · 6 bosses · 8 tools · 18 charms · 24 medals', 356, 638);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.8)';
  ctx.fillText('Shifting gates · portal pairs · firefly rescue · combo chains · ghost rival', 356, 664);
  ctx.restore();
}

// Between-level card, drawn over the dimmed maze.
export function drawLevelCard(ctx, G) {
  const zone = ZONES[G.def.zone];
  ctx.save();
  ctx.fillStyle = 'rgba(6,8,18,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  const w = 640, h = 344;
  const x = (1280 - w) / 2, y = (720 - h) / 2 - 16;
  drawPanel(ctx, x, y, w, h, zone.panelAccent);
  ctx.textAlign = 'center';
  ctx.font = FONTS.hud;
  ctx.fillStyle = zone.accent;
  ctx.fillText(`${(MODE_BY_ID[G.mode] || MODE_BY_ID.campaign).name} — ${stageLabel(G.mode, G.stage)} — ${zone.name.toUpperCase()}`, 640, y + 42);
  ctx.font = '700 44px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(84,44,8,0.9)';
  ctx.fillText(G.def.name, 640, y + 95);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(G.def.name, 640, y + 92);
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e8ddc9';
  ctx.fillText(truncate(ctx, G.whatsNew || G.def.whatsNew, w - 70), 640, y + 124);
  if (G.def.boss && G.bossDef) {
    drawPill(ctx, 640, y + 148, `♛ BOSS GATE — ${G.bossDef.name} · ${G.bossDef.epithet}`, {
      bg: 'rgba(74,16,24,0.92)', fg: '#ffd7d7', font: FONTS.hudSmall,
    });
  } else if (G.def.rival) {
    drawPill(ctx, 640, y + 148, '☾ GHOST RIVAL WREN RACES YOU TO THE EXIT', {
      bg: 'rgba(10,44,64,0.92)', fg: '#aee6ff', font: FONTS.hudSmall,
    });
  }

  const stats = [
    ['MAZE', `${G.maze.w} × ${G.maze.h}`],
    ['KEYS', String(G.maze.keys.length)],
    ['HUNTERS', String(G.sentries.length)],
    ['GATES', String((G.maze.gates || []).length)],
    ['PORTAL', G.maze.portals ? 'CYAN ⇄' : '—'],
    ['PAR TIME', formatTime(G.maze.parTime)],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 28 + i * 100;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, sx, y + 170, 90, 60, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, sx, y + 170, 90, 60, 8);
    ctx.stroke();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.fillText(label, sx + 45, y + 190);
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f2e7c9';
    ctx.fillText(value, sx + 45, y + 216);
    ctx.restore();
  });

  drawKeeper(ctx, x + 74, y + 282, 1.15, { facing: 'E', time: G.time, lanternSwing: G.time * 1.6 });
  if (G.def.boss && G.bossDef) {
    drawBoss(ctx, x + w - 78, y + 278, 0.95, G.bossDef, { facing: 'W', time: G.time, phase: 1 });
  } else {
    drawLanternIcon(ctx, x + w - 74, y + 278, 17);
  }
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Press ENTER or click to descend', 640, y + 282);
  const frac = Math.max(0, Math.min(1, G.cardT / 3.4));
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, x + 60, y + h - 26, w - 120, 6, 3);
  ctx.fill();
  ctx.fillStyle = zone.accent;
  roundRect(ctx, x + 60, y + h - 26, (w - 120) * frac, 6, 3);
  ctx.fill();
  ctx.restore();
}

// THE ESCAPE: the final maze fully inked, the keeper's path traced in gold.
function drawEscapeMap(ctx, G, box) {
  const maze = G.maze;
  ctx.save();
  ctx.fillStyle = '#0a0d1c';
  roundRect(ctx, box.x, box.y, box.w, box.h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,92,0.55)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, box.x, box.y, box.w, box.h, 8);
  ctx.stroke();
  ctx.beginPath();
  roundRect(ctx, box.x, box.y, box.w, box.h, 8);
  ctx.clip();
  const cs = Math.min((box.w - 16) / maze.w, (box.h - 16) / maze.h);
  const ox = box.x + (box.w - cs * maze.w) / 2;
  const oy = box.y + (box.h - cs * maze.h) / 2;
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      ctx.fillStyle = (cx + cy) % 2 === 0 ? 'rgba(232,200,122,0.20)' : 'rgba(232,200,122,0.13)';
      ctx.fillRect(ox + cx * cs, oy + cy * cs, cs, cs);
    }
  }
  ctx.strokeStyle = 'rgba(240,230,205,0.9)';
  ctx.lineWidth = Math.max(1.6, cs * 0.26);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const cell = maze.cells[cy * maze.w + cx];
      const x0 = ox + cx * cs, y0 = oy + cy * cs;
      if (cell.walls.N) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
      if (cell.walls.S) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
      if (cell.walls.W) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
      if (cell.walls.E) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
    }
  }
  ctx.stroke();
  if (G.pathTrail.length > 1) {
    ctx.strokeStyle = 'rgba(255,160,60,0.55)';
    ctx.lineWidth = Math.max(3.4, cs * 0.42);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    G.pathTrail.forEach((c, i) => {
      const px = ox + (c.x + 0.5) * cs, py = oy + (c.y + 0.5) * cs;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.stroke();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = Math.max(1.8, cs * 0.22);
    ctx.stroke();
  }
  const mark = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cs, oy + (cy + 0.5) * cs, r, 0, Math.PI * 2);
    ctx.fill();
  };
  mark(maze.start.x, maze.start.y, '#8fe388', Math.max(3.4, cs * 0.34));
  maze.keys.forEach((key, i) => mark(key.x, key.y, G.keyColors[i], Math.max(2.8, cs * 0.28)));
  for (const sh of maze.shrines || []) mark(sh.x, sh.y, '#b18cff', Math.max(2.8, cs * 0.28));
  for (const portal of maze.portals || []) {
    mark(portal.x, portal.y, portal.color === 'cyan' ? '#35e0ff' : '#ff5fd2', Math.max(3.2, cs * 0.34));
  }
  for (const gate of maze.gates || []) {
    mark((gate.ax + gate.bx) / 2, (gate.ay + gate.by) / 2, '#8fe388', Math.max(2.4, cs * 0.24));
  }
  const ex = ox + (maze.exit.x + 0.5) * cs, ey = oy + (maze.exit.y + 0.5) * cs;
  const r = Math.max(5, cs * 0.5);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(ex, ey - r); ctx.lineTo(ex + r, ey); ctx.lineTo(ex, ey + r); ctx.lineTo(ex - r, ey);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(84,58,8,0.9)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

export function drawResults(ctx, G) {
  const R = G.results;
  const bg = ctx.createRadialGradient(640, 300, 100, 640, 300, 920);
  bg.addColorStop(0, R.escaped ? '#1d2138' : '#241a30');
  bg.addColorStop(1, '#07080f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 48px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(40,24,60,0.95)';
  ctx.fillText(R.escaped ? 'ESCAPED THE LABYRINTH!' : 'THE DARK KEEPS YOU', 640, 66);
  ctx.fillStyle = R.escaped ? '#ffe9a8' : '#e8b3ff';
  ctx.fillText(R.escaped ? 'ESCAPED THE LABYRINTH!' : 'THE DARK KEEPS YOU', 640, 62);
  ctx.font = FONTS.hud;
  ctx.fillStyle = 'rgba(232,221,201,0.92)';
  const modeName = (MODE_BY_ID[R.mode || G.mode] || MODE_BY_ID.campaign).name;
  ctx.fillText(
    R.escaped
      ? `${modeName} complete — one lantern still burning.`
      : `${modeName} — the lantern went out after ${R.levelsCleared} gate${R.levelsCleared === 1 ? '' : 's'}. The maze keeps its secrets.`,
    640, 90,
  );
  ctx.restore();

  // Left: grade medal + score + twelve stats + charms row.
  drawPanel(ctx, 36, 104, 384, 476, '#e8c87a');
  const medalX = 132, medalY = 212;
  ctx.save();
  const medalGrad = ctx.createRadialGradient(medalX - 13, medalY - 15, 6, medalX, medalY, 60);
  const medalColors = { S: ['#fff3c4', '#e8b84e'], A: ['#ffe9a8', '#d99a35'], B: ['#dfe6f2', '#8fa3c4'], C: ['#f2d7b8', '#b07a45'] };
  const [mc0, mc1] = medalColors[R.grade] || medalColors.C;
  medalGrad.addColorStop(0, mc0);
  medalGrad.addColorStop(1, mc1);
  ctx.fillStyle = '#8e2f26';
  ctx.beginPath();
  ctx.moveTo(medalX - 24, medalY - 48); ctx.lineTo(medalX - 6, medalY - 32);
  ctx.lineTo(medalX - 13, medalY - 78); ctx.lineTo(medalX - 35, medalY - 72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(medalX + 24, medalY - 48); ctx.lineTo(medalX + 6, medalY - 32);
  ctx.lineTo(medalX + 13, medalY - 78); ctx.lineTo(medalX + 35, medalY - 72);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(medalX, medalY, 56, 0, Math.PI * 2);
  ctx.fillStyle = medalGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(84,58,8,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath(); ctx.arc(medalX, medalY, 46, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(84,58,8,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = '700 58px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#4a3208';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(R.grade, medalX, medalY + 3);
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(74,50,8,0.85)';
  ctx.fillText('GRADE', medalX, medalY + 34);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.fillText('FINAL SCORE', 218, 168);
  ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(formatScore(R.score), 216, 208);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = R.newBest ? '#8fe388' : 'rgba(200,190,160,0.9)';
  ctx.fillText(R.newBest ? '★ NEW BEST SCORE ★' : `Best: ${formatScore(G.best)}`, 218, 232);
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#e8ddc9';
  ctx.fillText(R.escaped ? `${modeName} escaped` : `${R.levelsCleared} gates escaped`, 218, 258);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.9)';
  ctx.fillText(`${R.medals.length}/24 medals · ${R.charms.length}/18 charms`, 218, 278);
  ctx.restore();

  const statCells = [
    ['TOTAL TIME', formatTime(R.time)],
    ['TOTAL MOVES', String(R.moves)],
    ['GEMS FOUND', String(R.gems)],
    ['KEYS FOUND', String(R.keys)],
    ['DAMAGE TAKEN', String(R.damage)],
    ['GATES ESCAPED', String(R.levelsCleared)],
    ['BOSS STUNS', String(R.bossStuns)],
    ['NEAR MISSES', String(R.nearMisses)],
    ['PORTALS USED', String(R.portals || 0)],
    ['GATE SLIPS', String(R.gateSlips || 0)],
    ['FIREFLIES FREED', String(R.fireflies || 0)],
    ['BEST COMBO', `×${R.bestCombo || 1}`],
  ];
  statCells.forEach(([label, value], i) => {
    const sx = 54 + (i % 4) * 90;
    const sy = 300 + Math.floor(i / 4) * 64;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, sx, sy, 84, 56, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.38)';
    ctx.lineWidth = 1;
    roundRect(ctx, sx, sy, 84, 56, 8);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.fillText(truncate(ctx, label, 78), sx + 42, sy + 17);
    ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f2e7c9';
    ctx.fillText(value, sx + 42, sy + 44);
    ctx.restore();
  });

  panelHeader(ctx, 54, 506, 348, `CHARMS COLLECTED ${R.charms.length}/18`, '#ffe9a8');
  if (R.charms.length === 0) {
    ctx.save();
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText('No relics this run — dead ends remember.', 54, 534);
    ctx.restore();
  } else {
    R.charms.slice(0, 18).forEach((id, i) => {
      const charm = CHARM_BY_ID[id];
      if (!charm) return;
      const cxp = 64 + i * 19.4;
      drawCharmIcon(ctx, charm, cxp, 532, 9, true);
    });
    ctx.save();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.9)';
    ctx.textAlign = 'left';
    const names = R.charms.map((id) => CHARM_BY_ID[id]?.name).filter(Boolean).join(' · ');
    ctx.fillText(truncate(ctx, names, 348), 54, 560);
    ctx.restore();
  }

  // Right top: THE ESCAPE map with legend and route facts in the margins.
  drawPanel(ctx, 436, 104, 808, 232, '#e8c87a');
  panelHeader(ctx, 456, 128, 560, `THE ESCAPE — LEVEL ${G.levelIndex + 1} PATH TRACED IN GOLD`, '#ffe9a8');
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.9)';
  ctx.textAlign = 'right';
  ctx.fillText(`${G.pathTrail.length} cells walked`, 1224, 128);
  ctx.restore();
  drawEscapeMap(ctx, G, { x: 456, y: 142, w: 768, h: 178 });
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.textAlign = 'left';
  const legendRows = [
    ['#8fe388', 'Start'], ['#ffb347', 'Keys'], ['#ff5fd2', 'Portals'],
    ['#ffd76a', 'Exit'], ['#ffd76a', 'Your path'],
  ];
  legendRows.forEach(([color, label], i) => {
    const ly = 178 + i * 30;
    if (label === 'Your path') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(478, ly - 4); ctx.lineTo(502, ly - 4); ctx.stroke();
    } else if (label === 'Exit') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(490, ly - 11); ctx.lineTo(497, ly - 4); ctx.lineTo(490, ly + 3); ctx.lineTo(483, ly - 4);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(490, ly - 4, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(232,221,201,0.92)';
    ctx.fillText(label, 510, ly);
  });
  ctx.textAlign = 'right';
  const facts = [
    [`${G.maze.w} × ${G.maze.h}`, 'maze cells'],
    [String(G.maze.keys.length), 'keys on the route'],
    [formatTime(G.maze.parTime), 'par time'],
    [String(G.maze.parMoves), 'par moves'],
  ];
  facts.forEach(([value, label], i) => {
    const fy = 176 + i * 40;
    ctx.font = '700 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(value, 1200, fy);
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.fillText(label.toUpperCase(), 1200, fy + 14);
  });
  ctx.restore();

  // Medals wall: all twenty-four, earned lit, unearned dim (8 × 3).
  drawPanel(ctx, 436, 348, 398, 164, '#e8c87a');
  panelHeader(ctx, 454, 370, 362, `MEDALS ${R.medals.length}/24`, '#ffe9a8');
  MEDALS.forEach((medal, i) => {
    const cxp = 452 + (i % 8) * 47 + 23;
    const cyp = 394 + Math.floor(i / 8) * 40;
    const lit = R.medals.includes(medal.id);
    drawMedalIcon(ctx, medal, cxp, cyp, 10.5, lit);
    ctx.save();
    ctx.font = '700 7.5px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = lit ? '#f2e7c9' : 'rgba(170,180,204,0.55)';
    ctx.textAlign = 'center';
    ctx.fillText(truncate(ctx, medal.name, 45), cxp, cyp + 23);
    ctx.restore();
  });

  // Per-zone time bars.
  drawPanel(ctx, 846, 348, 398, 164, '#e8c87a');
  panelHeader(ctx, 864, 370, 362, 'TIME BY ZONE', '#ffe9a8');
  const zoneTimes = R.zoneTimes || G.zoneTimes || [];
  const maxZone = Math.max(1, ...zoneTimes);
  ZONES.forEach((z, zi) => {
    const zy = 390 + zi * 20;
    const t = zoneTimes[zi] || 0;
    ctx.save();
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = t > 0 ? z.accent : 'rgba(170,180,204,0.5)';
    ctx.textAlign = 'left';
    ctx.fillText(truncate(ctx, z.name, 118), 864, zy + 9);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    roundRect(ctx, 990, zy, 180, 11, 5);
    ctx.fill();
    if (t > 0) {
      ctx.fillStyle = z.panelAccent;
      roundRect(ctx, 990, zy, Math.max(11, 180 * (t / maxZone)), 11, 5);
      ctx.fill();
    }
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = '#f2e7c9';
    ctx.textAlign = 'right';
    ctx.fillText(t > 0 ? formatTime(t) : '—', 1226, zy + 9);
    ctx.restore();
  });

  // What happened, four tidy columns.
  drawPanel(ctx, 436, 524, 808, 56, '#e8c87a');
  panelHeader(ctx, 456, 544, 300, 'WHAT HAPPENED', '#ffe9a8');
  const logLines = G.fullLog.slice(-8);
  ctx.save();
  ctx.font = FONTS.log;
  ctx.textAlign = 'left';
  logLines.forEach((entry, i) => {
    const lx = 456 + (i % 4) * 196;
    const ly = 562 + Math.floor(i / 4) * 15;
    ctx.fillStyle = 'rgba(232,200,122,0.9)';
    ctx.fillText(entry.t, lx, ly);
    ctx.fillStyle = 'rgba(232,221,201,0.94)';
    ctx.fillText(truncate(ctx, entry.text, 150), lx + 36, ly);
  });
  ctx.restore();

  drawButton(ctx, G, 36, 596, 300, 58, '↻  PLAY AGAIN', 'restart', true);
  drawButton(ctx, G, 352, 596, 200, 58, 'MENU', 'menu', false);
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('ENTER — play again · ESC — menu', 580, 630);
  drawKeeper(ctx, 1080, 626, 1.1, { facing: 'E', time: G.time, lanternSwing: G.time * 1.6 });
  drawHeartIcon(ctx, 1150, 626, 10, R.escaped);
  drawGemIcon(ctx, 1188, 626, 11, '#6ee7ff');
  drawLanternIcon(ctx, 1226, 626, 12);
  ctx.restore();
}
