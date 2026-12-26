import * as T from "three";
import { shadow } from "./contact.js";

const metallic = new T.MeshStandardMaterial({
  color: 0x959cb1,
  roughness: 0.33,
  metalness: 0.64,
});
const midnight = new T.MeshStandardMaterial({
  color: 0x1c2132,
  roughness: 0.3,
  metalness: 0.28,
});
const bright = new T.MeshStandardMaterial({ color: 0xeff7ff, roughness: 0.45 });
const paper = new T.MeshStandardMaterial({ color: 0x2564a8, roughness: 0.47 });
const glass = new T.MeshStandardMaterial({
  color: 0x7db8da,
  transparent: true,
  depthWrite: false,
  opacity: 0.51,
  roughness: 0.16,
  metalness: 0.22,
  side: T.DoubleSide,
});
glass.forceSinglePass = true;
const water = new T.MeshStandardMaterial({
  color: 0x365b78,
  roughness: 0.18,
  metalness: 0.27,
});
const taper = (profile) =>
  new T.LatheGeometry(
    profile.map(([r, h]) => new T.Vector2(r, h)),
    36,
  );
const round = taper([
  [0, 0.405],
  [0.307, 0.405],
  [0.32, 0.413],
  [0.32, 0.443],
  [0.312, 0.451],
  [0, 0.451],
]);
const base = taper([
  [0, 0],
  [0.213, 0.002],
  [0.215, 0.018],
  [0.08, 0.032],
  [0.03, 0.052],
  [0.023, 0.06],
  [0.023, 0.384],
  [0.054, 0.412],
]);
const carafe = taper([
  [0, 0],
  [0.028, 0],
  [0.031, 0.005],
  [0.031, 0.121],
  [0.03, 0.128],
  [0.017, 0.145],
  [0.015, 0.15],
  [0.015, 0.173],
]);
const fill = taper([
  [0, 0.005],
  [0.028, 0.005],
  [0.028, 0.116],
  [0, 0.116],
]);
const cap = new T.CylinderGeometry(0.0167, 0.0167, 0.019, 24);
const label = new T.CylinderGeometry(0.0315, 0.0315, 0.042, 36, 1, true);
const band = new T.CylinderGeometry(0.0316, 0.0316, 0.004, 36, 1, true);
export function table(scene, x, z) {
  const group = new T.Group();
  group.position.set(x, 0, z);
  scene.add(group);
  function place(geo, mat, x, y, z) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = !mat.transparent;
    group.add(m);
    return m;
  }
  shadow(group, 0, -0.003, 0, 0.9, 0.9, 0.86);
  place(round, midnight, 0, 0, 0);
  place(base, metallic, 0, 0, 0);
  for (const d of [-1, 1]) {
    const x = d * 0.107,
      z = d * 0.053;
    shadow(group, x, 0.452, z, 0.16, 0.173, 0.94);
    place(carafe, glass, x, 0.451, z);
    place(fill, water, x, 0.451, z);
    place(cap, bright, x, 0.62, z);
    place(label, paper, x, 0.518, z);
    place(band, bright, x, 0.532, z);
  }
}
