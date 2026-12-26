import { Vector3 as V, MathUtils } from "three";
import { fieldPath, response, reactArms } from "./reactions.js";
import { celebrate, celebrateHand, celebrationFacing } from "./celebration.js";
import {
  dive,
  returnToBall,
  keeperReaction,
  saveArms,
  saveLegs,
  land,
} from "./keeper.js";
import { pulse, smooth, windowAt } from "./expression.js";
const { cos, sin, atan2, PI, hypot } = Math;
const { clamp, lerp } = MathUtils;
const tau = PI * 2;
const mod = (x) => x - Math.floor(x);
const relative = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const v = (...p) => new V(...p);

export function athleteMotion({ body, root, face }, number, game) {
  const i = number,
    n = i % 6,
    side = i < 6 ? 1 : -1;
  const keeper = n === 5,
    hero = i === 0;
  const keeperMesh = i === 11 ? root.getObjectByName("m301_body") : null;
  const strike = game.shotTime;
  const goal = game.events[2].start;
  const finish = game.at(game.events.at(-1).end);
  const scale = root.scale.y * 100;
  function path(t) {
    const forward = game.at(t);
    if (hero) return [forward.x, forward.z];
    if (keeper)
      return side < 0
        ? returnToBall(game, finish, t)
        : [-15.3, forward.z * 0.15];
    return fieldPath(i, t, strike, goal, forward, finish);
  }
  function move(t) {
    const [x, z] = path(t);
    const [x0, z0] = path(t - 0.14);
    const [x1, z1] = path(t + 0.14);
    const speed = hypot(x1 - x0, z1 - z0) / 0.28;
    const { ball } = game.at(t);
    const watch = atan2(ball[0] - x, ball[2] - z);
    if (i === 11 && t > strike + 2.7) {
      const delta = t - strike;
      const towards = lerp(-PI / 2, watch, smooth(2.96, 4.35, delta));
      const field = atan2(finish.x - x, finish.z - z);
      return {
        x,
        z,
        speed,
        yaw: lerp(towards, field, smooth(8.88, 10.46, delta)),
        watch: lerp(watch, field, smooth(8.26, 9.97, delta)),
      };
    }
    const turn = atan2(x1 - x0, z1 - z0);
    const bias = 0.39 * smooth(0.31, 1.03, speed);
    const yaw = hero
      ? lerp(
          lerp(turn, 1.03, smooth(strike - 0.57, strike - 0.12, t)),
          0,
          smooth(strike + 0.15, goal + 0.5, t),
        )
      : keeper
        ? (side * PI) / 2
        : atan2(
            lerp(sin(watch), sin(turn), bias),
            lerp(cos(watch), cos(turn), bias),
          );
    return {
      x,
      z,
      speed,
      ...celebrationFacing(i, t - goal, x, z, finish, yaw, watch),
    };
  }
  // Integrate angular speed at a fixed rate. When the ball crosses behind
  // a player, avoid a one-frame jump at the -pi / pi branch cut.
  const facing = [],
    attention = [];
  const rate = 30;
  for (
    let frame = 0;
    frame <= Math.ceil(game.events.at(-1).end * rate);
    frame++
  ) {
    const target = move(frame / rate);
    const last = facing[frame - 1] ?? target.yaw;
    const gap = relative(target.yaw - last);
    const yaw = last + clamp(gap * 0.31, -2.75 / rate, 2.75 / rate);
    const angle = relative(target.watch - yaw);
    const aim =
      clamp(angle, -0.84, 0.84) * (1 - smooth(2.18, Math.PI, Math.abs(angle)));
    const prior = attention[frame - 1] ?? aim;
    facing.push(yaw);
    attention.push(
      prior + clamp((aim - prior) * 0.43, -3.35 / rate, 3.35 / rate),
    );
  }
  function sample(keys, t) {
    const u = clamp(t * rate, 0, keys.length - 1);
    return lerp(keys[Math.floor(u)], keys[Math.ceil(u)], u % 1);
  }
  return function animate(t, leadIn = 0) {
    // Before the opening cut the match clock and ball are still. Small
    // anticipatory movements continue through the start without resetting.
    const live = t + leadIn;
    const idle = 1 - smooth(0, 1.46, t);
    const breath = sin(live * 2.2 + i * 3.85);
    const shift = idle * sin(live * 0.91 + i * 2.47);
    const { x, z, speed } = move(t);
    const yaw = sample(facing, t);
    root.position.set(x, 0, z);
    root.rotation.y = yaw;
    const delta = t - strike;
    const reacts = response(i, t, strike, goal);
    const run =
      smooth(0.04, 1.38, speed) * (1 - 0.83 * reacts.knees) * (1 - idle);
    const period = hero ? 0.775 : 0.96 + sin(i) * 0.086;
    const beat = (t - strike) / period + 0.75 + i * 0.123;
    const reach = hero ? windowAt(delta, -0.36, 0.36, 0.18) : 0;
    const drive = hero ? pulse(delta, 0.12, 0.16) : 0;
    const save = i === 11 ? dive(delta) : null;
    const recovery = keeper ? keeperReaction(side < 0, delta) : null;
    const guard = keeper ? 1 - recovery.relax : 0;
    if (save) reacts.hips = recovery.hip;
    const action = celebrate(i, t - goal);
    const { cheer, smile, pump, nod, shout, meet, wave } = action;
    const deflated = side < 0 ? smooth(goal + 0.15, goal + 2, t) : 0;
    const bounce = cos(beat * tau * 2);
    // Outfield players keep their weight over the balls of the feet as
    // they wait for the next touch. Defenders crouch as play approaches.
    const set =
      !hero && !keeper
        ? (1 - run) *
          (1 - smooth(goal - 0.1, goal + 0.65, t)) *
          (0.65 + 0.35 * sin(1.36 * t + i * 1.54))
        : 0;
    const ready = set * (side < 0 ? 1 : 0.5);
    const torso =
      reacts.lean +
      run * 0.178 +
      ready * 0.19 +
      0.021 * breath +
      0.059 * idle +
      0.21 * deflated +
      drive * 0.17 +
      (keeper
        ? 0.21 * guard * (1 - (save?.push ?? 0)) +
          0.13 * (save?.crouch ?? 0) +
          0.091 * recovery.sigh
        : 0) -
      cheer * 0.09 +
      0.155 * meet +
      0.12 * pump;
    const height =
      body.hip -
      reacts.squat -
      (2.1 + 8.9 * guard) -
      ready * 6.2 -
      run * (3.98 + 2.32 * bounce) -
      reach * 3.2 -
      7 * (save?.crouch ?? 0);
    body.pose(
      height,
      torso,
      0.136 * run * cos(beat * tau) - 0.29 * drive + ready * 0.075 * cos(i),
      0.042 * run * cos(beat * tau) -
        reach * 0.127 -
        0.22 * reacts.blocked +
        0.04 * deflated * cos(0.92 * t + i) +
        0.034 * shift,
      1.75 * shift + 2.14 * (recovery?.sigh ?? 0),
    );
    const follow = sample(attention, t);
    const swing = hero
      ? run * (1 - 0.79 * windowAt(delta, -0.21, 0.78, 0.41))
      : run;
    const gaze =
      (hero
        ? lerp(
            0.11 * sin(live * 2.33),
            follow,
            smooth(goal + 3.7, goal + 4.7, t),
          )
        : follow) +
      0.203 * shift;
    body.head(
      0.065 +
        0.32 * reacts.knees -
        0.48 * reacts.lost +
        0.15 * run -
        0.4 * cheer +
        0.22 * deflated +
        0.04 * cos(live * 4.5 + i) +
        0.089 * idle +
        nod +
        0.195 * pump -
        0.13 * wave +
        (recovery?.down ?? 0),
      gaze,
      0.047 * sin(3 * live + i),
      0.08 * gaze,
      0.04,
    );
    face(
      live,
      0.44 * cheer,
      0.061 + 0.51 * smile + 0.22 * cheer,
      0.15 + drive * 0.68,
      { shout, effort: 0.36 * run + 0.64 * drive + 0.57 * deflated },
    );
    for (const { s, hand, foot } of body.sides) {
      // During stance keep the foot at a fixed point of the player's path.
      const phase = mod(beat + (s < 0 ? 0.5 : 0));
      const contact = t + (0.245 - phase) * period;
      const takeoff = path(contact),
        land = path(contact + period);
      const step = smooth(0.48, 0.98, phase);
      const lift = sin(PI * step);
      const ax = lerp(takeoff[0], land[0], step) - x;
      const az = lerp(takeoff[1], land[1], step) - z;

      let lateral = clamp(
        ((ax * cos(yaw) - az * sin(yaw)) * 100) / scale,
        -17,
        17,
      );
      let fx =
        s * (keeper ? 13 + 13 * guard : 11 + 7 * reacts.knees + 8 * ready) +
        lateral;
      let fz = clamp(((ax * sin(yaw) + az * cos(yaw)) * 100) / scale, -35, 31);
      let fy = lift * 17 * run + 0.35;
      let tilt = lift * 0.59 * run * (1 - step);
      if (reach) {
        fx = lerp(fx, s === 1 ? 11 : -16, reach);
        if (s === 1) {
          fz = lerp(fz, -38.5 + 93 * smooth(-0.198, 0.17, delta), reach);
          fy = lerp(
            fy,
            4.3 +
              26 * pulse(delta, -0.25, 0.135) +
              32 * pulse(delta, 0.19, 0.128),
            reach,
          );
          tilt = lerp(tilt, 0.77 - 0.45 * smooth(-0.27, -0.01, delta), reach);
        } else {
          fz = lerp(fz, 7 - 19 * smooth(-0.28, 0, delta), reach);
          fy = lerp(fy, 0.35, reach);
        }
      }
      if (save) [fx, fy, fz, tilt] = saveLegs(save, s, fx, fy, fz, tilt);
      if (reacts.blocked) {
        fx = lerp(fx, s > 0 ? 42 : -26, reacts.blocked);
        fz = lerp(fz, s > 0 ? 31 : -23, reacts.blocked);
        fy = lerp(fy, s > 0 ? 8 : 0.42, reacts.blocked);
      }
      foot(
        fx,
        fy + 1.31,
        fz,
        v(s * (keeper ? 0.49 : 0.12), 0, 1),
        s * 0.11,
        tilt,
      );
      // Counter-swing: the hand travels back as the foot on its side
      // comes forward, and passes the hip on the next push-off.
      const armSwing = swing * cos(tau * (phase + 0.01)) * 0.99;
      const shoulder =
        body.joints[body.sides[0].prefix + "UpperArm"].rest.y -
        body.hip +
        height;
      const wrist = v(
        s * (23 + 4.3 * swing + 11 * ready),
        shoulder - 47 + swing * (14 - 10 * armSwing) + ready * (8 + 3 * s),
        7 + swing * (3 - 27 * armSwing) + ready * (11 + 4 * s * cos(i)),
      );
      const point = v(
        -s * 0.18,
        -0.95 + swing * (0.9 - 0.6 * armSwing),
        0.33 + swing * 0.41,
      );
      const palm = v(-s, 0.07, -0.05);
      const pole = v(s * 0.24, -0.8, -0.83);
      if (keeper) {
        wrist.lerp(
          v(s * (46 + 1.9 * breath), shoulder - 26 + s * 2.5 * shift, 32),
          guard,
        );
        point.lerp(v(0.21 * s, -0.2, 0.94), guard);
        palm.lerp(v(-s * 0.58, 0.42, 0.7), guard);
        if (save) saveArms(save, s, shoulder, wrist, point, palm, pole);
      }
      if (reach) {
        const wind = smooth(-0.22, 0.26, delta);
        wrist.lerp(
          v(
            s * (56 + 6 * s * Math.cos(wind * 3)),
            shoulder - 14 + s * (13 - 25 * wind),
            s * (23 * wind - 12) + 4,
          ),
          reach,
        );
        point.lerp(v(s * 0.81, -0.37, 0.24), reach);
        palm.lerp(v(0.02, -1, 0.18), reach);
      }
      if (cheer) {
        const raise = 0.52 + 0.41 * sin(t * 1.63 + s * 1.03);
        wrist.lerp(
          v(
            s * (68 - 23 * raise),
            shoulder + 7 + 39 * raise,
            9 + 9 * sin(t * 2.62 + s),
          ),
          cheer,
        );
        point.lerp(v(s * 0.47, 1, 0.21), cheer);
        palm.lerp(v(-s * 0.36, 0.04, 1), cheer);
        pole.lerp(v(s * 0.74, -0.6, -0.62), cheer);
      }
      wrist.x += 1.6 * shift;
      wrist.y += idle * (s * 3.4 * shift + 1.6 * breath);
      wrist.z += s * shift * 4.7;
      reactArms(reacts, s, shoulder, wrist, point, palm, pole);
      const curl = celebrateHand(
        action,
        i,
        t - goal,
        scale,
        s,
        shoulder,
        wrist,
        point,
        palm,
        pole,
        keeper ? 0.08 : 0.34 + 0.25 * run - 0.48 * cheer - 0.26 * reacts.lost,
      );
      hand(
        wrist,
        point,
        palm,
        curl,
        pole,
        0.18 * cheer - 0.06 * run,
        0,
        0.61 + meet * 0.43,
        (0.67 * cheer + 0.47 * wave) * (1 - pump),
        s === (i === 0 ? 1 : -1) ? meet : 0,
      );
    }
    if (save) land(body, save, height, delta, keeperMesh, root);
  };
}
