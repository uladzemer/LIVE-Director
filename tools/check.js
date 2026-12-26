import { mkdirSync } from "node:fs";
mkdirSync("raw", { recursive: true });
import { chromium } from "playwright";
let b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
let p = await b.newPage({
  locale: "ru-RU",
  viewport: { width: 1366, height: 900 },
});
p.on("pageerror", (e) => console.log(e.message));
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 200));
});
await p.goto("http://localhost:5173");
await p.click("#forumStart");
await p
  .waitForSelector("#loading", { state: "detached", timeout: 12000 })
  .catch(() => {});
if (process.argv[2]) {
  await p.click("#level");
  await p.getByText("Футбол", { exact: true }).click();
  await p.waitForSelector("#loading", { state: "detached" });
  await p.waitForTimeout(250);
}
await p.screenshot({ path: "raw/ui.png", fullPage: true });
await b.close();
