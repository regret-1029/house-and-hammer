// House & Hammer — shared constants for the sheet, stones and match format.
// The whole game lives in a 1280x800 logical frame, scaled to fit the window.

export const W = 1280;
export const H = 800;

// The sheet: hack on the left, house on the right, seen from above.
export const SHEET = {
  left: 64, right: 1216, top: 148, bottom: 700,
  centerY: 424,
  hackX: 168,
  hogX: 806,          // far hog line: a stone must fully cross it to stay
  teeX: 1016,         // house centre ("the button" / pin)
  backX: 1166,        // back line behind the house
};
export const HOUSE = { x: SHEET.teeX, y: SHEET.centerY, r12: 150, r8: 100, r4: 50, button: 17 };
export const STONE_R = 17;

// Delivery: weight 0..100 maps onto release speed; ice friction is a
// constant deceleration that sweeping eases, which is what makes a swept
// stone run farther and straighter.
export const DELIVER = { minSpeed: 235, maxSpeed: 585, maxAngle: 0.115 };
export const ICE = { friction: 105, sweptFriction: 84, curl: 30, restitution: 0.94, restSpeed: 5 };

export const TEAMS = [
  { id: 0, name: 'YOU', short: 'YOU', color: '#d7263d', dark: '#8f1428', light: '#ff7a8c' },
  { id: 1, name: 'FROSTLINE', short: 'FRO', color: '#1668c4', dark: '#0b3f7d', light: '#6db3f2' },
];

export const STONES_PER_END = 8;
export const FREE_GUARD_STONES = 5; // five-rock rule
export const END_CHOICES = [2, 4, 6, 8];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
