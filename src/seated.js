import { gesture } from "./gestures.js";
import { readingPoint } from "./notes.js";
import { Vector3 as V, MathUtils } from "three";
import { windowAt, pulse } from "./expression.js";
const { sin, cos } = Math;
const v = (x, y, z) => new V(x, y, z);
const mix = MathUtils.lerp;
const clamp = MathUtils.clamp;

// Contacts are in character space, in centimetres from the floor. Elbows
// and knees are solved after the trunk moves, not carried along with it.
export function sit(rig, face, role, seed, female) {
  const guest = role === "guest";
  const anna = role === "anna";
  const host = role === "host";
  const hip = female ? 54 : 53.6;
  const posture = guest ? Math.floor(seed * 29) % 5 : anna ? 1 : host ? 2 : 0;
  const stance = guest ? 1.8 * sin(17 * seed) : 0;
  for (const side of rig.sides) {
    const s = side.s;
    side.restX = female ? (posture === 1 ? 6.4 : 9) : 14.9 + stance;
    side.ankle = anna
      ? [s * 7.5 + 10, 43 - s * 5]
      : host
        ? [s * 16, 40 - s * 5]
        : [s * (side.restX + 2) + stance, 43 - s * (7 + stance)];
  }
  return function seated(
    t,
    {
      voice = 0,
      beat,
      blink = 0,
      shout = 0,
      question = 0,
      gaze = 0,
      wave = 0,
      applause = 0,
      smile = 0,
      nod = 0,
      enthusiasm = 1,
      settle = 0,
      notes = 0,
      eyesLead = 0,
    },
  ) {
    const a = t + seed * 3.7;
    const breath = sin(a * 1.84 + 0.32 * sin(a * 0.64));
    const accent = voice * (beat?.emphasis || 0);
    const listen =
      (0.055 * pulse(a % 6.4, 2.8, 0.21) + 0.038 * pulse(a % 6.4, 3.24, 0.22)) *
      (1 - voice);
    const relax = sin(a * 0.69 + 0.33 * cos(a * 0.87));
    const tilt = guest
      ? 0.065 + 0.135 * sin(seed * 14)
      : host
        ? 0.18
        : anna
          ? 0.087
          : 0.052;
    const lean =
      tilt +
      0.019 * relax +
      0.01 * breath +
      0.07 * voice +
      0.05 * accent -
      0.026 * applause -
      0.075 * wave -
      0.162 * settle +
      0.16 * notes;
    const turn = clamp(gaze * 0.26, -0.285, 0.285);
    const shift =
      (guest ? 0.028 : 0.045) * sin(a * 0.57) +
      0.019 * sin(seed * 4) +
      (anna ? -0.068 : host ? -0.04 : 0.062) * settle;
    const weight = (host ? -1 : 1) * settle;
    rig.pose(
      hip,
      lean,
      turn,
      shift,
      weight * 1.65 - 0.4 * relax,
      -1.6 * settle,
    );
    // Quick changes in focus, held between fixations.
    const eyeMove =
      0.051 * windowAt(a % 5.75, 1.4, 2.16, 0.058) -
      0.041 * windowAt(a % 5.75, 3.31, 3.76, 0.067);
    const eyes =
      clamp(gaze * 0.158, -0.18, 0.18) + eyeMove + 0.008 * sin(a * 3.47);
    const pitch =
      (guest ? -0.085 : -0.032) -
      question * 0.045 +
      0.017 * breath +
      0.015 * cos(a * 2.05) +
      0.054 * accent +
      nod +
      listen +
      0.59 * notes +
      0.035 * settle;
    rig.head(
      pitch,
      clamp(gaze - eyes + 0.04 * sin(a * 1.36), -1.23, 1.2),
      -0.022 + 0.05 * sin(a * 1.06) + 0.072 * settle,
      eyes + eyesLead * 0.36,
      0.016 * cos(3.1 * a) +
        0.217 * notes +
        0.08 * wave +
        0.023 * windowAt(a % 6, 2.32, 3.5, 0.09),
    );
    face(t, voice, smile, accent, { blink, question, shout });
    for (const side of rig.sides) {
      const s = side.s;
      const [x, z] = side.ankle;
      const slide = s === (anna ? -1 : 1) ? settle : 0;
      const ankleShift = slide * (anna ? -4.4 : 7.3);
      side.foot(
        x + s * 1.9 * slide,
        0.14 + 5 * slide * (1 - slide),
        z + ankleShift,
        v((female ? 0.03 : 0.18) * s + (anna ? 0.13 : 0), 0, 1),
        s * (female ? 0.05 : 0.19) + s * 0.1 * slide + (anna ? 0.24 : 0),
      );
      const knee = rig.joints[side.prefix + "Calf"].p;
      let target = v(
        knee.x + s * 2,
        knee.y + (host ? 14.7 : 15.3),
        knee.z - 13,
      );
      let point = v(-s * 0.26, -0.18, 1),
        palm = v(-s * 0.21, -1, -0.05);

      if (anna) {
        target = side.lap(
          s > 0 ? 13.2 : -9.15,
          s > 0 ? 65.36 : 66.13 + 0.36 * (knee.y - 49.2),
          s > 0 ? 24.1 : 22,
          0.015 * breath,
        );
        point.set(s > 0 ? -0.58 : 0.47, -0.17, 0.89);
      } else if (posture === 1 || posture === 3) {
        // Different leading hands in the audience, with space for the two
        // sets of fingers as the palms turn inward to begin clapping.
        const lead = (posture === 1 ? 1 : -1) === s;
        target = side.lap(
          s * (female ? 10.6 : 13.8),
          knee.y + (female ? 15.7 : 14.9),
          lead ? 20 : 25,
          0.015 * breath,
        );
        point.set(-s * (lead ? 0.51 : 0.32), -0.17, 0.91);
      }
      if (!guest && ((host && s === 1) || (!host && !anna && s === -1))) {
        target.set(s * 32.7, host ? 75.23 : 76.31, 23);
        point.set(s * 0.033, host ? -0.111 : -0.025, 1);
        palm.set(-s * 0.04, -1, 0);
      }
      if (guest && posture === 2 && s === -1) {
        target = side.lap(
          female ? -11 : -14,
          knee.y + 15.63,
          24,
          0.015 * breath,
        );
        point.set(0.67, -0.17, 0.86);
      }
      if (role === "alex" && s === 1) {
        target = side.lap(
          knee.x + 2 + settle * 1.8,
          knee.y + 14.6,
          knee.z - 13 - 4.5 * settle,
          0.015 * breath,
        );
        // Follow the slope of the thigh, allowing for the tucked thumb.
        target.y +=
          -0.56 +
          0.205 * (26 - target.z) -
          0.42 * (knee.y - 49.8) +
          0.44 * (1 - settle) * Math.exp(-(((target.z - 19.4) / 3.65) ** 2));
        point.lerp(v(-0.602, -0.19, 0.773), settle);
      }
      let { amount, curl, index, openHand } = gesture(
        beat,
        s,
        a,
        target,
        point,
        palm,
      );
      if (host && s === -1) {
        target.set(
          -15,
          72 + 25 * notes + 3 * voice + 1.3 * breath,
          26 + 12 * notes + 1.4 * relax,
        );
        point.set(0.93, 0.19 + 0.21 * notes, 0.35);
        palm.set(0, 0.95 - 0.35 * notes, -0.33 - 0.97 * notes);
        curl = -0.22;
      }
      if (applause > 0) {
        const beat = 0.5 - 0.5 * cos(a * (14.7 + 2 * sin(seed * 3.5)));
        const gap = beat ** 0.78 * enthusiasm;
        target.lerp(
          v(
            s * ((female ? 4.34 : 4.76) + 11.8 * gap) + 2.2 * sin(seed * 2.35),
            80 + 17 * enthusiasm + 1.6 * breath + 1.8 * s,
            28.4 - 1.4 * s - 2.9 * gap,
          ),
          applause,
        );
        point.lerp(
          v(-s * (0.094 + 0.3 * gap), 0.67 + 0.1 * s, 0.76 - 0.09 * s),
          applause,
        );
        palm.lerp(v(-s, -0.15 * s, 0.08), applause);
        curl = mix(curl, -0.32, applause);
      }
      if (wave > 0) {
        const raised = 0.5 + 0.5 * sin(a * 4.4 + s * 1.36);
        const up = s * sin(seed) < -0.6 ? 0.29 : 1;
        target.lerp(
          v(
            s * (23 + 6 * raised),
            115 + up * (23 + 14 * raised),
            21 - 7 * raised,
          ),
          wave,
        );
        point.lerp(v(0.14 * s, 1, 0.15), wave);
        palm.lerp(v(-s * 0.71, 0.06, 0.66), wave);
        curl = mix(curl, sin(seed * 2.01) > 0 ? 0.94 : 0.07, wave);
      }
      // As the hands approach the centreline the elbows need clearance
      // outside the ribs. They come down again when the hands return to rest.
      const out = guest
        ? 0.51 + (0.476 + 0.056 * sin(seed)) * applause - 0.52 * wave
        : anna
          ? 0.538
          : 0.38;
      side.hand(
        target,
        point,
        palm,
        curl,
        v(s * out, -0.82 - 0.29 * applause, -0.94 + 0.36 * applause),
        0.015 * breath + 0.047 * amount,
        index,
        Infinity,
        openHand,
      );
    }
    if (host && notes) {
      const row = windowAt(a % 1.34, 0.34, 1.05, 0.105);
      rig.focusOn(readingPoint(rig, 3.2 * row - 1.6, 1.54 - 1.2 * row), notes);
    }
  };
}
