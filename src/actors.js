import { featured, guests, panelists, fans } from "./cast.js";
import { resource } from "./resource.js";
import { scarf } from "./scarf.js";
import { loadStands } from "./stands.js";
import { refine, skin as shadeSkin, softenHairline } from "./detail.js";
import { cueCards } from "./notes.js";
import { lapel } from "./lapel.js";
import { shirt } from "./kits.js";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { rig } from "./rig.js";
import { sit } from "./seated.js";
import { expression } from "./expression.js";
const assets = {},
  loader = new GLTFLoader(),
  textures = new T.TextureLoader();
const pending = new Map();
function texture(name, linear = false) {
  if (!pending.has(name))
    pending.set(
      name,
      textures.loadAsync(resource(name + ".webp")).then((map) => {
        if (!linear) map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = 4;
        return map;
      }),
    );
  return pending.get(name);
}
async function material(mesh, detail) {
  const name = mesh.material.name;
  const skin = name.endsWith("head"),
    hair = name.endsWith("opacity"),
    glasses = name.endsWith("glasses");
  const [map, normalMap] = await Promise.all([
    texture(name),
    detail && !hair && !glasses ? texture(name + "_normal", true) : null,
  ]);
  const options = {
    name,
    map,
    // Rocketbox exports both windings of each strand. Depth is needed
    // by the portrait lens so that it doesn't blur hair into the LED wall.
    side: glasses ? T.DoubleSide : T.FrontSide,
    alphaTest: hair ? 0.05 : glasses ? 0.04 : 0,
    transparent: hair || glasses,
    depthWrite: !glasses,
  };
  if (name === panelists.alex + "_opacity") {
    softenHairline(mesh.geometry);
    options.vertexColors = true;
  }
  mesh.material =
    detail || skin
      ? new T.MeshStandardMaterial({
          ...options,
          normalMap,
          normalScale: skin
            ? new T.Vector2(0.65, -0.65)
            : new T.Vector2(0.83, -0.83),
          roughness: hair ? 0.68 : glasses ? 0.25 : skin ? 0.52 : 0.78,
        })
      : new T.MeshLambertMaterial(options);
  if (detail && skin) mesh.material.onBeforeCompile = shadeSkin;
  if (hair || glasses) {
    mesh.renderOrder = hair ? 3 : 2;
    mesh.material.forceSinglePass = true;
  }
  mesh.castShadow = detail && !hair && !glasses;
  mesh.receiveShadow = detail;
}
export async function loadActors(motion = false) {
  const roster = motion
    ? [...featured.filter((id) => id !== panelists.anna), ...fans]
    : Object.values(panelists);
  const models = [...roster, ...guests].map(async (id) => {
    if (assets[id]) return;
    const { scene } = await loader.loadAsync(resource(id + ".glb"));
    const jobs = [];
    scene.traverse((o) => {
      if (o.isMesh) jobs.push(material(o, featured.includes(id)));
    });
    await Promise.all(jobs);
    assets[id] = scene;
  });
  if (motion) models.push(loadStands());
  await Promise.all(models);
}
export function actor(
  stage,
  id,
  x,
  y,
  z,
  yaw,
  { role = "guest", seed = 1, scale = 1, player, fan } = {},
) {
  const root = clone(assets[id]);
  if (player) {
    const shirtMesh = root.getObjectByName(id + "_body");
    shirtMesh.material = shirtMesh.material.clone();
    shirtMesh.material.map = shirt(shirtMesh.material.map, player);
    if (player.head !== id) {
      const bones = {};
      root.traverse((o) => {
        if (o.isBone) bones[o.name] = o;
      });
      const prev = root.getObjectByName(id + "_head");
      const parent = prev.parent;
      prev.removeFromParent();
      // The male rigs share a bind pose. Rebind the alternate head to this player.
      assets[player.head].traverse((o) => {
        if (!o.isSkinnedMesh || o.material.name.endsWith("body")) return;
        const part = o.clone(false);
        const skeleton = new T.Skeleton(
          o.skeleton.bones.map((j) => bones[j.name]),
          o.skeleton.boneInverses,
        );
        part.bind(skeleton, o.bindMatrix);
        parent.add(part);
      });
    }
  }
  if (role !== "guest" || player?.number === 9)
    root.traverse((o) => {
      if (o.isSkinnedMesh && /_(body|head)$/.test(o.material.name))
        o.geometry = refine(o.geometry);
    });
  const body = rig(root);
  const face = expression(root, body, seed);
  if (role === "host") cueCards(body);
  if (fan !== undefined) scarf({ root, body }, id, fan, seed);
  if (!player && role !== "guest") lapel(root, body, id, role);
  root.scale.setScalar(0.01 * scale);
  root.position.set(x, y, z);
  root.rotation.y = yaw;
  stage.add(root);
  return {
    root,
    body,
    face,
    animate: player ? null : sit(body, face, role, seed, id[0] === "f"),
  };
}
