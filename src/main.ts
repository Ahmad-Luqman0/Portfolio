import "@fontsource-variable/schibsted-grotesk";
import "./style.css";
import type { ShapeName } from "./shapes";

const root = document.documentElement;
const caption = document.querySelector<HTMLElement>(".caption")!;
const sections = [...document.querySelectorAll<HTMLElement>("[data-shape]")];

function palette() {
  const css = getComputedStyle(root);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { neutral: v("--dot"), accent: v("--accent"), signal: v("--signal") };
}

function webgl() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}


let scene: import("./scene").Scene | undefined;
const narrow = matchMedia("(max-width: 860px)");
const place = () => {
  scene?.setOffset(narrow.matches ? 0 : 0.2, narrow.matches ? 0.2 : 0);
  scene?.setScale(narrow.matches ? 0.62 : 1);
};

function show(section: HTMLElement) {
  scene?.morphTo(section.dataset.shape as ShapeName);
  caption.classList.remove("on");
  setTimeout(() => {
    caption.textContent = section.dataset.caption ?? "";
    caption.classList.add("on");
  }, 180);
}

const watcher = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.isIntersecting && show(e.target as HTMLElement)),
  { rootMargin: "-45% 0px -45% 0px" },
);

if (webgl()) {
  import("./scene").then(({ Scene }) => {
    const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
    scene = new Scene(canvas, narrow.matches ? 5000 : 12000, palette(), true);
    place();
    narrow.addEventListener("change", place);
    canvas.classList.add("ready");
    sections.forEach((s) => watcher.observe(s));
  });
} else {
  root.classList.add("no-3d");
}
