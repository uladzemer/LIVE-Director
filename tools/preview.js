// Render the same camera pipeline as the in-game replay, with a fixed timestep.
// Pass FFMPEG_PATH explicitly or put ffmpeg on PATH.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  mkdirSync,
  writeFileSync,
  renameSync,
  copyFileSync,
  unlinkSync,
} from "node:fs";
const scenes = [
  [
    false,
    [
      ["wide", 0, 0.4, 2.1, 1.045],
      ["alex", 1, 2.5, 3.42, 1.03],
      ["host", 1, 6.64, 3.5, 0.9],
      ["pair", 0, 11.47, 3.75, 1.09],
      ["anna", 2, 25.35, 3.3, 1.04],
      ["crowd", 3, 36.24, 2.62, 1],
    ],
  ],
  [
    true,
    [
      ["attack", 1, 14.25, 2.85, 1.14],
      ["goal", 2, 17.1, 2.25, 1],
      ["hero", 1, 19.35, 2.94, 1],
      ["crowd", 3, 23.7, 2.23, 1],
      ["hero", 1, 28.40667, 2, 1],
    ],
  ],
];
const fps = 30;
mkdirSync("preview", { recursive: true });
mkdirSync("raw", { recursive: true });
const output = "raw/capture-" + process.pid + ".mp4";
const portraits = {
  wide: 28,
  alex: 61,
  host: 46,
  pair: 55,
  anna: 23,
  crowd: 53,
};
const stills = new Map();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const ff = spawn(
  process.env.FFMPEG_PATH || "ffmpeg",
  [
    "-nostdin",
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-f",
    "image2pipe",
    "-framerate",
    String(fps),
    "-vcodec",
    "mjpeg",
    "-i",
    "pipe:0",
    "-an",
    "-c:v",
    "libx264",
    "-threads",
    "4",
    "-crf",
    "17",
    "-preset",
    "medium",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    output,
  ],
  { windowsHide: true, stdio: ["pipe", "ignore", "inherit"] },
);
const done = once(ff, "close");
try {
  const page = await browser.newPage({
    viewport: { width: 2560, height: 1440 },
  });
  page.on("pageerror", (e) => console.error(e.message));
  await page.route("**/clip.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: '<canvas style="width:1280px"></canvas>',
    }),
  );
  await page.goto("http://localhost:5173/clip.html");
  for (const [sport, cuts] of scenes) {
    await page.evaluate(async (motion) => {
      await (await import("/tools/frame-entry.js")).setup(motion);
      await stage.preload();
    }, sport);
    for (const [key, id, start, length, zoom] of cuts) {
      const n = Math.round(length * fps);
      for (let i = 0; i < n; i++) {
        const pixels = await page.evaluate(
          ({ key, id, t, zoom }) => {
            const canvas = document.querySelector("canvas");
            stage.draw(
              { timeline: { at: () => ({ key, id, zoom }) } },
              [canvas],
              t,
            );
            return canvas.toDataURL("image/jpeg", 0.976).split(",")[1];
          },
          { key, id, t: start + i / fps, zoom },
        );
        if (
          (!sport && i === portraits[key]) ||
          (sport && key === "goal" && i === 51) ||
          (sport && key === "crowd" && i === 55) ||
          (sport && key === "hero" && start > 27 && i === 30)
        ) {
          const name = sport
            ? { goal: "football", crowd: "fans", hero: "celebration" }[key]
            : key === "pair"
              ? "forum"
              : key;
          const png = await page.evaluate(
            () => document.querySelector("canvas").toDataURL().split(",")[1],
          );
          stills.set(name, Buffer.from(png, "base64"));
        }
        if (!ff.stdin.write(Buffer.from(pixels, "base64")))
          await once(ff.stdin, "drain");
      }
      console.log(key, n);
    }
  }
} finally {
  ff.stdin.end();
  await browser.close();
  const [code] = await done;
  if (code !== 0) throw Error("ffmpeg failed");
}
const movie = "preview/live-director.mp4";
try {
  renameSync(output, movie);
} catch (error) {
  // Windows can allow writes but deny replacing an open file by renaming it.
  if (error.code !== "EPERM" && error.code !== "EBUSY") throw error;
  copyFileSync(output, movie);
  unlinkSync(output);
}
for (const [name, data] of stills)
  writeFileSync("preview/" + name + ".png", data);
