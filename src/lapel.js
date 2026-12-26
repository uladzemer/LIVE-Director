import * as T from "three";
// Clip a small lavalier to the surface of each jacket in its bind pose.
// The mounting point follows the chest rather than the camera or head.
export function lapel(root, rig, id, role) {
  const chest = rig.joints.Spine2;
  const [x, y, angle] =
    role === "alex"
      ? [6.5, 139, -0.39]
      : role === "anna"
        ? [-6.6, 131, 0.32]
        : [0.6, 136, -0.16];
  const ray = new T.Raycaster(new T.Vector3(x, y, 40), new T.Vector3(0, 0, -1));
  const contact = ray.intersectObject(
    root.getObjectByName(id + "_body"),
    false,
  )[0];
  if (!contact) return;
  const clip = new T.Group();
  clip.name = "Lavalier";
  clip.position.copy(chest.bone.worldToLocal(contact.point.clone()));
  clip.quaternion
    .copy(chest.inv)
    .multiply(
      new T.Quaternion().setFromEuler(
        new T.Euler(-0.2, 0.31 * Math.sign(x), angle),
      ),
    );
  chest.bone.add(clip);
  const matte = new T.MeshStandardMaterial({
    color: 0x0d0d10,
    roughness: 0.85,
  });
  const spring = new T.MeshStandardMaterial({
    color: 0x383a42,
    metalness: 0.6,
    roughness: 0.4,
  });
  function attach(geo, material, x, y, z) {
    const bit = new T.Mesh(geo, material);
    bit.position.set(x, y, z);
    bit.castShadow = true;
    bit.receiveShadow = true;
    clip.add(bit);
  }
  attach(new T.BoxGeometry(0.87, 1.7, 0.4), spring, 0, -0.31, 0.29);
  attach(new T.CylinderGeometry(0.36, 0.34, 1.3, 12), matte, 0, 0.03, 0.69);
  attach(new T.CylinderGeometry(0.46, 0.43, 0.3, 12), spring, 0, 0.44, 0.69);
  attach(new T.CapsuleGeometry(0.62, 0.51, 4, 12), matte, 0, 1.23, 0.69);
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, -0.38, 0.69),
    new T.Vector3(0.27, -1.41, 0.59),
    new T.Vector3(1, -1.61, 0.47),
    new T.Vector3(1.34, -1.2, -0.67),
  ]);
  attach(new T.TubeGeometry(path, 12, 0.095, 5, false), matte, 0, 0, 0);
}
