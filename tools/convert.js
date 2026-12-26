import { guests, fans } from "../src/cast.js";
import { manifest, sources } from "./assets.js";
// The FBX files have many small disjoint ranges with the same material.
// Store one indexed skinned primitive per material, with blend shapes on the face only.
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { TGALoader } from "three/addons/loaders/TGALoader.js";
import * as T from "three";
import fs from "node:fs";
import sharp from "sharp";
globalThis.window = { URL };
globalThis.document = {
  createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
};
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer();
    this.onloadend();
  }
};
const expressions = {
  AU_45_Blink: "blink",
  AU_01_InnerBrowRaiser: "brow",
  AU_04_BrowLowerer: "focus",
  AU_02_L_OuterBrowRaiser: "leftBrow",
  AU_02_R_OuterBrowRaiser: "rightBrow",
  AU_07_LidTightener: "squint",
  AU_12_L_LipCornerPuller: "corner",
  AU_24_LipPressor: "press",
  AU_06_CheekRaiser: "cheek",
  AU_12_LipCornerPuller: "smile",
  AA_VI_10_aa: "aa",
  AA_VI_11_E: "ee",
  AA_VI_13_O: "oh",
  AA_VI_01_PP: "mm",
  AA_VI_02_FF: "ff",
  AA_VI_06_CH: "ch",
};
function extract(geometry, material, face) {
  const indices = [];
  for (let g of geometry.groups) {
    if (g.materialIndex === material)
      for (let i = g.start; i < g.start + g.count; i++)
        indices.push(geometry.index?.getX(i) ?? i);
  }
  const part = new T.BufferGeometry();
  const subset = (attr) => {
    const out = new attr.array.constructor(indices.length * attr.itemSize);
    indices.forEach((idx, i) => {
      for (let k = 0; k < attr.itemSize; k++)
        out[i * attr.itemSize + k] = attr.array[idx * attr.itemSize + k];
    });
    return new T.BufferAttribute(out, attr.itemSize, attr.normalized);
  };
  for (let [name, attr] of Object.entries(geometry.attributes))
    part.setAttribute(name, subset(attr));
  const names = [];
  if (face && geometry.morphAttributes.position) {
    part.morphTargetsRelative = true;
    part.morphAttributes.position = [];
    for (let attr of geometry.morphAttributes.position) {
      const key = expressions[attr.name.split(".").at(-1)];
      if (key) {
        names.push(key);
        part.morphAttributes.position.push(subset(attr));
      }
    }
    if (names.length !== Object.keys(expressions).length)
      throw Error("Some facial expressions missing: " + names);
  }
  const output = mergeVertices(part, 1e-5);
  names.forEach((name, i) => {
    output.morphAttributes.position[i].name = name;
  });
  return output;
}
async function mesh(name) {
  const model = new FBXLoader().parse(
    fs.readFileSync("raw/" + name).buffer,
    "",
  );
  model.updateMatrixWorld(true);
  const original = model.getObjectByProperty("isSkinnedMesh", true);
  let id = original.name.slice(0, 4);
  const list = original.material;
  for (const [index, material] of list.entries()) {
    const face = material.name.endsWith("_head");
    const part = extract(original.geometry, index, face);
    const piece = new T.SkinnedMesh(
      part,
      new T.MeshStandardMaterial({ name: material.name }),
    );
    piece.name = material.name;
    piece.position.copy(original.position);
    piece.rotation.copy(original.rotation);
    piece.scale.copy(original.scale);
    piece.bind(original.skeleton, original.bindMatrix);
    original.parent.add(piece);
  }
  original.removeFromParent();
  model.remove(...model.children.filter((c) => c.isLight));
  model.traverse((o) => (o.userData = {}));
  model.updateMatrixWorld(true);
  const buffer = await new GLTFExporter().parseAsync(model, { binary: true });
  fs.writeFileSync("public/" + id + ".glb", Buffer.from(buffer));
  console.log(id, buffer.byteLength);
}
async function texture(n) {
  const { data, width, height } = new TGALoader().parse(
    fs.readFileSync("raw/" + n).buffer,
  );
  const normal = n.includes("normal"),
    opacity = n.includes("opacity"),
    guest = [...guests, ...fans].includes(n.slice(0, 4));
  const src = sharp(data, { raw: { width, height, channels: 4 } });
  const size = guest ? 512 : normal ? 768 : opacity ? 1024 : 1280;
  const dest =
    "public/" +
    n
      .replace("_glasses_opacity", "_glasses")
      .replace("_color", "")
      .replace(".tga", ".webp");
  await src
    .resize(Math.min(size, width))
    .webp({ quality: normal ? 91 : guest ? 84 : 92, alphaQuality: 86 })
    .toFile(dest);
}
const items = sources(
  JSON.parse(fs.readFileSync(manifest, "utf8")),
  process.argv.slice(2),
);
const files = items.map(({ path }) => path.split("/").at(-1));
for (const n of files.filter((n) => n.endsWith(".fbx"))) await mesh(n);
for (const n of files.filter((n) => n.endsWith(".tga"))) await texture(n);
