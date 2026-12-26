import { Vector3, MathUtils } from "three";
import { smooth, windowAt, pulse } from "./expression.js";
import { basis } from "./rig.js";
import { palmTime, separation } from "./celebration.js";
const v = (...args) => new Vector3(...args);
const { lerp } = MathUtils;

// Late defensive challenge, follow-through and independent reactions.
export function fieldPath(i, t, strike, goal, forward, finish) {
  const n = i % 6,
    side = i < 6 ? 1 : -1;
  const a = Math.max(0, t);
  const offset = n ? 2 + n * 1.63 : 1.93;
  const x =
    14.2 *
    Math.tanh(
      (forward.x * 0.81 - side * offset + 0.48 * Math.sin(a * 0.92 + i)) / 14.2,
    );
  const z =
    (n % 2 ? 1 : -1) * (2.7 + n * 1.18) +
    Math.cos(i + a * 0.64) * 0.77 +
    forward.z * 0.25;
  const challenge = windowAt(t, strike - 0.6, strike + 1.3, 0.78);
  if (i === 8) return [x + 0.94 * challenge, z + 1.34 * challenge];
  if (i === 7 || i === 9)
    return [
      x + 1.83 * smooth(goal, goal + 4.2, t),
      z + 0.26 * smooth(goal, goal + 2.65, t),
    ];
  if (i === 1 || i === 2) {
    const join = smooth(goal + i * 0.42, goal + palmTime - 1.45 + i * 0.67, t);
    return [
      lerp(x, finish.x + (i === 1 ? -separation : 0.74), join),
      lerp(z, finish.z - (i === 1 ? 0 : 0.77), join),
    ];
  }
  return [x, z];
}
export function response(i, t, strike, goal) {
  const blocked = i === 8 ? pulse(t, strike + 0.02, 0.46) : 0;
  const lost = i === 6 ? windowAt(t, goal + 0.89, goal + 4.46, 0.55) : 0;
  const knees = i === 8 ? windowAt(t, goal + 1.37, goal + 5.1, 0.79) : 0;
  const hips =
    i === 7 || i === 9
      ? windowAt(t, goal + 1.32 + (i - 7) * 0.73, goal + 9, 0.83)
      : 0;
  const lean = 0.26 * blocked + 0.71 * knees - 0.104 * lost;
  const squat = 11 * blocked + 8 * knees;
  return { lost, knees, hips, blocked, lean, squat };
}
export function reactArms(state, s, shoulder, wrist, point, palm, pole) {
  const { lost, knees, hips, blocked } = state;
  if (blocked) {
    wrist.lerp(v(s * 52, shoulder - 13 - 6 * s, 21 + 16 * s), blocked);
    point.lerp(v(s * 0.6, -0.57, 0.32), blocked);
    palm.lerp(v(-s * 0.42, -0.6, 0.32), blocked);
  }
  if (lost) {
    wrist.lerp(v(14 * s, shoulder + 21, 10), lost);
    wrist.z += 19 * 4 * lost * (1 - lost);
    const q = basis(point, palm).slerp(
      basis(v(-s * 0.54, 0.89, -0.32), v(-s, -0.3, 0.32)),
      lost,
    );
    point.set(1, 0, 0).applyQuaternion(q);
    palm.set(0, 1, 0).applyQuaternion(q);
    pole.lerp(v(s * 0.76, -0.36, 0.59), lost);
  }
  if (knees) {
    wrist.lerp(v(15.7 * s, shoulder - 37, 29.4), knees);
    point.lerp(v(-s * 0.195, -1, 0.2), knees);
    palm.lerp(v(-s * 0.45, 0.02, -1), knees);
  }
  if (hips) {
    wrist.lerp(v(s * 20, shoulder - 38, 5.5), hips);
    point.lerp(v(-s * 0.42, -0.83, 0.49), hips);
    pole.lerp(v(s * 0.79, -0.63, -0.53), hips);
  }
}
