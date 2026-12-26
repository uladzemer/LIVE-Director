import * as T from "three";

// Plane normals of the truncated icosahedron describe twelve dark pentagons
// and twenty light hexagons. The surface remains round at close range.
export function makeBall() {
  const solid = new T.IcosahedronGeometry(1, 0);
  const source = solid.attributes.position;
  const faces = [],
    corners = [];
  for (let i = 0; i < source.count; i += 3) {
    const center = new T.Vector3();
    for (let j = i; j < i + 3; j++) {
      const corner = new T.Vector3().fromBufferAttribute(source, j);
      center.add(corner);
      if (!corners.some((c) => c.distanceToSquared(corner) < 1e-4))
        corners.push(corner);
    }
    faces.push(center.normalize().divideScalar(0.794654));
  }
  solid.dispose();
  const panels = [...corners.map((c) => c.divideScalar(0.815738)), ...faces];
  const w = 512,
    h = 256,
    data = new Uint8Array(w * h * 4);
  const normal = new T.Vector3();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = ((x + 0.5) * 2 * Math.PI) / w,
        t = (1 - (y + 0.5) / h) * Math.PI;
      normal.set(
        -Math.cos(u) * Math.sin(t),
        Math.cos(t),
        Math.sin(u) * Math.sin(t),
      );
      let high = -2,
        second = -2,
        id = 0;
      for (let i = 0; i < panels.length; i++) {
        const k = normal.dot(panels[i]);
        if (k > high) {
          second = high;
          high = k;
          id = i;
        } else second = Math.max(second, k);
      }
      const bright =
        (id < 12 ? 27 : 244) * (1 - 0.45 * Math.exp(-(high - second) * 166));
      const at = 4 * (w * y + x);
      data[at] = bright * 0.96;
      data[at + 1] = bright;
      data[at + 2] = bright + 11;
      data[at + 3] = 255;
    }
  const map = new T.DataTexture(data, w, h);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const mesh = new T.Mesh(
    new T.SphereGeometry(0.115, 36, 22),
    new T.MeshStandardMaterial({ map, roughness: 0.43 }),
  );
  mesh.castShadow = true;
  return mesh;
}
