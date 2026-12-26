// Bundle a portable edition that can be opened directly from disk.
// Only this build inlines the models, while HTTP deployments stream them.
import { build } from "vite";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import assert from "node:assert/strict";

const { output } = await build({
  configFile: false,
  base: "./",
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    assetsInlineLimit: () => true,
    modulePreload: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const html = output.find((o) => o.fileName === "index.html").source;
const code = output.filter((o) => o.type === "chunk");
const css = output.find((o) => o.fileName.endsWith(".css")).source;
assert.equal(code.length, 1, "Offline build must contain one JavaScript entry");
assert.equal(output.length, 3, "External dependencies left in offline build");
const mime = {
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".mp4": "video/mp4",
};
const packed = [];
for (const name of readdirSync("public").sort()) {
  const type = mime[extname(name)];
  const data = readFileSync("public/" + name);
  if (type) {
    const url = "data:" + type + ";base64," + data.toString("base64");
    packed.push(
      '<script type="application/octet-stream" id="asset-' +
        name +
        '">' +
        url +
        "</script>",
    );
  } else if (name.includes("LICENSE")) {
    const text = data
      .toString()
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;");
    packed.push("<pre hidden>" + name + "\n" + text + "</pre>");
  } else throw Error("Unexpected asset: " + name);
}
const result = html
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      code[0].code.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace("</body>", () => packed.join("\n") + "\n</body>");
assert.ok(
  !result.includes('src="./assets/') && !result.includes('href="./assets/'),
);
mkdirSync("offline", { recursive: true });
writeFileSync("offline/LIVE-DIRECTOR.html", result);
console.log("offline/LIVE-DIRECTOR.html", Buffer.byteLength(result), "bytes");
