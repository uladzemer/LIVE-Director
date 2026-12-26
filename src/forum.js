import { conversation } from "./conversation.js";
import { stageMarks } from "./eyeline.js";
export const forum = {
  name: "Форум",
  positions: [
    [-0.8, 2.45, 6.9],
    [2.65, 1.36, 5.6],
    [-2.55, 1.5, 5.7],
    [0.59, 1.28, 2.38],
  ],
  initial: ["wide", "alex", "anna", "crowd"],
  shots: {
    wide: ["Общий план", -0.8, 1.38, 0, 4.18, 0],
    alex: ["Алексей", -1.06, 1.176, 0, 0.701, 2],
    anna: ["Анна", 0.84, 1.092, 0, 0.677, 2],
    pair: ["Два спикера", -0.08, 0.929, 0, 1.827, 1],
    host: ["Ведущий", -2.49, 1.162, 0.26, 0.75, 2],
    crowd: ["Зрители", 0.037, 0.51, 4.25, 1.21, 1],
  },
  track(key, t, id, leadIn = 0) {
    const [cx, , cz] = this.positions[id];
    if (key === "pair" && id === 3) return ["", 0.012, 0.926, 0, 1.805];
    if (key === "wide" && id === 3) return ["", -0.73, 1.203, 0, 3.94];
    if (!stageMarks[key]) return;
    const [x, z, yaw] = stageMarks[key];
    const bearing = Math.atan2(cx - x, cz - z);
    // Lead the subject's glance with a small, eased pan. Use the same
    // curve after seeking or switching, independent of previous frames.
    const look = (dt) => conversation(key, Math.max(0, t + dt), leadIn).gaze;
    const gaze = 0.22 * look(-0.73) + 0.48 * look(-0.34) + 0.3 * look(0);
    const angle = yaw + gaze - bearing;
    const room = 0.133 * Math.sin(angle);
    const [, , y, , size] = this.shots[key];
    const aimX = x + 0.053 * Math.sin(yaw) + room * Math.cos(bearing);
    const aimZ = z + 0.041 * Math.cos(yaw) - room * Math.sin(bearing);
    return ["", aimX, y, aimZ, size];
  },
  events: [
    ["alex", "Алексей открывает дискуссию", "Покажите Алексея крупно"],
    ["pair", "Анна вступает в разговор", "Покажите обоих спикеров"],
    ["anna", "Анна отвечает на вопрос", "Покажите Анну крупно"],
    ["crowd", "Аплодисменты в зале", "Покажите реакцию зрителей"],
    ["host", "Ведущий задаёт вопрос", "Переключитесь на ведущего"],
    ["alex", "Алексей берёт слово", "Вернитесь к Алексею крупно"],
    ["pair", "Спикеры обсуждают проект", "Покажите обоих спикеров"],
    ["wide", "Ведущий завершает встречу", "Дайте общий план сцены"],
  ].map(([key, event, task], i) => ({
    key,
    event,
    task,
    start: i * 12,
    end: i * 12 + 12,
  })),
};
