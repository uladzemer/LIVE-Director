import { Vector3, Quaternion, Euler, Matrix4, MathUtils } from "three";
const v = (...args) => new Vector3(...args);
const rotation = (x = 0, y = 0, z = 0) =>
  new Quaternion().setFromEuler(new Euler(x, y, z, "YXZ"));
const direction = (a, b) =>
  new Quaternion().setFromUnitVectors(
    a.clone().normalize(),
    b.clone().normalize(),
  );
const turn = new Quaternion();
const local = new Quaternion();
const unit = new Quaternion();
const zero = v();

// Work in centimetres in the actor's frame. Delta rotations are relative
// to the imported A-pose, so mirrored skeleton axes don't need special cases.
export function basis(forward, normal) {
  const a = forward.clone().normalize(),
    c = v().crossVectors(a, normal).normalize();
  const b = v().crossVectors(c, a);
  return new Quaternion().setFromRotationMatrix(
    new Matrix4().makeBasis(a, b, c),
  );
}

export function rig(root) {
  const joints = {};
  root.updateMatrixWorld(true);
  root.traverse((bone) => {
    if (!bone.isBone && bone.name !== "Bip01") return;
    const name = bone.name === "Bip01" ? "root" : bone.name.slice(6);
    const parent =
      joints[bone.parent.name === "Bip01" ? "root" : bone.parent.name.slice(6)];
    const rest = bone.getWorldPosition(v());
    const q = bone.getWorldQuaternion(new Quaternion());
    const offset = rest.clone().sub(parent?.rest || zero);
    joints[name] = {
      bone,
      rest,
      q,
      inv: q.clone().invert(),
      parent,
      offset,
      p: rest.clone(),
      delta: new Quaternion(),
    };
  });
  const hip = joints.Pelvis.rest.y;
  function place(name, delta = unit) {
    const j = joints[name],
      p = j.parent;
    j.p.copy(j.offset).applyQuaternion(p.delta).add(p.p);
    j.delta.copy(delta);
    turn.copy(p.delta).invert();
    j.bone.quaternion
      .copy(p.inv)
      .multiply(turn)
      .multiply(j.delta)
      .multiply(j.q);
    return j;
  }
  function relative(name, x, y, z) {
    return place(
      name,
      local.copy(joints[name].parent.delta).multiply(rotation(x, y, z)),
    );
  }
  function pose(height, lean = 0, yaw = 0, roll = 0, shift = 0, depth = 0) {
    const base = joints.root;
    base.bone.quaternion.copy(base.q);
    base.p.set(shift, height, depth);
    base.bone.position.copy(base.p);
    place("Pelvis");
    place("Spine");
    place("Spine1", rotation(lean * 0.45, yaw * 0.38, roll * 0.55));
    place("Spine2", rotation(lean, yaw, roll));
    place("Neck", joints.Spine2.delta);
  }
  // Solve the elbow/knee by the cosine rule. The pole determines the bend
  // plane; unreachable targets stop just short of a locked straight limb.
  function limb(a, b, c) {
    const first = joints[a],
      second = joints[b],
      end = joints[c];
    const l1 = second.offset.length(),
      l2 = end.offset.length();
    const bind = basis(second.offset, end.offset).invert();
    const axis = v(),
      bend = v(),
      upper = v(),
      lower = v();
    return (goal, pole, wrist) => {
      const start = place(a).p;
      axis.subVectors(goal, start);
      const d = MathUtils.clamp(
        axis.length(),
        Math.abs(l1 - l2) + 0.1,
        l1 + l2 - 0.035,
      );
      axis.normalize();
      const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
      bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
      upper
        .copy(axis)
        .multiplyScalar(along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
      lower.copy(axis).multiplyScalar(d).sub(upper);
      const orient = basis(upper, lower).multiply(bind);
      const swing = direction(second.offset, upper);
      place(a, swing.slerp(orient, wrist ? 0.66 : 0.82));
      const aligned = direction(
        end.offset.clone().applyQuaternion(first.delta),
        lower,
      ).multiply(first.delta);
      if (wrist) {
        const twisted = direction(
          end.offset.clone().applyQuaternion(wrist),
          lower,
        ).multiply(wrist);
        aligned.slerp(twisted, 0.6);
      }
      place(b, aligned);
    };
  }
  function side(s) {
    const prefix = s > 0 ? "L_" : "R_";
    const arm = limb(prefix + "UpperArm", prefix + "Forearm", prefix + "Hand");
    const leg = limb(prefix + "Thigh", prefix + "Calf", prefix + "Foot");
    const armLength =
      joints[prefix + "Forearm"].offset.length() +
      joints[prefix + "Hand"].offset.length();
    // A hand supported by a thigh can slide towards the hip as the shoulder
    // turns away. Preserve vertical contact and leave a small bend at the elbow.
    function lap(x, y, depth, shrug) {
      relative(prefix + "Clavicle", 0, 0, shrug * s);
      const a = place(prefix + "UpperArm").p;
      const limit =
        a.z +
        Math.sqrt(
          Math.max(
            0,
            (armLength - 1.35) ** 2 - (x - a.x) ** 2 - (y - a.y) ** 2,
          ),
        );
      const z = 0.5 * (depth + limit - Math.hypot(depth - limit, 2));
      return v(x, y, z);
    }
    const heel = joints[prefix + "Foot"];
    const finger = prefix + "Finger";
    const span = v().subVectors(
      joints[finger + "1"].rest,
      joints[finger + "4"].rest,
    );
    const reach = joints[finger + "2"].offset;
    const palm = v().crossVectors(reach, span).multiplyScalar(s).normalize();
    const fold = v().crossVectors(reach, palm).normalize();
    const restHand = basis(reach, palm).invert();
    const rotationQ = new Quaternion(),
      flex = new Quaternion(),
      fan = new Quaternion();
    const fingers = [];
    // Expressive poses relax the thumb, lead with the index and fold the
    // smaller fingers first. The axes follow the bind pose of each hand.
    for (let i = 0; i <= 4; i++)
      for (let part = 0; part < 3; part++) {
        const name = finger + i + (part || "");
        const j = joints[name];
        const curlAxis = fold.clone().applyQuaternion(j.parent.inv);
        const fanAxis =
          part === 0 ? palm.clone().applyQuaternion(j.parent.inv) : null;
        const amount = [0.32, 0.76, 0.28][part] * (0.69 + 0.11 * i);
        const spread = s * [0.215, 0.062, -0.027, -0.041, -0.088][i];
        const bend =
          i === 0
            ? [-0.14, 0.042, 0.071][part]
            : [-0.125, -0.055, 0.056, 0.155][i - 1] * amount;
        fingers.push({
          joint: j.bone,
          base: j.bone.quaternion.clone(),
          axis: curlAxis,
          fanAxis,
          spread,
          bend,
          thumbExtension: i === 0 ? [-0.44, -0.14, -0.06][part] : 0,
          amount: i === 0 ? 0 : amount,
          index: i === 1,
        });
      }
    function hand(
      target,
      point,
      normal,
      curl = 0.18,
      pole = v(s * 0.36, -0.91, -0.73),
      shrug = 0,
      index = 0,
      wristLimit = Infinity,
      openHand = 0,
      flattenThumb = 0,
    ) {
      relative(prefix + "Clavicle", 0, 0, shrug * s);
      rotationQ.copy(basis(point, normal)).multiply(restHand);
      arm(target, pole, rotationQ);
      if (Number.isFinite(wristLimit)) {
        const forearm = joints[prefix + "Forearm"];
        const axis = joints[prefix + "Hand"].offset
          .clone()
          .applyQuaternion(forearm.delta)
          .normalize();
        const excess = direction(point, axis);
        const angle = unit.angleTo(excess);
        if (angle > wristLimit)
          rotationQ.premultiply(excess.slerp(unit, wristLimit / angle));
      }
      place(prefix + "Hand", rotationQ);
      for (const f of fingers) {
        const angle =
          f.amount * (curl - (f.index ? index : 0)) +
          f.bend * openHand +
          f.thumbExtension * flattenThumb;
        const q = f.joint.quaternion
          .copy(flex.setFromAxisAngle(f.axis, angle))
          .multiply(f.base);
        if (f.fanAxis && openHand)
          q.premultiply(fan.setFromAxisAngle(f.fanAxis, openHand * f.spread));
      }
    }
    function foot(x, y, z, knee, out = 0, pitch = 0) {
      leg(v(x, y + heel.rest.y, z), knee);
      place(prefix + "Foot", rotation(pitch, out - 0.21 * s, 0));
    }
    return { hand, foot, lap, s, prefix };
  }
  const sides = [side(1), side(-1)];
  function head(pitch, yaw, roll, lookX, lookY) {
    const aim = rotation(pitch, yaw, roll);
    place("Neck", local.copy(joints.Spine2.delta).slerp(aim, 0.46));
    place("Head", aim);
    relative("REye", lookY, lookX + 0.012, 0);
    relative("LEye", lookY, lookX - 0.012, 0);
  }
  function focusOn(aim, amount) {
    const head = joints.Head.delta;
    const inv = head.clone().invert();
    for (const name of ["LEye", "REye"]) {
      const eye = joints[name];
      const ray = aim.clone().sub(eye.p).applyQuaternion(inv);
      const yaw = MathUtils.clamp(Math.atan2(ray.x, ray.z), -0.41, 0.41);
      const pitch = MathUtils.clamp(
        Math.atan2(-ray.y, Math.hypot(ray.x, ray.z)),
        -0.29,
        0.43,
      );
      const desired = rotation(pitch, yaw).premultiply(head);
      place(name, eye.delta.slerp(desired, amount));
    }
  }
  // Rotate the solved body around the pelvis for a keeper's dive. Update
  // contact points as well as the mesh so the shadow stays on the grass.
  function bank(angle, y) {
    const base = joints.root;
    const roll = rotation(0, 0, angle);
    base.bone.quaternion.copy(roll).multiply(base.q);
    base.bone.position.y = y;
    for (const { prefix } of sides) {
      const foot = joints[prefix + "Foot"];
      foot.p.sub(base.p).applyQuaternion(roll).add(base.bone.position);
    }
  }
  return { pose, hip, sides, head, focusOn, joints, relative, bank };
}
