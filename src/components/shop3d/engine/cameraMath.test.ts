import { describe, expect, it } from "vitest";
import {
  clampOrbitTarget,
  computeArcControlPoint,
  computeFlyDuration,
  easeCameraFly,
  evalQuadraticBezier,
  expDampFactor,
  normalizeWheelDelta,
} from "./cameraMath";

describe("shop3d cameraMath", () => {
  it("expDampFactor produces identical decay across 60Hz and 120Hz frame rates", () => {
    const rate = 6.0;
    const oneStep60Hz = 1 - expDampFactor(rate, 1 / 60);
    const halfStep120Hz = 1 - expDampFactor(rate, 1 / 120);
    const twoSteps120Hz = halfStep120Hz * halfStep120Hz;
    expect(twoSteps120Hz).toBeCloseTo(oneStep60Hz, 10);
    expect(expDampFactor(0, 0.016)).toBe(0);
    expect(expDampFactor(5, 0)).toBe(0);
  });

  it("easeCameraFly is monotonic, symmetric, and clamped", () => {
    expect(easeCameraFly(-0.5)).toBe(0);
    expect(easeCameraFly(0)).toBe(0);
    expect(easeCameraFly(0.5)).toBe(0.5);
    expect(easeCameraFly(1)).toBe(1);
    expect(easeCameraFly(1.5)).toBe(1);

    let prev = 0;
    for (let i = 1; i <= 20; i++) {
      const val = easeCameraFly(i / 20);
      expect(val).toBeGreaterThanOrEqual(prev);
      prev = val;
    }
    // Near endpoints, smootherstep moves gently (zero derivative + zero second derivative)
    expect(easeCameraFly(0.05)).toBeLessThan(0.002);
    expect(easeCameraFly(0.95)).toBeGreaterThan(0.998);
  });

  it("evalQuadraticBezier hits exact endpoints and bends smoothly through control point", () => {
    const from: [number, number, number] = [0, 2, 0];
    const ctrl: [number, number, number] = [5, 4, 0];
    const to: [number, number, number] = [10, 2, 0];

    expect(evalQuadraticBezier(from, ctrl, to, 0)).toEqual(from);
    expect(evalQuadraticBezier(from, ctrl, to, 1)).toEqual(to);
    const mid = evalQuadraticBezier(from, ctrl, to, 0.5);
    expect(mid[0]).toBeCloseTo(5, 6);
    expect(mid[1]).toBeCloseTo(3, 6);
    expect(mid[2]).toBeCloseTo(0, 6);
  });

  it("computeFlyDuration scales gracefully with travel distance", () => {
    const shortDur = computeFlyDuration([0, 2, -4], [1, 2, -5], [0, 1, -8], [1, 1, -8], 0.95);
    const longDur = computeFlyDuration([15, 2.3, 13.4], [0.2, 2.15, -11.1], [1, 2, -5], [0, 1, -14], 0.95);
    expect(shortDur).toBeLessThan(longDur);
    expect(shortDur).toBeGreaterThanOrEqual(0.55);
    expect(longDur).toBeLessThanOrEqual(1.85);
  });

  it("computeArcControlPoint keeps indoor hops below ceiling and lifts long exterior sweeps", () => {
    const indoorCtrl = computeArcControlPoint([-4.9, 2.15, -0.8], [0.2, 2.15, -11.1], false);
    expect(indoorCtrl[1]).toBeLessThanOrEqual(2.75);

    const exteriorCtrl = computeArcControlPoint([15, 2.3, 13.4], [-10.2, 2.65, 14.2], false);
    expect(exteriorCtrl[1]).toBeGreaterThan((2.3 + 2.65) / 2);

    const topCtrl = computeArcControlPoint([-4.9, 2.15, -0.8], [12.5, 22, 11], true);
    expect(topCtrl[1]).toBeGreaterThan((2.15 + 22) / 2);
  });

  it("normalizeWheelDelta normalizes pixel, line, and page modes and clamps spikes", () => {
    expect(normalizeWheelDelta(100, 0)).toBeCloseTo(1, 5);
    expect(normalizeWheelDelta(3, 1)).toBeCloseTo(0.96, 5);
    expect(normalizeWheelDelta(-1, 2)).toBeCloseTo(-2.4, 5);
    expect(normalizeWheelDelta(9999, 0)).toBeCloseTo(2.4, 5);
    expect(normalizeWheelDelta(-9999, 0)).toBeCloseTo(-2.4, 5);
  });

  it("clampOrbitTarget constrains target inside safe shop bounds", () => {
    expect(clampOrbitTarget([100, -5, -100])).toEqual([22, 0.25, -16.5]);
    expect(clampOrbitTarget([-100, 20, 100])).toEqual([-22, 5.8, 44]);
    expect(clampOrbitTarget([1.5, 1.2, -8.5])).toEqual([1.5, 1.2, -8.5]);
  });
});
