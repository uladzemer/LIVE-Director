import test from "node:test";
import assert from "node:assert/strict";
import { Mixer } from "./src/mixer.js";
import { football, match } from "./src/match.js";
import { forum } from "./src/forum.js";
function direct(level) {
  const m = new Mixer(level);
  for (const cue of level.events) {
    const i = m.ops.findIndex((o) => o.key === cue.key);
    if (i >= 0) m.select(i);
    if (m.current.key !== cue.key) {
      assert.ok(m.prepare(cue.key));
      const count = m.timeline.cuts.length;
      m.take();
      assert.equal(m.timeline.cuts.length, count);
      m.tick(2);
    }
    assert.equal(m.take(), undefined);
    m.tick(cue.end - m.t);
  }
  assert.ok(m.finished);
  assert.equal(m.score, 5);
  assert.equal(m.errors.length, 0);
  for (const e of level.events)
    assert.equal(m.timeline.at(e.start + 3).key, e.key);
}
test("Форум — восемь заданий, ожидание готовности и повтор", () =>
  direct(forum));
test("Хаотичные склейки", () => {
  const m = new Mixer(forum);
  for (let i = 0; i < 40; i++) {
    m.tick(0.5);
    m.take();
  }
  m.tick(100);
  assert.equal(m.score, 1);
  assert.ok(m.errors.some((e) => e.reason.includes("быстро")));
});
test("Опоздание и неуместная перебивка", () => {
  let m = new Mixer(forum);
  m.tick(9);
  m.take();
  m.tick(2.2);
  assert.match(m.errors[0].reason, /Поздняя/);
  m.select(3);
  assert.match(m.take(), /реакции/);
});
test("Одинаковая крупность", () => {
  let m = new Mixer(forum);
  m.take();
  m.prepare("alex");
  m.tick(3);
  assert.match(m.take(), /крупность/);
});
test("Футбол — события зависят от скорости и позиции", () => {
  const slow = match(0.95);
  assert.ok(slow.events[1].start > football.events[1].start);
  assert.ok(slow.at(slow.events[2].start).ball[0] > 16);
  direct(football);
});
test("Возврат с трибун засчитывается, только если приветствие попало в кадр", () => {
  const last = football.events.at(-1);
  assert.equal(football.events.length, 5);
  assert.equal(last.key, "hero");
  assert.ok(last.moment - last.start > 2);
  for (const offset of [-0.15, 0.15]) {
    const m = new Mixer(football);
    m.take();
    m.tick(12);
    m.select(2);
    m.take();
    m.prepare("hero");
    m.tick(7);
    m.take();
    m.tick(5);
    m.select(3);
    m.take();
    m.tick(last.moment + offset - m.t);
    m.take();
    m.tick(10);
    assert.equal(m.timeline.at(last.moment).key, offset < 0 ? "hero" : "crowd");
    assert.equal(m.done.has(4), offset < 0);
    if (offset < 0) assert.equal(m.score, 5);
    else assert.match(m.errors.at(-1).reason, /дают пять/);
  }
});
test("Ранний уход с удара не засчитывается", () => {
  let m = new Mixer(football);
  m.take();
  m.tick(12);
  m.select(2);
  m.take();
  m.tick(4);
  m.take();
  m.tick(3);
  assert.equal(m.done.has(1), false);
  assert.ok(m.errors.some((e) => e.reason.includes("Удар")));
});
test("При переходе за ось движение меняется", () => {
  let m = new Mixer(football);
  m.take();
  m.select(3);
  m.prepare("attack");
  m.tick(3);
  assert.match(m.take(), /ось/);
});

test("Мгновенный старт убирает из повтора нулевой общий план", () => {
  const m = new Mixer(forum);
  m.take();
  assert.equal(m.timeline.segments().length, 1);
  assert.equal(m.timeline.segments()[0].key, "alex");
  m.tick(2.5);
  m.take();
  assert.deepEqual(
    m.timeline.segments().map((c) => [c.key, c.t]),
    [
      ["alex", 0],
      ["wide", 2.5],
    ],
  );
});
