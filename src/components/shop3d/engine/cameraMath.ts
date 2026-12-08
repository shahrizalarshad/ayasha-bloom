// Pure math helpers for smooth, frame-rate independent 3D shop camera transitions & mouse controls.

export type Vec3Tuple = [number, number, number];

export type OrbitTargetBounds = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
};

export const DEFAULT_ORBIT_TARGET_BOUNDS: OrbitTargetBounds = {
  minX: -22,
  maxX: 22,
  minY: 0.25,
  maxY: 5.8,
  minZ: -16.5,
  maxZ: 44,
};

/**
 * Frame-rate independent exponential smoothing factor in [0, 1].
 * Equivalent to `1 - e^(-rate * dt)` so damping feels identical at 30, 60, 120, or 144 Hz.
 */
export function expDampFactor(rate: number, dt: number): number {
  if (rate <= 0 || dt <= 0) return 0;
  return 1 - Math.exp(-rate * dt);
}

/**
 * C2-continuous quintic smootherstep easing (`6u^5 - 15u^4 + 10u^3`).
 * Zero velocity and zero acceleration at both endpoints so camera transitions
 * start and land silkily without any snap or thud.
 */
export function easeCameraFly(u: number): number {
  const t = Math.max(0, Math.min(1, u));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Evaluates a quadratic Bezier point `(1-t)^2 * P0 + 2(1-t)t * P1 + t^2 * P2` per component.
 */
export function evalQuadraticBezier(
  from: Vec3Tuple,
  control: Vec3Tuple,
  to: Vec3Tuple,
  t: number,
): Vec3Tuple {
  const u = 1 - t;
  const uu = u * u;
  const twoUT = 2 * u * t;
  const tt = t * t;
  return [
    uu * from[0] + twoUT * control[0] + tt * to[0],
    uu * from[1] + twoUT * control[1] + tt * to[1],
    uu * from[2] + twoUT * control[2] + tt * to[2],
  ];
}

/**
 * Computes an adaptive transition duration based on camera travel distance and look-target shift.
 * Short indoor hops stay snappy; long cross-scene sweeps stretch gracefully.
 */
export function computeFlyDuration(
  fromPos: Vec3Tuple,
  toPos: Vec3Tuple,
  fromLook: Vec3Tuple,
  toLook: Vec3Tuple,
  baseDuration = 0.95,
): number {
  const posDist = Math.hypot(toPos[0] - fromPos[0], toPos[1] - fromPos[1], toPos[2] - fromPos[2]);
  const lookDist = Math.hypot(toLook[0] - fromLook[0], toLook[1] - fromLook[1], toLook[2] - fromLook[2]);
  const combined = posDist + lookDist * 0.45;
  if (combined < 0.05) return Math.min(baseDuration, 0.35);
  // Scale gently around a 12-unit reference hop, clamped to [0.62, 1.55] * relative base
  const factor = Math.max(0.72, Math.min(1.48, 0.72 + (combined / 26) * 0.76));
  return Math.max(0.55, Math.min(1.85, baseDuration * factor));
}

/**
 * Computes a gentle quadratic Bezier control point for camera fly-to paths.
 * Adds a subtle upward arc for long exterior/cutaway sweeps while keeping indoor hops
 * below ceiling height so the camera never clips through the roof.
 */
export function computeArcControlPoint(
  fromPos: Vec3Tuple,
  toPos: Vec3Tuple,
  isCutawayOrHigh: boolean,
): Vec3Tuple {
  const midX = (fromPos[0] + toPos[0]) * 0.5;
  const midY = (fromPos[1] + toPos[1]) * 0.5;
  const midZ = (fromPos[2] + toPos[2]) * 0.5;

  const horizDist = Math.hypot(toPos[0] - fromPos[0], toPos[2] - fromPos[2]);
  const bothIndoor =
    fromPos[2] < -0.2 &&
    toPos[2] < -0.2 &&
    Math.abs(fromPos[0]) < 6.0 &&
    Math.abs(toPos[0]) < 6.0 &&
    fromPos[1] < 3.4 &&
    toPos[1] < 3.4;

  let lift = 0;
  if (isCutawayOrHigh) {
    lift = Math.min(3.2, horizDist * 0.14);
  } else if (bothIndoor) {
    // Keep indoor ceiling clearance comfortable (< 2.85m)
    lift = Math.min(0.32, Math.max(0, 2.75 - midY), horizDist * 0.035);
  } else if (horizDist > 8) {
    lift = Math.min(1.8, (horizDist - 8) * 0.08);
  }

  return [midX, midY + lift, midZ];
}

/**
 * Normalizes mouse-wheel / trackpad `WheelEvent.deltaY` across pixel, line, and page modes
 * into a bounded signed impulse suitable for smooth damped zoom velocity.
 */
export function normalizeWheelDelta(deltaY: number, deltaMode: number): number {
  let px = deltaY;
  if (deltaMode === 1) {
    // DOM_DELTA_LINE (Firefox / discrete mouse wheels)
    px *= 32;
  } else if (deltaMode === 2) {
    // DOM_DELTA_PAGE
    px *= 320;
  }
  // Softly compress huge wheel spikes while keeping trackpad micro-scrolls linear and responsive
  const clamped = Math.max(-240, Math.min(240, px));
  return clamped / 100;
}

/**
 * Clamps an orbit target coordinate tuple inside safe shop/street bounds.
 */
export function clampOrbitTarget(
  target: Vec3Tuple,
  bounds: OrbitTargetBounds = DEFAULT_ORBIT_TARGET_BOUNDS,
): Vec3Tuple {
  return [
    Math.max(bounds.minX, Math.min(bounds.maxX, target[0])),
    Math.max(bounds.minY, Math.min(bounds.maxY, target[1])),
    Math.max(bounds.minZ, Math.min(bounds.maxZ, target[2])),
  ];
}
