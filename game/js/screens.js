// Screens: the title, the between-level descent card, and the results
// screen with grade medal, stat grid, run log and THE ESCAPE path map.

import { ZONES, LEVELS, formatTime, formatScore } from './config.js';
import {
  FONTS, drawPanel, panelHeader, roundRect, drawPill,
  drawKeeper, drawWarden, drawStalker, drawWraith,
  drawLanternIcon, drawGemIcon, drawKeyIcon, drawHeartIcon, drawToolIcon,
} from './render.js';
import { TOOLS } from './player.js';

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
  // golden thread spiralling to the heart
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

  // title block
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

  // the keeper at the heart of the labyrinth, hunters closing in
  drawKeeper(ctx, 356, 372, 2.5, {
    facing: 'E', bob: Math.sin(G.time * 2.2) * 3, time: G.time,
    lanternSwing: G.time * 1.6,
  });
  drawPill(ctx, 356, 452, 'THE LANTERN KEEPER');
  drawWarden(ctx, 148, 300, 1.7, { facing: 'E', time: G.time, chasing: true });
  drawPill(ctx, 148, 352, 'WARDEN', { bg: 'rgba(74,16,24,0.88)', fg: '#ffb3b3' });
  drawStalker(ctx, 566, 292, 1.7, { facing: 'W', time: G.time + 2 });
  drawPill(ctx, 566, 344, 'STALKER', { bg: 'rgba(74,16,24,0.88)', fg: '#ffb3b3' });
  drawWraith(ctx, 540, 486, 1.55, { time: G.time + 4 });
  drawPill(ctx, 540, 544, 'WRAITH', { bg: 'rgba(20,40,74,0.88)', fg: '#aee6ff' });
  drawKeyIcon(ctx, 168, 492, 17, '#ffb347');
  drawPill(ctx, 168, 528, 'FIND THE KEYS');
  drawGemIcon(ctx, 262, 540, 13, '#6ee7ff');
  drawGemIcon(ctx, 452, 548, 11, '#c99aff');

  // right column: how to play + the descent + tools
  const px = 716, pw = 548;
  drawPanel(ctx, px, 36, pw, 252, '#e8c87a');
  panelHeader(ctx, px + 22, 62, pw - 44, 'HOW TO PLAY', '#ffe9a8');
  const howLines = [
    ['Move', 'WASD / Arrow keys — turns are buffered, reverse is instant'],
    ['Goal', 'Find every key, unlock the golden exit portal, escape'],
    ['Lantern', 'Oil burns as you walk. Braziers and flasks refill it'],
    ['Map', 'The labyrinth map inks in as you explore — trust it'],
    ['Danger', 'Wardens patrol, stalkers hunt by scent, wraiths ignore walls'],
    ['Wrong turns', 'Dead ends hide spikes, goo and alarm bells. And treasure'],
  ];
  ctx.save();
  ctx.textAlign = 'left';
  howLines.forEach(([label, text], i) => {
    const y = 94 + i * 31;
    ctx.font = FONTS.hud;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(label, px + 22, y);
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = '#e8ddc9';
    ctx.fillText(text, px + 128, y);
  });
  ctx.restore();

  drawPanel(ctx, px, 302, pw, 150, '#e8c87a');
  panelHeader(ctx, px + 22, 328, pw - 44, 'TOOLS THAT CHANGE THE ROUTE', '#ffe9a8');
  TOOLS.forEach((tool, i) => {
    const tx = px + 22 + i * 132;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    roundRect(ctx, tx, 344, 122, 88, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, tx, 344, 122, 88, 8);
    ctx.stroke();
    ctx.restore();
    drawToolIcon(ctx, tool.id, tx + 61, 374, 17);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = '#f2e7c9';
    ctx.fillText(tool.name, tx + 61, 406);
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.9)';
    ctx.fillText(tool.key, tx + 61, 422);
    ctx.restore();
  });

  drawPanel(ctx, px, 466, pw, 118, '#e8c87a');
  panelHeader(ctx, px + 22, 492, pw - 44, 'THE DESCENT — 10 LEVELS, 4 ZONES', '#ffe9a8');
  ZONES.forEach((z, zi) => {
    const zx = px + 22 + zi * 132;
    const count = LEVELS.filter((l) => l.zone === zi).length;
    ctx.save();
    ctx.fillStyle = z.wallTop;
    roundRect(ctx, zx, 508, 122, 30, 6);
    ctx.fill();
    ctx.fillStyle = z.accent;
    ctx.fillRect(zx, 508, 122, 4);
    ctx.font = FONTS.hudSmall;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(z.name, zx + 61, 528);
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.9)';
    ctx.fillText(`${count} LEVELS`, zx + 61, 556);
    ctx.restore();
  });

  // start row
  drawButton(ctx, G, 716, 606, 330, 62, '▶  START THE DESCENT', 'start', true);
  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#e8ddc9';
  ctx.fillText(G.best > 0 ? `Best score: ${formatScore(G.best)}` : 'No keeper has escaped yet. Be the first.', 716, 694);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.fillText('or press ENTER', 1076, 638);
  ctx.restore();

  // feature strip, bottom left
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = FONTS.hud;
  ctx.fillStyle = 'rgba(232,221,201,0.92)';
  ctx.fillText('10 levels · 4 zones · 4 tools · a map that fills as you go · every run timed and counted', 356, 638);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.8)';
  ctx.fillText('Keyboard + mouse · P pause · M mute · headphones recommended', 356, 664);
  ctx.restore();
}

// Between-level card, drawn over the dimmed maze.
export function drawLevelCard(ctx, G) {
  const zone = ZONES[G.def.zone];
  ctx.save();
  ctx.fillStyle = 'rgba(6,8,18,0.66)';
  ctx.fillRect(0, 0, 1280, 720);
  const w = 620, h = 330;
  const x = (1280 - w) / 2, y = (720 - h) / 2 - 16;
  drawPanel(ctx, x, y, w, h, zone.panelAccent);
  ctx.textAlign = 'center';
  ctx.font = FONTS.hud;
  ctx.fillStyle = zone.accent;
  ctx.fillText(`LEVEL ${G.levelIndex + 1} OF 10 — ${zone.name.toUpperCase()}`, 640, y + 44);
  ctx.font = '700 46px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(84,44,8,0.9)';
  ctx.fillText(G.def.name, 640, y + 99);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(G.def.name, 640, y + 96);
  ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e8ddc9';
  ctx.fillText(G.def.whatsNew, 640, y + 132);

  const stats = [
    ['MAZE', `${G.maze.w} × ${G.maze.h}`],
    ['KEYS', String(G.maze.keys.length)],
    ['HUNTERS', String(G.sentries.length)],
    ['PAR TIME', formatTime(G.maze.parTime)],
    ['PAR MOVES', String(G.maze.parMoves)],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + 40 + i * 112;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, sx, y + 158, 100, 62, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.4)';
    ctx.lineWidth = 1;
    roundRect(ctx, sx, y + 158, 100, 62, 8);
    ctx.stroke();
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.fillText(label, sx + 50, y + 178);
    ctx.font = '700 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f2e7c9';
    ctx.fillText(value, sx + 50, y + 204);
    ctx.restore();
  });

  drawKeeper(ctx, x + 74, y + 272, 1.15, { facing: 'E', time: G.time, lanternSwing: G.time * 1.6 });
  drawLanternIcon(ctx, x + w - 74, y + 268, 17);
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Press ENTER or click to descend', 640, y + 272);
  // auto-descend progress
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
  // traced path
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

  // header banner
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '700 50px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(40,24,60,0.95)';
  ctx.fillText(R.escaped ? 'ESCAPED THE LABYRINTH!' : 'THE DARK KEEPS YOU', 640, 78);
  ctx.fillStyle = R.escaped ? '#ffe9a8' : '#e8b3ff';
  ctx.fillText(R.escaped ? 'ESCAPED THE LABYRINTH!' : 'THE DARK KEEPS YOU', 640, 74);
  ctx.font = FONTS.hud;
  ctx.fillStyle = 'rgba(232,221,201,0.92)';
  ctx.fillText(
    R.escaped
      ? 'The keeper climbs into dawn light, lantern still burning.'
      : `The lantern went out on level ${R.levelsCleared + 1}. The maze keeps its secrets.`,
    640, 102,
  );
  ctx.restore();

  // left: grade medal + score + stats
  drawPanel(ctx, 36, 128, 430, 452, '#e8c87a');
  const medalX = 140, medalY = 238;
  ctx.save();
  const medalGrad = ctx.createRadialGradient(medalX - 14, medalY - 16, 6, medalX, medalY, 66);
  const medalColors = { S: ['#fff3c4', '#e8b84e'], A: ['#ffe9a8', '#d99a35'], B: ['#dfe6f2', '#8fa3c4'], C: ['#f2d7b8', '#b07a45'] };
  const [mc0, mc1] = medalColors[R.grade] || medalColors.C;
  medalGrad.addColorStop(0, mc0);
  medalGrad.addColorStop(1, mc1);
  ctx.fillStyle = '#8e2f26';
  ctx.beginPath();
  ctx.moveTo(medalX - 26, medalY - 52); ctx.lineTo(medalX - 6, medalY - 34);
  ctx.lineTo(medalX - 14, medalY - 84); ctx.lineTo(medalX - 38, medalY - 78);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(medalX + 26, medalY - 52); ctx.lineTo(medalX + 6, medalY - 34);
  ctx.lineTo(medalX + 14, medalY - 84); ctx.lineTo(medalX + 38, medalY - 78);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(medalX, medalY, 60, 0, Math.PI * 2);
  ctx.fillStyle = medalGrad; ctx.fill();
  ctx.strokeStyle = 'rgba(84,58,8,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath(); ctx.arc(medalX, medalY, 49, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(84,58,8,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.font = '700 62px Georgia, "Times New Roman", serif';
  ctx.fillStyle = '#4a3208';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(R.grade, medalX, medalY + 3);
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(74,50,8,0.85)';
  ctx.fillText('GRADE', medalX, medalY + 36);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'left';
  ctx.font = FONTS.tiny;
  ctx.fillStyle = 'rgba(200,190,160,0.85)';
  ctx.fillText('FINAL SCORE', 232, 196);
  ctx.font = '700 42px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(formatScore(R.score), 230, 238);
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = R.newBest ? '#8fe388' : 'rgba(200,190,160,0.9)';
  ctx.fillText(R.newBest ? '★ NEW BEST SCORE ★' : `Best: ${formatScore(G.best)}`, 232, 264);
  ctx.font = FONTS.hud;
  ctx.fillStyle = '#e8ddc9';
  ctx.fillText(R.escaped ? 'All 10 levels escaped' : `${R.levelsCleared} of 10 levels escaped`, 232, 292);
  ctx.restore();

  const statCells = [
    ['TOTAL TIME', formatTime(R.time)],
    ['TOTAL MOVES', String(R.moves)],
    ['GEMS FOUND', String(R.gems)],
    ['KEYS FOUND', String(R.keys)],
    ['DAMAGE TAKEN', String(R.damage)],
    ['LEVELS CLEARED', `${R.levelsCleared} / 10`],
    ['HUNTERS STUNNED', String(R.stunned)],
    ['WALLS BROKEN', String(R.wallsBroken)],
  ];
  statCells.forEach(([label, value], i) => {
    const sx = 58 + (i % 4) * 98;
    const sy = 330 + Math.floor(i / 4) * 86;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundRect(ctx, sx, sy, 90, 74, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.38)';
    ctx.lineWidth = 1;
    roundRect(ctx, sx, sy, 90, 74, 8);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.fillText(label, sx + 45, sy + 20);
    ctx.font = '700 23px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f2e7c9';
    ctx.fillText(value, sx + 45, sy + 52);
    ctx.restore();
  });
  drawKeeper(ctx, 110, 540, 1.25, { facing: 'E', time: G.time, lanternSwing: G.time * 1.6 });
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(232,221,201,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('Every wrong turn cost oil, time, or blood.', 158, 534);
  ctx.fillText('Every key was earned in the dark.', 158, 554);
  ctx.restore();

  // right top: THE ESCAPE map
  drawPanel(ctx, 486, 128, 758, 300, '#e8c87a');
  panelHeader(ctx, 508, 152, 500, `THE ESCAPE — LEVEL ${G.levelIndex + 1} PATH TRACED IN GOLD`, '#ffe9a8');
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.9)';
  ctx.textAlign = 'right';
  ctx.fillText(`${G.pathTrail.length} cells walked`, 1222, 152);
  ctx.restore();
  drawEscapeMap(ctx, G, { x: 506, y: 168, w: 718, h: 240 });
  // legend + route facts fill the map panel's margins
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.textAlign = 'left';
  const legendRows = [
    ['#8fe388', 'Start'], ['#ffb347', 'Keys'], ['#ffd76a', 'Exit'], ['#ffd76a', 'Your path'],
  ];
  legendRows.forEach(([color, label], i) => {
    const ly = 206 + i * 34;
    if (label === 'Your path') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(528, ly - 4); ctx.lineTo(552, ly - 4); ctx.stroke();
    } else if (label === 'Exit') {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(540, ly - 11); ctx.lineTo(547, ly - 4); ctx.lineTo(540, ly + 3); ctx.lineTo(533, ly - 4);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(540, ly - 4, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(232,221,201,0.92)';
    ctx.fillText(label, 560, ly);
  });
  ctx.textAlign = 'right';
  const facts = [
    [`${G.maze.w} × ${G.maze.h}`, 'maze cells'],
    [String(G.maze.keys.length), 'keys on the route'],
    [formatTime(G.maze.parTime), 'par time'],
    [String(G.maze.parMoves), 'par moves'],
  ];
  facts.forEach(([value, label], i) => {
    const fy = 200 + i * 46;
    ctx.font = '700 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(value, 1200, fy);
    ctx.font = FONTS.tiny;
    ctx.fillStyle = 'rgba(200,190,160,0.85)';
    ctx.fillText(label.toUpperCase(), 1200, fy + 15);
  });
  ctx.restore();

  // right bottom: what happened
  drawPanel(ctx, 486, 444, 758, 136, '#e8c87a');
  panelHeader(ctx, 508, 468, 500, 'WHAT HAPPENED', '#ffe9a8');
  const logLines = G.fullLog.slice(-12);
  ctx.save();
  ctx.font = FONTS.log;
  ctx.textAlign = 'left';
  logLines.forEach((entry, i) => {
    const lx = 508 + Math.floor(i / 6) * 372;
    const ly = 492 + (i % 6) * 15.5;
    ctx.fillStyle = 'rgba(232,200,122,0.9)';
    ctx.fillText(entry.t, lx, ly);
    ctx.fillStyle = 'rgba(232,221,201,0.94)';
    ctx.fillText(entry.text, lx + 38, ly);
  });
  ctx.restore();

  drawButton(ctx, G, 36, 606, 300, 62, '↻  PLAY AGAIN', 'restart', true);
  drawButton(ctx, G, 356, 606, 220, 62, 'MENU', 'menu', false);
  ctx.save();
  ctx.font = FONTS.hudSmall;
  ctx.fillStyle = 'rgba(200,190,160,0.9)';
  ctx.textAlign = 'left';
  ctx.fillText('ENTER — play again · ESC — menu', 606, 642);
  drawHeartIcon(ctx, 1176, 636, 10, R.escaped);
  drawGemIcon(ctx, 1212, 636, 11, '#6ee7ff');
  ctx.restore();
}
