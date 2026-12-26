import { Vector3 as V, MathUtils } from "three";
import { pulse, smooth, windowAt } from "./expression.js";
import { basis } from "./rig.js";

const { sin, cos, PI, atan2 } = Math;
const { lerp } = MathUtils;
const shortest = (a, b) => atan2(sin(b - a), cos(b - a));
const turn = (a, b, w) => a + w * shortest(a, b);
export const palmTime = 10.54;
export const separation = 0.875;

// Players look up from the net to one another before their shoulders turn.
// All times are offsets from the detected crossing of the goal line.
export function celebrationFacing(i, elapsed, x, z, finish, yaw, watch) {
  if (i > 2 || elapsed <= 0.3) return { yaw, watch };
  if (i === 0) {
    const other = -PI / 2;
    const greeting = smooth(palmTime - 3.48, palmTime - 1.59, elapsed);
    const later = smooth(palmTime + 1.06, palmTime + 2.48, elapsed);
    return {
      yaw: lerp(other * greeting, -0.58, later),
      watch: lerp(
        other * smooth(palmTime - 3.97, palmTime - 2.05, elapsed),
        -0.16,
        smooth(palmTime + 0.83, palmTime + 2, elapsed),
      ),
    };
  }
  const target = atan2(finish.x - x, finish.z - z);
  const look = smooth(0.78, 2.68, elapsed);
  const forward = smooth(1.13, 3.33, elapsed);
  const returnToFans =
    i === 1
      ? smooth(palmTime + 0.94, palmTime + 2.34, elapsed)
      : smooth(palmTime + 0.49, palmTime + 2.14, elapsed);
  return {
    yaw: turn(yaw, turn(target, i === 1 ? 0.54 : -0.32, returnToFans), forward),
    watch: turn(watch, turn(target, 0, returnToFans), look),
  };
}

export function celebrate(i, elapsed) {
  const cheer =
    i === 0
      ? windowAt(elapsed, 0.5, 5.5, 0.52)
      : i > 0 && i <= 5
        ? windowAt(elapsed, 0.75 + 0.2 * i, 3.31, 0.59) * 0.66
        : 0;
  const meet =
    i < 2 ? windowAt(elapsed, palmTime - 0.55, palmTime + 0.58, 0.46) : 0;
  const smile =
    i <= 2 ? windowAt(elapsed, 0.66 + i * 0.28, 13.45, 0.56) : cheer;
  const shout =
    i === 0
      ? 0.88 * pulse(elapsed, 1.48, 0.42) +
        0.63 * pulse(elapsed, 2.93, 0.49) +
        0.52 * pulse(elapsed, palmTime + 0.27, 0.33)
      : 0.46 * cheer;
  const pump = i === 0 ? windowAt(elapsed, 2.1, 3.66, 0.51) : 0;
  const nod =
    i < 2
      ? 0.132 * pulse(elapsed, palmTime + 0.38, 0.23) -
        0.09 * pulse(elapsed, palmTime - 0.08, 0.24)
      : 0;
  const wave =
    i === 2
      ? windowAt(elapsed, palmTime - 1.13, palmTime + 1.37, 0.71)
      : i === 0
        ? windowAt(elapsed, palmTime + 1.72, 13.94, 0.56)
        : 0;
  return { cheer, meet, smile, shout, pump, nod, wave };
}

// Interpolate hand orientation as a rotation. Linear blending from hanging
// fingers to an upturned palm would flip the wrist halfway through the lift.
function rotate(point, palm, direction, normal, amount, lift = false) {
  const q = basis(point, palm);
  // The wave and palm tap start with the arm down. Pass through an
  // intermediate half-lift so the shortest rotation can't flip at 180°.
  if (lift) {
    const middle = basis(new V(0, 0.22, 1), new V(Math.sign(palm.x), 0, 0));
    q.slerp(middle, smooth(0, 0.57, amount));
    q.slerp(basis(direction, normal), smooth(0.37, 1, amount));
  } else q.slerp(basis(direction, normal), amount);
  point.set(1, 0, 0).applyQuaternion(q);
  palm.set(0, 1, 0).applyQuaternion(q);
}

export function celebrateHand(
  action,
  i,
  elapsed,
  scale,
  s,
  shoulder,
  wrist,
  point,
  palm,
  pole,
  curl,
) {
  const { pump, meet, wave } = action;
  if (pump && s === -1) {
    const hit = pulse(elapsed, 2.94, 0.231);
    wrist.lerp(
      new V(-38 + 6 * hit, shoulder + 31 - 38 * hit, 26 - 7 * hit),
      pump,
    );
    rotate(point, palm, new V(-0.17, 1, 0.22), new V(0.94, 0.24, 0.25), pump);
    pole.lerp(new V(-0.53, -1, -0.29), pump);
    curl = lerp(curl, 1.63, pump);
  }
  if (meet && s === (i === 0 ? 1 : -1)) {
    const time = elapsed - palmTime;
    const tap = pulse(time, 0, 0.205);
    // Both hands approach a shared point in metres. The small offset is
    // half the thickness of the palm, measured on the skinned hands.
    const push = ((separation / 2 - 0.03356) * 100) / scale;
    wrist.lerp(
      new V(
        ((20 + 8 * (1 - tap)) * s) / scale,
        (163.4 + 3.6 * tap) / scale,
        push - 21 * (1 - tap),
      ),
      meet,
    );
    wrist.z += 9.5 * 4 * meet * (1 - meet);
    rotate(point, palm, new V(0.033 * s, 1, 0.022), new V(0, 0, 1), meet, true);
    pole.lerp(new V(0.83 * s, -0.87, -0.42), meet);
    curl = lerp(curl, -0.32, meet);
  }
  if (wave && s === (i === 2 ? 1 : -1)) {
    wrist.lerp(
      new V(s * (34 + 8 * cos(elapsed * 6.6)), shoulder + 42, 16),
      wave,
    );
    rotate(
      point,
      palm,
      new V(0.32 * sin(elapsed * 6.6), 1, 0.04),
      new V(0, 0, 1),
      wave,
      true,
    );
    pole.lerp(new V(0.68 * s, -0.7, -0.69), wave);
    curl = lerp(curl, -0.15, wave);
  }
  return curl;
}
