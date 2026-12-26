# LIVE DIRECTOR

**English** · [Русский](README.ru.md)

[Play in your browser](https://uladzemer.github.io/LIVE-Director/) · [Watch the 41-second tutorial](https://uladzemer.github.io/LIVE-Director/guide-en.mp4) · [Download the offline game](https://github.com/uladzemer/LIVE-Director/releases/latest/download/LIVE-DIRECTOR.zip)

Four cameras cover one live 3D scene. You decide what the audience sees. Line up your next shot in the green PREVIEW monitor, check the framing, then cut to the red PROGRAM feed.

[![Forum control room with Anna in preview, Alex on air and four live camera feeds](docs/forum-en.jpg)](docs/forum-en.jpg)

**Forum · 96 seconds** — follow the speaker, cut to a two-shot when the conversation opens up and show the audience when they applaud.

[![Football control room with the goal camera in preview and the attack on air](docs/football-en.jpg)](docs/football-en.jpg)

**Football · 33 seconds** — cover the strike, the goalscorer, the crowd and the high-five. The action determines when to cut.

[Compare six camera shots](https://uladzemer.github.io/LIVE-Director/preview/comparison.html?lang=en) · [Watch 31 seconds of gameplay](https://uladzemer.github.io/LIVE-Director/preview/live-director.mp4)

## Language

The game starts in Russian if Russian is the primary browser language. All other locales default to English. Use EN or RU on the start screen or change the language in Settings during a broadcast. The browser remembers your choice when local storage is available. A link with `?lang=en` or `?lang=ru` overrides the default.

## Run locally

Use a browser with WebGL 2. For offline play, extract the ZIP and open `LIVE-DIRECTOR.html`. Both levels, models, textures, fonts, tutorials and licenses are embedded.

To run from source, install Node.js 22.12+ or 24, then run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, usually [localhost:5173](http://localhost:5173/). Use `npm run build` for a static site in `dist`, `npm run preview` to serve it, or `npm run build:offline` for a self-contained HTML file. The GitHub Pages workflow also copies the comparison gallery from `preview`.

## Direct your first broadcast

1. Choose **Forum** for guided practice. CAM 02 already has Alex in preview. Tap **Go live** or press Space. The clock starts on your first command or cut.
2. Hold each requested shot for at least two seconds. Tap a thumbnail or press 1–4 to select a free camera. Green means preview and red means on air.
3. Choose a shot, tap **Prepare shot** or press Enter, then wait for **Ready**. Check the preview before going live. If the framing is already right, cut directly.
4. CAM 04 covers reactions. In Football, keep CAM 03 on air until the ball crosses the goal line. Prepare a close-up of the striker on a free camera while you wait.
5. Press Esc to pause. The PROGRAM timer shows the current shot duration. Enable PRO in Settings to adjust zoom and reframing speed. The overhead map shows preview in green, program in red and standby cameras with dashed lines. Switch to Unassisted mode to work from event descriptions alone.
6. After the show, review mistakes, jump to a cut or scrub the replay. Space pauses or resumes playback. The arrow keys step by 1/30 of a second. Choose normal, half or quarter speed. Starting a new broadcast clears the previous recording.

The **How to play** video has English and Russian narration by ElevenLabs. Opening it from Help pauses the broadcast.

## Scenarios and scoring

Forum has eight tasks. The host reads cue cards, speakers shift in their seats and track one another with their eyes, and audience members react individually. Football is a staged six-a-side attack with five tasks. The simulation detects the run, goal-line crossing and teammate approach. The front rows include 24 individually rigged fans.

Score starts at one plus four times the fraction of tasks completed. Each additional editing error costs 0.45 points. The result rounds down with a minimum of one. Missed tasks only affect the completion fraction. The rules check timing, shot size, subject, camera angle, screen direction and cutaways. They do not detect occluded faces from pixels.

Character animation is procedural. The speakers articulate silently. Clothing can intersect in extreme poses. There is no cloth simulation or motion capture. A concert scenario is planned for a later stage.

## Architecture

| Modules in `src`                                                                                            | Responsibilities                                                       |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `resource.js`, `cast.js`, `actors.js`                                                                       | Load the cast and local or embedded GLB assets.                        |
| `rig.js`, `seated.js`, `conversation.js`, `eyeline.js`, `gestures.js`, `expression.js`                      | Solve limb positions and animate posture, speech, gaze and gestures.   |
| `detail.js`, `chair.js`, `contact.js`, `notes.js`, `lapel.js`, `table.js`                                   | Refine foreground geometry and build studio props and contact shadows. |
| `stage.js`, `pitch.js`, `forum.js`, `match.js`                                                              | Build both scenes and define positions, shot types and events.         |
| `athletes.js`, `keeper.js`, `reactions.js`, `celebration.js`, `kits.js`, `scarf.js`, `stands.js`, `turf.js` | Animate players and build uniforms, crowds and playing surface.        |
| `cameras.js`, `optics.js`, `plan.js`                                                                        | Control framing, focus and the PRO map.                                |
| `mixer.js`                                                                                                  | Manage operators, switching, scoring and the cut timeline.             |
| `main.js`, `language.js`, `en.json`                                                                         | Handle controls, localization, time, results and replay.               |

A single WebGL renderer shares scene updates and shadows across views. The monitor and thumbnail reuse the same frame. Standby feeds refresh in rotation. Touch devices use lighter distant crowds. Replay reconstructs each pose from the clock, lead-in and recorded cuts.

## Tests and media

- `npm test` checks editing rules, events, replay, joint motion, contact with surfaces, applause and the goalkeeper dive.
- With Chrome and the dev server on port 5173, run `npm run test:browser` for both levels and a pixel comparison between live and replay frames. Use `node tools/languages.js` to verify language selection and switching. Pass `--capture` to update the README screenshots.
- `npm run test:production` builds and tests touch controls, scoring and replay. `npm run test:offline` runs the same checks with browser networking disabled.
- `node tools/frames.js` and `node tools/frames.js --football` capture sample shots. `npm run preview:video` uses FFmpeg with libx264 on PATH or via `FFMPEG_PATH` to render the silent demo and nine stills. The gallery pairs six forum shots with earlier captures. The demo uses selected cuts while the in-game replay follows your decisions.

## Models and licenses

All human models and source material maps come from [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars), © Microsoft 2020, under the [MIT license](public/Rocketbox-LICENSE.md).

| Cast             | Models                                                                                                                                                                                                   |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alex, Anna, host | Business_Male_03, Business_Female_02, Business_Male_04                                                                                                                                                   |
| Audience         | Female_Adult_02, Female_Adult_14, Female_Adult_15, Male_Adult_03, Male_Adult_05, Male_Adult_07, Male_Adult_08, Male_Adult_16, Business_Female_01, Business_Female_04, Business_Male_02, Business_Male_05 |
| Additional fans  | Female_Adult_08, Female_Adult_13, Male_Adult_12, Male_Adult_17                                                                                                                                           |
| Players          | Sports_Male_02 and Sports_Male_03 with alternate heads from the same collection                                                                                                                          |

FBX rigs were converted to GLB and textures to WebP. Featured models retain 16 facial shapes. Team graphics and scenery are generated locally. The lightweight distant crowd is stored in `stands.glb`.

All required assets ship in `public` or `src`. To regenerate character assets, install curl and run `npm run assets`. This fetches a pinned Rocketbox revision into `raw` and rebuilds the models and stands. Other bundled licenses cover [Three.js](public/Three-LICENSE.txt), [Lucide](public/Lucide-LICENSE.txt) and [Inter](public/Inter-LICENSE.txt).
