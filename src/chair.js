import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { shadow } from "./contact.js";
const cover = new T.MeshStandardMaterial({
  color: 0xc3c8d3,
  roughness: 0.9,
  vertexColors: true,
});
const seam = new T.MeshStandardMaterial({ color: 0xa1aabe, roughness: 0.91 });
const metal = new T.MeshStandardMaterial({
  color: 0x404355,
  roughness: 0.41,
  metalness: 0.5,
});
export function loungeChair(group) {
  function piece(geo, mat, x, y, z) {
    const m = new T.Mesh(geo, mat);
    group.add(m);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  function cushion(x, y, z, width, height, depth, radius, shade) {
    const geo = new RoundedBoxGeometry(width, height, depth, 5, radius);
    const p = geo.attributes.position;
    const values = [];
    for (let i = 0; i < p.count; i++) {
      const value = shade(p.getX(i), p.getY(i), p.getZ(i));
      values.push(value, value, value);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(values, 3));
    return piece(geo, cover, x, y, z);
  }
  const back = cushion(
    0,
    0.699,
    -0.23,
    0.78,
    0.65,
    0.186,
    0.085,
    (x, y, z) =>
      0.97 -
      0.4 * Math.exp(-((x / 0.24) ** 2 + (y / 0.23) ** 2)) -
      0.28 * Math.max(-y * 3, 0),
  );
  back.rotation.x = -0.125;
  cushion(0, 0.29, 0.022, 0.805, 0.15, 0.708, 0.049, () => 0.63);
  cushion(
    0,
    0.39,
    0.077,
    0.584,
    0.111,
    0.555,
    0.05,
    (x, y, z) => 0.94 - (0.29 * Math.abs(x)) / 0.29 - 0.3 * (0.5 - z / 0.56),
  );
  for (const s of [-1, 1]) {
    cushion(
      s * 0.346,
      0.504,
      0.018,
      0.124,
      0.414,
      0.682,
      0.048,
      (x, y, z) => 0.96 - 0.27 * (0.5 - y / 0.414) - Math.max(-s * x * 4, 0),
    );
    for (const d of [-1, 1]) {
      const leg = piece(
        new T.CylinderGeometry(0.024, 0.017, 0.23, 16),
        metal,
        s * 0.315,
        0.113,
        0.018 + d * 0.28,
      );
      leg.rotation.z = s * 0.09;
      leg.rotation.x = -d * 0.08;
      shadow(group, s * 0.323, -0.003, 0.018 + d * 0.287, 0.19, 0.19, 0.75);
    }
    const line = new T.CatmullRomCurve3([
      new T.Vector3(s * 0.31, 0.38, 0.357),
      new T.Vector3(s * 0.31, 0.665, 0.354),
      new T.Vector3(s * 0.31, 0.702, 0.313),
      new T.Vector3(s * 0.31, 0.703, -0.141),
    ]);
    piece(new T.TubeGeometry(line, 28, 0.002, 5), seam, 0, 0, 0);
  }
  shadow(group, 0, -0.004, 0.1, 1.56, 1.55, 0.91);
  shadow(group, 0, 0.447, 0.083, 0.78, 0.75, 0.97);
}
