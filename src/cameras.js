import * as T from "three";
import { compactGPU } from "./device.js";
import { portraitLens } from "./optics.js";
import { buildForum } from "./stage.js";
export const renderer = new T.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = T.PCFShadowMap;
const maxWidth = innerWidth >= 2000 ? 1280 : 900;
renderer.setSize(maxWidth, Math.ceil((maxWidth * 9) / 16), false);
const portrait = portraitLens(renderer);
const camera = new T.PerspectiveCamera(35, 16 / 9, 0.07, 140);
export function studio(level) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x0b1024);
  scene.add(
    new T.HemisphereLight(0xfffafa, 0xb6becd, level.motion ? 1.6 : 1.13),
  );
  const key = new T.DirectionalLight(0xfff0de, level.motion ? 2.05 : 2.75);
  if (level.motion) key.position.set(15, 30, 20);
  else key.position.set(-3.9, 4.7, 5.7);
  key.castShadow = true;
  const resolution = level.motion && !compactGPU() ? 1536 : 1024;
  key.shadow.mapSize.set(resolution, resolution);
  let r = level.motion ? 18 : 4;
  Object.assign(key.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
  key.shadow.normalBias = level.motion ? 0.012 : 0.0045;
  key.shadow.bias = -0.000065;
  key.shadow.radius = level.motion ? 2.2 : 3.2;
  scene.add(key);
  const rim = new T.DirectionalLight(0xc2dafe, 2.36);
  rim.position.set(2, 2.5, -3.1);
  scene.add(rim);
  if (!level.motion) {
    const fill = new T.DirectionalLight(0xcad8ff, 0.56);
    fill.position.set(4, 1.5, 2);
    scene.add(fill);
  }
  const animate = (level.build || buildForum)(scene);
  // Update the shared scene graph once for all camera views.
  scene.matrixWorldAutoUpdate = false;
  let frame = 0;
  const aims = [];
  function render(op, t, targets, leadIn) {
    const w = Math.min(
      compactGPU()
        ? targets.length === 1 && op.progress
          ? 224
          : innerWidth < 700
            ? 480
            : 720
        : maxWidth,
      (Math.max(...targets.map((c) => c.clientWidth)) *
        Math.min(devicePixelRatio, 1.5)) |
        0,
    );
    if (!w) return;
    const h = Math.round((w * 9) / 16);
    const shot = (k) => level.track?.(k, t, op.id, leadIn) || level.shots[k];
    let p = op.progress?.(t) ?? 1;
    p = p * p * (3 - 2 * p);
    const dest = shot(op.key),
      from = p === 1 ? dest : shot(op.from);
    const mix = (i) => T.MathUtils.lerp(from[i], dest[i], p);
    const aim = new T.Vector3(mix(1), mix(2), mix(3));
    camera.position.fromArray(level.positions[op.id]);
    // Rotate around the camera for a reverse shot of the house.
    if (p < 1 && (op.key === "crowd" || op.from === "crowd")) {
      const a = new T.Vector3(...from.slice(1, 4)).sub(camera.position);
      const b = new T.Vector3(...dest.slice(1, 4)).sub(camera.position);
      // Pan with a level horizon. A great-circle turn between opposing
      // cameras could aim at the floor on the way past a 180-degree turn.
      const start = new T.Spherical().setFromVector3(a);
      const end = new T.Spherical().setFromVector3(b);
      const yaw = end.theta - start.theta;
      aim
        .setFromSphericalCoords(
          T.MathUtils.lerp(start.radius, end.radius, p),
          T.MathUtils.lerp(start.phi, end.phi, p),
          start.theta + Math.atan2(Math.sin(yaw), Math.cos(yaw)) * p,
        )
        .add(camera.position);
    }
    if (op.progress) aims[op.id] = aim;
    camera.lookAt(aim);
    camera.fov =
      (2 *
        Math.atan(
          mix(4) /
            ((op.oldZoom || 1) * (1 - p) + op.zoom * p) /
            2 /
            camera.position.distanceTo(aim),
        ) *
        180) /
      Math.PI;
    camera.updateProjectionMatrix();
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    const depth = mix(4);
    if (depth < 2.1 && w > 240)
      portrait(
        scene,
        camera,
        w,
        h,
        camera.position.distanceTo(aim) - 0.08,
        Math.min(0.102, 0.066 / (depth * depth)),
        op.key === "pair" ? 0.61 : 0.25,
      );
    else renderer.render(scene, camera);
    for (let canvas of targets) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      canvas
        .getContext("2d")
        .drawImage(
          renderer.domElement,
          0,
          renderer.domElement.height - h,
          w,
          h,
          0,
          0,
          w,
          h,
        );
    }
  }

  return {
    aims,
    async preload() {
      animate(0, 0);
      scene.updateMatrixWorld();
      const compiling = Promise.all([
        renderer.compileAsync(scene, camera),
        portrait.preload(scene, camera),
      ]);
      const maps = new Set();
      scene.traverse((node) => {
        for (const tex of [
          node.material?.map,
          node.material?.normalMap,
          node.material?.alphaMap,
        ]) {
          if (tex) maps.add(tex);
        }
      });
      let start = performance.now();
      for (const tex of maps) {
        renderer.initTexture(tex);
        if (performance.now() - start > 10) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          start = performance.now();
        }
      }
      await compiling;
    },
    draw(m, views, replay) {
      const t = replay ?? m.t;
      animate(t, m.leadIn ?? 0);
      scene.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
      if (replay != null)
        return render(m.timeline.at(t), t, [views[0]], m.leadIn);
      frame++;
      m.ops.forEach((o, i) => {
        const targets = [views[i + 2]];
        if (i === m.pv) targets.push(views[0]);
        if (i === m.pg) targets.push(views[1]);
        if (
          frame === 1 ||
          targets.length > 1 ||
          (compactGPU() ? frame % 4 === i : frame % 3 === i % 3) ||
          o.progress(t) < 1
        )
          render(o, t, targets, m.leadIn);
      });
    },
  };
}
