// Bake mottling, mowing direction, painted lines and goalmouth wear in
// one map. Repeating the same seed keeps the pitch stable between sessions.
export function turf(ctx) {
  const w = 2048,
    h = 1280;
  let seed = 2741891;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let j = 0; j < 16; j++) {
    const cut = ctx.createLinearGradient(128 * j, 0, 128 * (j + 1), 0);
    const stripes =
      j % 2
        ? ["#3b7538", "#387235", "#336d34"]
        : ["#477f3d", "#48813c", "#427c38"];
    stripes.forEach((tone, i) => cut.addColorStop(i * 0.5, tone));
    ctx.fillStyle = cut;
    ctx.fillRect(128 * j, 0, 128, h);
  }
  // Combine several spatial scales without evaluating noise per pixel.
  const field = document.createElement("canvas");
  const paint = field.getContext("2d");
  ctx.globalCompositeOperation = "overlay";
  for (const [size, alpha] of [
    [48, 0.061],
    [13, 0.056],
    [5, 0.089],
    [2, 0.13],
  ]) {
    const nw = (field.width = Math.ceil(w / size)),
      nh = (field.height = Math.ceil(h / size));
    const noise = paint.createImageData(nw, nh);
    for (let n = 0; n < noise.data.length; n += 4) {
      const value = 255 * random();
      noise.data[n] = noise.data[n + 1] = noise.data[n + 2] = value;
      noise.data[n + 3] = 255;
    }
    paint.putImageData(noise, 0, 0);
    ctx.globalAlpha = alpha;
    ctx.drawImage(field, 0, 0, w, h);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  for (const x of [46, 2002]) {
    const patch = ctx.createRadialGradient(x, 640, 10, x, 640, 154);
    patch.addColorStop(0, "#a78c4d56");
    patch.addColorStop(1, "#85784100");
    ctx.fillStyle = patch;
    ctx.fillRect(x - 154, 486, 308, 308);
  }
  const spill = ctx.createRadialGradient(1024, 640, 500, 1024, 640, 1230);
  spill.addColorStop(0, "#e7ffdf04");
  spill.addColorStop(0.66, "#00182813");
  spill.addColorStop(1, "#0112294b");
  ctx.fillStyle = spill;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ctx.strokeStyle = "#d6e6c8";
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, w - 6, h - 6);
  ctx.beginPath();
  ctx.moveTo(1024, 3);
  ctx.lineTo(1024, 1277);
  ctx.stroke();
  function dot(x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  dot(1024, 640);
  ctx.beginPath();
  ctx.arc(1024, 640, 214, 0, Math.PI * 2);
  ctx.stroke();
  for (const x of [3, w - 3]) {
    ctx.save();
    ctx.translate(x, 640);
    ctx.scale(x === 3 ? 1 : -1, 1);
    ctx.strokeRect(0, -376, 334, 752);
    ctx.strokeRect(0, -198, 131, 396);
    dot(244, 0);
    const a = Math.acos(90 / 166);
    ctx.beginPath();
    ctx.arc(244, 0, 166, -a, a);
    ctx.stroke();
    for (let s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(
        0,
        s * 637,
        40,
        s === 1 ? -Math.PI / 2 : 0,
        s === 1 ? 0 : Math.PI / 2,
      );
      ctx.stroke();
    }
    ctx.restore();
  }
  // Short blades break up the edges of the white paint in close views.
  const data = ctx.getImageData(0, 0, w, h);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const scale = 0.91 + 0.18 * random();
    d[i] *= scale;
    d[i + 1] *= scale;
    d[i + 2] *= scale;
  }
  ctx.putImageData(data, 0, 0);
}
