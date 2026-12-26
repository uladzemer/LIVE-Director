// Bake small, indexed spectator meshes for distant seats using the same
// licensed figures and hand/foot solver as the front rows. Two extra 3D
// poses per figure let all seats share a handful of instanced draw calls.
import { readFileSync, writeFileSync } from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";
import { rig } from "../src/rig.js";
import { sit } from "../src/seated.js";
import * as T from "three";
import sharp from "sharp";
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer();
    this.onloadend();
  }
};
const v = (...args) => new T.Vector3(...args);
const actors = ["m014", "f018", "m019", "f014", "m013"];
const scene = new T.Scene();
await MeshoptSimplifier.ready;

async function backgroundActor(id, index) {
  const { scene: root } = await new GLTFLoader().parseAsync(
    readFileSync("public/" + id + ".glb").buffer,
    "",
  );
  const body = rig(root);
  const play = sit(body, () => {}, "guest", index * 0.74 + 0.5, id[0] === "f");
  root.scale.setScalar(0.01);
  const pieces = [];
  root.traverse((o) => {
    if (o.isSkinnedMesh && /_(head|body)$/.test(o.name)) pieces.push(o);
  });
  const vertex = [],
    rgba = [],
    triangles = [],
    uvs = [],
    lookup = new Map();
  const neutral = () => play(2, { gaze: 0.26 * Math.sin(index * 9) });
  neutral();
  root.updateMatrixWorld(true);
  for (const mesh of pieces) {
    const { geometry, skeleton, name } = mesh;
    const { skinIndex, position, uv } = geometry.attributes;
    const {
      data,
      info: { width, height },
    } = await sharp("public/" + name + ".webp")
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const remap = [];
    for (let i = 0; i < position.count; i++) {
      const p = mesh.getVertexPosition(i, v()).applyMatrix4(mesh.matrixWorld);
      const key = p
        .toArray()
        .map((c) => Math.round(c * 1e4))
        .join("/");
      if (!lookup.has(key)) {
        lookup.set(key, vertex.length);
        vertex.push([mesh, i]);
        const x = Math.round(uv.getX(i) * (width - 1)),
          y = Math.round((1 - uv.getY(i)) * (height - 1));
        const j =
          (T.MathUtils.clamp(y, 0, height - 1) * width +
            T.MathUtils.clamp(x, 0, width - 1)) *
          3;
        const c = new T.Color().setRGB(
          data[j] / 255,
          data[j + 1] / 255,
          data[j + 2] / 255,
          T.SRGBColorSpace,
        );
        const bone = skeleton.bones[skinIndex.getX(i, 0)].name;
        const fabric = !!(
          name.endsWith("body") &&
          /Spine|UpperArm|Clavicle|Forearm/.test(bone) &&
          !(c.r > c.g * 1.65 && c.r > 0.28 && /Forearm/.test(bone))
        );
        if (fabric) {
          const light = 0.28 + 0.63 * Math.sqrt(c.g);
          c.setRGB(light, light, light);
        }
        if (p.y < 0.58) c.multiplyScalar(0.46);
        rgba.push(c.toArray());
        uvs.push([Number(fabric), 0]);
      }
      remap.push(lookup.get(key));
    }
    for (const i of geometry.index.array) triangles.push(remap[i]);
  }
  function coordinates() {
    root.updateMatrixWorld(true);
    return vertex.map(([mesh, i]) =>
      mesh.getVertexPosition(i, v()).applyMatrix4(mesh.matrixWorld),
    );
  }
  const positions = coordinates();
  const [indices] = MeshoptSimplifier.simplify(
    new Uint32Array(triangles),
    new Float32Array(positions.flatMap((p) => p.toArray())),
    3,
    3 * 215,
    0.13,
    ["Prune", "Permissive"],
  );
  const result = new T.BufferGeometry(),
    used = [...new Set(indices)];
  const dst = new Map(used.map((source, i) => [source, i]));
  result.setIndex(Array.from(indices, (i) => dst.get(i)));
  function attribute(key, size, read) {
    result.setAttribute(
      key,
      new T.Float32BufferAttribute(used.flatMap(read), size),
    );
  }
  attribute("position", 3, (i) => positions[i].toArray());
  attribute("color", 3, (i) => rgba[i]);
  attribute("uv", 2, (i) => uvs[i]);
  result.computeVertexNormals();
  for (const mode of ["clap", "raise"]) {
    play(3, { gaze: 0, applause: 1, enthusiasm: 0.74 });
    for (const { s, hand } of body.sides) {
      if (mode === "raise" && (index !== 2 || s === 1)) {
        hand(
          v(s * (21 + 4 * index), 143 - 5 * s + 3 * index, 17),
          v(s * 0.21, 1, 0.28),
          v(-s, 0.06, 0.72),
          0.11,
          v(s * 0.71, -0.6, -1),
          0.17,
        );
      } else {
        hand(
          v(s * 5, 95 + 3 * s, 28),
          v(-0.15 * s, 0.5, 0.83),
          v(-s, 0, 0.12),
          -0.18,
        );
      }
    }
    const active = coordinates();
    attribute("_" + mode, 3, (i) => active[i].sub(positions[i]).toArray());
  }
  const mesh = new T.Mesh(
    result,
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  // On small screens these figures are often under ten pixels tall.
  // Reuse the colour and both animated poses, with fewer faces to transform.
  const [small] = MeshoptSimplifier.simplify(
    new Uint32Array(result.index.array),
    result.attributes.position.array,
    3,
    3 * 108,
    0.17,
    ["Prune", "Permissive"],
  );
  mesh.userData.smallIndex = Array.from(small);
  mesh.name = id;
  scene.add(mesh);
  console.log(
    id,
    indices.length / 3,
    "triangles,",
    small.length / 3,
    "on mobile",
  );
}
for (const [i, id] of actors.entries()) await backgroundActor(id, i);
const result = await new GLTFExporter().parseAsync(scene, { binary: true });
writeFileSync("public/stands.glb", Buffer.from(result));
console.log(result.byteLength, "bytes");
