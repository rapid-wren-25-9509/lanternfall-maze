// HUD: top stat bar, left objectives/tools/run-log panel, right labyrinth
// map panel (the map fills as the keeper explores), bottom hotbar, and the
// big centre callouts. Every element sits in its own aligned cell.

import { LAYOUT, ZONES, LEVELS, TUNING, formatTime, formatScore } from './config.js';
import {
  FONTS, drawPanel, panelHeader, roundRect,
  drawLanternIcon, drawGemIcon, drawHeartIcon, drawKeyIcon, drawToolIcon,
} from './render.js';
import { TOOLS } from './player.js';
import { nearestSentry, SENTRY_NAMES } from './sentries.js';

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

function drawTopBar(ctx, G) {
  const bar = LAYOUT.topBar;
  const zone = ZONES[G.def.zone];
  drawPanel(ctx, bar.x, bar.y, bar.w, bar.h, zone.panelAccent);
  drawLanternIcon(ctx, bar.x + 30, bar.y + 24, 13);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = '700 19px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('LANTERNFALL', bar.x + 52, bar.y + 22);
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.fillText('ESCAPE THE SUNKEN LABYRINTH', bar.x + 53, bar.y + 37);
  ctx.restore();
  divider(ctx, bar.x + 252, bar.y + 8, 32);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.tiny;
  ctx.fillStyle = zone.accent;
  ctx.fillText(`LEVEL ${G.levelIndex + 1} OF 10 — ${zone.name.toUpperCase()}`, bar.x + 268, bar.y + 16);
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#f2e7c9';
  ctx.fillText(G.def.name, bar.x + 268, bar.y + 36);
  ctx.restore();
  divider(ctx, bar.x + 508, bar.y + 8, 32);

  statCell(ctx, bar.x + 524, bar.y + 15, 'TIME', formatTime(G.levelTime), `/ par ${formatTime(G.maze.parTime)}`,
    G.levelTime > G.maze.parTime ? '#ffb3b3' : '#f2e7c9');
  divider(ctx, bar.x + 662, bar.y + 8, 32);
  statCell(ctx, bar.x + 678, bar.y + 15, 'MOVES', String(G.moves), `/ par ${G.maze.parMoves}`);
  divider(ctx, bar.x + 800, bar.y + 8, 32);
  statCell(ctx, bar.x + 816, bar.y + 15, 'SCORE', formatScore(G.score), '', '#ffe9a8');
  divider(ctx, bar.x + 938, bar.y + 8, 32);

  drawGemIcon(ctx, bar.x + 962, bar.y + 25, 10);
  statCell(ctx, bar.x + 978, bar.y + 15, 'GEMS', `${G.gemsGot}`, `/ ${G.maze.gems.length}`);
  divider(ctx, bar.x + 1064, bar.y + 8, 32);

  // hearts
  ctx.save();
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('LIVES', bar.x + 1080, bar.y + 15);
  for (let i = 0; i < TUNING.maxLives; i++) {
    if (i < Math.max(G.lives, TUNING.startLives)) {
      drawHeartIcon(ctx, bar.x + 1090 + i * 21, bar.y + 32, 8.5, i < G.lives);
    }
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

function toolStatus(G, id) {
  if (id === 'compass') {
    return G.compassCd > 0
      ? { text: `${Math.ceil(G.compassCd)}s`, frac: 1 - G.compassCd / TUNING.compassCooldown, ready: false }
      : { text: 'READY', frac: 1, ready: true };
  }
  if (id === 'crumbs') return { text: `${G.crumbsLeft} left`, frac: Math.min(1, G.crumbsLeft / 14), ready: G.crumbsLeft > 0 };
  if (id === 'breaker') return { text: `${G.breakerCharges} charges`, frac: Math.min(1, G.breakerCharges / 3), ready: G.breakerCharges > 0 };
  return { text: `${TUNING.flashOilCost} oil`, frac: Math.min(1, G.oil / 100), ready: G.oil >= TUNING.flashOilCost };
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
    ctx.fillText(obj.label, innerX + 22, y + 0.5);
    ctx.restore();
    y += obj.main ? 27 : 23;
  }

  y += 8;
  panelHeader(ctx, innerX, y, innerW, 'KEYS TO THE EXIT', zone.accent);
  y += 26;
  G.maze.keys.forEach((key, i) => {
    const kx = innerX + 20 + i * 58;
    ctx.save();
    ctx.globalAlpha = key.taken ? 1 : 0.32;
    drawKeyIcon(ctx, kx, y, 13, G.keyColors[i]);
    ctx.restore();
    ctx.save();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = key.taken ? '#ffe9a8' : 'rgba(200,190,160,0.6)';
    ctx.textAlign = 'center';
    ctx.fillText(G.keyNames[i].split(' ')[0].toUpperCase(), kx, y + 22);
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

  y += 48;
  panelHeader(ctx, innerX, y, innerW, 'TOOLS — CHANGE THE ROUTE', zone.accent);
  y += 16;
  for (const tool of TOOLS) {
    const status = toolStatus(G, tool.id);
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    roundRect(ctx, innerX, y, innerW, 40, 6);
    ctx.fill();
    ctx.strokeStyle = status.ready ? 'rgba(201,164,92,0.45)' : 'rgba(140,140,160,0.25)';
    ctx.lineWidth = 1;
    roundRect(ctx, innerX, y, innerW, 40, 6);
    ctx.stroke();
    ctx.restore();
    drawToolIcon(ctx, tool.id, innerX + 22, y + 20, 12.5);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.font = FONTS.hud;
    ctx.fillStyle = status.ready ? '#f2e7c9' : 'rgba(210,200,180,0.55)';
    ctx.fillText(tool.name, innerX + 44, y + 16);
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.8)';
    ctx.fillText(tool.key, innerX + 44, y + 30);
    ctx.textAlign = 'right';
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = status.ready ? '#8fe388' : '#ffb3b3';
    ctx.fillText(status.text, innerX + innerW - 8, y + 16);
    // charge / cooldown bar
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(ctx, innerX + innerW - 62, y + 24, 54, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = status.ready ? '#8fe388' : '#e08a3c';
    if (status.frac > 0) {
      roundRect(ctx, innerX + innerW - 62, y + 24, 54 * Math.max(0.04, status.frac), 5, 2.5);
      ctx.fill();
    }
    ctx.restore();
    y += 47;
  }

  y += 6;
  panelHeader(ctx, innerX, y, innerW, 'RUN LOG', zone.accent);
  y += 18;
  const lines = G.log.slice(-6);
  ctx.save();
  ctx.font = FONTS.log;
  ctx.textAlign = 'left';
  for (const entry of lines) {
    ctx.fillStyle = 'rgba(232,200,122,0.85)';
    ctx.fillText(entry.t, innerX, y);
    ctx.fillStyle = 'rgba(232,221,201,0.92)';
    let text = entry.text;
    while (text.length > 4 && ctx.measureText(text).width > innerW - 36) {
      text = text.slice(0, -2);
    }
    if (text !== entry.text) text = `${text.trimEnd()}…`;
    ctx.fillText(text, innerX + 34, y);
    y += 16.5;
  }
  ctx.restore();
}

// The labyrinth map: explored cells ink in as the keeper walks.
export function drawMinimap(ctx, G, box) {
  const maze = G.maze;
  const zone = ZONES[G.def.zone];
  ctx.save();
  ctx.fillStyle = '#0a0d1c';
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,164,92,0.5)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.stroke();
  ctx.beginPath();
  roundRect(ctx, box.x, box.y, box.w, box.h, 6);
  ctx.clip();

  const cs = Math.min((box.w - 10) / maze.w, (box.h - 10) / maze.h);
  const ox = box.x + (box.w - cs * maze.w) / 2;
  const oy = box.y + (box.h - cs * maze.h) / 2;

  // unexplored: faint dotted dark
  ctx.fillStyle = 'rgba(120,130,180,0.10)';
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      if (G.explored[cy * maze.w + cx]) continue;
      ctx.fillRect(ox + cx * cs + cs / 2 - 0.8, oy + cy * cs + cs / 2 - 0.8, 1.6, 1.6);
    }
  }
  // explored floor
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      if (!G.explored[cy * maze.w + cx]) continue;
      ctx.fillStyle = (cx + cy) % 2 === 0 ? 'rgba(232,200,122,0.30)' : 'rgba(232,200,122,0.22)';
      ctx.fillRect(ox + cx * cs, oy + cy * cs, cs, cs);
    }
  }
  // walls of explored cells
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
  for (const b of maze.braziers) {
    if (G.explored[b.y * maze.w + b.x]) dot(b.x, b.y, Math.max(2, cs * 0.22), '#ff9a3c');
  }
  for (const crumb of G.breadcrumbs) dot(crumb.x, crumb.y, Math.max(1.8, cs * 0.2), '#7fe8ff');
  maze.keys.forEach((key, i) => {
    if (!key.taken && G.explored[key.y * maze.w + key.x]) {
      dot(key.x, key.y, Math.max(2.6, cs * 0.3), G.keyColors[i]);
    }
  });
  // exit: gold diamond once found or unlocked
  const exitKnown = G.exitOpen || G.explored[maze.exit.y * maze.w + maze.exit.x];
  if (exitKnown) {
    const ex = ox + (maze.exit.x + 0.5) * cs;
    const ey = oy + (maze.exit.y + 0.5) * cs;
    const r = Math.max(3.6, cs * 0.42) * (1 + Math.sin(G.time * 4) * 0.12);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(ex, ey - r); ctx.lineTo(ex + r, ey); ctx.lineTo(ex, ey + r); ctx.lineTo(ex - r, ey);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(84,58,8,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // nearby hunters blip red
  for (const s of G.sentries) {
    const d = Math.hypot(s.px - G.player.px, s.py - G.player.py);
    if (d <= 6.5) {
      const blink = Math.floor(G.time * 3) % 2 === 0;
      dot(s.px, s.py, Math.max(2.4, cs * 0.28), blink ? '#ff5a5a' : '#c23b3b');
    }
  }
  // keeper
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
  return count / G.explored.length;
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
  y += 14;
  drawMinimap(ctx, G, { x: innerX, y, w: innerW, h: 168 });
  y += 178;

  // legend, two tidy columns
  const legend = [
    ['#ffffff', 'You'], ['#ffd76a', 'Exit'], ['#ffb347', 'Key'],
    ['#ff5a5a', 'Hunter'], ['#7fe8ff', 'Crumbs'], ['#ff9a3c', 'Brazier'],
  ];
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.textAlign = 'left';
  legend.forEach(([color, label], i) => {
    const lx = innerX + (i % 3) * 66;
    const ly = y + Math.floor(i / 3) * 19;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(lx + 4, ly - 3.5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(232,221,201,0.92)';
    ctx.fillText(label, lx + 12, ly);
  });
  ctx.restore();
  y += 46;

  panelHeader(ctx, innerX, y, innerW, 'THREAT', zone.accent);
  y += 16;
  const near = nearestSentry(G);
  const dist = near ? near.dist : 99;
  const frac = Math.max(0, Math.min(1, 1 - (dist - 1) / 9));
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  roundRect(ctx, innerX, y, innerW, 13, 6);
  ctx.fill();
  if (frac > 0.01) {
    const grad = ctx.createLinearGradient(innerX, 0, innerX + innerW, 0);
    grad.addColorStop(0, '#8fe388');
    grad.addColorStop(0.55, '#ffb347');
    grad.addColorStop(1, '#ff5a5a');
    ctx.fillStyle = grad;
    roundRect(ctx, innerX, y, Math.max(12, innerW * frac), 13, 6);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(201,164,92,0.4)';
  ctx.lineWidth = 1;
  roundRect(ctx, innerX, y, innerW, 13, 6);
  ctx.stroke();
  ctx.font = FONTS.hudSmall;
  ctx.textAlign = 'left';
  ctx.fillStyle = dist < 3 ? '#ffb3b3' : 'rgba(232,221,201,0.92)';
  const threatText = !near ? 'No hunter in this maze'
    : dist < 2.2 ? `${SENTRY_NAMES[near.sentry.kind]} is on you — RUN!`
    : dist < 5 ? `${SENTRY_NAMES[near.sentry.kind]} ${dist.toFixed(1)} cells away`
    : 'The corridors feel quiet… for now';
  ctx.fillText(threatText, innerX, y + 29);
  ctx.restore();
  y += 52;

  panelHeader(ctx, innerX, y, innerW, 'THE DESCENT', zone.accent);
  y += 20;
  ZONES.forEach((z, zi) => {
    const levelsHere = LEVELS.map((l, i) => [l, i]).filter(([l]) => l.zone === zi);
    ctx.save();
    ctx.font = zi === G.def.zone ? FONTS.hud : FONTS.hudSmall;
    ctx.fillStyle = zi === G.def.zone ? z.accent : 'rgba(210,200,180,0.62)';
    ctx.textAlign = 'left';
    ctx.fillText(z.name, innerX, y);
    ctx.restore();
    levelsHere.forEach(([, li], k) => {
      const px = innerX + innerW - 12 - (levelsHere.length - 1 - k) * 24;
      ctx.save();
      ctx.beginPath(); ctx.arc(px, y - 4, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = li < G.levelIndex ? z.panelAccent
        : li === G.levelIndex ? '#ffd76a' : 'rgba(255,255,255,0.10)';
      ctx.fill();
      ctx.strokeStyle = li === G.levelIndex ? '#fff3c4' : 'rgba(201,164,92,0.45)';
      ctx.lineWidth = li === G.levelIndex ? 2 : 1;
      ctx.stroke();
      ctx.font = FONTS.tiny;
      ctx.fillStyle = li <= G.levelIndex ? '#1a1408' : 'rgba(232,221,201,0.8)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(li < G.levelIndex ? '✓' : String(li + 1), px, y - 3.5);
      ctx.restore();
    });
    y += 24;
  });

  y += 8;
  panelHeader(ctx, innerX, y, innerW, 'THIS LEVEL', zone.accent);
  y += 20;
  const rows = [
    ['Gems found', `${G.gemsGot} / ${G.maze.gems.length}`],
    ['No-damage bonus', G.damageThisLevel ? 'Lost' : 'Safe'],
    ['Hunters', `${G.sentries.length} in the dark`],
    ['Maze size', `${G.maze.w} × ${G.maze.h} cells`],
  ];
  ctx.save();
  ctx.font = FONTS.hudSmall;
  for (const [label, value] of rows) {
    ctx.fillStyle = 'rgba(200,190,160,0.8)';
    ctx.textAlign = 'left';
    ctx.fillText(label, innerX, y);
    ctx.fillStyle = '#f2e7c9';
    ctx.textAlign = 'right';
    ctx.fillText(value, innerX + innerW, y);
    y += 19;
  }
  ctx.restore();
}

function drawBottomBar(ctx, G) {
  const bar = LAYOUT.bottom;
  const zone = ZONES[G.def.zone];
  drawPanel(ctx, bar.x, bar.y, bar.w, bar.h, zone.panelAccent);

  // lantern oil gauge, left
  const oilX = bar.x + 20;
  drawLanternIcon(ctx, oilX + 16, bar.y + 36, 15);
  ctx.save();
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN OIL', oilX + 40, bar.y + 22);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, oilX + 40, bar.y + 29, 168, 14, 7);
  ctx.fill();
  const oilFrac = Math.max(0, Math.min(1, G.oil / 100));
  if (oilFrac > 0.005) {
    const grad = ctx.createLinearGradient(oilX + 40, 0, oilX + 208, 0);
    grad.addColorStop(0, '#e05a2e');
    grad.addColorStop(0.5, '#ffb347');
    grad.addColorStop(1, '#ffd76a');
    ctx.fillStyle = grad;
    roundRect(ctx, oilX + 40, bar.y + 29, Math.max(14, 168 * oilFrac), 14, 7);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(201,164,92,0.5)';
  ctx.lineWidth = 1;
  roundRect(ctx, oilX + 40, bar.y + 29, 168, 14, 7);
  ctx.stroke();
  ctx.font = FONTS.hud;
  ctx.fillStyle = G.oil < 25 ? '#ffb3b3' : '#ffe9a8';
  ctx.fillText(`${Math.round(G.oil)}%`, oilX + 216, bar.y + 41);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.8)';
  ctx.fillText(G.oil < 25 ? 'Find a brazier!' : 'Braziers refill oil', oilX + 40, bar.y + 62);
  ctx.restore();
  divider(ctx, bar.x + 292, bar.y + 12, 64);

  // hotbar slots
  const slot = 62;
  const startX = bar.x + 316;
  TOOLS.forEach((tool, i) => {
    const sx = startX + i * (slot + 12);
    const sy = bar.y + 13;
    const status = toolStatus(G, tool.id);
    ctx.save();
    ctx.fillStyle = status.ready ? 'rgba(255,215,106,0.10)' : 'rgba(255,255,255,0.04)';
    roundRect(ctx, sx, sy, slot, slot, 9);
    ctx.fill();
    ctx.strokeStyle = status.ready ? 'rgba(232,200,122,0.85)' : 'rgba(140,140,160,0.35)';
    ctx.lineWidth = status.ready ? 2 : 1.2;
    roundRect(ctx, sx, sy, slot, slot, 9);
    ctx.stroke();
    ctx.restore();
    drawToolIcon(ctx, tool.id, sx + slot / 2, sy + 25, 15);
    ctx.save();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = '#f2e7c9';
    ctx.textAlign = 'center';
    ctx.fillText(tool.id === 'crumbs' ? 'CRUMBS' : tool.name.split(' ')[0].toUpperCase(), sx + slot / 2, sy + 50);
    ctx.fillStyle = status.ready ? '#8fe388' : '#ffb3b3';
    ctx.fillText(status.text.toUpperCase(), sx + slot / 2, sy + 60);
    // key badge
    ctx.fillStyle = '#1c2440';
    roundRect(ctx, sx + 4, sy + 4, 15, 15, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,200,122,0.7)';
    ctx.lineWidth = 1;
    roundRect(ctx, sx + 4, sy + 4, 15, 15, 4);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = FONTS.hudSmall;
    ctx.fillText(String(i + 1), sx + 11.5, sy + 15.5);
    ctx.restore();
  });
  divider(ctx, startX + 4 * (slot + 12) + 2, bar.y + 12, 64);

  // controls, right
  const ctrlX = startX + 4 * (slot + 12) + 22;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('CONTROLS', ctrlX, bar.y + 24);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(232,221,201,0.92)';
  ctx.fillText('WASD / Arrows — move      Q compass · E crumbs', ctrlX, bar.y + 44);
  ctx.fillText('SPACE breaker · F flash · P pause · M mute', ctrlX, bar.y + 62);
  ctx.restore();
}

// Big centre callout with a ribbon banner, SQUALL LINE style.
export function drawCallout(ctx, G) {
  const c = G.callout;
  if (!c) return;
  const view = LAYOUT.maze;
  const age = c.t;
  const scaleIn = Math.min(1, age / 0.22);
  const ease = 1 - Math.pow(1 - scaleIn, 3);
  const fadeOut = c.dur - age < 0.35 ? Math.max(0, (c.dur - age) / 0.35) : 1;
  const cx = view.x + view.w / 2;
  const cy = view.y + 86;
  ctx.save();
  ctx.globalAlpha = fadeOut;
  ctx.translate(cx, cy);
  ctx.scale(0.82 + ease * 0.18, 0.82 + ease * 0.18);
  ctx.font = FONTS.callout;
  const tw = ctx.measureText(c.text).width;
  const bw = tw + 92;
  const bh = c.sub ? 84 : 66;
  // ribbon tails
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

export function drawHUD(ctx, G) {
  drawTopBar(ctx, G);
  drawLeftPanel(ctx, G);
  drawRightPanel(ctx, G);
  drawBottomBar(ctx, G);
  drawCallout(ctx, G);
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
