import { revision as rev, manifest, sources } from "./assets.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, existsSync, readFileSync, statSync } from "node:fs";
mkdirSync("raw", { recursive: true });
const fetchFile = async (url, path) =>
  promisify(execFile)("curl", ["-fsSL", "--retry", "3", url, "-o", path]);
if (!existsSync(manifest))
  await fetchFile(
    "https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/" +
      rev +
      "?recursive=1",
    manifest,
  );
const tree = JSON.parse(readFileSync(manifest, "utf8"));
const files = sources(tree, process.argv.slice(2));
async function getAsset({ path, size }) {
  const out = "raw/" + path.split("/").pop();
  if (existsSync(out) && statSync(out).size === size) return;
  await fetchFile(
    "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/" +
      rev +
      "/" +
      path,
    out,
  );
  if (statSync(out).size !== size) throw Error("Incomplete download " + path);
}
await Promise.all(
  Array.from({ length: 5 }, async () => {
    while (files.length) await getAsset(files.shift());
  }),
);
console.log("Sources ready.");
