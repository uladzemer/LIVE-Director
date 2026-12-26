import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Vector3 } from "three";
import { rig } from "./src/rig.js";
import { expression } from "./src/expression.js";
import { conversation } from "./src/conversation.js";
import { sit } from "./src/seated.js";
import { athleteMotion } from "./src/athletes.js";
import { football, match } from "./src/match.js";
import { roster } from "./src/kits.js";
import { palmTime } from "./src/celebration.js";
import { stageMarks, connectLooks } from "./src/eyeline.js";
import { readingPoint } from "./src/notes.js";

async function model(id, seed) {
  const bytes = readFileSync(new URL("public/" + id + ".glb", import.meta.url));
  const { scene: root } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  );
  const body = rig(root);
  return {
    root,
    body,
    face: expression(root, body, seed),
    mesh: root.getObjectByName(id + "_body"),
  };
}

function vertices(mesh, re) {
  const result = [];
  const { skinIndex, position } = mesh.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const bone = mesh.skeleton.bones[skinIndex.getX(i)].name;
    if (re.test(bone)) result.push(i);
  }
  return result;
}

function measured(mesh, indices, score) {
  let min = Infinity;
  const p = new Vector3();
  for (const i of indices) {
    mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
    min = Math.min(min, score(p));
  }
  return min;
}

function handGap(mesh, left, right) {
  const points = right.map((i) =>
    mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld),
  );
  const probe = (p) => {
    let distance = Infinity;
    for (const q of points)
      distance = Math.min(distance, p.distanceToSquared(q));
    return distance;
  };
  return Math.sqrt(measured(mesh, left, probe));
}

function poseSnapshot(root) {
  root.updateMatrixWorld(true);
  const values = [];
  root.traverse((o) => {
    if (o.isBone) values.push(...o.matrixWorld.elements);
    if (o.morphTargetInfluences) values.push(...o.morphTargetInfluences);
  });
  assert.ok(values.length > 1000 && values.every(Number.isFinite));
  return values;
}

const guests = [
  ["m020", "alex", 0.2],
  ["f015", "anna", 1.21],
  ["m015", "host", 2.37],
];
test("Взгляд следует за собеседником и карточкой даже при перемотке", async () => {
  const up = new Vector3(0, 1, 0);
  const people = await Promise.all(
    guests.map(async ([id, key, seed]) => {
      const { body, face } = await model(id, seed);
      const [x, z, yaw] = stageMarks[key];
      const position = new Vector3(100 * x, 0, 100 * z);
      return {
        key,
        body,
        position,
        yaw,
        pose: sit(body, face, key, seed, id.startsWith("f")),
      };
    }),
  );
  function tick(t) {
    for (const p of people) {
      p.state = conversation(p.key, t);
      p.pose(t, p.state);
    }
    connectLooks(people, t);
  }
  const [alex, anna, host] = people;
  const eyes = ({ body: { joints: j } }) => [j.LEye, j.REye];
  function assertLook(t, person, partner) {
    tick(t);
    let aim;
    if (partner) {
      const [left, right] = eyes(partner);
      aim = left.p
        .clone()
        .lerp(right.p, 0.5)
        .applyAxisAngle(up, partner.yaw)
        .add(partner.position)
        .sub(person.position)
        .applyAxisAngle(up, -person.yaw);
    } else {
      assert.ok(person.state.notes > 0.95);
      aim = readingPoint(person.body);
    }
    return eyes(person).map((eye) => {
      const ray = new Vector3(0, 0, 1).applyQuaternion(eye.delta);
      const difference = ray.angleTo(aim.clone().sub(eye.p));
      assert.ok(
        difference < (partner?.key ? 0.09 : 0.13),
        person.key + " @ " + t + " — " + difference,
      );
      return ray.toArray();
    });
  }
  const reading = assertLook(8.1, host);
  assertLook(2, host, alex);
  assertLook(14.6, alex, anna);
  assertLook(45.8, host);
  assertLook(56.5, anna, host);
  assertLook(81.9, host);
  assert.deepEqual(assertLook(8.1, host), reading);
});
for (const [id, role, seed] of guests) {
  test("Поза, опора и повтор при перемотке — " + role, async () => {
    const { body, root, mesh, face } = await model(id, seed);
    const pose = sit(body, face, role, seed, id.startsWith("f"));
    const frame = (t) => pose(t + 6.47, conversation(role, t, 6.47));
    const boots = ["L", "R"].map((s) =>
      vertices(mesh, new RegExp(s + "_(Foot|Toe)")),
    );
    const joints = Object.entries(body.joints).filter(([k]) =>
      /Hand|Forearm|UpperArm|Head/.test(k),
    );
    let maxTurn = 0;
    const prior = new Map();
    for (let n = 0; n <= 96 * 60; n++) {
      frame(n / 60);
      for (const [name, joint] of joints) {
        const prev = prior.get(name);
        if (n === 0) prior.set(name, joint.delta.clone());
        else {
          maxTurn = Math.max(maxTurn, prev.angleTo(joint.delta));
          prev.copy(joint.delta);
        }
      }
      if (n % 30 === 0) {
        root.updateMatrixWorld(true);
        const feet = boots.map((list) => measured(mesh, list, (p) => p.y));
        for (const y of feet)
          assert.ok(y >= -0.4 && y < 1.9, "Стопа в см " + y);
        assert.ok(Math.min(...feet) < 0.6, "Нет опоры на пол");
      }
    }
    assert.ok(maxTurn < 0.22, "Резкое изменение позы за кадр " + maxTurn);
    frame(8.16);
    const original = poseSnapshot(root);
    frame(89.49);
    frame(0.3);
    frame(8.16);
    assert.deepEqual(poseSnapshot(root), original);
    frame(40.1);
    root.updateMatrixWorld(true);
    const { L_Hand: left, R_Hand: right } = body.joints;
    if (role === "anna") {
      const l = vertices(mesh, /L_(Finger|Hand)/),
        r = vertices(mesh, /R_(Finger|Hand)/);
      for (const t of [
        0, 4.15, 7.6, 15.88, 24.12, 40.1, 51.82, 58, 62.7, 89.75,
      ]) {
        frame(t);
        root.updateMatrixWorld(true);
        const gap = handGap(mesh, l, r);
        assert.ok(
          gap > 0.65 && gap < 7,
          "Расстояние между кистями на коленях в см " + gap,
        );
        assert.ok(
          left.p.x > 0 && right.p.x < 0 && Math.abs(left.p.y - right.p.y) < 2,
        );
        for (const { prefix } of body.sides) {
          const upper = body.joints[prefix + "Forearm"].p;
          const wrist = body.joints[prefix + "Hand"];
          const along = body.joints[prefix + "Finger2"].offset
            .clone()
            .applyQuaternion(wrist.delta);
          assert.ok(
            wrist.p.clone().sub(upper).angleTo(along) < 0.64,
            "Сильный перегиб запястья",
          );
        }
      }
    } else {
      const rest = role === "host" ? left : right;
      assert.ok(Math.abs(Math.abs(rest.p.x) - 32.7) < 0.1);
      // Check the actual skinned hand against the rounded top of the armrest.
      const hand = vertices(
        mesh,
        new RegExp((role === "host" ? "L" : "R") + "_(Hand|Finger)"),
      );
      const gap = measured(mesh, hand, (p) => {
        const d =
          Math.max(0, Math.abs(Math.abs(p.x) - 34.6) - 1.4) ** 2 +
          Math.max(0, Math.abs(p.z - 1.8) - 29.3) ** 2;
        return d > 4.8 ** 2 ? Infinity : p.y - 66.3 - Math.sqrt(4.8 ** 2 - d);
      });
      assert.ok(
        Math.abs(gap) < 0.25,
        "Зазор между ладонью и обивкой в см " + gap,
      );
    }
  });
}

test("Мимика говорящего, пауза и моргание", async () => {
  const { root, face } = await model("m020", 0.2);
  const head = root.getObjectByName("m020_head");
  const weight = (key) =>
    head.morphTargetInfluences[head.morphTargetDictionary[key]];
  const vowels = () =>
    ["aa", "ee", "mm", "ch", "oh", "ff"].reduce((x, key) => x + weight(key), 0);
  let peak = 0,
    blink = 0;
  for (let i = 0; i < 300; i++) {
    face(i / 30, 1);
    peak = Math.max(peak, vowels());
    blink = Math.max(blink, weight("blink"));
    face(i / 30, 0, 0.5);
    assert.equal(vowels(), 0);
    assert.equal(weight("smile"), 0.5);
  }
  assert.ok(peak > 0.28 && blink > 0.85);
  assert.ok(conversation("host", 8.28).notes > 0.95);
  assert.ok(conversation("anna", 13).voice > 0.95);
  assert.ok(conversation("alex", 13).voice < 0.05);
});

test("Аплодисменты в первом ряду — разный ритм, сведение и разведение ладоней", async () => {
  const peaks = [];
  for (const [id, seat] of [
    ["f014", 5],
    ["m013", 4],
  ]) {
    const seed = seat * 0.713;
    const { body, root, mesh, face } = await model(id, seed);
    const pose = sit(body, face, "guest", seed, id.startsWith("f"));
    const l = vertices(mesh, /L_(Finger|Hand)/),
      r = vertices(mesh, /R_(Finger|Hand)/);
    const enthusiasm = 0.67 + 0.31 * Math.cos(seed * 7.49);
    const gaps = [];
    for (let i = 0; i <= 60; i++) {
      pose(39 + i / 60, { applause: 1, enthusiasm });
      root.updateMatrixWorld(true);
      gaps.push(handGap(mesh, l, r));
      assert.ok(
        body.joints.L_Forearm.p.x > 14 && body.joints.R_Forearm.p.x < -14,
      );
    }
    assert.ok(Math.min(...gaps) < 0.6, "Ладони не соприкасаются");
    assert.ok(Math.max(...gaps) > 10 * enthusiasm, "Амплитуда хлопка мала");
    peaks.push(gaps.findIndex((gap) => gap < 0.6));
  }
  assert.notEqual(peaks[0], peaks[1]);
});

async function player(number) {
  const actor = await model(roster(number).id, number + 1);
  actor.root.scale.setScalar(
    number === 0 ? 0.01 : 0.01 * (0.975 + 0.042 * Math.sin(1.52 * number)),
  );
  const step = athleteMotion(actor, number, football);
  return {
    ...actor,
    pose(t) {
      step(t);
      actor.root.updateMatrixWorld(true);
    },
  };
}
test("После гола партнёры сближаются, ладони встречаются без рывка", async () => {
  const start = football.events[2].start;
  const group = await Promise.all([0, 1, 2].map(player));
  for (const { body, pose } of group) {
    const joints = Object.entries(body.joints).filter(([name]) =>
      /_(Hand|UpperArm|Forearm)$|^Head$/.test(name),
    );
    pose(start);
    const old = joints.map(([, joint]) => joint.delta.clone());
    for (let i = 1; i <= 14 * 60; i++) {
      pose(start + i / 60);
      joints.forEach(([name, joint], k) => {
        const angle = old[k].angleTo(joint.delta);
        assert.ok(angle < 0.23, "Рывок " + name + " на " + i + " кадре");
        old[k].copy(joint.delta);
      });
    }
  }
  const [a, b] = group;
  const distance = (t) => {
    a.pose(t);
    b.pose(t);
    return a.root.position.distanceTo(b.root.position);
  };
  const event = football.events.at(-1);
  assert.ok(distance(event.start - 1 / 30) > 1.17);
  assert.ok(distance(event.start) <= 1.17);
  assert.equal(event.moment, start + palmTime);
  const left = vertices(a.mesh, /L_(Hand|Finger)/);
  const right = vertices(b.mesh, /R_(Hand|Finger)/);
  const gap = (dt) => {
    a.pose(start + palmTime + dt);
    b.pose(start + palmTime + dt);
    return (
      measured(a.mesh, left, (p) => p.x) + measured(b.mesh, right, (p) => -p.x)
    );
  };
  assert.ok(gap(-0.18) > 0.1 && gap(0.18) > 0.1);
  for (let n = -18; n <= 18; n++) assert.ok(gap(n / 120) > -0.001);
  assert.ok(gap(0) < 0.002);
  const snapshots = group.slice(0, 2).map((o) => poseSnapshot(o.root));
  gap(1.7);
  gap(-4.6);
  gap(0);
  assert.deepEqual(
    group.slice(0, 2).map((o) => poseSnapshot(o.root)),
    snapshots,
  );
});
test("Контакт мяча и бутсы на ударе, отсутствие глубокого пересечения при ведении", async () => {
  const { mesh, pose } = await player(0);
  const shoes = vertices(mesh, /_(Toe|Foot)/);
  const ball = new Vector3();
  const gap = (t) => {
    pose(t);
    ball.fromArray(football.at(t).ball);
    return measured(mesh, shoes, (p) => p.distanceTo(ball)) - 0.115;
  };
  assert.ok(Math.abs(gap(football.shotTime)) < 0.012);
  for (let i = 0; i < football.shotTime * 60; i++)
    assert.ok(gap(i / 60) > -0.015);
  assert.ok(gap(football.shotTime + 0.12) > 0.5);
});
test("Вратарь отрывается от земли, приземляется и встаёт, повтор воспроизводит бросок", async () => {
  const { mesh, pose, root, body } = await player(11);
  const indices = vertices(mesh, /.*/);
  let height = 0,
    delta = 0;
  const previous = body.joints.R_Forearm.delta.clone();
  for (let n = 0; n < 161; n++) {
    pose(football.shotTime + n / 60);
    const low = measured(mesh, indices, (p) => p.y);
    assert.ok(low > -0.004, "Игрок под газоном на кадре " + n);
    if (n >= 43) assert.ok(low < 0.005, "Нет контакта с газоном на кадре " + n);
    height = Math.max(height, low);
    if (n)
      delta = Math.max(delta, previous.angleTo(body.joints.R_Forearm.delta));
    previous.copy(body.joints.R_Forearm.delta);
  }
  assert.ok(height > 0.2 && delta < 0.32);
  // The nearest pass can fall between two 60 Hz frames.
  let clearance = Infinity;
  for (let i = 0; i <= 36; i++) {
    const t = football.shotTime + 0.27 + i / 240;
    pose(t);
    const ball = new Vector3(...football.at(t).ball);
    clearance = Math.min(
      clearance,
      measured(mesh, indices, (p) => p.distanceTo(ball)) - 0.115,
    );
  }
  assert.ok(
    clearance > 0.01 && clearance < 0.09,
    "Зазор при броске " + clearance,
  );
  pose(football.shotTime + 0.86);
  const landed = poseSnapshot(root);
  pose(football.shotTime + 7.3);
  const [x, , z] = football.at(football.shotTime + 7.3).ball;
  const distance = Math.hypot(root.position.x - x, root.position.z - z);
  assert.ok(distance > 0.4 && distance < 0.6);
  assert.ok(body.joints.L_Hand.p.y < body.joints.L_UpperArm.p.y - 30);
  pose(1);
  pose(football.shotTime + 0.86);
  assert.deepEqual(poseSnapshot(root), landed);
});
test("Момент гола определяется пересечением линии всем мячом", () => {
  for (const speed of [0.95, 1.25, 1.55]) {
    const game = match(speed);
    const when = game.events[2].start;
    const [x, y, z] = game.at(when).ball;
    assert.ok(x >= 16.115 && y < 2.085 && Math.abs(z) < 2.385);
    assert.ok(game.at(when - 1 / 30).ball[0] <= 16.115);
    assert.ok(game.at(when + 5).ball[0] < 17);
  }
  for (const speed of [0, NaN, Infinity, -1, Number.EPSILON, 100])
    assert.throws(() => match(speed), RangeError);
});
