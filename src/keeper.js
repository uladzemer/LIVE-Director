import { Vector3 as V, MathUtils } from "three";
import { smooth, pulse, windowAt } from "./expression.js";
const { lerp } = MathUtils;

export function keeperPath(game, t) {
  const delta = t - game.shotTime;
  const z = game.at(Math.min(game.shotTime, t)).z;
  // Plant before pushing off, then slide a short way on landing.
  return (
    z * 0.33 +
    1.52 * smooth(0.15, 1.035, delta) -
    0.44 * smooth(2.13, 3.36, delta)
  );
}

// Once he has recovered, turn towards the stopped ball and approach it
// from the field side. Keep enough room for the supporting foot.
export function returnToBall(game, finish, t) {
  const walk = smooth(4.06, 6.74, t - game.shotTime);
  return [
    lerp(15.3, finish.ball[0] - 0.47, walk),
    lerp(keeperPath(game, t), finish.ball[2] - 0.24, walk),
  ];
}

export function keeperReaction(defending, delta) {
  const relax = defending
    ? smooth(2.73, 3.87, delta)
    : smooth(0.82, 1.72, delta);
  if (!defending) return { relax, hip: 0, down: 0, sigh: 0 };
  const sigh = pulse(delta, 7.63, 0.63) + 0.57 * pulse(delta, 10.28, 0.84);
  return {
    relax,
    hip: smooth(6.46, 7.68, delta),
    down: 0.48 * windowAt(delta, 4.26, 8.57, 1.16) + 0.11 * sigh,
    sigh,
  };
}

export function dive(delta) {
  const push = windowAt(delta, 0.245, 2.24, 0.212);
  const reach = windowAt(delta, 0.258, 1.23, 0.26);
  const crouch = pulse(delta, 0.125, 0.141) + 3.3 * pulse(delta, 2.205, 0.284);
  const ground = windowAt(delta, 0.715, 1.952, 0.36);
  const recover = windowAt(delta, 1.7, 2.32, 0.37);
  const bank =
    1.42 * smooth(0.095, 0.59, delta) * (1 - smooth(1.61, 2.425, delta));
  return { push, reach, crouch, ground, recover, bank };
}
// Heights are in the unscaled, local centimetres of the keeper. Keep the
// gloves low on the shot, then bring one underneath to break the fall.
export function saveArms(d, s, shoulder, wrist, point, palm, pole) {
  const { reach, ground, recover } = d;
  wrist.lerp(new V(s > 0 ? 53 : -16, shoulder + 24 - 10 * s, 30), reach);
  point.lerp(new V(s > 0 ? 0.68 : 0.16, 0.92, 0.21), reach);
  palm.lerp(new V(-s * 0.35, -0.12, 1), reach);
  pole.lerp(new V(s * 0.68, -0.22, -0.91), reach);
  wrist.lerp(
    new V(s > 0 ? 13 : -9, shoulder + (s > 0 ? 29 : -11), s > 0 ? 28 : 42),
    ground,
  );
  point.lerp(new V(0.03, 0.78, 0.72), ground);
  palm.lerp(new V(-s * 0.59, 0.18, 0.89), ground);
  wrist.lerp(new V(s > 0 ? 49 : -24, shoulder - 31, 33), recover);
  point.lerp(new V(0.1 * s, -0.31, 0.88), recover);
}

export function saveLegs(d, s, x, y, z, tilt) {
  const { push, ground, recover } = d;
  const trail = s < 0;
  return [
    lerp(x, trail ? -24 : 1, push),
    lerp(y, trail ? 7 + 9 * ground : 3, push) + 8 * recover,
    lerp(z, trail ? -21 : 18, push),
    lerp(tilt, trail ? 0.62 : 0.26, push),
  ];
}
export function land(body, d, height, delta, mesh, root) {
  if (delta < 0.06 || delta > 2.7) return;
  // Under gravity after leaving the ground. Blend to side contact over
  // the last part of the drop, with a short pause before pushing upright.
  const flight = Math.max(0, delta - 0.311);
  const airborne = Math.max(22, 91 - 490 * flight ** 2);
  const lift = smooth(0.15, 0.32, delta);
  const y = lerp(
    lerp(height, airborne, lift),
    height,
    smooth(1.68, 2.44, delta),
  );
  body.bank(-d.bank, y);
  // The supporting point shifts between the planted boot, hip and sleeve.
  // Only evaluate the goalkeeper's body during the dive, never on other shots.
  if (!mesh) return;
  root.updateMatrixWorld(true);
  const point = new V(),
    count = mesh.geometry.attributes.position.count;
  let low = Infinity;
  for (let i = 0; i < count; i++) {
    mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
    low = Math.min(low, point.y);
  }
  const contact = 1 - windowAt(delta, 0.18, 0.68, 0.043);
  const liftCm = ((0.001 - low) * (low < 0 ? 1 : contact)) / root.scale.y;
  body.joints.root.bone.position.y += liftCm;
  for (const { prefix } of body.sides)
    body.joints[prefix + "Foot"].p.y += liftCm;
}
