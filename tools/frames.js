// Capture repeatable shots from the real replay renderer, without score or tally overlays.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("raw", { recursive: true });
const football = process.argv.includes("--football");
const defaults = football
  ? ["attack:1:4", "hero:1:21.7", "goal:2:18.5", "crowd:3:25"]
  : [
      "alex:1:2.2",
      "anna:2:27",
      "host:1:52",
      "wide:0:22",
      "pair:0:14",
      "crowd:3:38.7",
    ];
const shots = process.argv.slice(2).filter((x) => !x.startsWith("--"));
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 800 },
  });
  page.on("console", (m) => {
    if (["error", "warning"].includes(m.type()))
      console.log(m.text().slice(0, 350));
  });
  page.on("pageerror", (e) => console.error(e.message));
  await page.route("**/qa.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<canvas style="width:900px"></canvas>',
    }),
  );
  await page.goto("http://localhost:5173/qa.html");
  await page.evaluate(async (motion) => {
    await (await import("/tools/frame-entry.js")).setup(motion);
  }, football);
  for (let spec of shots.length ? shots : defaults) {
    const [key, id, t, zoom = "1", name = key] = spec.split(":");
    const data = await page.evaluate(
      ({ key, id, t, zoom }) => {
        const view = document.querySelector("canvas");
        const m = { timeline: { at: () => ({ id, key, zoom }) } };
        stage.draw(m, [view], t);
        return view.toDataURL("image/png").split(",")[1];
      },
      { key, id: +id, t: +t, zoom: +zoom },
    );
    writeFileSync("raw/" + name + ".png", Buffer.from(data, "base64"));
  }
} finally {
  await browser.close();
}
