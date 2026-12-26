import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const capture = process.argv.includes("--capture");
if (capture) mkdirSync("docs", { recursive: true });
const base = process.env.TEST_SITE || "http://localhost:5173/";
const errors = [];
try {
  for (const locale of ["en-US", "ru-RU", "de-DE"]) {
    const lang = locale === "ru-RU" ? "ru" : "en";
    const en = lang === "en";
    const p = await browser.newPage({
      locale,
      viewport: { width: 1360, height: 870 },
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const check = async (expected = lang) => {
      assert.equal(await p.getAttribute("html", "lang"), expected);
      const copy = await p.evaluate(() =>
        [
          document.title,
          document.body.innerText,
          ...Array.from(
            document.querySelectorAll("[title],[aria-label],img"),
            (el) => [el.title, el.getAttribute("aria-label"), el.alt].join(" "),
          ),
        ].join("\n"),
      );
      if (expected === "en") assert.doesNotMatch(copy, /[а-яё]/i);
      else assert.match(copy, /[а-яё]/i);
    };
    await p.goto(base);
    await p.waitForSelector("#forumStart");
    await check();
    if (locale === "de-DE") {
      await p.click("#language");
      await check("ru");
      await p.reload();
      await p.waitForSelector("#watch");
      await check("ru");
      await p.goto(base + "?lang=en");
      await p.waitForSelector("#watch");
      await check("en");
      await p.close();
      continue;
    }
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1360, 870],
    ]) {
      await p.setViewportSize({ width, height });
      assert.ok(
        await p.evaluate(
          () => document.querySelector("#launch").scrollWidth <= innerWidth,
        ),
      );
    }
    await p.click("#watch");
    await p.waitForFunction(
      () => document.querySelector("video")?.currentTime > 0.1,
    );
    assert.ok(
      (await p.getAttribute("video", "src")).endsWith(
        en ? "guide-en.mp4" : "guide.mp4",
      ),
    );
    await check();
    await p.keyboard.press("Escape");
    await p.click("#forumStart");
    const ready = () =>
      p.waitForSelector("#loading", { state: "detached", timeout: 65000 });
    await ready();
    await check();
    const snap = async (name) => {
      if (capture)
        await p.screenshot({
          path: "docs/" + name + "-" + lang + ".jpg",
          quality: 94,
        });
    };
    await p.click("#take");
    await p.waitForFunction(() =>
      /counted|засчитан/.test(document.querySelector("#tip").textContent),
    );
    await p.click("#cams button:nth-child(3)");
    await snap("forum");
    await p.click("#settings");
    await check();
    await p.locator("dialog button").nth(1).click();
    await check(en ? "ru" : "en");
    await p.click("#settings");
    await p.locator("dialog button").nth(1).click();
    assert.match(await p.innerText(".screen.red code"), /02/);
    await p.click("#help");
    await check();
    await p.keyboard.press("Escape");
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1024, 768],
      [1360, 870],
    ]) {
      await p.setViewportSize({ width, height });
      const overflow = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            "header,header button,.desk button,.line,footer",
          ),
        ]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => el.id || el.className),
      );
      assert.deepEqual(overflow, [], lang + " " + width);
    }
    await p.click("#level");
    await p.locator("dialog button").nth(1).click();
    await ready();
    await p.click("#take");
    await p.waitForFunction(() =>
      /counted|засчитан/.test(document.querySelector("#tip").textContent),
    );
    await p.click("#cams button:nth-child(3)");
    await check();
    await snap("football");
    if (en) {
      await p.click("#take");
      await check();
      await p.waitForSelector("dialog[open]", { timeout: 62000 });
      await check();
      assert.match(await p.innerText("dialog"), /Missed shot/);
      await p.getByText("Replay", { exact: true }).click();
      await p.waitForFunction(() =>
        document.querySelector(".reviewInfo")?.textContent.includes("CAM"),
      );
      await check();
    }
    await p.goto(base + "preview/comparison.html");
    for (const b of await p.locator("nav button").all()) {
      await b.click();
      await check();
    }
    await p.close();
    console.log(locale, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
