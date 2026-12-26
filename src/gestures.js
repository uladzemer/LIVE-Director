import { basis } from "./rig.js";
import { Vector3, MathUtils } from "three";
import { smooth, pulse } from "./expression.js";

// A gesture belongs to a particular turn in the conversation. Timings are
// relative to the broadcast, so a long wait in PREVIEW won't shift the beats.
// Negative side is the person's right hand. A zero uses staggered hands.
const beats = {
  alex: [
    [-0.5, 2.4, -1, "welcome"],
    [3.2, 5.6, 0, "frame"],
    [7, 9.7, -1, "count"],
    [16.25, 18.3, 1, "offer"],
    [18.58, 20.39, -1, "mark"],
    [60.35, 63.55, 0, "frame"],
    [65.42, 67.7, -1, "count"],
    [68.42, 71.46, 1, "offer"],
    [76.16, 78.89, -1, "mark"],
  ],
  anna: [
    [11.83, 15.51, 1, "mark"],
    [20.8, 22.9, -1, "offer"],
    [24.16, 27.92, 0, "explain"],
    [28.86, 31.12, 1, "count"],
    [32.1, 35.35, -1, "welcome"],
    [71.94, 74.93, 1, "mark"],
    [80.1, 82.75, -1, "offer"],
  ],
  host: [
    [48.21, 50.8, 1, "offer"],
    [52.35, 54.55, 1, "count"],
    [56.46, 59.45, 1, "welcome"],
    [84.52, 87.18, 1, "mark"],
    [89.26, 92.7, 1, "offer"],
    [93.57, 95.99, 1, "welcome"],
  ],
};

export function delivery(role, t) {
  for (const [start, end, side, action] of beats[role]) {
    if (t < start) break;
    if (t >= end) continue;
    const u = (t - start) / (end - start);
    const emphasis = pulse(u, 0.37, 0.085) + 0.56 * pulse(u, 0.69, 0.091);
    return { action, u, side, emphasis };
  }
}

// Targets are in cm. The wrist starts the arc, the fingers open slightly
// later. The second accent is softer and shorter than the first.
const v = (x, y, z) => new Vector3(x, y, z);
export function gesture(beat, s, a, target, point, palm) {
  if (!beat || (beat.side && beat.side !== s))
    return { amount: 0, curl: 0.035, index: 0, openHand: 0 };
  const { action, u, emphasis } = beat;
  const delay =
    beat.side === 0 && s === 1 ? (action === "explain" ? 0.124 : 0.065) : 0;
  const lift =
    smooth(0, 0.255, u - delay) * (1 - smooth(0.67, 0.975, u - delay * 0.26));
  const open = smooth(0.047, 0.29, u - delay) * (1 - smooth(0.72, 1, u));
  const arc = Math.sin(Math.PI * u);
  const push = Math.sin(5.7 * u + 1.65);
  const scale = 1 + 0.068 * Math.cos(a * 2.05 + s);
  let wrist,
    dir,
    normal,
    curl,
    index = 0;
  if (action === "welcome") {
    wrist = v(
      s * (17 + 10 * smooth(0.24, 0.78, u)),
      94 + 4 * push,
      32 + 4 * arc,
    );
    dir = v(-s * 0.2, 0.11 + 0.21 * push, 1);
    normal = v(-s * 0.35, 0.95, -0.17);
    curl = 0.09;
  } else if (action === "offer") {
    wrist = v(s * (18 + 8 * arc), 87 + 4 * push, 31 + 8 * arc);
    dir = v(-s * 0.38, 0.23 + 0.16 * push, 0.96);
    normal = v(-s * 0.5, 0.82, -0.22);
    curl = 0.155;
  } else if (action === "frame") {
    wrist = v(
      s * (13.6 + 9.8 * smooth(0.29, 0.74, u)),
      96 + 2.7 * push - 2.8 * s,
      32 + 2 * s,
    );
    dir = v(-s * 0.35, 0.47 + 0.15 * push, 0.88);
    normal = v(-s, 0.09, -0.14);
    curl = 0.13;
  } else if (action === "explain") {
    // Anna first lifts her right palm, then illustrates a point above it
    // with the other hand. The two wrists travel on different arcs.
    if (s < 0) {
      wrist = v(-14.8 - 5.6 * arc, 84.4 - 1.8 * push, 31.5 + 5 * arc);
      dir = v(0.59, 0.045 + 0.17 * push, 0.84);
      normal = v(0.36, 0.94, -0.16);
      curl = 0.164;
    } else {
      wrist = v(15.5 + 3.2 * push, 99 + 3.5 * push, 28 + 6.1 * arc);
      dir = v(-0.69, 0.32 + 0.21 * push, 0.65);
      normal = v(-0.84, 0.18, -0.34);
      curl = 0.38;
      index = 0.25 * open;
    }
  } else if (action === "count") {
    wrist = v(s * (20 + 3 * push), 100 + 3.5 * push, 28 + 5 * arc);
    dir = v(-s * 0.49, 0.58 + 0.21 * push, 0.69);
    normal = v(-s, 0.085, -0.07);
    curl = 0.64;
    index = 0.61 * open;
  } else {
    wrist = v(s * (20.5 + 2.6 * push), 95 + 4.2 * push, 31 + 4.3 * arc);
    dir = v(-s * 0.44, 0.46 + 0.2 * push, 0.79);
    normal = v(-s, 0.48, -0.14);
    curl = 0.21;
  }
  wrist.x *= scale;
  wrist.y += emphasis * 4.3 + Math.cos(4.19 * a) * 1.17;
  wrist.z += emphasis * 2.4;
  target.lerp(wrist, lift);
  // Avoid scraping a knee as the hand travels to and from the lap.
  target.y += 11 * lift * (1 - lift);
  const q = basis(point, palm).slerp(
    basis(dir, normal),
    0.39 * lift + 0.61 * open,
  );
  point.set(1, 0, 0).applyQuaternion(q);
  palm.set(0, 1, 0).applyQuaternion(q);
  const release = 0.5 + 0.5 * Math.cos(u * Math.PI * 4.32 + s * 0.56);
  const openHand =
    open * (0.81 + 0.19 * Math.sin(a * 3.46 + s) - 0.17 * release);
  return {
    amount: lift,
    curl: MathUtils.lerp(0.035, curl + 0.14 * release - 0.09 * emphasis, open),
    index,
    openHand,
  };
}
