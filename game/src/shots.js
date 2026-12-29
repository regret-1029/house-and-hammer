// Deterministic staged moments for screenshots: ?shot=cover|aim|end|result
// Each stage is a real game state (real stones, real physics positions,
// real HUD) frozen at the instant that shows the game best.

import { HOUSE, SHEET } from './config.js';
import { makeStone, scoreEnd } from './physics.js';

function place(g, team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.delivered = true;
  s.angle = angle;
  g.stones.push(s);
  return s;
}

function finish(g) {
  const { team, points, counting } = scoreEnd(g.stones);
  g.counting = { team, points, ids: new Set(counting.map(s => s.id)) };
  return g;
}

// Cover: end 3, hammer with you, a crowded house, and your draw curling
// in behind the centre guard with the sweepers working and the brush
// trail shining behind it.
function stageCover(g) {
  g.phase = 'sliding';
  g.end = 3; g.totalEnds = 4; g.hammer = 0;
  g.scores = [3, 2];
  g.endScores = [[2, 0], [1, 2]];
  g.thrown = [6, 6];
  g.turnTeam = 0;
  place(g, 1, HOUSE.x - 8, HOUSE.y - 46, 0.9);        // blue near button
  place(g, 0, HOUSE.x + 36, HOUSE.y + 14, -0.5);      // red counting
  place(g, 1, HOUSE.x + 82, HOUSE.y - 62, 1.8);
  place(g, 0, HOUSE.x - 58, HOUSE.y + 78, 0.2);
  place(g, 1, HOUSE.x + 120, HOUSE.y + 54, -1.1);
  place(g, 0, HOUSE.x - 132, HOUSE.y - 98, 2.4);      // corner stone
  place(g, 0, SHEET.hogX + 102, SHEET.centerY - 18, 0.3); // centre guard
  place(g, 1, SHEET.hogX + 156, SHEET.centerY + 126, -0.8); // corner guard
  // The stone in flight, curling in from the wing, brushes down.
  const stone = place(g, 0, 796, 522, 0.65);
  stone.vx = 168; stone.vy = -34; stone.spin = -0.85;
  g.activeStone = stone;
  g.sweepVigor = 0.85;
  const pts = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    pts.push({
      x: SHEET.hackX + (796 - SHEET.hackX) * t,
      y: SHEET.centerY + 118 * Math.pow(t, 1.7) - 20 * Math.sin(t * 2.4),
      swept: t > 0.42,
    });
  }
  stone.trail = pts;
  g.callout = { text: 'DRAW TO THE BUTTON — SWEEP HARD!', t: 1, until: 1e9, color: '#ff7a8c' };
  return finish(g);
}

// Aim: reading the house with the predicted line, weight and curl set.
function stageAim(g) {
  g.phase = 'aim';
  g.end = 2; g.totalEnds = 4; g.hammer = 1;
  g.scores = [2, 0];
  g.endScores = [[2, 0]];
  g.thrown = [3, 3];
  g.turnTeam = 0;
  place(g, 1, HOUSE.x - 16, HOUSE.y + 10, 1.2);       // blue shot rock
  place(g, 0, HOUSE.x + 58, HOUSE.y - 44, -0.4);
  place(g, 1, HOUSE.x - 92, HOUSE.y - 78, 2.0);
  place(g, 0, SHEET.hogX + 88, SHEET.centerY + 6, 0.1); // your centre guard
  place(g, 1, HOUSE.x + 96, HOUSE.y + 84, -1.6);
  place(g, 0, HOUSE.x - 40, HOUSE.y + 96, 0.7);
  g.aim = { angle: -0.018, weight: 54, curl: -0.65 };
  g.callout = { text: 'FREEZE ON SHOT ROCK?', t: 1, until: 1e9, color: '#f2f8fd' };
  return finish(g);
}

// End summary: a steal of two against the hammer.
function stageEnd(g) {
  g.phase = 'endSummary';
  g.end = 3; g.totalEnds = 4; g.hammer = 1;
  g.scores = [5, 2];
  g.endScores = [[2, 0], [1, 2], [2, 0]];
  g.thrown = [8, 8];
  g.turnTeam = 1;
  place(g, 0, HOUSE.x - 12, HOUSE.y - 20, 0.5);
  place(g, 0, HOUSE.x + 30, HOUSE.y + 34, -0.9);
  place(g, 1, HOUSE.x + 84, HOUSE.y - 58, 1.4);
  place(g, 1, HOUSE.x - 104, HOUSE.y + 66, 2.2);
  place(g, 0, HOUSE.x + 122, HOUSE.y + 30, -0.2);
  place(g, 1, SHEET.hogX + 104, SHEET.centerY - 8, 0.8);
  g.endSummary = {
    end: 3, team: 0,
    headline: 'STEAL OF 2!',
    detail: 'You scored without the hammer. Frostline keeps last stone.',
  };
  return finish(g);
}

// Result: the final scoreboard.
function stageResult(g) {
  g.phase = 'matchOver';
  g.end = 4; g.totalEnds = 4; g.hammer = 1;
  g.scores = [7, 4];
  g.endScores = [[2, 0], [1, 2], [2, 0], [2, 2]];
  g.thrown = [8, 8];
  g.turnTeam = 0;
  g.matchOver = true;
  g.resultLine = 'Two steals and a button draw with the hammer did it.';
  place(g, 0, HOUSE.x - 6, HOUSE.y - 8, 0.4);
  place(g, 1, HOUSE.x + 52, HOUSE.y + 40, 1.1);
  place(g, 0, HOUSE.x - 70, HOUSE.y + 58, -0.6);
  place(g, 1, HOUSE.x + 104, HOUSE.y - 70, 2.0);
  place(g, 0, SHEET.hogX + 96, SHEET.centerY + 4, 0.2);
  return finish(g);
}

export function stageShot(g, name) {
  if (name === 'cover') return stageCover(g);
  if (name === 'aim') return stageAim(g);
  if (name === 'end') return stageEnd(g);
  if (name === 'result') return stageResult(g);
  return null;
}
