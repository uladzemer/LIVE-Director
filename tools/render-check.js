import { chromium } from "playwright";
import { strict as assert } from "node:assert";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 500));
  });
  await page.route("**/bench.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<div style="display:none"></div>',
    }),
  );
  await page.goto("http://localhost:5173/bench.html");
  for (let motion of [false, true]) {
    const results = await page.evaluate(async (motion) => {
      const entry = await import("/tools/frame-entry.js");
      const { Mixer } = await import("/src/mixer.js");
      const makeCanvas = (w) => {
        const c = document.createElement("canvas");
        c.style.width = w + "px";
        document.body.appendChild(c);
        return c;
      };
      const views = Array.from({ length: 6 }, (_, i) =>
        makeCanvas(i < 2 ? 608 : 300),
      );
      const replay = makeCanvas(608);
      const tick = () => new Promise((r) => requestAnimationFrame(r));
      const init = performance.now();
      await entry.setup(motion);
      const m = new Mixer(level);
      m.leadIn = 6.47;
      const built = performance.now();
      if (stage.preload) await stage.preload();
      const ready = performance.now();
      stage.draw(m, views);
      const first = performance.now();
      const times = [],
        diffs = [];
      m.take();
      for (const cue of level.events) {
        const op = m.ops.find((o) => o.key === cue.key);
        if (op && op.id !== m.pg) m.select(op.id);
        if (m.ops[m.pg].key !== cue.key) {
          if (!op) {
            m.prepare(cue.key);
            m.tick(2);
          }
          m.take();
        }
        const marks = [m.t + 1.09];
        if (cue.key === "goal")
          marks.push(level.shotTime, level.shotTime + 0.36);
        if (cue.key === "anna") marks.push(cue.start + 2.1, cue.start + 6.35);
        if (cue.key === "alex" && cue.start === 0) marks.push(4.6, 8.17, 11.23);
        if (cue.key === "crowd") marks.push(cue.end - 1.65);
        if (cue.key === "hero") {
          marks.push(cue.start + 3.53);
          if (cue.moment)
            marks.push(cue.moment - 0.18, cue.moment, cue.moment + 0.18);
        }
        marks.sort((a, b) => a - b);
        for (const mark of marks) {
          if (mark >= cue.end || mark < m.t) continue;
          m.tick(mark - m.t);
          stage.draw(m, views);
          const live = views[1]
            .getContext("2d")
            .getImageData(0, 0, 608, 342).data;
          stage.draw(m, [replay], Math.max(0.1, m.t - 0.66));
          stage.draw(m, [replay], m.t);
          const after = replay
            .getContext("2d")
            .getImageData(0, 0, 608, 342).data;
          let changed = 0,
            colors = new Set();
          for (let i = 0; i < live.length; i += 4) {
            if (
              Math.abs(live[i] - after[i]) +
                Math.abs(live[i + 1] - after[i + 1]) +
                Math.abs(live[i + 2] - after[i + 2]) >
              12
            )
              changed++;
            if (i % 64 === 0)
              colors.add((live[i] << 16) + (live[i + 1] << 8) + live[i + 2]);
          }
          diffs.push([cue.key, m.t.toFixed(3), changed, colors.size]);
        }
        m.tick(cue.end - m.t);
      }
      renderer.info.autoReset = false;
      const m2 = new Mixer(level);
      const wall = performance.now();
      for (let i = 0; i < 75; i++) {
        await tick();
        const a = performance.now();
        renderer.info.reset();
        m2.tick(1 / 30);
        stage.draw(m2, views);
        times.push(performance.now() - a);
      }
      const elapsed = performance.now() - wall;
      times.sort((a, b) => a - b);
      return {
        name: level.name,
        setup: Math.round(built - init),
        preload: Math.round(ready - built),
        firstDraw: Math.round(first - ready),
        fps: Math.round(75000 / elapsed),
        median: times[37],
        p95: times[71],
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        diffs,
      };
    }, motion);
    console.log(results);
    assert.deepEqual(errors, []);
    for (const [k, time, changed, count] of results.diffs) {
      assert.ok(
        changed < 25,
        k + "@" + time + " replay changed " + changed + " pixels",
      );
      assert.ok(count > 250, k + " blank image");
    }
    if (motion) {
      const wide = () =>
        page.evaluate(() => {
          const screen = document.querySelector("canvas");
          renderer.info.reset();
          stage.draw(
            { timeline: { at: () => ({ key: "wide", id: 0, zoom: 1 }) } },
            [screen],
            12,
          );
          return renderer.info.render.triangles;
        });
      const full = await wide();
      await page.setViewportSize({ width: 390, height: 844 });
      const mobile = await wide();
      await page.setViewportSize({ width: 1440, height: 900 });
      assert.equal(await wide(), full);
      assert.ok(mobile < full * 0.85);
      console.log("Stadium triangles, same wide shot:", { full, mobile });
      assert.deepEqual(errors, []);
    }
  }
} finally {
  await browser.close();
}
