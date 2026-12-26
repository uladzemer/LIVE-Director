import { featured, guests, facial, fans } from "../src/cast.js";
export const revision = "0943055db6ec570bcef9f2c8b41c9e5467c808f9";
export const manifest = "raw/rocketbox-" + revision + ".json";

export function sources(tree, selection = []) {
  if (tree.sha !== revision || tree.truncated)
    throw Error("Unexpected or incomplete Rocketbox manifest");
  const roots = Object.fromEntries(
    tree.tree
      .filter((x) =>
        /^Assets\/Avatars\/(Professions|Adults)\/.+\/Textures\/.*body_color.tga$/.test(
          x.path,
        ),
      )
      .map((x) => [
        x.path.split("/").at(-1).slice(0, 4),
        x.path.split("/Textures")[0],
      ]),
  );
  const files = [];
  for (const id of selection.length
    ? selection
    : [...featured, ...guests, ...fans]) {
    const path = roots[id];
    if (!path) throw Error("Unknown model " + id);
    const model =
      path.split("/").at(-1) + (facial.has(id) ? "_facial" : "") + ".fbx";
    const include = (item) => {
      if (!item.path.startsWith(path + "/")) return false;
      const name = item.path.split("/").at(-1);
      return (
        name === model ||
        name.endsWith("_color.tga") ||
        (featured.includes(id) && /_(head|body)_normal.tga$/.test(name))
      );
    };
    const items = tree.tree.filter(include);
    if (!items.some((x) => x.path.endsWith("/" + model)))
      throw Error("Missing " + model);
    files.push(...items);
  }
  return files;
}
