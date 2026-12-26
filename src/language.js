import english from "./en.json";

const key = "live-director-language";
const valid = (lang) => lang === "en" || lang === "ru";
function initialLanguage() {
  const link = new URLSearchParams(location.search).get("lang");
  if (valid(link)) return link;
  try {
    const saved = localStorage.getItem(key);
    if (valid(saved)) return saved;
  } catch {}
  return /^ru(-|$)/i.test(navigator.language) ? "ru" : "en";
}
export let lang = initialLanguage();
export const tr = (text) => (lang === "en" ? (english[text] ?? text) : text);
export const local = (ru, en) => (lang === "ru" ? ru : en);

export function message(text) {
  if (!text || lang === "ru") return text;
  const late = text.match(/^Поздняя склейка\. (.+) в начале события\.$/);
  if (late) return "Late cut. " + tr(late[1]) + " as the event begins.";
  const miss = text.match(
    /^Пропущен кадр\. (.+) и удержите план две секунды\.$/,
  );
  if (miss) return "Missed shot. " + tr(miss[1]) + " and hold for two seconds.";
  return tr(text);
}

// Bind only authored labels. Leave user data, shortcut keys, SVG and assets intact.
export function bindLabels(root) {
  const labels = [];
  function add(node, property) {
    const source = node[property];
    const label = source.trim().replace(/\s+/g, " ");
    if (!Object.hasOwn(english, label)) return;
    labels.push(() => {
      node[property] = source.replace(source.trim(), tr(label));
    });
  }
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode;
    if (!node.parentElement.closest("script,style,svg")) add(node, "nodeValue");
  }
  for (const el of root.querySelectorAll("[title],[aria-label]"))
    for (const attribute of ["title", "aria-label"])
      if (el.hasAttribute(attribute))
        add(el.getAttributeNode(attribute), "value");
  const update = () => labels.forEach((fn) => fn());
  update();
  return update;
}
export function setLanguage(next) {
  lang = next;
  document.documentElement.lang = lang;
  document.title = tr("LIVE DIRECTOR — Симулятор эфира");
  try {
    localStorage.setItem(key, lang);
    if (
      location.protocol !== "file:" &&
      new URLSearchParams(location.search).has("lang")
    ) {
      const url = new URL(location.href);
      url.searchParams.set("lang", lang);
      history.replaceState(null, "", url);
    }
  } catch {}
}
document.documentElement.lang = lang;
document.title = tr("LIVE DIRECTOR — Симулятор эфира");
