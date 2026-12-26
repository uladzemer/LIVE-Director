import { CanvasTexture, SRGBColorSpace } from "three";

// Both licensed football bodies share a kit UV layout. Preserve skin,
// seams, shoe leather and cloth folds while giving each squad its colours.
const players = [
  ["m301", 9],
  ["m300", 8],
  ["m014", 12],
  ["m008", 16],
  ["m019", 11],
  ["m015", 1],
  ["m004", 6],
  ["m301", 4],
  ["m013", 3],
  ["m300", 21],
  ["m020", 5],
  ["m008", 1],
];
const uniforms = [
  [32, 93, 213],
  [215, 43, 56],
  [19, 150, 113],
  [248, 151, 35],
];
export function roster(i) {
  const [head, number] = players[i];
  const team = i < 6 ? 0 : 1;
  const keeper = i % 6 === 5;
  return { id: head === "m300" ? "m300" : "m301", head, number, team, keeper };
}
export function shirt(map, { number, team, keeper }) {
  const color = uniforms[team + 2 * keeper];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.drawImage(map.image, 0, 0, 512, 512);
  const pixels = c.getImageData(0, 0, 512, 512);
  const d = pixels.data;
  for (let y = 0; y < 512; y++)
    for (let x = 0; x < 512; x++) {
      const k = (512 * y + x) * 4;
      const mid = Math.abs(x - 256);
      const shorts = y < 107 && mid > 110;
      // Wrap the shirt colour round the narrow strips on both UV seams.
      const cuff =
        mid > 115 &&
        mid < 140 &&
        y > 155 &&
        y < 319 &&
        d[k] > d[k + 1] * 1.8 + 16;
      const sock = !cuff && y >= 158 && y < 290 && mid > 122;
      const jersey =
        cuff ||
        (mid <= 110 && y < 470 && (y < 311 || mid < 88)) ||
        (mid > 109 && mid <= 122 && y >= 155 && y < 316);
      // The keeper's hands and wrists are a separate island below the boots.
      const glove = keeper && y > 403 && mid > 146;
      if (glove) {
        const g =
          y < 415
            ? [20, 31, 51]
            : y < 421 || y > 484
              ? [50, 76, 121]
              : [229, 241, 244];
        const shade = 0.62 + d[k + 1] / 365;
        for (let j = 0; j < 3; j++) d[k + j] = g[j] * shade;
        continue;
      }
      if (!jersey && !sock && !shorts) continue;
      const light = d[k + 1];
      const shoulder = light > 130 && mid > 48 && y < 146;
      const piping = d[k] - d[k + 1] > 65 && y < 271;
      const stripe = jersey && (cuff || shoulder || piping);
      const narrow = (sock && y > 182 && y < 187) || (shorts && y > 95);
      const patch = mid < 60 && ((y > 252 && y < 371) || (y > 61 && y < 218));
      const tone =
        stripe || narrow ? [245, 241, 234] : shorts ? [25, 33, 54] : color;
      let l = shorts
        ? 0.78 + Math.min(35, light) / 145
        : sock
          ? 0.72 + light / 810
          : patch
            ? 0.97
            : light > 134
              ? 0.76 + light / 1150
              : 0.69 + Math.min(60, light) / 131;
      if (jersey && !stripe) {
        if (y > 268 && y < 429 && mid < 82)
          l =
            (0.88 + 0.125 * Math.sin(0.021 * (y - 255))) *
            (0.967 + 0.033 * Math.cos(0.51 * x));
        if (y < 205 && y > 41 && mid < 64) l = 0.96 + 0.027 * Math.cos(0.3 * x);
      }
      if (cuff) l = 0.82 + d[k] / 1600;
      for (let j = 0; j < 3; j++) d[k + j] = tone[j] * l;
    }
  c.putImageData(pixels, 0, 0);
  // Give the striker extra resolution in the portrait lens.
  const scale = number === 9 ? 2 : 1;
  const print = document.createElement("canvas");
  print.width = print.height = 512 * scale;
  const ink = print.getContext("2d");
  ink.scale(scale, scale);
  ink.drawImage(canvas, 0, 0);
  ink.textAlign = "center";
  ink.fillStyle = "#fff";
  ink.font = "bold 36px Arial";
  ink.fillText(number, 255, 357);
  ink.save();
  ink.translate(256, 146);
  ink.rotate(Math.PI);
  ink.scale(0.7, 1);
  ink.font = "bold 95px Arial";
  ink.fillText(number, 0, 30);
  ink.font = "bold 13px Arial";
  ink.fillText(team ? "UNITED" : "CITY", 0, -50);
  ink.restore();
  ink.font = "bold 18px Arial";
  ink.fillText(number, 88, 91);
  ink.beginPath();
  ink.moveTo(270, 285);
  ink.lineTo(289, 285);
  ink.lineTo(289, 298);
  ink.lineTo(279.5, 305);
  ink.lineTo(270, 298);
  ink.closePath();
  ink.fill();
  ink.save();
  ink.clip();
  ink.fillStyle = team ? "#ac212e" : "#174399";
  ink.fillRect(271, 286, 17, 12);
  ink.fillStyle = "#fafcff";
  ink.font = "900 italic 10px Arial";
  ink.fillText("LD", 279, 295);
  ink.fillStyle = "#ffc331";
  ink.fillRect(273, 299, 13, 3);
  ink.restore();
  ink.fillStyle = "#fff";
  ink.translate(229, 293);
  ink.transform(1, 0, -0.35, 1, 0, 0);
  for (let j = 0; j < 3; j++) ink.fillRect(j * 4, -j, 2.7, 5 + j);
  const result = new CanvasTexture(print);
  result.colorSpace = SRGBColorSpace;
  result.anisotropy = 4;
  return result;
}
