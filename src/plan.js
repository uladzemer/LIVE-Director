import { stageMarks } from "./eyeline.js";

export function feedback(cue, level) {
  switch (cue.key) {
    case "pair":
      return "Видны оба собеседника.";
    case "crowd":
      return level.motion
        ? "Видна реакция трибун."
        : "Видны аплодисменты зала.";
    case "wide":
      return "Вся сцена в кадре.";
    case "attack":
      return "Видно развитие атаки.";
    case "hero":
      return cue.moment
        ? "Видно приветствие игроков."
        : "Видна эмоция форварда.";
    default:
      return "Виден говорящий.";
  }
}

// Use the optical targets of the rendered camera frames, including live moves.
export function drawPlan(canvas, m, aims) {
  const { level, pg, pv } = m,
    sport = level.motion;
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== w * 2 || canvas.height !== h * 2) {
    canvas.width = w * 2;
    canvas.height = h * 2;
  }
  const c = canvas.getContext("2d");
  c.setTransform(2, 0, 0, 2, 0, 0);
  c.clearRect(0, 0, w, h);
  const scale = Math.min(
    (w - 44) / (sport ? 40 : 9),
    (h - 36) / (sport ? 30 : 7),
  );
  const x = (a) => w / 2 + a * scale,
    y = (b) => h / 2 + (b - (sport ? 1 : 3.45)) * scale;
  const dot = (u, v, r, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x(u), y(v), r, 0, 2 * Math.PI);
    c.fill();
  };
  c.strokeStyle = "#41495c";
  c.lineWidth = 1;
  if (sport) {
    c.strokeRect(x(-16), y(-10), scale * 32, scale * 20);
    c.beginPath();
    c.moveTo(x(0), y(-10));
    c.lineTo(x(0), y(10));
    c.stroke();
    for (const side of [-1, 1])
      c.strokeRect(x(side * 16), y(-4), -side * scale * 5, 8 * scale);
  } else {
    c.fillStyle = "#202738";
    c.fillRect(x(-3.6), y(3.8), 7.2 * scale, scale);
    c.fillRect(x(-3.6), y(-0.65), 7.2 * scale, 1.35 * scale);
  }
  const color = (i) =>
    i === pg ? "#ff5263" : i === pv ? "#46e2a2" : "#818ca2";
  const ids = m.ops
    .map((o) => o.id)
    .sort(
      (a, b) => Number(a === pg || a === pv) - Number(b === pg || b === pv),
    );
  for (const i of ids) {
    const [u, , v] = level.positions[i],
      aim = aims[i];
    if (!aim) continue;
    c.strokeStyle = color(i);
    c.lineWidth = i === pg || i === pv ? 2 : 1;
    c.setLineDash(c.lineWidth === 1 ? [3, 4] : []);
    c.beginPath();
    c.moveTo(x(u), y(v));
    c.lineTo(x(aim.x), y(aim.z));
    c.stroke();
  }
  c.setLineDash([]);
  if (sport) {
    const { x: u, z, ball } = level.at(m.t);
    dot(u, z, 5, "#549cff");
    dot(ball[0], ball[2], 3, "white");
  } else for (const [u, v] of Object.values(stageMarks)) dot(u, v, 4, "white");
  c.font = "bold 12px Arial";
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const i of ids) {
    const [u, , v] = level.positions[i];
    dot(u, v, 10, color(i));
    c.fillStyle = "#0e1015";
    c.fillText(String(i + 1), x(u), y(v) + 0.5);
  }
}
