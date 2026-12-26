import { studio, renderer } from "../src/cameras.js";
import { loadActors } from "../src/actors.js";
import { forum } from "../src/forum.js";
import { football } from "../src/match.js";
import { buildPitch } from "../src/pitch.js";
football.build = buildPitch;
export async function setup(motion) {
  const level = motion ? football : forum;
  await loadActors(motion);
  window.stage = studio(level);
  window.level = level;
  window.renderer = renderer;
}
