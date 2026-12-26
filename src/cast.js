// Asset IDs correspond to the model and texture prefixes in Rocketbox.
export const panelists = { alex: "m020", anna: "f015", host: "m015" };
export const athletes = ["m300", "m301"];
export const guests = [
  "m014",
  "f018",
  "m004",
  "f014",
  "m013",
  "f002",
  "m008",
  "m019",
  "m016",
  "m009",
  "f017",
  "f020",
];
export const featured = [...Object.values(panelists), ...athletes];
export const fans = ["f008", "f019", "m022", "m007"];
export const facial = new Set([
  ...featured,
  ...fans,
  "m014",
  "m013",
  "f014",
  "m019",
  "f018",
]);
