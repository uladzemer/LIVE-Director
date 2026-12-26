import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const knit = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 1,
  side: T.DoubleSide,
});
const v = (...p) => new T.Vector3(...p);
// Clothing geometry is in its bind pose during fitting. Skin its vertices
// once per garment and index only chest triangles by their vertical extent.
// Reusing this surface avoids reskinning a whole actor for every scarf vertex.
const surfaces = new WeakMap();
function chestSurface(mesh, at) {
  const { geometry } = mesh;
  if (surfaces.has(geometry)) return surfaces.get(geometry);
  const coords = Array.from(
    { length: geometry.attributes.position.count },
    (_, i) => mesh.getVertexPosition(i, v()).applyMatrix4(mesh.matrixWorld),
  );
  const rows = new Map(),
    index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const a = coords[index[i]],
      b = coords[index[i + 1]],
      c = coords[index[i + 2]];
    const y0 = Math.floor(Math.min(a.y, b.y, c.y)),
      y1 = Math.floor(Math.max(a.y, b.y, c.y));
    if (y1 < at.y - 42 || y0 > at.y + 3 || Math.max(a.z, b.z, c.z) < 0)
      continue;
    const tri = {
      a,
      b,
      c,
      lo: Math.min(a.x, b.x, c.x),
      hi: Math.max(a.x, b.x, c.x),
    };
    for (let y = y0; y <= y1; y++) {
      if (!rows.has(y)) rows.set(y, []);
      rows.get(y).push(tri);
    }
  }
  const ray = new T.Ray(v(), v(0, 0, -1)),
    hit = v();
  const height = (x, y) => {
    ray.origin.set(x, y, 31);
    let z = -Infinity;
    for (const { a, b, c, lo, hi } of rows.get(Math.floor(y)) || []) {
      if (x < lo || x > hi) continue;
      if (ray.intersectTriangle(a, b, c, true, hit)) z = Math.max(z, hit.z);
    }
    return z;
  };
  surfaces.set(geometry, height);
  return height;
}
export function scarf(person, id, home, seed) {
  const { body, root } = person;
  const fabric = home ? new T.Color(0x1b57d2) : new T.Color(0xd42e3d);
  const ivory = new T.Color(0xeee8dc);
  const chest = body.joints.Spine2;
  const at = body.joints.Neck.rest;
  const group = new T.Group();
  group.position.copy(chest.bone.worldToLocal(at.clone()));
  group.quaternion.copy(chest.inv);
  chest.bone.add(group);
  const surface = chestSurface(root.getObjectByName(id + "_body"), at);
  const parts = [];
  // Fit each edge of the two fabric tails to that person's clothing.
  for (const s of [-1, 1]) {
    const rows = 36,
      width = 7;
    const vertices = [],
      colors = [],
      triangles = [];
    const len = 34 + 4 * Math.sin(seed * 3.57 + s * 1.84);
    for (let y = 0; y <= rows; y++) {
      const u = y / rows;
      for (let i = 0; i <= width; i++) {
        const offset = i / width - 0.5;
        const x =
          s *
          (9.3 +
            u * Math.sin(seed) * 1.6 +
            offset * 8.5 -
            0.92 * Math.sin(3.14 * u));
        const down = len * u - 1.3 + 0.68 * offset;
        const front = surface(x, at.y - down) - at.z;
        const z =
          Math.max(9, front) +
          1.75 +
          0.37 * Math.sin(11 * offset + u * 4) +
          u * u * 1.3;
        vertices.push(x, -down, z);
        const light = 0.79 + 0.17 * Math.cos(offset * 12 - u * 2);
        const tone = (
          (y >= 27 && y <= 30) || y === 24 || y > 34 ? ivory : fabric
        )
          .clone()
          .multiplyScalar(light);
        colors.push(...tone.toArray());
        if (y && i) {
          const a = y * (width + 1) + i;
          triangles.push(
            a,
            a - 1,
            a - width - 1,
            a - 1,
            a - width - 2,
            a - width - 1,
          );
        }
      }
    }
    const part = new T.BufferGeometry();
    part.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    part.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    part.setIndex(triangles);
    part.computeVertexNormals();
    parts.push(part);
  }
  const wrap = new T.CatmullRomCurve3([
    v(-9.4, -7, 9.6),
    v(-9.7, -1.8, 9),
    v(-10, 0.8, 2),
    v(-8.9, 1.6, -6),
    v(0, 1.9, -10),
    v(8.9, 1.6, -6),
    v(10, 0.8, 2),
    v(9.7, -1.8, 9),
    v(9.4, -7, 9.6),
  ]);
  const collar = new T.TubeGeometry(wrap, 36, 3.79, 12);
  const p = collar.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / 13) / 36;
    const { z } = wrap.getPointAt(u);
    p.setZ(i, z + (p.getZ(i) - z) * Math.min(1, Math.min(u, 1 - u) * 6.4));
  }
  collar.computeVertexNormals();
  const tint = [];
  for (let i = 0; i < collar.attributes.position.count; i++)
    tint.push(...fabric.toArray());
  collar.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  collar.deleteAttribute("uv");
  parts.push(collar);
  const mesh = new T.Mesh(mergeGeometries(parts), knit);
  group.add(mesh);
}
