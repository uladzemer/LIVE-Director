import { delivery } from "./gestures.js";
import { pulse, windowAt, smooth } from "./expression.js";
import { bearing } from "./eyeline.js";
// Text and scoring cues remain in forum.js. The shorter turns and gaze
// changes here drive the participants within the twelve-second beats.
const turns = [
  ["alex", -1, 11.65],
  ["anna", 11.7, 15.96],
  ["alex", 16.1, 20.4],
  ["anna", 20.68, 35.63],
  ["host", 47.7, 59.57],
  ["alex", 59.89, 71.66],
  ["anna", 71.87, 75.34],
  ["alex", 75.7, 79.72],
  ["anna", 79.98, 83.47],
  ["host", 83.79, 96.1],
];
const looks = {
  alex: [
    [-2, 0.35],
    [2.3, -0.26],
    [6.9, 0.38],
    [10.8, 1.23],
    [16, 0.77],
    [18.4, 0.2],
    [20, 1.18],
    [27.3, 0.85],
    [31.1, 1.14],
    [36.2, -0.12],
    [47.4, -1.17],
    [58.5, -1.04],
    [61, -0.42],
    [66, 0.31],
    [70.1, 1.19],
    [76.4, 0.78],
    [78, 0.21],
    [79.6, 1.18],
    [83.8, -1.08],
    [88, -0.25],
  ],
  anna: [
    [-2, -0.94],
    [4, -0.62],
    [6, -0.96],
    [12, -0.55],
    [14, -0.82],
    [15.9, -1.01],
    [21, -0.74],
    [24, 0.11],
    [26.1, -0.24],
    [30.2, -0.87],
    [33, 0.34],
    [36, 0.5],
    [47.9, -0.89],
    [59.7, -1],
    [71.87, -0.59],
    [74, 0.15],
    [75.32, -0.94],
    [81, -0.38],
    [84, -1],
    [87, 0.28],
  ],
  host: [
    [-2, 0.53],
    [10, 0.39],
    [18.2, 0.53],
    [23, 0.47],
    [34, 0.65],
    [36, -0.68],
    [45, -0.31],
    [48, 0.57],
    [52, -0.24],
    [54, 0.49],
    [59, 0.62],
    [64, 0.3],
    [66, 0.65],
    [72, 0.44],
    [80, 0.59],
    [83.8, -0.44],
    [86, -0.85],
    [92, -0.42],
  ],
};
function look(t, points) {
  let dir = points[0][1];
  for (const [at, value] of points) {
    if (t < at - 0.58) break;
    dir += (value - dir) * smooth(at - 0.56, at + 0.57, t);
  }
  return dir;
}
export function conversation(key, t, leadIn = 0) {
  let voice = 0,
    attention = 0,
    target = null;
  for (const [who, start, end] of turns) {
    if (key === who) voice += windowAt(t, start, end, 0.27);
    else {
      const attend = windowAt(t, start + 0.22, end - 0.27, 0.48);
      if (attend > attention) {
        target = who;
        attention = attend;
      }
    }
  }
  const listening = 1 - voice;
  const question =
    key === "host"
      ? windowAt(t, 49.76, 51.17, 0.54) + windowAt(t, 56.68, 59.23, 0.42)
      : 0;
  const blink =
    key === "host"
      ? windowAt(t, 7.135, 7.238, 0.079) + windowAt(t, 47.35, 47.44, 0.069)
      : key === "alex"
        ? windowAt(t, 10.625, 10.726, 0.08) + windowAt(t, 47.14, 47.26, 0.077)
        : windowAt(t, 23.79, 23.88, 0.079) + windowAt(t, 33.018, 33.125, 0.086);
  const nod =
    listening *
    (0.108 * pulse(t, 11.6, 0.22) +
      0.08 * pulse(t, 15.62, 0.19) +
      0.14 * pulse(t, 35.86, 0.35) +
      0.08 * pulse(t, 59.36, 0.28));
  const smile =
    (key === "host" ? 0.09 : key === "anna" ? 0.18 : 0.104) +
    0.12 * listening * windowAt(t, 13.17, 15.75, 0.6) +
    0.38 * windowAt(t, 34.7, 46.8, 1.1) +
    0.13 * windowAt(t, 88.5, 96, 1.2);
  const notes =
    key === "host"
      ? windowAt(t, 7.46, 9.34, 0.52) +
        windowAt(t, 44.82, 47.32, 0.72) +
        windowAt(t, 81, 83.5, 0.52)
      : 0;
  const settle =
    key === "alex"
      ? windowAt(t, 22.6, 35.75, 1.26) + windowAt(t, 50.21, 58.9, 0.91)
      : key === "anna"
        ? windowAt(t, 4.23, 11.65, 1.1) + windowAt(t, 50.4, 64.7, 1.09)
        : windowAt(t, 22.3, 35.1, 0.95);
  const beat = delivery(key, t);
  // In a live PREVIEW the clock can remain at zero for any length of time.
  // Finish the opener from the current hand and eye positions on the first take.
  const a = leadIn + t;
  const start = 1 - smooth(0.02, 1.87, t);
  if (key === "alex" && beat && start) {
    const idle = 0.4 + 0.36 * Math.sin(1.59 * a + 0.37 * Math.sin(a * 0.97));
    beat.u += start * (idle - beat.u);
    beat.emphasis *= 1 - start;
  }
  const lookAround =
    key === "alex"
      ? 0.14 * Math.sin(a * 1.21) - 0.47 * windowAt(a % 7.6, 3.62, 5.36, 0.49)
      : 0.094 * Math.sin(a * 0.83);
  // Glance back at the audience as the host signs off. Interrupt a long
  // fixation now and then, independently of either speaker's gestures.
  attention *=
    (1 - smooth(86.2, 87.6, t)) *
    (1 -
      0.74 *
        windowAt(
          (a + (key === "host" ? 3.94 : key === "anna" ? 2.12 : 0)) % 9.04,
          6.37,
          7.61,
          0.48,
        ));
  const head = look(t, looks[key]) + start * lookAround;
  const towards = target ? bearing(key, target) : head;
  const gaze = (head + (towards - head) * attention * 0.82) * (1 - notes);
  const eyesLead = look(t + 0.153, looks[key]) - look(t, looks[key]);
  return {
    beat,
    voice,
    nod,
    smile,
    gaze,
    attention,
    target,
    notes,
    settle,
    eyesLead,
    blink,
    question,
  };
}
