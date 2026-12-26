export class Operator {
  constructor(id, key) {
    Object.assign(this, {
      id,
      key,
      from: key,
      start: 0,
      end: 0,
      zoom: 1,
      oldZoom: 1,
    });
  }
  progress(t) {
    return this.end === this.start
      ? 1
      : Math.min(1, (t - this.start) / (this.end - this.start));
  }
  prepare(key, t, speed, zoom) {
    Object.assign(this, {
      from: this.key,
      key,
      start: t,
      end: t + (this.key === key && zoom === this.zoom ? 0.6 : 1.85) / speed,
      oldZoom: this.zoom,
      zoom,
    });
  }
}
export class Timeline {
  cuts = [];
  record(op, t) {
    this.cuts.push({ id: op.id, key: op.key, zoom: op.zoom, t });
  }
  segments() {
    // Keep attempts in the game log. Only the last take at any instant
    // occupies time on PROGRAM and can be reached in the replay.
    return this.cuts.filter((cut, i, all) => cut.t !== all[i + 1]?.t);
  }
  at(t) {
    return this.cuts.findLast((c) => c.t <= t);
  }
}
export class Mixer {
  constructor(level) {
    this.level = level;
    this.ops = level.initial.map((k, i) => new Operator(i, k));
    this.pg = 0;
    this.pv = 1;
    this.t = 0;
    this.leadIn = 0;
    this.index = 0;
    this.timeline = new Timeline();
    this.timeline.record(this.ops[0], 0);
    this.errors = [];
    this.hold = 0;
    this.done = new Set();
  }
  get cue() {
    return this.level.events[this.index];
  }
  canFrame(i, k) {
    return (
      !!this.level.shots[k] &&
      (k !== "crowd" || i === 3) &&
      (k !== "goal" || i === 2)
    );
  }
  get current() {
    return this.ops[this.pv];
  }
  get finished() {
    return !this.cue;
  }
  get duration() {
    return this.level.events.at(-1).end;
  }
  get score() {
    return Math.max(
      1,
      Math.floor(
        1 +
          (4 * this.done.size) / this.level.events.length -
          this.errors.filter((e) => !e.missed).length * 0.45,
      ),
    );
  }
  select(i) {
    if (i !== this.pg && this.ops[i]) this.pv = i;
  }
  prepare(key, speed = 1, zoom = 1) {
    if (
      this.current.progress(this.t) < 1 ||
      !this.canFrame(this.pv, key) ||
      !Number.isFinite(speed) ||
      !Number.isFinite(zoom) ||
      speed <= 0 ||
      zoom <= 0
    )
      return false;
    this.current.prepare(key, this.t, speed, zoom);
    return true;
  }
  error(reason, missed = false) {
    this.errors.push({ t: this.t, reason, missed });
    return reason;
  }
  take() {
    if (this.finished || this.current.progress(this.t) < 1)
      return "Дождитесь готовности оператора";
    const prev = this.timeline.at(this.t),
      next = this.current;
    const issue = judge(
      this.level,
      prev,
      next,
      this.t,
      this.cue,
      this.timeline.cuts.length > 1,
    );
    this.timeline.record(next, this.t);
    [this.pg, this.pv] = [this.pv, this.pg];
    this.hold = 0;
    if (issue) return this.error(issue);
  }
  tick(dt) {
    while (dt > 0 && this.cue) {
      const { end, key, task, start, moment, miss } = this.cue;
      const step = Math.min(dt, end - this.t);
      dt -= step;
      this.t += step;
      if (this.ops[this.pg].key === key) {
        this.hold += step;
        if (
          this.hold >= 2 - 1e-8 &&
          (moment == null ||
            (this.t >= moment && this.t - this.hold <= moment + 1e-8)) &&
          !this.done.has(this.index)
        ) {
          this.done.add(this.index);
          if (this.t - this.hold > start + (end - start) * 0.65)
            this.error("Поздняя склейка. " + task + " в начале события.");
        }
      }
      if (this.t >= end) {
        if (!this.done.has(this.index))
          this.error(
            miss ?? "Пропущен кадр. " + task + " и удержите план две секунды.",
            true,
          );
        this.index++;
        this.hold = 0;
      }
    }
  }
}
function judge(level, a, b, t, cue, hasCut) {
  const [x, , z] = level.positions[a.id],
    [u, , v] = level.positions[b.id];
  const [, px, , pz, , size] = level.shots[b.key];
  const angle = Math.cos(
    Math.atan2(x - px, z - pz) - Math.atan2(u - px, v - pz),
  );
  if (hasCut && t - a.t < 2)
    return "Слишком быстро. Зритель не успел рассмотреть кадр.";
  if (b.key === "crowd" && cue.key !== "crowd")
    return "Сейчас важнее действие. Оставьте зал для реакции.";
  if (
    level.motion &&
    z * v < 0 &&
    a.key !== "crowd" &&
    b.key !== "crowd" &&
    a.key !== "goal" &&
    b.key !== "goal"
  )
    return "Пересечена ось. Движение сменило направление. Вставьте план от ворот.";
  if (a.key === b.key && Math.abs(a.zoom - b.zoom) < 0.15)
    return "Тот же объект и крупность. Измените масштаб плана.";
  if (a.key === b.key && angle > 0.866)
    return "Ракурсы слишком близки. Смените угол хотя бы на 30°.";
  if (b.key !== cue.key)
    return size === 2
      ? "Внимание на другом участнике. Следите за событием."
      : "План не показывает главное в этот момент.";
}
