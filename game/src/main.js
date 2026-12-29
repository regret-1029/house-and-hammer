// House & Hammer — match flow: ends, hammer, five-rock free guards,
// hog-line and out-of-play rules, AI turns, sweeping input, and scoring.

import { W, H, SHEET, HOUSE, STONE_R, TEAMS, STONES_PER_END, FREE_GUARD_STONES, END_CHOICES, mulberry32, clamp } from './config.js';
import { makeStone, deliver, stepStones, allResting, simulateShot, scoreEnd, inHouse, inFreeGuardZone, speedOf } from './physics.js';
import { planShot, callShot } from './ai.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotName = params.get('shot');

const g = {
  phase: 'title', paused: false, muted: false, time: 0,
  end: 1, totalEnds: 4, extraEnd: false, endChoices: END_CHOICES,
  hammer: 1, scores: [0, 0], endScores: [], thrown: [0, 0],
  stones: [], turnTeam: 0, activeStone: null,
  aim: { angle: 0, weight: 53, curl: 0 }, preview: null,
  counting: { team: -1, points: 0, ids: new Set() },
  sweepVigor: 0, callout: null, endSummary: null,
  matchOver: false, resultLine: '',
};
let rng = mulberry32(seed * 100003 + 17);
let aiTimer = 0;
let preShotSnapshot = null;
let shotKind = 'draw';
let mouse = { x: W / 2, y: H / 2, down: false, lastX: 0, lastY: 0, wiggle: 0 };
const keys = new Set();

function say(text, color = '#f2f8fd', seconds = 2.6) {
  g.callout = { text, t: 0, until: g.time + seconds, color };
}

function refreshCounting() {
  const { team, points, counting } = scoreEnd(g.stones);
  g.counting = { team, points, ids: new Set(counting.map(s => s.id)) };
}

function startMatch() {
  rng = mulberry32(seed * 100003 + 17 + Math.floor(Math.random() * 1e6));
  g.scores = [0, 0]; g.endScores = []; g.end = 1; g.extraEnd = false;
  g.hammer = 1; // Frostline has last stone in end 1; you throw first.
  g.matchOver = false;
  startEnd();
  say('END 1 — YOU THROW FIRST, FROSTLINE HAS THE HAMMER', '#f2f8fd', 3.2);
}

function startEnd() {
  g.stones = [];
  g.thrown = [0, 0];
  g.activeStone = null;
  g.endSummary = null;
  g.turnTeam = 1 - g.hammer; // non-hammer team throws first
  refreshCounting();
  beginTurn();
}

function beginTurn() {
  const total = g.thrown[0] + g.thrown[1];
  if (total >= STONES_PER_END * 2) { finishEnd(); return; }
  g.aim = { angle: 0, weight: 53, curl: g.turnTeam === 0 ? 0.4 : 0 };
  if (g.turnTeam === 0) {
    g.phase = 'aim';
    updatePreview();
  } else {
    g.phase = 'aiThink';
    aiTimer = 1.15;
    // Show the AI's intended line while it "reads the house".
    const plan = planShot(g.stones, 1, STONES_PER_END - g.thrown[1], STONES_PER_END - g.thrown[0],
      0.55 + g.end * 0.07, rng);
    g.pendingAiShot = plan;
    g.aim = { angle: plan.angle, weight: plan.weight, curl: plan.curl };
    updatePreview();
    say(`FROSTLINE CALLS: ${callShot(plan, g.stones, 1)}`, '#6db3f2', 2.2);
  }
}

function updatePreview() {
  g.preview = simulateShot(g.aim.angle, g.aim.weight, g.aim.curl, g.stones);
}

function throwStone(team, angle, weight, curl, kind) {
  preShotSnapshot = g.stones.map(s => ({ ...s, trail: [...s.trail] }));
  shotKind = kind || 'draw';
  const stone = makeStone(team, SHEET.hackX, SHEET.centerY);
  deliver(stone, angle, weight, curl);
  g.stones.push(stone);
  g.activeStone = stone;
  g.thrown[team]++;
  g.sweepVigor = 0;
  g.phase = team === 0 ? 'sliding' : 'aiSliding';
  audio.initAudio();
  audio.releaseWhoosh();
}

function settleShot() {
  const stone = g.activeStone;
  const team = stone.team;
  const thrownTotal = g.thrown[0] + g.thrown[1];
  // Hog line: a delivered stone that stops short of it (touching nothing
  // in play) is removed.
  if (!stone.dead && stone.x + STONE_R < SHEET.hogX) {
    stone.dead = true;
    say('HOGGED — STONE REMOVED', '#f5b93f');
  }
  // Five-rock rule: removing an opponent guard from the free guard zone
  // with one of the first five stones restores the guard, removes yours.
  if (thrownTotal <= FREE_GUARD_STONES && preShotSnapshot) {
    const removedGuard = preShotSnapshot.find(before =>
      before.team !== team && inFreeGuardZone(before)
      && g.stones.find(s => s.id === before.id)?.dead);
    if (removedGuard) {
      const guard = g.stones.find(s => s.id === removedGuard.id);
      guard.x = removedGuard.x; guard.y = removedGuard.y;
      guard.vx = 0; guard.vy = 0; guard.dead = false;
      stone.dead = true;
      say('FREE GUARD RULE — GUARD RESTORED', '#f5b93f', 3);
    }
  }
  // Callouts for what just happened.
  const counting = scoreEnd(g.stones);
  if (!stone.dead && inHouse(stone) && counting.counting.includes(stone)) {
    say(team === 0 ? 'SHOT ROCK — YOU ARE COUNTING' : 'FROSTLINE SITS SHOT ROCK',
      TEAMS[team].light, 2.2);
  } else if (shotKind === 'takeout' && team === 0) {
    say('TAKE-OUT!', '#ff7a8c', 1.8);
  }
  g.activeStone = null;
  refreshCounting();
  g.turnTeam = 1 - team;
  beginTurn();
}

function finishEnd() {
  const { team, points } = scoreEnd(g.stones);
  const row = [0, 0];
  if (team !== -1) { row[team] = points; g.scores[team] += points; }
  g.endScores.push(row);
  const hadHammer = g.hammer;
  // Hammer passes to the team that did not score; blank end keeps it.
  if (team !== -1) g.hammer = 1 - team;
  const lastEnd = g.end >= g.totalEnds;
  g.matchOver = lastEnd && g.scores[0] !== g.scores[1];
  let headline, detail;
  if (team === -1) {
    headline = 'BLANK END';
    detail = `${TEAMS[g.hammer].name} keeps the hammer for the next end.`;
  } else if (team !== hadHammer) {
    headline = `STEAL OF ${points}!`;
    detail = `${TEAMS[team].name} scored without the hammer. ${TEAMS[g.hammer].name} keeps last stone.`;
  } else {
    headline = `${TEAMS[team].name} SCORES ${points}`;
    detail = points >= 3 ? 'A big end — the house was crowded and it paid off.'
      : 'Hammer converted. Last stone changes hands.';
  }
  if (lastEnd && g.scores[0] === g.scores[1]) {
    detail += ' Tied — extra end decides it.';
  }
  g.endSummary = { end: g.end, team, headline, detail };
  g.phase = 'endSummary';
  audio.scoreChime(points, team === 0);
  refreshCounting();
}

function nextAfterSummary() {
  if (g.matchOver) {
    g.phase = 'matchOver';
    const diff = Math.abs(g.scores[0] - g.scores[1]);
    g.resultLine = g.scores[0] > g.scores[1]
      ? (diff >= 4 ? 'A runaway sheet — guards, freezes and one perfect take-out.'
        : 'Won on the last stones. The hammer told in the end.')
      : (diff >= 4 ? 'Frostline buried stones you could not dig out. Rematch?'
        : 'One stone in it. Sweep a touch harder next time.');
    return;
  }
  g.end++;
  if (g.end > g.totalEnds) g.extraEnd = true;
  startEnd();
  say(`END ${g.end}${g.extraEnd ? ' — EXTRA END' : ''} · ${TEAMS[g.hammer].name} HAS THE HAMMER`, '#f2f8fd', 2.8);
}

// --- input ---------------------------------------------------------------
function toLogical(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) / r.width * W,
    y: (ev.clientY - r.top) / r.height * H,
  };
}

canvas.addEventListener('pointermove', ev => {
  const p = toLogical(ev);
  mouse.wiggle += Math.abs(p.x - mouse.lastX) + Math.abs(p.y - mouse.lastY);
  mouse.lastX = p.x; mouse.lastY = p.y;
  mouse.x = p.x; mouse.y = p.y;
  if (g.phase === 'aim' && !g.paused) {
    g.aim.angle = clamp(Math.atan2(p.y - SHEET.centerY, Math.max(180, p.x - SHEET.hackX)), -0.115, 0.115);
    updatePreview();
  }
});
canvas.addEventListener('pointerdown', ev => {
  audio.initAudio();
  mouse.down = true;
  const p = toLogical(ev); mouse.x = p.x; mouse.y = p.y;
  if (g.phase === 'title') {
    // Clicking an end-count box picks it; anywhere else starts.
    const idx = g.endChoices.findIndex((n, i) => {
      const x = W / 2 - 180 + i * 96;
      return p.x >= x && p.x <= x + 80 && p.y >= 462 && p.y <= 506;
    });
    if (idx >= 0) { g.totalEnds = g.endChoices[idx]; return; }
    startMatch(); return;
  }
  if (g.phase === 'aim' && !g.paused) {
    throwStone(0, g.aim.angle, g.aim.weight, g.aim.curl, g.aim.weight > 63 ? 'takeout' : 'draw');
  } else if (g.phase === 'endSummary') nextAfterSummary();
  else if (g.phase === 'matchOver') { g.phase = 'title'; }
});
window.addEventListener('pointerup', () => { mouse.down = false; });

window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  keys.add(k);
  audio.initAudio();
  if (k === 'm') { g.muted = audio.toggleMute(); return; }
  if (k === 'p' || k === 'escape') { if (g.phase !== 'title') g.paused = !g.paused; return; }
  if (g.paused) {
    if (k === 'r') { g.paused = false; g.phase = 'title'; }
    return;
  }
  if (g.phase === 'title') {
    const i = g.endChoices.indexOf(g.totalEnds);
    if (k === 'arrowleft') g.totalEnds = g.endChoices[Math.max(0, i - 1)];
    if (k === 'arrowright') g.totalEnds = g.endChoices[Math.min(g.endChoices.length - 1, i + 1)];
    if (k === 'enter' || k === ' ') startMatch();
    return;
  }
  if (g.phase === 'aim') {
    if (k === ' ' || k === 'enter') {
      ev.preventDefault();
      throwStone(0, g.aim.angle, g.aim.weight, g.aim.curl, g.aim.weight > 63 ? 'takeout' : 'draw');
    }
    if (k === 'q') { g.aim.curl = clamp(g.aim.curl - 0.2, -1, 1); updatePreview(); }
    if (k === 'e') { g.aim.curl = clamp(g.aim.curl + 0.2, -1, 1); updatePreview(); }
  } else if (g.phase === 'endSummary' && (k === 'enter' || k === ' ')) nextAfterSummary();
  else if (g.phase === 'matchOver' && (k === 'enter' || k === ' ')) g.phase = 'title';
});
window.addEventListener('keyup', ev => keys.delete(ev.key.toLowerCase()));

function pollAimKeys(dt) {
  if (g.phase !== 'aim' || g.paused) return;
  let changed = false;
  if (keys.has('w') || keys.has('arrowup')) { g.aim.weight = clamp(g.aim.weight + 26 * dt, 5, 100); changed = true; }
  if (keys.has('s') || keys.has('arrowdown')) { g.aim.weight = clamp(g.aim.weight - 26 * dt, 5, 100); changed = true; }
  if (keys.has('a') || keys.has('arrowleft')) { g.aim.curl = clamp(g.aim.curl - 1.5 * dt, -1, 1); changed = true; }
  if (keys.has('d') || keys.has('arrowright')) { g.aim.curl = clamp(g.aim.curl + 1.5 * dt, -1, 1); changed = true; }
  if (changed) updatePreview();
}

// Sweeping vigor: wiggle the mouse with the button held, or hold S / Space.
function playerSweepVigor(dt) {
  let vigor = 0;
  if (mouse.down) vigor = clamp(mouse.wiggle / (dt * 900), 0, 1);
  if (keys.has('s') || keys.has(' ')) vigor = Math.max(vigor, 0.75);
  mouse.wiggle = 0;
  return vigor;
}

function aiSweepVigor() {
  const s = g.activeStone;
  if (!s || s.dead) return 0;
  // Frostline sweeps when its stone is dying short of the house or a guard.
  const speed = speedOf(s);
  const short = s.x < HOUSE.x - 40 && speed < 190 && speed > 30;
  const dying = speed < 90 && s.x > SHEET.hogX && s.x < HOUSE.x;
  return short || dying ? 0.8 : 0;
}

// --- main loop -------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!g.paused && !shotName) {
    g.time += dt;
    if (g.callout) g.callout.t += dt;
    pollAimKeys(dt);
    if (g.phase === 'aiThink') {
      aiTimer -= dt;
      if (aiTimer <= 0) {
        const p = g.pendingAiShot;
        throwStone(1, p.angle, p.weight, p.curl, p.kind);
      }
    }
    if (g.phase === 'sliding' || g.phase === 'aiSliding') {
      const vigor = g.phase === 'sliding' ? playerSweepVigor(dt) : aiSweepVigor();
      g.sweepVigor += (vigor - g.sweepVigor) * Math.min(1, dt * 10);
      if (g.sweepVigor > 0.3 && Math.random() < dt * 7) audio.swish(g.sweepVigor);
      // Sub-step for stable collisions at take-out speed.
      const steps = 3;
      for (let i = 0; i < steps; i++) {
        const events = stepStones(g.stones, dt / steps, g.activeStone, g.sweepVigor);
        for (const e of events) if (e.impact > 24) audio.clack(e.impact);
      }
      audio.setRumble(g.activeStone && !g.activeStone.dead ? speedOf(g.activeStone) : 0, g.sweepVigor > 0.3);
      refreshCounting();
      if (allResting(g.stones)) {
        audio.setRumble(0, false);
        settleShot();
      }
    } else {
      g.sweepVigor = 0;
      audio.setRumble(0, false);
    }
  }
  draw(ctx, g);
  requestAnimationFrame(frame);
}

// Staged screenshot states render one frozen, real game moment.
if (shotName) {
  const staged = stageShot(g, shotName);
  if (staged) {
    if (g.phase === 'aim' || g.phase === 'aiThink') updatePreview();
    g.time = 10;
    if (g.callout) { g.callout.t = 1; g.callout.until = 1e9; }
  }
}
window.__game = g; // for play-testing
requestAnimationFrame(frame);
