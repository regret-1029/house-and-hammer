// The Frostline skip: reads the house, weighs draw / guard / take-out /
// freeze options by simulating candidate deliveries on the same physics
// the player uses, and calls the shot it likes best. Execution noise keeps
// it beatable; the noise shrinks as the match goes on.

import { HOUSE, SHEET, STONE_R, clamp, dist } from './config.js';
import { simulateShot, scoreEnd, inHouse, inFreeGuardZone } from './physics.js';

// How good is this position for `team`, if the end stopped right now?
export function evaluatePosition(stones, team, stonesLeftMine, stonesLeftOpp) {
  const { team: winner, points } = scoreEnd(stones);
  let value = 0;
  if (winner === team) value += 14 + points * 11;
  else if (winner !== -1) value -= 14 + points * 11;
  for (const s of stones) {
    if (s.dead) continue;
    const d = dist(s.x, s.y, HOUSE.x, HOUSE.y);
    const mine = s.team === team;
    if (inHouse(s)) {
      // Stones buried behind guards are worth more than exposed ones.
      const guarded = stones.some(g => g !== s && !g.dead && inFreeGuardZone(g)
        && Math.abs(g.y - s.y) < 34 && g.x < s.x);
      value += (mine ? 1 : -1) * (4.5 - d / 55 + (guarded ? 2.2 : 0));
    } else if (inFreeGuardZone(s)) {
      // A centre guard protects the house; a corner guard less so.
      const centre = 1 - Math.abs(s.y - SHEET.centerY) / 240;
      value += (mine ? 1 : -1) * (1.1 + centre * 1.6);
    }
  }
  // Last-stone advantage is real: price the stones still to come.
  value += (stonesLeftMine - stonesLeftOpp) * 0.35;
  return value;
}

function candidateShots(stones, team) {
  const shots = [];
  const oppInHouse = stones.filter(s => !s.dead && s.team !== team && inHouse(s))
    .sort((a, b) => dist(a.x, a.y, HOUSE.x, HOUSE.y) - dist(b.x, b.y, HOUSE.x, HOUSE.y));
  // Draws and guards: aim lines across the house with draw weights.
  for (const aimY of [-120, -70, -35, 0, 35, 70, 120]) {
    for (const weight of [42, 47, 51, 54, 57, 61]) {
      for (const curl of [-0.75, 0, 0.75]) {
        shots.push({ angle: Math.atan2(aimY, HOUSE.x - SHEET.hackX), weight, curl, kind: weight < 50 ? 'guard' : 'draw' });
      }
    }
  }
  // Take-outs and peels on the opponent's best stones, plus hit-and-roll.
  for (const target of oppInHouse.slice(0, 3)) {
    for (const side of [-14, 0, 14]) {
      for (const weight of [66, 76, 88]) {
        shots.push({
          angle: Math.atan2(target.y + side - SHEET.centerY, target.x - SHEET.hackX),
          weight, curl: side === 0 ? 0 : (side > 0 ? -0.5 : 0.5), kind: 'takeout',
        });
      }
    }
    // Freeze: draw weight right onto the stone.
    shots.push({
      angle: Math.atan2(target.y - SHEET.centerY, target.x - SHEET.hackX),
      weight: 56, curl: 0, kind: 'freeze',
    });
  }
  return shots;
}

// Choose a delivery. `skill` 0..1 trims execution noise; `rng` is seeded
// per match so a staged screenshot end plays out the same every time.
export function planShot(stones, team, stonesLeftMine, stonesLeftOpp, skill, rng) {
  let best = null;
  for (const shot of candidateShots(stones, team)) {
    const sim = simulateShot(shot.angle, shot.weight, shot.curl, stones);
    sim.ghost.team = team;
    const value = evaluatePosition(sim.field, team, stonesLeftMine - 1, stonesLeftOpp)
      + (shot.kind === 'takeout' ? 0.4 : 0);
    if (!best || value > best.value) best = { ...shot, value };
  }
  const wobble = 1 - skill;
  best.angle += (rng() * 2 - 1) * 0.012 * wobble * 2.2;
  best.weight = clamp(best.weight + (rng() * 2 - 1) * 4.5 * wobble * 2, 20, 100);
  best.curl = clamp(best.curl + (rng() * 2 - 1) * 0.25 * wobble, -1, 1);
  return best;
}

// Name the shot the way a skip would call it, for the on-screen callout.
export function callShot(shot, stones, team) {
  if (shot.kind === 'takeout') return 'TAKE-OUT';
  if (shot.kind === 'freeze') return 'FREEZE';
  if (shot.kind === 'guard') return Math.abs(shot.angle) < 0.03 ? 'CENTRE GUARD' : 'CORNER GUARD';
  const counting = scoreEnd(stones);
  if (counting.team !== -1 && counting.team !== team) return 'DRAW TO THE BUTTON';
  return shot.weight > 58 ? 'DRAW TO THE BACK' : 'DRAW TO THE BUTTON';
}
