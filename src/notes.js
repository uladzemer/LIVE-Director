import * as T from "three";
function cardSide(front) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = front ? "#153684" : "#e6ebf4";
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = front ? "#f3f5fc" : "#182238";
  if (front) {
    ctx.font = "bold 72px Arial";
    ctx.textAlign = "center";
    ctx.fillText("FORUM", 256, 180);
    ctx.fillStyle = "#78caff";
    ctx.fillRect(380, 0, 132, 14);
  } else {
    ctx.fillRect(22, 20, 90, 12);
    for (let j = 0; j < 9; j++)
      ctx.fillRect(22, 62 + j * 26, j % 3 === 2 ? 236 : 440, 5);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({ map });
}
// Local +x points along the fingers. The long edge sits between the
// thumb and the base of the index finger, with the notes facing the host.
function frame(rig) {
  const reach = rig.joints.R_Finger2.offset.clone().normalize();
  const span = rig.joints.R_Finger1.rest.clone().sub(rig.joints.R_Finger4.rest);
  const back = new T.Vector3().crossVectors(reach, span).normalize();
  const up = new T.Vector3().crossVectors(back, reach);
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(reach, up, back),
  );
}
const center = new T.Vector3(13, 1.45, -2.1);
export function readingPoint(rig, x = 0, y = 0) {
  const hand = rig.joints.R_Hand;
  return new T.Vector3(x, y, 0)
    .add(center)
    .applyQuaternion(frame(rig))
    .applyQuaternion(hand.delta)
    .add(hand.p);
}
export function cueCards(rig) {
  const hand = rig.joints.R_Hand;
  const group = new T.Group();
  group.name = "Cue cards";
  hand.bone.add(group);
  group.quaternion.copy(hand.inv).multiply(frame(rig));
  const front = new T.Mesh(new T.PlaneGeometry(18.4, 11.5), cardSide(true));
  front.position.copy(center);
  const notes = new T.Mesh(front.geometry, cardSide(false));
  notes.position.copy(front.position);
  notes.position.z -= 0.1;
  notes.rotation.y = Math.PI;
  const stack = new T.Mesh(
    new T.BoxGeometry(18.3, 11.4, 0.15),
    new T.MeshLambertMaterial({ color: 0xf2ece0 }),
  );
  stack.position.set(13, 1.45, -2.35);
  stack.rotation.z = -0.047;
  stack.castShadow = true;
  group.add(front, notes, stack);
}
