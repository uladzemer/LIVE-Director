import { smooth } from "./expression.js";
import { fieldPath } from "./reactions.js";
import { palmTime } from "./celebration.js";
// Fixed-step match simulation. Keep all poses for deterministic replay and seeking.
export function match(speed = 1.25) {
  // Reject a stationary run or a step too large to sample the penalty area.
  // A missed crossing would otherwise keep the fixed-step loop running.
  if (!Number.isFinite(speed) || speed <= 0 || 23 / speed > 3600 || speed > 30)
    throw new RangeError("Speed is outside the range of this match simulation");
  const frames = [],
    events = [];
  const hz = 30;
  function cue(key, event, task, frame = frames.length) {
    const start = frame / hz;
    if (events.length) events.at(-1).end = start;
    events.push({ key, event, task, start });
  }
  let vx = 10,
    vy = 3.98,
    vz = 8;
  function flight() {
    let [bx, by, bz] = ball;
    bx += vx / hz;
    bz += vz / hz;
    by += (vy - 4.905 / hz) / hz;
    vy -= 9.81 / hz;
    if (bx > 16.885) {
      bx = 16.885;
      vx *= -0.063;
      vz *= -0.105;
      vy *= 0.51;
    }
    if (by < 0.115) {
      by = 0.115;
      vy = vy < -0.63 ? -0.41 * vy : 0;
      vx *= 0.78;
      vz *= 0.78;
    }
    return [bx, by, bz];
  }
  let shotTime,
    x = -12,
    z = 0,
    ball = [x + 0.35, 0.16, z],
    phase = "run",
    reaction = 0;
  cue("attack", "Прорыв по флангу", "Покажите развитие атаки");
  while (phase !== "end") {
    const t = frames.length / hz;
    const advance = phase === "run" || phase === "box";
    if (advance) {
      x += speed / hz;
      z = 3 * Math.sin((x + 12) * 0.23);
      const lineUp = Math.min(1, Math.max(0, (x - 10.55) / 0.45));
      const axis = 0.69 * Math.cos((x + 12) * 0.23);
      const stride = (11 + 12) / speed;
      const cycle = ((t - stride) / 0.775 + 0.75 + 1000) % 1;
      const touch = (cycle + 0.075) % 1;
      const impulse = Math.min(1, touch / 0.2) * (1 - touch);
      const lead = (0.62 + 0.157 * impulse) / Math.hypot(1, axis);
      const lateral =
        (0.055 + 0.035 * Math.cos(2 * Math.PI * touch)) / Math.hypot(1, axis);
      ball = [
        x + (lead + axis * lateral) * (1 - lineUp) + 0.436 * lineUp,
        0.116 + 0.025 * impulse * (1 - lineUp),
        z + (axis * lead - lateral) * (1 - lineUp) + 0.094 * lineUp,
      ];
      if (x > 3 && phase === "run") {
        phase = "box";
        cue("goal", "Форвард выходит к воротам", "Покажите удар от ворот");
      }
      if (x >= 11) {
        phase = "shot";
        shotTime = t;
      }
    } else if (phase === "shot") {
      ball = flight();
      if (ball[0] > 16.115 && ball[1] < 2.085 && Math.abs(ball[2]) < 2.385) {
        phase = "celebrate";
        cue("hero", "Гол! Форвард празднует", "Покажите автора гола");
      } else if (vx <= 0) throw new RangeError("The shot missed the goal");
    } else {
      reaction += 1 / hz;
      z += (Math.max(0, 1 - reaction / 7) * 1.7) / hz;
      ball = flight();
      if (z > 2.7 && phase === "celebrate") {
        phase = "cheer";
        cue("crowd", "Трибуны встречают игрока", "Покажите реакцию трибун");
      }
      if (reaction > 14) phase = "end";
    }
    frames.push({ x, z, ball, phase, advance });
  }
  // Both trajectories are known now. Use the same player positions as the
  // animation so the director can cut back when the teammate actually arrives.
  const goal = events[2].start;
  Object.assign(events[1], {
    moment: goal,
    holdTip: "Удерживайте план до гола",
    prepareNext: true,
    miss: "Удар не попал в эфир. Удерживайте камеру за воротами до гола.",
  });
  const finish = frames.at(-1);
  const approach = frames.findIndex((p, i) => {
    if (p.phase !== "cheer") return false;
    const [x, z] = fieldPath(1, i / hz, shotTime, goal, p, finish);
    return Math.hypot(p.x - x, p.z - z) <= 1.17;
  });
  if (approach !== -1) {
    cue("hero", "Партнёр догнал форварда", "Вернитесь к форварду", approach);
    Object.assign(events.at(-1), {
      moment: goal + palmTime,
      holdTip: "Удерживайте кадр, пока игроки дают пять",
      miss: "Зрители пропустили приветствие. После трибун покажите, как игроки дают пять.",
    });
  }
  events.at(-1).end = frames.length / hz;
  return {
    events,
    shotTime,
    at(t) {
      const u = Math.max(0, Math.min(frames.length - 1, t * hz));
      const i = Math.floor(u),
        a = frames[i],
        b = frames[i + 1];
      if (!b || u === i) return a;
      const mix = (x, y) => x + (y - x) * (u - i);
      return {
        x: mix(a.x, b.x),
        z: mix(a.z, b.z),
        phase: a.phase,
        advance: a.advance,
        ball: a.ball.map((x, j) => mix(x, b.ball[j])),
      };
    },
  };
}
const game = match();
export const football = {
  name: "Футбол",
  motion: true,
  events: game.events,
  shotTime: game.shotTime,
  at: game.at,
  positions: [
    [0, 8, 16],
    [5, 4, 12],
    [19.23, 1.61, -1.86],
    [0, 2, -11],
  ],
  initial: ["wide", "attack", "goal", "crowd"],
  shots: {
    wide: ["Общий план", 0, 0, 0, 26, 0],
    attack: ["Атака", 0, 0, 0, 6.5, 1],
    goal: ["От ворот", 12, 1, 0, 6, 1],
    hero: ["Форвард", 10, 1, 0, 1.7, 2],
    crowd: ["Трибуны", 0, 1.37, -13.43, 1.55, 1],
  },
  track(k, t) {
    const { x, z, ball } = game.at(t);
    if (k === "attack") return ["", ball[0] + 0.45, 0.75, ball[2], 6.5];
    if (k === "goal") {
      const close = smooth(game.shotTime - 3, game.shotTime - 0.18, t);
      const cross = smooth(game.shotTime - 0.19, game.shotTime + 0.68, t);
      return [
        "",
        x + 1 + 1.6 * close + 0.63 * cross,
        0.85,
        z * 0.31 + 0.9 * cross,
        6.2 - 0.41 * close,
      ];
    }
    if (k === "hero") {
      const arms =
        smooth(game.events[2].start, game.events[2].start + 0.97, t) *
        (1 -
          smooth(game.events[2].start + 5.66, game.events[2].start + 6.83, t));
      const group = smooth(
        game.events.at(-1).start - 1.8,
        game.events.at(-1).start + 0.71,
        t,
      );
      return [
        "",
        x - 0.19 * group,
        1.28 + 0.062 * arms + 0.019 * group,
        z,
        1.47 + 0.072 * arms + 0.24 * group,
      ];
    }
  },
};
