export const SPRING = { stiffness: 190, damping: 25 };

export type Spring = { x: number; v: number };

const MAX_DT = 1 / 30;

/** Semi-implicit Euler; dt (seconds) is clamped so a long frame cannot explode. */
export function stepSpring(s: Spring, target: number, dt: number): Spring {
  const h = Math.min(Math.max(dt, 0), MAX_DT);
  const a = SPRING.stiffness * (target - s.x) - SPRING.damping * s.v;
  const v = s.v + a * h;
  return { x: s.x + v * h, v };
}

export function isSettled(s: Spring, target: number, tol = 0.5): boolean {
  return Math.abs(s.x - target) < tol && Math.abs(s.v) < tol;
}
