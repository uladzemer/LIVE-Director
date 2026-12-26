import { Vector3 } from "three";
import { windowAt, smooth } from "./expression.js";

// Stage coordinates in metres and the angle of each chair about Y.
export const stageMarks = {
  alex: [-1.03, 0, 0.21],
  anna: [0.87, 0, -0.49],
  host: [-2.63, 0.26, 0.86],
};
const up = new Vector3(0, 1, 0);
const origins = {};
for (const [key, [x, z]] of Object.entries(stageMarks))
  origins[key] = new Vector3(100 * x, 0, 100 * z);

export function bearing(listener, speaker) {
  const [x, z, angle] = stageMarks[listener];
  const [u, v] = stageMarks[speaker];
  return Math.atan2(u - x, v - z) - angle;
}

// Speakers are animated independently in their own coordinate frames.
// Use this second pass, once all three poses are known, so the eyes follow
// a leaning partner instead of a fixed mark in space or last frame's pose.
export function connectLooks(people, t) {
  for (const { key, body, state } of people) {
    const { target, attention, notes } = state;
    if (!attention || !target || notes > 0.99) continue;
    const { joints } = people.find((o) => o.key === target).body;
    const aim = joints.LEye.p.clone().lerp(joints.REye.p, 0.5);
    // Small, fast changes in attention between eyes and mouth.
    const phase = (t + 2.6 * stageMarks[key][2] + 2) % 4.1;
    aim.x +=
      2.2 *
      (windowAt(phase, 1.43, 2.24, 0.062) - windowAt(phase, 2.36, 3.46, 0.052));
    aim.y -= 1.4 + 4.7 * windowAt(phase, 0.54, 1.33, 0.086);
    aim
      .applyAxisAngle(up, stageMarks[target][2])
      .add(origins[target])
      .sub(origins[key])
      .applyAxisAngle(up, -stageMarks[key][2]);
    body.focusOn(aim, 0.97 * attention * (1 - smooth(0, 0.52, notes)));
  }
}
