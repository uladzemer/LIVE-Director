import * as T from "three";
const plane = new T.PlaneGeometry();
const size = 64;
const pixels = new Uint8Array(size * size);
for (let y = 0; y < size; y++)
  for (let x = 0; x < size; x++) {
    const r = ((x + 0.5) / size - 0.5) ** 2 + ((y + 0.5) / size - 0.5) ** 2;
    pixels[y * size + x] = Math.round(
      Math.max(0, Math.exp(-r * 16) - 0.019) * 255,
    );
  }
// A local ambient shadow supplements the distant stage light right at
// the contact surface. All contact patches share a single tiny alpha map.
const alpha = new Uint8Array(size * size * 4);
for (let i = 0; i < pixels.length; i++) {
  alpha[i * 4 + 1] = pixels[i];
}
const softness = new T.DataTexture(alpha, size, size);
softness.minFilter = softness.magFilter = T.LinearFilter;
softness.needsUpdate = true;
export function shadow(parent, x, y, z, width, length, strength) {
  const mat = new T.MeshBasicMaterial({
    color: 0x060711,
    transparent: true,
    alphaMap: softness,
    depthWrite: false,
    opacity: strength,
  });
  const patch = new T.Mesh(plane, mat);
  patch.rotation.x = -Math.PI / 2;
  patch.scale.set(width, length, 1);
  patch.position.set(x, y, z);
  patch.renderOrder = 1;
  parent.add(patch);
  return patch;
}
// The hand over the armrest needs a much smaller footprint than the feet.
// Keep the contact on the cushion while the operator changes viewing angle.
export function chairContact(actor, role) {
  const feet = shoes(actor, -0.29);
  if (role === "anna") return feet;
  const isHost = role === "host";
  const wrist = actor.body.joints[isHost ? "L_Hand" : "R_Hand"];
  const x = isHost ? 34.6 : -34.6;
  const patch = shadow(actor.root, x, 71.18, 20, 10.4, 34, 0.54);
  const arm = shadow(actor.root, x, 71.19, 6, 10.2, 46, 0.4);
  return () => {
    feet();
    const gap = Math.max(0, wrist.p.y - (isHost ? 75.23 : 76.31));
    patch.material.opacity = 0.53 * Math.exp(-gap * 0.26);
    arm.material.opacity = 0.45 * Math.exp(-gap * 0.09);
  };
}
export function shoes({ root, body }, floor, sport = false) {
  const patches = body.sides.map(({ prefix, s }) => {
    const patch = shadow(root, 0, 0, 0, 27, 56, 0.71);
    patch.rotation.order = "YXZ";
    return { patch, foot: body.joints[prefix + "Foot"], s };
  });
  return () => {
    for (const { patch, foot, s } of patches) {
      const tilt = foot.delta;
      const yaw =
        s * 0.21 +
        Math.atan2(
          2 * (tilt.w * tilt.y + tilt.x * tilt.z),
          1 - 2 * (tilt.x ** 2 + tilt.y ** 2),
        );
      const lift = Math.max(0, foot.p.y - foot.rest.y - (sport ? 1.5 : 0.14));
      patch.rotation.y = yaw;
      patch.position.set(
        foot.p.x + 6 * Math.sin(yaw),
        floor,
        foot.p.z + 6 * Math.cos(yaw),
      );
      patch.material.opacity = (sport ? 0.54 : 0.82) * Math.exp(-lift * 0.16);
    }
  };
}
