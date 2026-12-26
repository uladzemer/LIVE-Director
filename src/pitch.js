import { makeBall } from "./ball.js";
import { stands } from "./stands.js";
import { shoes, shadow } from "./contact.js";
import { roster } from "./kits.js";
import { athleteMotion } from "./athletes.js";
import { smooth } from "./expression.js";
import * as T from "three";
import { box, panel, audience } from "./stage.js";
import { actor } from "./actors.js";
import { football } from "./match.js";
import { turf } from "./turf.js";
export function buildPitch(scene) {
  scene.background = new T.Color(0x243551);
  const grass = panel(2048, 1280, turf);
  const ground = box(scene, 0, -0.06, 0, 32, 0.12, 20, 0xffffff);
  ground.material = new T.MeshLambertMaterial({ map: grass.map });
  box(scene, 0, -0.064, 0, 100, 0.12, 90, 0x203f2b);
  const supporters = stands(scene, football.events[2].start, box);
  for (const s of [-1, 1]) {
    for (let z of [-2.5, 2.5]) {
      box(scene, s * 16, 1.1, z, 0.09, 2.2, 0.09, 0xffffff);
      box(scene, s * 16.5, 2.2, z, 1, 0.07, 0.07, 0xffffff);
    }
    box(scene, s * 16, 2.2, 0, 0.09, 0.09, 5.1, 0xffffff);
    const net = panel(512, 224, (c) => {
      c.fillStyle = "#e4f2fdc5";
      for (let i = 0; i < 512; i += 16) {
        c.fillRect(i, 0, 1, 224);
        c.fillRect(0, i, 512, 1);
      }
    });
    net.transparent = true;
    net.depthWrite = false;
    // Keep threads subdued when looking through the net from behind.
    net.side = T.DoubleSide;
    net.forceSinglePass = true;
    net.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      diffuseColor.a*=.115+.62*smoothstep(3.,8.,distance(cameraPosition,vec3(${s}.0*17.,1.1,0.)));
      #include <opaque_fragment>
     `,
      );
    };
    net.customProgramCacheKey = () => String(s);
    const back = new T.Mesh(new T.PlaneGeometry(5, 2.2), net);
    back.position.set(s * 17, 1.1, 0);
    back.rotation.y = Math.PI / 2;
    scene.add(back);
    const side = net.clone();
    side.opacity = 0.21;
    side.map = net.map.clone();
    side.map.repeat.x = 0.2;
    for (const end of [-1, 1]) {
      const web = new T.Mesh(new T.PlaneGeometry(1, 2.2), side);
      web.position.set(s * 16.5, 1.1, end * 2.5);
      scene.add(web);
    }
    const roof = new T.Mesh(new T.PlaneGeometry(1, 5), side);
    roof.position.set(s * 16.5, 2.2, 0);
    roof.rotation.x = Math.PI / 2;
    scene.add(roof);

    for (let i = -5; i < 6; i++) {
      box(
        scene,
        i * 4,
        0.38,
        s * 11.8,
        3.95,
        0.76,
        0.1,
        panel(512, 96, (c) => {
          c.fillStyle = i % 2 ? "#204ad7" : "#101b32";
          c.fillRect(0, 0, 512, 96);
          c.fillStyle = "white";
          c.font = "bold italic 44px Arial";
          c.fillText("LIVE   /   DIRECTOR", 48, 64);
        }),
      );
    }
  }
  const stand = new T.Group();
  scene.add(stand);
  stand.rotation.y = Math.PI;
  const crowd = audience(stand, 13.35, 0.38, true);
  const team = Array.from({ length: 12 }, (_, i) => {
    const player = roster(i);
    const person = actor(scene, player.id, 0, 0, 0, 0, {
      player,
      seed: i + 1,
      scale: i === 0 ? 1 : 0.975 + 0.042 * Math.sin(1.52 * i),
    });
    const play = athleteMotion(person, i, football),
      contact = shoes(person, 0.22, true);
    return (t, leadIn) => {
      play(t, leadIn);
      contact();
    };
  });
  const ball = makeBall();
  scene.add(ball);
  const falloff = shadow(scene, 0, 0.003, 0, 0.55, 0.55, 0.7);

  return (t, leadIn = 0) => {
    const { ball: b } = football.at(t);
    ball.position.fromArray(b);
    falloff.position.set(b[0], 0.003, b[2]);
    falloff.material.opacity = 0.74 * Math.exp(-5 * (b[1] - 0.115));
    ball.rotation.set(b[2] * 5, 0, -b[0] * 7.6);
    supporters(t);
    crowd(
      t + leadIn,
      smooth(football.events[2].start, football.events[2].start + 1.3, t),
      -b[0] * 0.67,
    );
    team.forEach((move) => move(t, leadIn));
  };
}
