import { mkdirSync } from "node:fs";
mkdirSync("raw", { recursive: true });
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    locale: "ru-RU",
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 250));
  });
  await page.route("**/src/main.js*", async (route) => {
    const res = await route.fetch();
    await route.fulfill({
      response: res,
      body: (await res.text()).replace(
        "m.tick(dt)",
        "m.tick(window.step||0);window.step=0",
      ),
    });
  });
  await page.goto("http://localhost:5173");
  await page.click("#sportStart");
  await page.waitForSelector("#loading", { state: "detached" });
  assert.equal(await page.locator("#level b").innerText(), "Футбол");
  await page.reload();
  await page.click("#forumStart");
  await page.waitForSelector("#loading", { state: "detached" });
  await page.click("#help");
  await page.getByText("Посмотреть инструкцию").click();
  await page.waitForFunction(
    () => document.querySelector("video")?.currentTime > 0.2,
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector("video", { state: "detached" });
  const tick = async (n) => {
    await page.evaluate((t) => (window.step = t), n);
    await page.waitForFunction(() => window.step === 0);
  };
  const key = (k) => page.keyboard.press(k);
  await key("Space");
  assert.match(await page.locator(".screen.red code").innerText(), /02/);
  await tick(2);
  assert.equal(await page.textContent("#duration"), "00:02");
  assert.match(await page.textContent("#tip"), /говорящий/);
  for (const c of [1, 3, 4, 2, 1, 2, 1]) {
    await tick(10);
    await key(String(c));
    await key("Enter");
    await page.waitForSelector("#take:disabled");
    await tick(2);
    await key("Space");
    assert.equal(await page.textContent("#duration"), "00:00");
    console.log(
      await page.locator("h2").first().innerText(),
      await page.locator(".screen.red code").innerText(),
    );
  }
  await tick(10);
  assert.match(await page.locator("dialog").innerText(), /5 из 5/);
  await page.getByText("Повтор эфира", { exact: true }).click();
  await page.locator("dialog input").fill("30");
  await page.waitForFunction(() =>
    document.querySelector("dialog div").textContent.includes("Анна"),
  );
  await page.click("#nextFrame");
  await page.waitForFunction(() =>
    document.querySelector(".reviewInfo").innerText.startsWith("00:30:01"),
  );
  await key("ArrowLeft");
  await page.waitForFunction(() =>
    document.querySelector(".reviewInfo").innerText.startsWith("00:30:00"),
  );
  await page.selectOption("#rate", ".25");
  await page.click("#play");
  await page.waitForFunction(
    () => Number(document.querySelector("dialog input").value) > 30.08,
  );
  await key("Space");
  await page.waitForFunction(
    () => document.querySelector("#play").innerText === "Продолжить",
  );
  assert.equal(await page.locator(".cuts button").count(), 8);
  await page.locator(".cuts button").first().click();
  await page.waitForFunction(() =>
    document.querySelector(".reviewInfo").innerText.includes("Алексей"),
  );
  await page.screenshot({ path: "raw/rewind.png" });
  await page.getByText("К разбору").click();
  await page.getByText("Новый эфир").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(700);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: "raw/mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.click("#level");
  await page.getByText("Футбол", { exact: true }).click();
  await page.waitForSelector("#loading", { state: "detached" });
  await page.click("#take");
  await tick(12);
  await page.click("#cams button:nth-child(3)");
  await page.click("#take");
  assert.equal(await page.inputValue("#shot"), "hero");
  await tick(6.5);
  await page.screenshot({ path: "raw/goal.png" });
  await tick(0.4);
  await page.click("#prepare");
  await tick(2);
  await page.click("#take");
  await tick(2.6);
  await page.screenshot({ path: "raw/hero.png" });
  await page.click("#cams button:nth-child(4)");
  await page.click("#take");
  await tick(4.1);
  assert.match(
    await page.locator("h2").first().innerText(),
    /Вернитесь к форварду/,
  );
  await page.click("#take");
  await tick(1.8);
  await page.screenshot({ path: "raw/high-five.png" });
  await tick(4);
  assert.match(await page.locator("dialog").innerText(), /5 из 5/);
  console.log("Футбол пройден");
  await page.getByText("Повтор эфира", { exact: true }).click();
  await page.locator("dialog input").fill("18.76");
  await page.waitForFunction(() =>
    document.querySelector(".reviewInfo").innerText.includes("CAM 03"),
  );
  await page.screenshot({ path: "raw/replay-sport.png" });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.waitForFunction(
    () => document.querySelector("dialog canvas").width < 380,
  );
  await page.screenshot({ path: "raw/replay-mobile.png" });
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector("dialog").scrollWidth <=
        document.querySelector("dialog").clientWidth,
    ),
  );
  await page.getByText("К разбору").click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByText("Новый эфир").click();
  await page.click("#mode");
  await page.getByText("Без подсказок", { exact: true }).click();
  assert.equal(await page.locator("#tip").innerText(), "");
  await page.click("#settings");
  await page.getByText("Показать настройки PRO").click();
  await page.waitForFunction(() => {
    const plan = document.querySelector("#pro canvas");
    const pixels = plan
      .getContext("2d")
      .getImageData(0, 0, plan.width, plan.height).data;
    let program = 0,
      preview = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 255 && pixels[i + 1] === 82) program++;
      if (pixels[i] === 70 && pixels[i + 1] === 226) preview++;
    }
    return program > 50 && preview > 50;
  });
  await page.selectOption("#zoom", "1.15");
  await page.click("#prepare");
  await page.waitForSelector("#take:disabled");
  await page.click("#pause");
  assert.equal(await page.locator("dialog h2").innerText(), "Пауза");
  await page.getByText("Продолжить", { exact: true }).click();
  await page.click("#level");
  await page.getByText("Форум", { exact: true }).click();
  await page.waitForSelector("#loading", { state: "detached" });
  await page.waitForFunction(
    () => document.querySelector("#level b").innerText === "Форум",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
