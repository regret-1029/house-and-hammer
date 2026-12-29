// Stone physics: sliding friction, rotation-driven curl, sweeping, and
// elastic stone-on-stone collisions. Pure functions over plain stone
// objects so the aim preview, the AI and the live game all share one model.

import { SHEET, HOUSE, STONE_R, ICE, DELIVER, clamp, dist } from './config.js';

let nextId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    spin: 0,            // -1..1 handle rotation; sign is the curl direction
    angle: 0,           // handle orientation, for rendering
    dead: false,        // removed from play
    delivered: false,   // has been thrown this end
    trail: [],          // recent path points, for the brush trail
    sweptTrail: [],     // points where the brushes were down
  };
}

export function releaseSpeed(weight) {
  return DELIVER.minSpeed + (DELIVER.maxSpeed - DELIVER.minSpeed) * clamp(weight, 0, 100) / 100;
}

// Throw a stone from the hack. angle is radians off the centre line,
// curl is -1..1 (negative curls up-sheet, positive down-sheet).
export function deliver(stone, angle, weight, curl) {
  const speed = releaseSpeed(weight);
  stone.x = SHEET.hackX; stone.y = SHEET.centerY;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl;
  stone.angle = angle + (curl >= 0 ? 0.5 : -0.5);
  stone.delivered = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
  stone.sweptTrail = [];
  return stone;
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every live stone by dt seconds. `sweeping` is 0..1 brush vigor
// applied to `sweepTarget` (the delivered stone of the throwing team).
// Returns collision events [{a, b, impact}] for sound and callouts.
export function stepStones(stones, dt, sweepTarget = null, sweeping = 0) {
  const events = [];
  const live = stones.filter(s => !s.dead);
  for (const s of live) {
    const speed = speedOf(s);
    if (speed <= 0) continue;
    const swept = s === sweepTarget && sweeping > 0.05;
    // Friction: sweeping melts a film of water, easing deceleration.
    const friction = swept
      ? ICE.friction - (ICE.friction - ICE.sweptFriction) * clamp(sweeping, 0, 1)
      : ICE.friction;
    // Curl: lateral pull grows as the stone slows; sweeping straightens it.
    const grip = clamp(1 - speed / 620, 0, 1);
    const curlAccel = s.spin * ICE.curl * (0.25 + 0.75 * grip) * (swept ? 0.35 : 1);
    const ux = s.vx / speed, uy = s.vy / speed;
    // Perpendicular to travel, signed by the handle rotation.
    s.vx += (-uy * curlAccel) * dt;
    s.vy += (ux * curlAccel) * dt;
    const newSpeed = Math.max(0, speed - friction * dt);
    if (newSpeed < ICE.restSpeed && speed < 26) { s.vx = 0; s.vy = 0; }
    else {
      const sp = speedOf(s) || 1;
      s.vx = s.vx / sp * newSpeed;
      s.vy = s.vy / sp * newSpeed;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.6 * clamp(speed / 300, 0, 1);
    if (s === sweepTarget) {
      const last = s.trail[s.trail.length - 1];
      if (!last || dist(s.x, s.y, last.x, last.y) > 7) {
        s.trail.push({ x: s.x, y: s.y, swept: swept && sweeping > 0.25 });
        if (s.trail.length > 220) s.trail.shift();
      }
    }
    // Off the sheet sideways or through the back: out of play.
    if (s.y < SHEET.top - STONE_R || s.y > SHEET.bottom + STONE_R || s.x > SHEET.right + STONE_R) {
      s.dead = true; s.vx = 0; s.vy = 0;
    }
  }
  // Collisions: equal masses, near-elastic, slight spin transfer.
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      if (a.dead || b.dead) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + ICE.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      const spinKick = clamp(((a.vx - b.vx) * -ny + (a.vy - b.vy) * nx) / 260, -0.5, 0.5);
      b.spin = clamp(b.spin + spinKick, -1, 1);
      a.spin = clamp(a.spin - spinKick * 0.6, -1, 1);
      events.push({ a, b, impact: rel });
    }
  }
  return events;
}

export function allResting(stones) {
  return stones.every(s => s.dead || speedOf(s) === 0);
}

// Simulate a delivery on empty ice (aim preview / AI planning).
// Returns path points and the resting position.
export function simulateShot(angle, weight, curl, stones = [], sweepPlan = null) {
  const ghost = makeStone(-1, SHEET.hackX, SHEET.centerY);
  deliver(ghost, angle, weight, curl);
  const others = stones.filter(s => !s.dead).map(s => ({ ...s, trail: [], sweptTrail: [] }));
  const field = [ghost, ...others];
  const path = [{ x: ghost.x, y: ghost.y }];
  let hit = null;
  for (let t = 0; t < 14; t += 1 / 60) {
    const sweeping = sweepPlan ? sweepPlan(ghost, t) : 0;
    const events = stepStones(field, 1 / 60, ghost, sweeping);
    if (!hit && events.length) hit = { x: ghost.x, y: ghost.y, stone: events[0].b };
    if (t % (1 / 20) < 1 / 60) path.push({ x: ghost.x, y: ghost.y });
    if (allResting(field)) break;
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { path, rest: { x: ghost.x, y: ghost.y }, hit, field, ghost };
}

// Which stones are in the house (touching the 12-foot ring counts).
export function inHouse(s) {
  return !s.dead && dist(s.x, s.y, HOUSE.x, HOUSE.y) <= HOUSE.r12 + STONE_R;
}

export function inFreeGuardZone(s) {
  return !s.dead && s.x - STONE_R >= SHEET.hogX && s.x < SHEET.teeX && !inHouse(s);
}

// End scoring: the team with the closest stone scores one for each of its
// stones nearer the button than the opponent's best. Blank end = 0-0.
export function scoreEnd(stones) {
  const ranked = stones
    .filter(inHouse)
    .map(s => ({ stone: s, d: dist(s.x, s.y, HOUSE.x, HOUSE.y) }))
    .sort((p, q) => p.d - q.d);
  if (!ranked.length) return { team: -1, points: 0, counting: [] };
  const winner = ranked[0].stone.team;
  const counting = [];
  for (const r of ranked) {
    if (r.stone.team !== winner) break;
    counting.push(r.stone);
  }
  return { team: winner, points: counting.length, counting };
}

// Live "shot rock" readout used by the HUD while an end is in progress.
export function currentCounting(stones) {
  const { team, points, counting } = scoreEnd(stones);
  return { team, points, ids: new Set(counting.map(s => s.id)) };
}
