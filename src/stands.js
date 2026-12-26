import * as T from "three";
import { compactGPU } from "./device.js";
import { resource } from "./resource.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

let figures;
export async function loadStands() {
  if (figures) return;
  const { scene } = await new GLTFLoader().loadAsync(resource("stands.glb"));
  figures = scene.children.map(({ geometry, userData }) => {
    const small = geometry.clone();
    if (userData.smallIndex) small.setIndex(userData.smallIndex);
    return { full: geometry, small };
  });
}

// Each instance has its own reaction time, pose and kit colour. Origin,
// clothing mask and joint poses are baked by tools/stands.js.
function supporters(time) {
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    color: 0xc8cfe0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.sinceGoal = time;
    shader.vertexShader =
      `
   attribute vec3 _clap, _raise;
   uniform float sinceGoal;
  ` +
      shader.vertexShader
        .replace(
          "#include <color_vertex>",
          `
   vColor=vec4(color * mix(vec3(1.),instanceColor.rgb,uv.x),1.);
  `,
        )
        .replace(
          "#include <begin_vertex>",
          `
   vec3 transformed=position;
   float seed=fract(dot(instanceMatrix[3].xyz,vec3(.42352,.32471,.67941)));
   float beat=sinceGoal*(4.2+seed*2.36)+seed*34.;
   float hit=smoothstep(seed*.75,seed*.75+.65,sinceGoal);
   float jump=.5+.5*cos(beat);
   vec3 action=mix(_clap*(.86+.11*cos(beat*2.35)),_raise*(.93+.075*jump),step(.54,seed));
   transformed+=hit*action;
   transformed.z+=smoothstep(.6,1.5,position.y)*(.025*sin(beat*.31)+.14*hit*(.5-jump));
  `,
        );
  };
  return mat;
}
const neutrals = [
  0xb7c5dc, 0x334264, 0x978673, 0x9ca7b6, 0x262636, 0xa18d85, 0x687998,
  0x3f5060,
];
const home = [0xe3eaff, 0x2360d6, 0x214caa, 0x1c3986, 0x407af1];
const away = [0xa82a38, 0xb44c4c, 0xe1c9bb, 0xc42e36, 0x9b2635];
function random(seed) {
  const n = Math.sin(seed * 12.9898) * 43758.5453;
  return n - Math.floor(n);
}
const pick = (list, u) => list[Math.floor(list.length * u)];

export function stands(scene, goal, box) {
  const time = { value: -goal },
    fabric = supporters(time);
  const concrete = new T.MeshLambertMaterial({ color: 0x252e41 });
  const back = new T.MeshLambertMaterial({ color: 0x141d32 });
  const strip = new T.MeshBasicMaterial({ color: 0xe4edff });
  const chair = new T.MeshLambertMaterial({ color: 0x283e68 });
  const matrix = new T.Object3D();
  const batches = [];
  const maxRows = 12;
  for (let section = 0; section < 4; section++) {
    const local = new T.Group();
    local.rotation.y = (section * Math.PI) / 2;
    scene.add(local);
    const end = section % 2;
    const first = end ? 20.9 : 13.35;
    const side = end ? 13.35 : 20.9;
    const supporters = figures.map(() => []);
    const seats = [];
    for (let row = 0; row < maxRows; row++) {
      const y = 0.38 + row * 0.445,
        z = first + row * 0.88;
      const half = side + row * 0.88 - 0.03;
      box(local, 0, y - 0.23, -z + 0.287, 2 * half, 0.46, 0.91, concrete);
      box(local, 0, y - 0.08, -z + 0.726, 2 * half, 0.078, 0.016, back);
      const count = Math.floor((half - 0.35) / 0.665);
      for (let i = -count; i <= count; i++) {
        const seed = section * 1e6 + (i + 60) * 83 + row * 7231;
        const x = i * 0.665 + (row % 2 ? 0.22 : 0);
        // Clear the three rows reserved for fully rigged viewers and the aisles.
        if (!section && row < 3 && Math.abs(x) < 2.92) continue;
        if ((i + 66) % 22 <= 1) continue;
        matrix.position.set(x, y + 0.63, -z - 0.16);
        matrix.rotation.set(0, 0, 0);
        matrix.scale.set(1, 1, 1);
        matrix.updateMatrix();
        seats.push(matrix.matrix.clone());
        if (random(seed) < 0.103) continue;
        matrix.position.set(
          x + 0.072 * (random(seed + 1) - 0.5),
          y,
          -z + 0.026 * random(seed + 2),
        );
        matrix.rotation.y =
          -Math.atan2(x, z) * 0.39 + (random(seed + 3) - 0.5) * 0.23;
        const h = 0.893 + 0.171 * random(seed + 4);
        matrix.scale.set(0.91 + 0.13 * random(seed + 5), h, 0.97);
        matrix.updateMatrix();
        const team = section === 1 || (!end && x < 1) ? home : away;
        const color = new T.Color(
          pick(random(seed + 6) < 0.61 ? team : neutrals, random(seed + 7)),
        );
        color.multiplyScalar(0.7 + 0.63 * random(seed + 8));
        pick(supporters, random(seed + 9)).push([matrix.matrix.clone(), color]);
      }
    }
    const chairs = new T.InstancedMesh(
      new T.BoxGeometry(0.589, 0.705, 0.12),
      chair,
      seats.length,
    );
    seats.forEach((m, i) => chairs.setMatrixAt(i, m));
    local.add(chairs);
    figures.forEach(({ full, small }, index) => {
      const places = supporters[index];
      const fans = new T.InstancedMesh(full, fabric, places.length);
      batches.push({ fans, full, small });
      places.forEach(([m, c], i) => {
        fans.setMatrixAt(i, m);
        fans.setColorAt(i, c);
      });
      local.add(fans);
    });
    const width = 2 * (side + maxRows * 0.88 + 1.5);
    const top = first + maxRows * 0.88;
    box(local, 0, 6.31, -top, width, 2.95, 1, back);
    box(local, 0, 7.18, -top + 0.53, width, 0.08, 0.065, strip);
    box(local, 0, 7.99, -top + 3.2, width, 0.35, 7.4, back);
    for (let k = -4; k <= 4; k++)
      box(
        local,
        (k * width) / 9,
        7.81,
        -top + 5.95,
        width * 0.066,
        0.077,
        0.4,
        strip,
      );
  }
  let compact = false;
  return (t) => {
    time.value = t - goal;
    if (compact === compactGPU()) return;
    compact = compactGPU();
    for (const { fans, full, small } of batches)
      fans.geometry = compact ? small : full;
  };
}
