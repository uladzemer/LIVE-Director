const { sin, cos, exp } = Math;
export const smooth = (lo, hi, x) => {
  const u = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return u * u * (3 - 2 * u);
};
export const pulse = (x, c, w) => exp(-(((x - c) / w) ** 2));
export const windowAt = (x, a, b, e = 0.38) =>
  smooth(a - e, a + e, x) * (1 - smooth(b - e, b + e, x));
const speech = [
  "mm",
  "aa",
  "ch",
  "ee",
  "mm",
  "oh",
  "ff",
  "ee",
  "aa",
  "ch",
  "mm",
  "ee",
  "oh",
  "ch",
  "aa",
  "mm",
  "aa",
  "ff",
  "oh",
  "ee",
];
const vowelScale = {
  aa: 0.49,
  ee: 0.6,
  mm: 0.48,
  ch: 0.48,
  oh: 0.54,
  ff: 0.44,
};
// The pose depends only on time, including blinks, so scrubbing backward
// gives exactly the same facial expression as the live cut.
export function expression(root, rig, seed) {
  let face;
  root.traverse((o) => {
    if (o.morphTargetDictionary?.blink !== undefined) face = o;
  });
  const weights = face?.morphTargetInfluences,
    dict = face?.morphTargetDictionary;
  const add = (key, n) => {
    if (dict[key] !== undefined) weights[dict[key]] += n;
  };
  return (t, speaking, smile = 0, emphasis = 0, expression = {}) => {
    const a = t + seed * 3.87;
    const interval = 3.92 + 0.58 * sin(seed);
    const cycle = (a + 0.51 * sin(a * 0.85)) % interval;
    const blink = Math.max(
      windowAt(cycle, 0.6, 0.71, 0.078),
      expression.blink || 0,
    );
    if (!weights) {
      // Background rigs only have skeletal eyelids.
      for (const side of ["L", "R"]) {
        const lid = rig.joints[side + "EyeBlinkTop"];
        if (lid)
          lid.bone.position
            .copy(lid.offset)
            .addScaledVector(down, blink * 0.82)
            .applyQuaternion(lid.parent.inv);
      }
      return;
    }
    weights.fill(0);
    add("blink", blink + (1 - blink) * (0.075 + 0.018 * cos(3 * a)));
    add("brow", 0.05 + 0.26 * emphasis + 0.045 * sin(a * 2.1));
    add("focus", 0.045 + 0.07 * (0.5 + 0.5 * cos(a * 0.74)) * (1 - smile));
    add("cheek", 0.24 * smile);
    add("smile", smile);
    const attentive = windowAt(a % 8.55, 2.66, 4.35, 0.46) * (1 - speaking);
    const asymmetric = 0.5 + 0.5 * sin(a * 1.187 + seed);
    const raise =
      0.19 * emphasis + 0.15 * attentive + 0.28 * (expression.question || 0);
    add("leftBrow", raise * (0.69 + 0.3 * asymmetric));
    add("rightBrow", raise * (1 - 0.34 * asymmetric));
    add(
      "squint",
      (1 - blink) *
        (0.096 + smile * 0.24 + attentive * 0.15 + 0.072 * emphasis),
    );
    add("corner", smile * (0.08 + 0.26 * asymmetric));
    add(
      "press",
      (1 - speaking) *
        (0.24 * windowAt(a % 7.16, 3.2, 3.99, 0.341) + 0.12 * attentive),
    );
    // A cheer sustains a vowel instead of cycling through conversational
    // speech. Relax the jaw at the end of the outburst.
    const shout = expression.shout || 0;
    if (shout) {
      add("aa", shout * (0.65 + 0.085 * cos(a * 8.37)));
      add("oh", shout * 0.125);
      add("brow", shout * 0.21);
      add("squint", shout * (1 - blink) * 0.14);
    }
    if (expression.effort) {
      add("focus", 0.38 * expression.effort);
      add("squint", 0.19 * expression.effort * (1 - blink));
      add("press", 0.18 * expression.effort);
    }
    if (speaking > 0) {
      const beat =
        a * (7.17 + 0.72 * sin(seed * 4.57)) +
        0.24 * sin(7.1 * a) +
        0.42 * cos(a * 1.71);
      const i = Math.floor(beat),
        blend = smooth(0.03, 0.93, beat - i);
      const envelope =
        speaking *
        (1 - shout) *
        (0.78 + 0.17 * sin(a * 5.1) + 0.05 * sin(a * 11)) *
        (1 - windowAt(a % 3.85, 3.17, 3.53, 0.105));
      for (const offset of [0, 1]) {
        const key = speech[(i + offset) % speech.length];
        add(key, envelope * (offset ? blend : 1 - blend) * vowelScale[key]);
      }
    }
  };
}
const down = { x: 0, y: -1, z: 0 };
