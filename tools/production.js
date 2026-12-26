// Exercise the bundled application using real time and touch events.
import { preview } from "vite";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

mkdirSync("raw", { recursive: true });
// Serve the zip layout below a path prefix to catch accidental root URLs.
const prefix = "/studio/";
const offline = process.argv.includes("--offline");
const server = offline
  ? null
  : await preview({
      base: prefix,
      preview: { host: "127.0.0.1", port: 0, open: false },
    });
const base = offline
  ? pathToFileURL(resolve("offline/LIVE-DIRECTOR.html")).href
  : "http://127.0.0.1:" + server.httpServer.address().port + prefix;
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    locale: "ru-RU",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2.75,
  });
  if (offline) await p.context().setOffline(true);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("requestfailed", (r) => errors.push(r.url().slice(0, 140)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("response", (r) => {
    if (
      r.status() >= 400 ||
      (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url()))
    )
      errors.push(r.status() + " " + r.url().slice(0, 140));
  });
  const ready = () => p.waitForSelector("#loading", { state: "detached" });
  const tap = (sel) => p.locator(sel).tap();
  const waitTime = (s) =>
    p.waitForFunction(
      (value) => document.querySelector("time").innerText === value,
      s,
      { timeout: 18000 },
    );
  const layout = async (name) => {
    const info = await p.evaluate(() => {
      const canvas = document.querySelector(".red canvas");
      const sample = canvas
        .getContext("2d")
        .getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set();
      for (let i = 0; i < sample.length; i += 112)
        colors.add(sample[i] + sample[i + 1] * 256 + sample[i + 2] * 65536);
      return {
        width: innerWidth,
        doc: document.documentElement.scrollWidth,
        colors: colors.size,
        pixels: canvas.width,
        time: document.querySelector("time").textContent,
      };
    });
    console.log(name, info);
    assert.ok(info.width >= info.doc && info.colors > 200 && info.pixels > 100);
    await p.screenshot({
      path: "raw/" + name + ".png",
      fullPage: true,
      scale: "css",
    });
  };
  await p.goto(base);
  await p.waitForSelector("#watch");
  assert.ok(
    await p.evaluate(() =>
      [...document.querySelectorAll(".choices img")].every(
        (i) => i.naturalWidth > 0,
      ),
    ),
  );
  await tap("#watch");
  await p.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0.2,
  );
  await p.getByText("Закрыть", { exact: true }).tap();
  await tap("#forumStart");
  await ready();
  assert.equal(
    await p.locator("footer a.source").getAttribute("href"),
    "https://github.com/uladzemer/LIVE-Director",
  );
  await layout("touch");
  for (const width of [320, 360, 412, 768]) {
    await p.setViewportSize({ width, height: 820 });
    await layout("touch" + width);
  }
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1024, 768],
    [1180, 820],
  ]) {
    await p.setViewportSize({ width, height });
    await layout("touch" + width + "x" + height);
    assert.ok(
      await p.evaluate(
        () =>
          document.querySelector("#take").getBoundingClientRect().bottom <=
          innerHeight,
      ),
      "Take button below fold at " + width,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await tap("#take");
  await waitTime("00:02");
  assert.match(await p.locator("#tip").innerText(), /засчитан/);
  await tap("#cams button:nth-child(3)");
  await p.locator("#shot").selectOption("pair");
  await tap("#prepare");
  assert.ok(await p.locator("#take").isDisabled());
  await p.waitForSelector("#take:enabled");
  await tap("#pause");
  assert.match(await p.locator("dialog").innerText(), /Пауза/);
  await p.getByText("Продолжить", { exact: true }).tap();
  await tap("#level");
  await p.getByText("Футбол", { exact: true }).tap();
  await ready();
  await layout("touch-pitch");
  await tap("#take");
  await tap("#cams button:nth-child(3)");
  await waitTime("00:12");
  await tap("#take");
  await tap("#cams button:nth-child(2)");
  await p.locator("#shot").selectOption("hero");
  await tap("#prepare");
  await waitTime("00:18");
  await layout("touch-shot");
  await waitTime("00:19");
  await tap("#take");
  await waitTime("00:21");
  await layout("touch-hero");
  await tap("#cams button:nth-child(4)");
  await waitTime("00:24");
  await tap("#take");
  await waitTime("00:28");
  assert.match(
    await p.locator("h2").first().innerText(),
    /Вернитесь к форварду/,
  );
  await tap("#take");
  await waitTime("00:29");
  await layout("touch-celebration");
  await p.waitForSelector("dialog[open]", { timeout: 18000 });
  assert.match(await p.locator("dialog").innerText(), /5 из 5/);
  await p.getByText("Повтор эфира", { exact: true }).tap();
  await p.locator("dialog input").fill("18.75");
  await p.waitForFunction(() =>
    document.querySelector(".reviewInfo").innerText.startsWith("00:18:22"),
  );
  await p.locator("#nextFrame").tap();
  await p.waitForFunction(() =>
    document.querySelector(".reviewInfo").innerText.startsWith("00:18:23"),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Touch controls, real time football 5/5 and replay passed on " +
      (offline ? "the offline HTML." : "the bundled app."),
  );
} finally {
  await browser.close();
  await server?.close();
}
