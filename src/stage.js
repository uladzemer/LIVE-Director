import { stageMarks, connectLooks } from "./eyeline.js";
import { panelists, guests, fans } from "./cast.js";
import { table } from "./table.js";
import { loungeChair } from "./chair.js";
import { chairContact } from "./contact.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { conversation } from "./conversation.js";
import { windowAt, smooth, pulse } from "./expression.js";
import { actor } from "./actors.js";
const cube = new T.BoxGeometry();
export function box(scene, x, y, z, w, h, d, color, r = 0) {
  let mat =
    typeof color === "object" ? color : new T.MeshStandardMaterial({ color });
  let m = new T.Mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : cube, mat);
  if (!r) m.scale.set(w, h, d);
  m.position.set(x, y, z);
  scene.add(m);
  m.receiveShadow = true;
  m.castShadow = !!r;
  return m;
}
export function panel(w, h, paint) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"));
  let map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshBasicMaterial({ map });
}
const glow = (color) => new T.MeshBasicMaterial({ color });
function screen(c) {
  let g = c.createLinearGradient(0, 0, 1950, 610);
  ["#040b31", "#102e90", "#081953", "#1635a8", "#100846"].forEach((v, i) =>
    g.addColorStop(i / 4, v),
  );
  c.fillStyle = g;
  c.fillRect(0, 0, 2048, 800);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 90; i += 3) {
      c.beginPath();
      c.moveTo(-10, 100 + i * 4 + j * 140);
      c.bezierCurveTo(
        490,
        940 - i * 2,
        1400,
        10 + i * 10,
        2110,
        -200 + i * 4 + j * 180,
      );
      c.strokeStyle = ["#65cfff4d", "#9080ff55", "#42aeff52"][j];
      c.lineWidth = 2.25;
      c.stroke();
    }
  c.fillStyle = "white";
  c.textAlign = "center";
  c.font = "bold 125px Arial";
  c.fillText("FORUM", 1024, 222);
  c.font = "bold 26px Arial";
  c.fillText("F U T U R E    T A L K S     /     2 0 2 6", 1024, 278);
}
// Unique faces in the central viewing cone. The outer seats are reused
// at the opposite edge of the next row, outside a close-up's field of view.
const rows = [
  [8, 10, 1, 4, 3, 7, 9, 0],
  [11, 7, 6, 2, 0, 10, 8, 3],
  [4, 3, 9, 5, 11, 8, 1, 6],
];
const stadiumRows = [
  ["m014", "f017", "m019", fans[2], fans[0], fans[1], "m013", "m004"],
  ["m004", "f018", "m013", fans[3], "m014", "m008", "f017", "m019"],
  ["m019", fans[2], "m008", "f017", fans[1], "m004", fans[0], "m013"],
];
export function audience(scene, z = 4.2, base = -0.54, stadium = false) {
  const viewers = [];
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 8; i++) {
      const seed = (i + 1) * 0.713 + j * 1.771;
      const jitter = Math.sin(seed * 31.87);
      const x = (i - 3.5) * 0.68 + (j % 2) * 0.26 + jitter * 0.03;
      const y = base + j * (stadium ? 0.445 : 0.25);
      const d = z + j * 0.88 + 0.043 * Math.cos(seed * 12);
      const chair = new T.Group();
      scene.add(chair);
      chair.position.set(x, y, d);
      chair.rotation.y = Math.PI + x * 0.14 + 0.05 * jitter;
      const id = stadium ? stadiumRows[j][i] : guests[rows[j][i]];
      const { animate } = actor(chair, id, 0, 0, 0, 0, {
        seed,
        fan: stadium && (i + 2 * j) % 3 !== 0 ? true : undefined,
        scale: 0.985 + 0.043 * Math.sin(seed * 2),
      });
      viewers.push({ animate, seed, x, z: d, i, j });
      const cloth = stadium ? (i % 3 ? 0x1f4277 : 0x702628) : 0x22273b;
      box(chair, 0, 0.65, -0.21, 0.602, 0.82, 0.135, cloth, 0.056);
      box(chair, 0, 0.35, 0.08, 0.57, 0.155, 0.55, cloth, 0.05);
    }
  if (!stadium) {
    box(scene, 0, 1.5, z + 3.1, 24, 6, 0.2, 0x0d1226);
    for (let i = -12; i <= 12; i++)
      box(
        scene,
        i * 0.55,
        1.5,
        z + 2.96,
        0.025,
        5,
        0.03,
        glow(i % 3 ? 0x2c3761 : 0x5479fb),
      );
  }
  return (t, applause, focus = 0) => {
    for (const { animate, seed, x, z, i, j } of viewers) {
      const a = t + seed * 1.49;
      const enthusiasm = 0.67 + 0.31 * Math.cos(seed * 7.49);
      const clap =
        (i === 0 && j === 2 ? 0 : 1) *
        smooth(
          0.05 + 0.37 * (1 - enthusiasm),
          0.77 + 0.22 * (1 - enthusiasm),
          applause,
        );
      const glance = windowAt(a % 13, 8.14, 9.66, 0.33) * Math.sin(seed) * 0.36;
      const nod =
        0.12 * pulse(a % 8.7, 3.4, 0.19) + 0.08 * pulse(a % 8.7, 3.8, 0.18);
      const gaze =
        Math.atan2(x - focus, z) -
        x * 0.14 +
        0.055 * Math.sin(a * 0.86) +
        glance;
      // Some fans raise their arms in bursts and return to clapping.
      const wave =
        stadium && (i + j) % 4 !== 0
          ? clap *
            (0.72 + 0.28 * Math.sin(a * (1.37 + 0.48 * Math.cos(seed)) + seed))
          : 0;
      const shout = stadium
        ? clap *
          (0.22 + 0.7 * pulse(a % 3.77, 1.5, 0.64)) *
          (0.47 + 0.65 * enthusiasm)
        : 0;
      animate(t, {
        gaze,
        smile: 0.074 + 0.8 * applause * enthusiasm,
        nod,
        applause: clap,
        enthusiasm,
        wave,
        voice: wave * 0.45,
        shout,
      });
    }
  };
}
export function buildForum(scene) {
  const publicSeats = audience(scene);
  // Enclose the off-axis views during a pan from the house to the panel.
  box(scene, 0, -0.63, 2.8, 25, 0.15, 12, 0x0a0e1a);
  box(scene, 0, 2.42, -2.23, 23, 6.3, 0.22, 0x060b17);
  for (let j = 0; j < 3; j++)
    box(scene, 0, -0.68 + 0.25 * j, 4.31 + 0.88 * j, 7, 0.265, 0.91, 0x101323);
  const curtain = panel(512, 32, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 512, 0);
    for (let i = 0; i <= 96; i++)
      gradient.addColorStop(
        i / 96,
        ["#080e22", "#142144", "#111939", "#070f25"][i % 4],
      );
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 32);
  });
  for (const sign of [-1, 1]) {
    box(scene, sign * 8.6, 2.53, 2.09, 0.05, 6.22, 10.7, curtain);
    box(scene, -0.8 + sign * 7.53, 2.53, -1.98, 3.7, 6.22, 0.13, curtain);
  }
  box(scene, 0, -0.34, 0, 18, 0.67, 4, 0x23263d);
  box(scene, 0, -0.075, 2.01, 18, 0.025, 0.03, glow(0x79cfff));
  box(scene, -0.8, 1.84, -1.84, 8.8, 3.72, 0.08, panel(2048, 800, screen));
  for (let s of [-1, 1]) {
    box(scene, -0.8 + s * 5.4, 1.8, -1.96, 2, 4, 0.1, 0x090d22);
    for (let i = 0; i < 10; i++)
      box(
        scene,
        -0.8 + s * (4.45 + i * 0.17),
        1.8,
        -1.75,
        0.043,
        3.7,
        0.14,
        glow(i % 3 === 0 ? 0x77caff : 0x2837a3),
      );
    for (let i = 0; i < 5; i++) {
      box(
        scene,
        -0.8 + s * (3.16 + i * 0.29),
        0.1,
        -1.55,
        0.23,
        0.2,
        0.26,
        0x10131e,
      );
      box(
        scene,
        -0.8 + s * (3.16 + i * 0.29),
        0.2,
        -1.55,
        0.17,
        0.02,
        0.17,
        glow(0xaaeeff),
      );
      const light = panel(128, 512, (c) => {
        let gradient = c.createLinearGradient(0, 0, 0, 512);
        gradient.addColorStop(0, "#1030ff00");
        gradient.addColorStop(0.84, "#276bff77");
        gradient.addColorStop(1, "#a5edff");
        c.fillStyle = gradient;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(128, 0);
        c.lineTo(78, 512);
        c.lineTo(50, 512);
        c.fill();
      });
      light.transparent = true;
      light.depthWrite = false;
      light.blending = T.AdditiveBlending;
      const beam = new T.Mesh(new T.PlaneGeometry(0.77, 3.55), light);
      beam.position.set(-0.8 + s * (2.48 + i * 0.35), 1.96, -1.47);
      beam.rotation.z = s * (0.39 - i * 0.035);
      scene.add(beam);
    }
  }
  const people = Object.entries(stageMarks).map(([key, [x, z, yaw]]) => {
    const id = panelists[key];
    const group = new T.Group();
    scene.add(group);
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    loungeChair(group);
    const actorOnStage = actor(scene, id, x, 0, z, yaw, {
      role: key,
      seed: key === "alex" ? 0.2 : key === "anna" ? 1.21 : 2.37,
    });
    return { ...actorOnStage, contact: chairContact(actorOnStage, key), key };
  });
  for (const x of [-0.07, -1.79]) table(scene, x, 0.45);
  return (t, leadIn = 0) => {
    const focus =
      -1.03 +
      1.9 *
        (windowAt(t, 11.8, 16) +
          windowAt(t, 20.7, 35.9) +
          windowAt(t, 71.9, 75.5) +
          windowAt(t, 80, 83.75)) -
      1.6 * (windowAt(t, 47.7, 59.7) + smooth(83.45, 84.29, t));
    publicSeats(t + leadIn, windowAt(t, 36.15, 47.25, 0.71), focus);
    people.forEach((person) => {
      person.state = conversation(person.key, t, leadIn);
      person.animate(t + leadIn, person.state);
      person.contact();
    });
    connectLooks(people, t + leadIn);
  };
}
