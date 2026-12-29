// All drawing: the sheet from above, the house, granite stones with team
// handles, brush trails and sweepers, and the broadcast-style HUD that
// keeps end, hammer and score on screen at all times.

import { W, H, SHEET, HOUSE, STONE_R, TEAMS, STONES_PER_END, mulberry32, clamp } from './config.js';
import { speedOf } from './physics.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';
let iceCanvas = null;

function buildIce() {
  iceCanvas = document.createElement('canvas');
  iceCanvas.width = W; iceCanvas.height = H;
  const c = iceCanvas.getContext('2d');
  const rng = mulberry32(20261229);
  // Arena darkness around the sheet.
  const arena = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 900);
  arena.addColorStop(0, '#16283e'); arena.addColorStop(1, '#081120');
  c.fillStyle = arena; c.fillRect(0, 0, W, H);
  // Crowd speckle in the dark.
  for (let i = 0; i < 900; i++) {
    c.fillStyle = `rgba(${140 + rng() * 90},${160 + rng() * 80},${190 + rng() * 60},${0.05 + rng() * 0.12})`;
    c.fillRect(rng() * W, rng() * 120, 2.4, 2.4);
  }
  // Ice slab with a cool gradient and a sheen band.
  const ice = c.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(0.45, '#eef7fc');
  ice.addColorStop(0.75, '#e2f0f8'); ice.addColorStop(1, '#d4e8f3');
  c.fillStyle = ice;
  roundRect(c, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  c.fill();
  c.save();
  roundRect(c, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  c.clip();
  // Pebble: thousands of frozen droplets catching the light.
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.left - 14 + rng() * (SHEET.right - SHEET.left + 28);
    const y = SHEET.top - 14 + rng() * (SHEET.bottom - SHEET.top + 28);
    c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,190,215,0.35)';
    c.beginPath(); c.arc(x, y, 0.8 + rng() * 1.5, 0, 7); c.fill();
  }
  // Skate scratches and old slide paths.
  c.strokeStyle = 'rgba(170,205,228,0.35)'; c.lineWidth = 1;
  for (let i = 0; i < 130; i++) {
    const x = SHEET.left + rng() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rng() * (SHEET.bottom - SHEET.top);
    c.beginPath(); c.moveTo(x, y);
    c.lineTo(x + 30 + rng() * 130, y + (rng() - 0.5) * 14); c.stroke();
  }
  const sheen = c.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  sheen.addColorStop(0, 'rgba(255,255,255,0.20)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(120,170,205,0.14)');
  c.fillStyle = sheen; c.fillRect(SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28);
  // The near house at the delivery end, faded under the hack.
  c.save(); c.globalAlpha = 0.34;
  c.translate(SHEET.hackX - HOUSE.x, 0);
  drawHouse(c);
  c.restore();
  drawHouse(c);
  drawSheetLines(c);
  c.restore();
  // Boards with rink advertising.
  c.strokeStyle = '#0e2c47'; c.lineWidth = 5;
  roundRect(c, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  c.stroke();
}

function drawHouse(c) {
  const rings = [
    [HOUSE.r12, '#1668c4'], [HOUSE.r8, '#f4fafd'], [HOUSE.r4, '#d7263d'], [HOUSE.button, '#f4fafd'],
  ];
  for (const [r, color] of rings) {
    const g = c.createRadialGradient(HOUSE.x - r * 0.3, HOUSE.y - r * 0.3, r * 0.1, HOUSE.x, HOUSE.y, r);
    g.addColorStop(0, color); g.addColorStop(1, shade(color, -22));
    c.fillStyle = g;
    c.beginPath(); c.arc(HOUSE.x, HOUSE.y, r, 0, 7); c.fill();
    c.strokeStyle = 'rgba(20,50,80,0.35)'; c.lineWidth = 1.6; c.stroke();
  }
  // Button pin.
  c.fillStyle = '#12283e';
  c.beginPath(); c.arc(HOUSE.x, HOUSE.y, 3.4, 0, 7); c.fill();
}

function drawSheetLines(c) {
  const line = (x, color, width, dash = []) => {
    c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash);
    c.beginPath(); c.moveTo(x, SHEET.top - 6); c.lineTo(x, SHEET.bottom + 6); c.stroke();
    c.setLineDash([]);
  };
  // Centre line the length of the sheet.
  c.strokeStyle = 'rgba(22,104,196,0.4)'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(SHEET.left, SHEET.centerY); c.lineTo(SHEET.right, SHEET.centerY); c.stroke();
  line(SHEET.hogX, '#d7263d', 5);            // hog line
  line(SHEET.teeX, 'rgba(18,40,62,0.55)', 2.4); // tee line
  line(SHEET.backX, 'rgba(18,40,62,0.55)', 2.4); // back line
  line(SHEET.hackX - 60, 'rgba(18,40,62,0.4)', 2.4, [8, 7]);
  // Hack: two rubber footholds.
  c.fillStyle = '#22384f';
  for (const dy of [-26, 10]) { roundRect(c, SHEET.hackX - 34, SHEET.centerY + dy, 30, 16, 4); c.fill(); }
  c.fillStyle = 'rgba(18,40,62,0.65)';
  c.font = `700 13px ${FONT}`; c.textAlign = 'center';
  c.fillText('HOG LINE', SHEET.hogX, SHEET.top + 20);
  c.fillText('TEE', SHEET.teeX, SHEET.top + 20);
  c.fillText('BACK', SHEET.backX, SHEET.top + 20);
  c.fillText('HACK', SHEET.hackX - 19, SHEET.centerY + 58);
  c.fillText('FREE GUARD ZONE', (SHEET.hogX + SHEET.teeX) / 2, SHEET.bottom - 14);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255), g = clamp((n >> 8 & 255) + amt, 0, 255), b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function drawStone(c, s, opts = {}) {
  const team = TEAMS[s.team];
  // Soft shadow, offset like arena light from upper left.
  c.fillStyle = 'rgba(25,55,85,0.30)';
  c.beginPath(); c.ellipse(s.x + 4, s.y + 6, STONE_R + 1, STONE_R * 0.92, 0, 0, 7); c.fill();
  // Granite body.
  const g = c.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R);
  g.addColorStop(0, '#9fb2bf'); g.addColorStop(0.55, '#67798a'); g.addColorStop(1, '#3c4c5c');
  c.fillStyle = g;
  c.beginPath(); c.arc(s.x, s.y, STONE_R, 0, 7); c.fill();
  // Running band (the polished ring that actually touches the ice).
  c.strokeStyle = 'rgba(230,242,250,0.75)'; c.lineWidth = 2.2;
  c.beginPath(); c.arc(s.x, s.y, STONE_R - 1.6, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(20,35,50,0.5)'; c.lineWidth = 1;
  c.beginPath(); c.arc(s.x, s.y, STONE_R - 0.4, 0, 7); c.stroke();
  // Speckle.
  const rng = mulberry32(s.id * 7919);
  c.fillStyle = 'rgba(220,232,240,0.5)';
  for (let i = 0; i < 16; i++) {
    const a = rng() * 7, r = 4 + rng() * 11;
    c.fillRect(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1.6, 1.6);
  }
  // Top cap + handle in team colours, rotated by the stone's spin.
  const cap = c.createRadialGradient(s.x - 3, s.y - 4, 1, s.x, s.y, 11.5);
  cap.addColorStop(0, team.light); cap.addColorStop(0.6, team.color); cap.addColorStop(1, team.dark);
  c.fillStyle = cap;
  c.beginPath(); c.arc(s.x, s.y, 11.5, 0, 7); c.fill();
  c.save();
  c.translate(s.x, s.y); c.rotate(s.angle);
  c.fillStyle = team.dark;
  roundRect(c, -10, -3.4, 20, 6.8, 3.4); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.55)';
  roundRect(c, -10, -3.4, 20, 2.4, 1.2); c.fill();
  c.restore();
  c.fillStyle = '#eef6fb';
  c.beginPath(); c.arc(s.x, s.y, 2.6, 0, 7); c.fill();
  if (opts.counting) {
    c.strokeStyle = 'rgba(255,190,40,0.95)'; c.lineWidth = 3;
    c.setLineDash([6, 5]); c.lineDashOffset = -performance.now() / 60;
    c.beginPath(); c.arc(s.x, s.y, STONE_R + 5, 0, 7); c.stroke();
    c.setLineDash([]);
  }
  if (opts.ghost) {
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 2;
    c.setLineDash([4, 4]);
    c.beginPath(); c.arc(s.x, s.y, STONE_R + 3, 0, 7); c.stroke();
    c.setLineDash([]);
  }
}

// The brush trail: where the sweepers worked, the ice shines.
function drawTrail(c, stone) {
  if (!stone || stone.trail.length < 2) return;
  for (let i = 1; i < stone.trail.length; i++) {
    const p = stone.trail[i - 1], q = stone.trail[i];
    const fade = i / stone.trail.length;
    if (q.swept) {
      c.strokeStyle = `rgba(255,255,255,${0.16 + fade * 0.5})`;
      c.lineWidth = 30;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
      c.strokeStyle = `rgba(190,225,250,${fade * 0.55})`;
      c.lineWidth = 3;
      for (const off of [-11, 0, 11]) {
        c.beginPath(); c.moveTo(p.x, p.y + off); c.lineTo(q.x, q.y + off); c.stroke();
      }
    } else {
      c.strokeStyle = `rgba(140,185,215,${fade * 0.35})`;
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
    }
  }
}

// Two sweepers working in front of a moving stone: broom heads scrubbing
// side to side, team jackets as simple top-down figures.
function drawSweepers(c, stone, vigor, time) {
  if (!stone || speedOf(stone) < 12) return;
  const sp = speedOf(stone);
  const ux = stone.vx / sp, uy = stone.vy / sp;
  const px = -uy, py = ux;
  const team = TEAMS[stone.team];
  for (const side of [-1, 1]) {
    const scrub = Math.sin(time * (10 + vigor * 16) + side * 1.7) * (6 + vigor * 13);
    const bx = stone.x + ux * (STONE_R + 20) + px * (side * 20 + scrub * 0.4);
    const by = stone.y + uy * (STONE_R + 20) + py * (side * 20 + scrub * 0.4);
    // Broom head.
    c.save();
    c.translate(bx, by); c.rotate(Math.atan2(uy, ux) + scrub * 0.012);
    c.fillStyle = 'rgba(25,55,85,0.25)';
    c.beginPath(); c.ellipse(3, 5, 17, 7, 0, 0, 7); c.fill();
    const head = c.createLinearGradient(0, -7, 0, 7);
    head.addColorStop(0, team.light); head.addColorStop(1, team.dark);
    c.fillStyle = head;
    roundRect(c, -5, -17, 10, 34, 4); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = -14; i <= 14; i += 4) c.fillRect(3, i, 3, 2);
    c.restore();
    // Sweeper figure behind the broom: jacket disc + head.
    const fx = bx - ux * 34 + px * side * 16, fy = by - uy * 34 + py * side * 16;
    c.fillStyle = 'rgba(25,55,85,0.25)';
    c.beginPath(); c.ellipse(fx + 3, fy + 5, 14, 12, 0, 0, 7); c.fill();
    const jacket = c.createRadialGradient(fx - 4, fy - 5, 2, fx, fy, 15);
    jacket.addColorStop(0, '#3d5875'); jacket.addColorStop(1, '#16283e');
    c.fillStyle = jacket;
    c.beginPath(); c.arc(fx, fy, 14, 0, 7); c.fill();
    c.fillStyle = '#f2c9a4';
    c.beginPath(); c.arc(fx, fy, 6.4, 0, 7); c.fill();
    c.fillStyle = team.dark;
    c.beginPath(); c.arc(fx, fy - 1.5, 6.4, Math.PI, 0); c.fill(); // cap
    // Arms to the broom handle.
    c.strokeStyle = '#22384f'; c.lineWidth = 4.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(fx, fy); c.lineTo(bx, by); c.stroke();
  }
  if (vigor > 0.25) {
    c.font = `900 16px ${FONT}`; c.textAlign = 'center';
    const label = vigor > 0.7 ? 'HARD! HARD!' : 'SWEEP!';
    const tw = c.measureText(label).width + 22;
    c.fillStyle = 'rgba(9,24,42,0.85)';
    roundRect(c, stone.x - tw / 2, stone.y - 72, tw, 26, 8); c.fill();
    c.fillStyle = '#f5b93f';
    c.fillText(label, stone.x, stone.y - 53);
  }
}

function panel(c, x, y, w, h, alpha = 0.82) {
  c.fillStyle = `rgba(9,24,42,${alpha})`;
  roundRect(c, x, y, w, h, 12); c.fill();
  c.strokeStyle = 'rgba(150,200,235,0.35)'; c.lineWidth = 1.4; c.stroke();
}

function drawHammerIcon(c, x, y, scale = 1) {
  c.save(); c.translate(x, y); c.rotate(-0.6); c.scale(scale, scale);
  c.fillStyle = '#f5b93f';
  roundRect(c, -3, -2, 6, 20, 3); c.fill();          // handle
  roundRect(c, -11, -11, 22, 10, 3); c.fill();       // head
  c.fillStyle = '#c98a1d';
  roundRect(c, -11, -11, 22, 3.4, 1.6); c.fill();
  c.restore();
}

// Broadcast HUD: end, hammer, score, stones left, per-end scoreboard.
function drawHud(c, g) {
  panel(c, 18, 14, 1244, 86);
  // Title block.
  c.textAlign = 'left';
  c.fillStyle = '#f2f8fd';
  c.font = `900 27px ${FONT}`;
  c.fillText('HOUSE & HAMMER', 38, 52);
  c.fillStyle = '#9fc6e4';
  c.font = `700 14.5px ${FONT}`;
  c.fillText(g.phase === 'title' ? 'CURLING · DRAW · GUARD · TAKE OUT' : `END ${g.end} OF ${g.totalEnds}${g.extraEnd ? ' · EXTRA END' : ''}`, 38, 78);
  // Team score blocks.
  TEAMS.forEach((team, i) => {
    const x = 372 + i * 268;
    c.fillStyle = team.color;
    roundRect(c, x, 26, 252, 62, 10); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.22)';
    roundRect(c, x, 62, 252, 26, 10); c.fill();
    c.fillStyle = '#ffffff';
    c.font = `900 21px ${FONT}`; c.textAlign = 'left';
    c.fillText(team.name, x + 16, 54);
    if (g.hammer === i) {
      c.fillStyle = '#f5b93f';
      roundRect(c, x + 158, 31, 86, 22, 11); c.fill();
      drawHammerIcon(c, x + 174, 42, 0.62);
      c.fillStyle = '#12283e';
      c.font = `900 12px ${FONT}`; c.textAlign = 'left';
      c.fillText('HAMMER', x + 186, 46);
    }
    c.fillStyle = '#ffffff';
    c.font = `900 38px ${FONT}`; c.textAlign = 'right';
    c.fillText(String(g.scores[i]), x + 240, 84);
    // Stones remaining as pips.
    const left = STONES_PER_END - g.thrown[i];
    for (let k = 0; k < STONES_PER_END; k++) {
      c.fillStyle = k < left ? '#ffffff' : 'rgba(255,255,255,0.28)';
      c.beginPath(); c.arc(x + 22 + k * 21, 76, 6.4, 0, 7); c.fill();
      c.fillStyle = team.dark;
      c.beginPath(); c.arc(x + 22 + k * 21, 76, 2.6, 0, 7); c.fill();
    }
  });
  // Per-end scoreboard.
  const bx = 926;
  const cols = Math.max(g.totalEnds, g.endScores.length);
  const cw = Math.min(36, 252 / Math.max(cols, 1));
  c.fillStyle = '#9fc6e4'; c.font = `800 12px ${FONT}`; c.textAlign = 'left';
  c.fillText('ENDS', bx, 38);
  for (let e = 0; e < cols; e++) {
    c.fillStyle = e + 1 === g.end && g.phase !== 'title' ? '#f5b93f' : '#9fc6e4';
    c.font = `800 12.5px ${FONT}`; c.textAlign = 'center';
    c.fillText(String(e + 1), bx + 46 + e * cw + cw / 2, 38);
  }
  TEAMS.forEach((team, i) => {
    const y = 60 + i * 22;
    c.fillStyle = team.light; c.font = `900 12.5px ${FONT}`; c.textAlign = 'left';
    c.fillText(team.short, bx, y);
    for (let e = 0; e < cols; e++) {
      const v = g.endScores[e] ? g.endScores[e][i] : null;
      c.fillStyle = v === null ? 'rgba(255,255,255,0.22)' : (v > 0 ? '#ffffff' : 'rgba(255,255,255,0.45)');
      c.font = `900 16px ${FONT}`; c.textAlign = 'center';
      c.fillText(v === null ? '·' : String(v), bx + 46 + e * cw + cw / 2, y);
    }
  });
}

// Aim furniture: predicted path, weight meter, curl dial, shot call.
function drawAim(c, g) {
  const { aim, preview } = g;
  if (preview && preview.path.length > 1) {
    for (let i = 0; i < preview.path.length; i += 2) {
      const p = preview.path[i];
      const fade = 1 - i / preview.path.length;
      c.fillStyle = `rgba(18,40,62,${0.18 + fade * 0.5})`;
      c.beginPath(); c.arc(p.x, p.y, 3.6, 0, 7); c.fill();
    }
    // Resting ghost.
    drawStone(c, { id: 999, team: g.turnTeam, x: preview.rest.x, y: preview.rest.y, angle: 0 }, { ghost: true });
    if (preview.hit) {
      c.strokeStyle = 'rgba(215,38,61,0.9)'; c.lineWidth = 3;
      c.beginPath(); c.arc(preview.hit.x, preview.hit.y, STONE_R + 7, 0, 7); c.stroke();
    }
  }
  // Broom target where the skip stands.
  const tx = SHEET.hackX + Math.cos(aim.angle) * 760;
  const ty = SHEET.centerY + Math.sin(aim.angle) * 760;
  c.strokeStyle = 'rgba(18,40,62,0.75)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(tx - 13, ty); c.lineTo(tx + 13, ty);
  c.moveTo(tx, ty - 13); c.lineTo(tx, ty + 13); c.stroke();
  c.beginPath(); c.arc(tx, ty, 17, 0, 7); c.stroke();

  // Bottom control deck.
  panel(c, 18, H - 78, 1244, 64);
  c.textAlign = 'left'; c.fillStyle = '#f2f8fd';
  c.font = `900 19px ${FONT}`;
  c.fillText(g.turnTeam === 0 ? 'YOUR STONE' : 'FROSTLINE STONE', 38, H - 44);
  c.fillStyle = '#9fc6e4'; c.font = `700 13.5px ${FONT}`;
  c.fillText(g.turnTeam === 0
    ? 'Mouse aims · W/S weight · A/D curl · SPACE or click to deliver'
    : 'The Frostline skip is reading the house…', 38, H - 22);
  // Weight meter with guard / draw / take-out zones.
  const mx = 560, mw = 380, my = H - 58;
  c.fillStyle = '#9fc6e4'; c.font = `800 12px ${FONT}`;
  c.fillText('WEIGHT', mx, my - 6);
  const zones = [[0, 40, '#3f7fbf', 'GUARD'], [40, 63, '#2fa36b', 'DRAW'], [63, 100, '#d7263d', 'TAKE-OUT']];
  for (const [a, b, color, label] of zones) {
    c.fillStyle = color;
    c.fillRect(mx + mw * a / 100, my, mw * (b - a) / 100 - 2, 17);
    c.fillStyle = 'rgba(255,255,255,0.92)'; c.font = `800 10.5px ${FONT}`; c.textAlign = 'center';
    c.fillText(label, mx + mw * (a + b) / 200, my + 13);
  }
  c.textAlign = 'left';
  const wx = mx + mw * aim.weight / 100;
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(wx, my - 5); c.lineTo(wx - 7, my - 15); c.lineTo(wx + 7, my - 15); c.closePath(); c.fill();
  c.fillRect(wx - 1.6, my - 4, 3.2, 25);
  c.font = `900 17px ${FONT}`;
  c.fillText(String(Math.round(aim.weight)), mx + mw + 14, my + 15);
  // Curl dial.
  const cx = 1072, cy = H - 52;
  c.fillStyle = '#9fc6e4'; c.font = `800 12px ${FONT}`; c.textAlign = 'center';
  c.fillText('CURL', cx, cy - 24);
  c.strokeStyle = 'rgba(159,198,228,0.6)'; c.lineWidth = 2.4;
  c.beginPath(); c.arc(cx, cy, 19, 0, 7); c.stroke();
  const ca = aim.curl * 2.2 - Math.PI / 2;
  c.strokeStyle = '#f5b93f'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ca) * 16, cy + Math.sin(ca) * 16); c.stroke();
  c.fillStyle = '#f2f8fd'; c.font = `800 12.5px ${FONT}`;
  c.fillText(aim.curl < -0.12 ? 'IN-TURN ↑' : aim.curl > 0.12 ? 'OUT-TURN ↓' : 'STRAIGHT', cx, cy + 36);
}

function drawCallout(c, g) {
  if (!g.callout) return;
  const a = clamp(g.callout.t / 0.25, 0, 1) * clamp((g.callout.until - g.time) / 0.4, 0, 1);
  if (a <= 0) return;
  c.save(); c.globalAlpha = a;
  panel(c, W / 2 - 300, 112, 600, 46, 0.88);
  c.fillStyle = g.callout.color || '#f2f8fd';
  c.font = `900 24px ${FONT}`; c.textAlign = 'center';
  c.fillText(g.callout.text, W / 2, 143);
  c.restore();
}

function drawTitle(c, g) {
  c.fillStyle = 'rgba(6,16,30,0.45)';
  c.fillRect(0, 0, W, H);
  panel(c, W / 2 - 430, 196, 860, 408, 0.9);
  c.textAlign = 'center';
  c.fillStyle = '#f5b93f'; c.font = `800 17px ${FONT}`;
  c.fillText('· C U R L I N G ·', W / 2, 248);
  c.fillStyle = '#f2f8fd'; c.font = `900 64px ${FONT}`;
  c.fillText('HOUSE & HAMMER', W / 2, 312);
  c.fillStyle = '#c7e0f2'; c.font = `600 19px ${FONT}`;
  c.fillText('Eight stones an end. Closest to the button scores.', W / 2, 348);
  c.fillText('Draw behind guards, freeze on shot rock, or take it out —', W / 2, 376);
  c.fillText('and sweep hard to bend the line and steal the end.', W / 2, 404);
  // End-count choices.
  c.fillStyle = '#9fc6e4'; c.font = `800 14px ${FONT}`;
  c.fillText('MATCH LENGTH (← →)', W / 2, 448);
  g.endChoices.forEach((n, i) => {
    const x = W / 2 - 180 + i * 96;
    const sel = g.totalEnds === n;
    c.fillStyle = sel ? '#f5b93f' : 'rgba(255,255,255,0.12)';
    roundRect(c, x, 462, 80, 44, 10); c.fill();
    c.fillStyle = sel ? '#12283e' : '#f2f8fd';
    c.font = `900 19px ${FONT}`;
    c.fillText(`${n} ENDS`, x + 40, 491);
  });
  c.fillStyle = '#ffffff'; c.font = `900 23px ${FONT}`;
  c.fillText('PRESS ENTER OR CLICK TO PLAY', W / 2, 552);
  c.fillStyle = '#9fc6e4'; c.font = `600 14.5px ${FONT}`;
  c.fillText('Mouse aim · W/S weight · A/D curl · SPACE deliver · hold mouse + wiggle to sweep · P pause · M mute', W / 2, 582);
}

function drawEndSummary(c, g) {
  const s = g.endSummary;
  if (!s) return;
  panel(c, W / 2 - 380, 238, 760, 300, 0.92);
  c.textAlign = 'center';
  c.fillStyle = '#9fc6e4'; c.font = `800 16px ${FONT}`;
  c.fillText(`END ${s.end} COMPLETE`, W / 2, 282);
  c.fillStyle = s.team === -1 ? '#f2f8fd' : TEAMS[s.team].light;
  c.font = `900 46px ${FONT}`;
  c.fillText(s.headline, W / 2, 336);
  c.fillStyle = '#c7e0f2'; c.font = `600 19px ${FONT}`;
  c.fillText(s.detail, W / 2, 374);
  // Score line.
  TEAMS.forEach((team, i) => {
    const x = W / 2 - 190 + i * 380;
    c.fillStyle = team.color;
    roundRect(c, x - 130, 398, 260, 62, 10); c.fill();
    c.fillStyle = '#fff'; c.font = `900 20px ${FONT}`;
    c.fillText(team.name, x, 426);
    c.font = `900 30px ${FONT}`;
    c.fillText(String(g.scores[i]), x, 454);
    if (g.hammer === i && !g.matchOver) {
      drawHammerIcon(c, x + 96, 416, 0.9);
      c.font = `800 11.5px ${FONT}`;
      c.fillText('HAMMER', x + 96, 452);
    }
  });
  c.fillStyle = '#ffffff'; c.font = `800 18px ${FONT}`;
  c.fillText(g.matchOver ? 'PRESS ENTER FOR THE RESULT' : 'PRESS ENTER FOR THE NEXT END', W / 2, 508);
}

function drawMatchOver(c, g) {
  c.fillStyle = 'rgba(6,16,30,0.5)'; c.fillRect(0, 0, W, H);
  panel(c, W / 2 - 430, 206, 860, 388, 0.93);
  c.textAlign = 'center';
  const won = g.scores[0] > g.scores[1];
  c.fillStyle = '#f5b93f'; c.font = `800 16px ${FONT}`;
  c.fillText('FINAL SCORE', W / 2, 258);
  c.fillStyle = won ? '#ff7a8c' : '#6db3f2'; c.font = `900 46px ${FONT}`;
  c.fillText(won ? 'YOU TAKE THE HAMMER HOME' : 'FROSTLINE WINS THE SHEET', W / 2, 324);
  c.fillStyle = '#f2f8fd'; c.font = `900 84px ${FONT}`;
  c.fillText(`${g.scores[0]} — ${g.scores[1]}`, W / 2, 424);
  c.fillStyle = '#c7e0f2'; c.font = `600 19px ${FONT}`;
  c.fillText(g.resultLine, W / 2, 466);
  c.fillStyle = '#ffffff'; c.font = `900 22px ${FONT}`;
  c.fillText('PRESS ENTER TO PLAY AGAIN', W / 2, 534);
}

export function draw(c, g) {
  if (!iceCanvas) buildIce();
  c.drawImage(iceCanvas, 0, 0);
  // Counting-stone readout near the house.
  if (g.phase !== 'title' && g.counting.team !== -1) {
    const team = TEAMS[g.counting.team];
    panel(c, HOUSE.x - 118, SHEET.top + 8, 236, 34, 0.8);
    c.fillStyle = team.light; c.font = `900 16.5px ${FONT}`; c.textAlign = 'center';
    c.fillText(`${team.name} COUNTING ${g.counting.points}`, HOUSE.x, SHEET.top + 31);
  }
  drawTrail(c, g.activeStone);
  // Stones: resting first, moving last so it rides on top.
  const stones = g.stones.filter(s => !s.dead)
    .sort((a, b) => speedOf(a) - speedOf(b));
  for (const s of stones) drawStone(c, s, { counting: g.counting.ids.has(s.id) });
  if (g.phase === 'sliding' || g.phase === 'aiSliding') {
    drawSweepers(c, g.activeStone, g.sweepVigor, g.time);
  }
  if (g.phase === 'aim' || g.phase === 'aiThink') drawAim(c, g);
  drawHud(c, g);
  drawCallout(c, g);
  if (g.phase === 'title') drawTitle(c, g);
  if (g.phase === 'endSummary') drawEndSummary(c, g);
  if (g.phase === 'matchOver') drawMatchOver(c, g);
  if (g.paused) {
    c.fillStyle = 'rgba(6,16,30,0.55)'; c.fillRect(0, 0, W, H);
    panel(c, W / 2 - 300, 300, 600, 200, 0.92);
    c.textAlign = 'center'; c.fillStyle = '#f2f8fd'; c.font = `900 40px ${FONT}`;
    c.fillText('PAUSED', W / 2, 372);
    c.fillStyle = '#c7e0f2'; c.font = `600 18px ${FONT}`;
    c.fillText('P resume · R restart match · M mute', W / 2, 420);
    c.fillText('Five-rock rule: early guards cannot be removed.', W / 2, 450);
  }
  if (g.muted) {
    c.fillStyle = 'rgba(242,248,253,0.8)'; c.font = `800 13px ${FONT}`; c.textAlign = 'right';
    c.fillText('MUTED (M)', W - 24, H - 12);
  }
}
