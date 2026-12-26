import "@fontsource-variable/inter";
import "./style.css";
import {
  lang,
  tr,
  local,
  bindLabels,
  setLanguage,
  message,
} from "./language.js";
import { drawPlan, feedback } from "./plan.js";
import { compactGPU } from "./device.js";
import { resource } from "./resource.js";
import {
  createIcons,
  PanelsTopLeft,
  ChevronDown,
  GraduationCap,
  Pause,
  CircleHelp,
  Settings,
  Target,
  Headphones,
  Scan,
  Radio,
  RotateCcw,
  ArrowUpRight,
  ArrowRight,
  CirclePlay,
} from "lucide";
import { loadActors } from "./actors.js";
import { studio } from "./cameras.js";
import { football } from "./match.js";
import { buildPitch } from "./pitch.js";
football.build = buildPitch;
import { forum } from "./forum.js";
import { Mixer } from "./mixer.js";
createIcons({
  icons: {
    PanelsTopLeft,
    ChevronDown,
    GraduationCap,
    Pause,
    CircleHelp,
    Settings,
    Target,
    Headphones,
    Scan,
    Radio,
    RotateCcw,
    ArrowUpRight,
    ArrowRight,
    CirclePlay,
  },
});
const $ = (s) => document.querySelector(s),
  dialog = $("dialog");
const translateShell = [$("header"), $("main"), $("#launch")].map(bindLabels);
const cams = Array.from({ length: 4 }, (_, i) => {
  const b = document.createElement("button");
  b.innerHTML =
    "<canvas></canvas><code>CAM 0" + (i + 1) + "</code><span></span>";
  b.onclick = () => {
    m.select(i);
    refresh(true);
  };
  $("#cams").append(b);
  return b;
});
const views = [...document.querySelectorAll(".monitors canvas, #cams canvas")];
const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
const stages = new Map();
let loading = true;
async function useLevel(next) {
  loading = true;
  const overlay =
    $("#loading") || document.body.appendChild(document.createElement("div"));
  overlay.id = "loading";
  overlay.setAttribute("role", "status");
  overlay.textContent =
    local("Подготовка камер · ", "Setting up cameras · ") + tr(next.name);
  try {
    if (!stages.has(next)) {
      await loadActors(next.motion);
      const nextStage = studio(next);
      await nextStage.preload();
      stages.set(next, nextStage);
    }
    level = next;
    stage = stages.get(next);
    start();
    stage.draw(m, views);
    overlay.remove();
    last = performance.now();
    loading = false;
  } catch (error) {
    overlay.textContent = tr(
      "Не удалось подготовить сцену. Обновите страницу.",
    );
    console.error(error);
  }
}
let level = forum,
  m,
  stage,
  advanced = false,
  running = false,
  warning = "",
  until = 0,
  review = null,
  playing = false,
  replaySpeed = 1,
  previousReview = null,
  reviewCuts = [],
  lastWidth = 0,
  last = 0;
function start() {
  m = new Mixer(level);
  running = false;
  review = null;
  warning = "";
  playing = false;
  $("#level b").textContent = tr(level.name);
  $("#mode b").textContent = tr(advanced ? "Без подсказок" : "Обучение");
  $("#total").textContent = "/ " + clock(Math.ceil(m.duration));
  refresh(true);
}
function refresh(change = false) {
  if (m.finished) return;
  const { cue, current: op, t } = m,
    busy = op.progress(t) < 1;
  const got = m.done.has(m.index) && m.ops[m.pg].key === cue.key;
  $("#duration").textContent = running ? clock(t - m.timeline.at(t).t) : "";
  $("time").textContent = clock(t);
  $("#objective").textContent = tr(advanced ? "СОБЫТИЕ" : "ЗАДАНИЕ");
  $("#number").textContent = m.index + 1 + " / " + level.events.length;
  $("h2").textContent = tr(advanced ? cue.event : cue.task);
  const id = m.ops.find((o) => o.key === cue.key)?.id;
  const liveTarget = m.ops[m.pg].key === cue.key;
  const following =
    liveTarget && cue.prepareNext ? level.events[m.index + 1]?.key : null;
  const planAhead =
    following &&
    m.canFrame(m.pv, following) &&
    !m.ops.some((o) => o.key === following);
  const tip = got
    ? local("✓ Кадр засчитан. ", "✓ Shot counted. ") + tr(feedback(cue, level))
    : t > cue.moment && t - m.hold > cue.moment + 1e-8
      ? "Момент уже прошёл. Завершите эфир плавно."
      : liveTarget
        ? planAhead && !busy
          ? local(
              "До гола подготовьте план «" + level.shots[following][0] + "»",
              "Prepare the " +
                tr(level.shots[following][0]) +
                " shot before the goal",
            )
          : t < cue.moment
            ? cue.holdTip
            : "Удерживайте кадр две секунды"
        : busy
          ? "Оператор перестраивает кадр…"
          : op.key === cue.key
            ? "Кадр готов. Нажмите «В эфир»"
            : id != null
              ? local("Выберите CAM 0", "Select CAM 0") +
                (id + 1) +
                local(" и нажмите «В эфир»", " and tap Go live")
              : cue.key === "goal" && m.pv !== 2
                ? "Выберите CAM 03 за воротами"
                : cue.key === "crowd" && m.pv !== 3
                  ? "Выберите CAM 04 для реакции"
                  : local(
                      "Выберите «" +
                        level.shots[cue.key][0] +
                        "» и подготовьте кадр",
                      "Select " +
                        tr(level.shots[cue.key][0]) +
                        " and tap Prepare shot",
                    );
  $("#tip").textContent =
    t < until && warning ? message(warning) : advanced ? "" : tr(tip);
  $("#tip").style.color =
    t < until && warning ? "#ff8a90" : got && !advanced ? "var(--green)" : "";
  $("#left").textContent = Math.ceil(cue.end - t) + local(" с", " s");
  $("#meter").style.transform =
    "scaleX(" + (cue.end - t) / (cue.end - cue.start) + ")";
  $("#operator").textContent = local("ОПЕРАТОР 0", "OPERATOR 0") + (m.pv + 1);
  $("#ready").textContent = tr(busy ? "В работе…" : "● Готов");
  $("#ready").style.color = busy ? "var(--accent)" : "";
  $("#take").disabled = $("#prepare").disabled = busy;
  if (change) {
    $("#shot").innerHTML = Object.entries(level.shots)
      .filter(([k]) => m.canFrame(m.pv, k))
      .map(([k, v]) => '<option value="' + k + '">' + tr(v[0]) + "</option>")
      .join("");
    const proposed = planAhead ? following : cue.key;
    $("#shot").value =
      !advanced && m.canFrame(m.pv, proposed) ? proposed : op.key;
    $("#zoom").value = op.zoom;
  }
  cams.forEach((c, i) => {
    const o = m.ops[i];
    c.className = i === m.pg ? "red" : i === m.pv ? "green" : "";
    c.lastChild.textContent =
      o.progress(t) < 1 ? tr("Наведение…") : tr(level.shots[o.key][0]);
  });
  [m.pv, m.pg].forEach((i, j) => {
    const box = views[j].parentNode;
    box.querySelector("code").textContent = "CAM 0" + (i + 1);
    box.querySelector("em").textContent = !j && busy ? tr("Наведение…") : "";
  });
}
$("#prepare").onclick = () => {
  running = true;
  m.prepare($("#shot").value, +$("#speed").value, +$("#zoom").value);
  refresh();
};
$("#take").onclick = () => {
  running = true;
  warning = m.take();
  until = m.t + 3.5;
  refresh(true);
};
function popup(title, body, actions = {}, close = "Вернуться") {
  dialog.innerHTML = "<h2>" + title + "</h2>" + body;
  for (let [label, fn] of Object.entries({ ...actions, [close]: () => {} })) {
    let b = document.createElement("button");
    b.textContent = label;
    b.onclick = () => {
      dialog.close();
      fn();
    };
    dialog.append(b);
  }
  bindLabels(dialog);
  dialog.showModal();
}
$("#pause").onclick = () =>
  popup("Пауза", "Эфир остановлен.", {}, "Продолжить");
$("#reset").onclick = () =>
  popup("Начать заново?", "Текущая запись будет сброшена.", {
    "Начать заново": start,
  });
$("#help").onclick = () =>
  popup(
    "Как вести эфир",
    "<p>Слева зелёный PREVIEW — ваш следующий кадр. Справа красный PROGRAM — то, что видит зритель.</p><p>Выберите камеру 1–4. Если нужный план уже готов, нажмите «В эфир». Чтобы изменить кадр, выберите объект, нажмите «Подготовить кадр» и дождитесь готовности. Зал снимает CAM 04.</p><p>Часы запускаются с первой команды или склейки. Держите нужный план минимум две секунды. Следите за сменой события, избегайте скачков ракурса и лишних склеек.</p><p>В настройках доступны ручной зум и скорость наведения.</p>",
    { "Посмотреть инструкцию": guide },
  );
$("#settings").onclick = () =>
  popup(
    "Настройки",
    "<p>В режиме PRO видны позиции камер и направления съёмки. Зелёная линия показывает PREVIEW, красная — PROGRAM. Можно менять скорость наведения и масштаб.</p>",
    {
      [$("#pro").hidden ? "Показать настройки PRO" : "Скрыть настройки PRO"]:
        () => {
          $("#pro").hidden = !$("#pro").hidden;
          $("#speed").value = 1;
          $("#zoom").value = m.current.zoom;
        },
      [local("Язык · English", "Language · Russian")]: switchLanguage,
    },
  );
$("#mode").onclick = () =>
  popup("Режим игры", "Смена режима перезапустит эфир.", {
    Обучение: () => {
      advanced = false;
      start();
    },
    "Без подсказок": () => {
      advanced = true;
      start();
    },
  });
$("#level").onclick = () =>
  popup(
    "Выбор сценария",
    "<p>Новый сценарий начнётся с нуля.</p>",
    Object.fromEntries(
      [forum, football].map((l) => [l.name, () => useLevel(l)]),
    ),
  );
function results() {
  review = null;
  popup(
    local("Оценка эфира — ", "Broadcast score — ") +
      m.score +
      local(" из 5", " out of 5"),
    local("<p>Выполнено заданий ", "<p>Tasks completed ") +
      m.done.size +
      local(" из ", " of ") +
      level.events.length +
      local(" · Склеек ", " · Cuts ") +
      (m.timeline.cuts.length - 1) +
      "</p>" +
      (m.errors
        .map((e) => "<p>" + clock(e.t) + "　" + message(e.reason) + "</p>")
        .join("") || "<p>Ошибок нет</p>"),
    { "Повтор эфира": replay },
    "Новый эфир",
  );
  dialog.lastChild.onclick = () => {
    dialog.close();
    start();
  };
}
function replay() {
  review = 0;
  previousReview = null;
  playing = true;
  replaySpeed = 1;
  popup(
    "Повтор эфира",
    '<canvas></canvas><input type="range" min="0" max="' +
      m.duration +
      '" step="any" aria-label="Позиция повтора" value="0"><div class="reviewInfo"></div><section class="reviewControl"><button id="backFrame" aria-label="На кадр назад" title="На кадр назад (←)">−1 кадр</button><button id="play" aria-label="Воспроизведение или пауза">Пауза</button><button id="nextFrame" aria-label="На кадр вперёд" title="На кадр вперёд (→)">+1 кадр</button><select id="rate" aria-label="Скорость повтора"><option value="1">1×</option><option value=".5">0,5×</option><option value=".25">0,25×</option></select></section>',
    {},
    "К разбору",
  );
  $("#play").onclick = () => {
    if (review >= m.duration) {
      review = 0;
      playing = true;
    } else playing = !playing;
  };
  $("#backFrame").onclick = () => stepReview(-1);
  $("#nextFrame").onclick = () => stepReview(1);
  $("#rate").onchange = (e) => {
    replaySpeed = Number(e.target.value);
    e.target.blur();
  };
  const cuts = document.createElement("section");
  cuts.className = "cuts";
  reviewCuts = m.timeline.segments();
  for (const cut of reviewCuts) {
    const button = document.createElement("button");
    button.textContent =
      frameClock(cut.t) + " · " + tr(level.shots[cut.key][0]);
    button.onclick = () => {
      review = cut.t;
      playing = false;
    };
    cuts.append(button);
  }
  dialog.insertBefore(cuts, dialog.lastElementChild);
  dialog.lastChild.onclick = results;
  $("dialog input").oninput = (e) => {
    playing = false;
    review = +e.target.value;
  };
}
function frameClock(t) {
  const frame = Math.floor(t * 30 + 1e-6);
  return clock(frame / 30) + ":" + String(frame % 30).padStart(2, "0");
}
function stepReview(direction) {
  playing = false;
  review = Math.max(0, Math.min(m.duration, review + direction / 30));
}
dialog.oncancel = (e) => {
  if (m?.finished) {
    e.preventDefault();
    if (review != null) results();
  }
};
$("#shot").onchange = () => $("#shot").blur();
document.onkeydown = (e) => {
  if (review != null && dialog.open && e.target.tagName !== "SELECT") {
    if (["Space", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
      if (e.code === "Space") {
        if (!e.repeat) $("#play").click();
      } else stepReview(e.code === "ArrowLeft" ? -1 : 1);
    }
    return;
  }
  if (
    !m ||
    loading ||
    dialog.open ||
    e.repeat ||
    (["SELECT", "A"].includes(e.target.tagName) && e.key === "Enter")
  )
    return;
  if (["Space", "Enter"].includes(e.code)) e.preventDefault();
  if (e.code === "Space") $("#take").click();
  if (e.code === "Enter") $("#prepare").click();
  if (+e.key >= 1 && +e.key <= 4) cams[+e.key - 1].click();
  if (e.key === "Escape") $("#pause").click();
};
document.onvisibilitychange = () => {
  if (document.hidden && running && !dialog.open) $("#pause").click();
  if (document.hidden && review != null) playing = false;
};
function loop(now) {
  requestAnimationFrame(loop);
  if (loading || now - last < (compactGPU() ? 40 : 32)) return;
  let dt = Math.min(0.35, (now - last) / 1000);
  last = now;
  if (review != null) {
    if (playing) review = Math.min(m.duration, review + dt * replaySpeed);
    if (review >= m.duration) playing = false;
    $("#backFrame").disabled = review <= 0;
    $("#nextFrame").disabled = review >= m.duration;
    $("#play").textContent = tr(
      review >= m.duration ? "Ещё раз" : playing ? "Пауза" : "Продолжить",
    );
    const monitor = $("dialog canvas");
    if (previousReview === review && lastWidth === monitor.clientWidth) return;
    lastWidth = monitor.clientWidth;
    previousReview = review;
    const currentCut = m.timeline.at(review);
    const activeCut = dialog.querySelector(".cuts .active");
    const selected =
      dialog.querySelector(".cuts").children[reviewCuts.indexOf(currentCut)];
    if (selected !== activeCut) {
      activeCut?.classList.remove("active");
      selected.classList.add("active");
      if (
        selected.parentElement.scrollHeight >
        selected.parentElement.clientHeight
      )
        selected.scrollIntoView({ block: "nearest" });
    }
    $("dialog input").value = review;
    const c = currentCut;
    $("dialog div").textContent =
      frameClock(review) +
      "　CAM 0" +
      (c.id + 1) +
      " · " +
      tr(level.shots[c.key][0]);
    stage.draw(m, [monitor], review);
    return;
  }
  if (dialog.open) return;
  if (!running) m.leadIn += dt;
  if (running) {
    let old = m.index;
    m.tick(dt);
    if (m.finished) {
      running = false;
      $("time").textContent = clock(Math.ceil(m.duration));
      results();
      return;
    }
    refresh(old !== m.index);
  }
  stage.draw(m, views);
  if (!$("#pro").hidden) drawPlan($("#pro canvas"), m, stage.aims);
}
const launch = $("#launch");
$(".identity").prepend($(".brand").cloneNode(true));
const shell = [$("header"), $("main")];
shell.forEach((el) => (el.inert = true));
function launchGame(next) {
  launch.remove();
  shell.forEach((el) => (el.inert = false));
  useLevel(next).then(() => requestAnimationFrame(loop));
}
$("#forumStart").onclick = () => launchGame(forum);
$("#sportStart").onclick = () => launchGame(football);
function guide() {
  popup(
    "Как играть",
    '<video controls autoplay playsinline aria-label="Первый эфир"></video>',
    {},
    "Закрыть",
  );
  const player = dialog.querySelector("video");
  player.src = resource(local("guide.mp4", "guide-en.mp4"));
  // Help closes just before this dialog reopens. Its queued close event
  // must not stop the new video.
  function stopGuide() {
    if (dialog.open && player.isConnected) return;
    dialog.removeEventListener("close", stopGuide);
    player.pause();
    player.remove();
  }
  dialog.addEventListener("close", stopGuide);
}
$("#watch").onclick = guide;

function switchLanguage() {
  setLanguage(local("en", "ru"));
  translateShell.forEach((apply) => apply());
  if (!m) {
    updateLanguageButton();
    return;
  }
  const shot = $("#shot").value,
    zoom = $("#zoom").value;
  $("#level b").textContent = tr(level.name);
  $("#mode b").textContent = tr(advanced ? "Без подсказок" : "Обучение");
  refresh(true);
  $("#shot").value = shot;
  $("#zoom").value = zoom;
}
function updateLanguageButton() {
  const button = $("#language");
  button.textContent = local("EN", "RU");
  button.title = local("Переключить на английский", "Switch to Russian");
  button.setAttribute("aria-label", button.title);
  button.lang = lang;
}
$("#language").onclick = switchLanguage;
updateLanguageButton();
