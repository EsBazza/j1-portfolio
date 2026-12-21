import { PET_ART, type PetArt } from "@/lib/pet-art";
import { BONE_COLOR, HEART_COLOR, type Pet, type PetId } from "@/lib/pets";

// Shared by the awake pet, its card and its game: saved stats, the sprite
// painter and small particle effects. Loaded only when the pet wakes.

const RES = 6; // canvas pixels per sprite pixel

// ------------------------------------------------------------------- stats

export type Stats = { petted: number; caught: number; treats: number };
const STATS_KEY = "pet-stats";

export function readStats(id: PetId): Stats {
  try {
    const all = JSON.parse(localStorage.getItem(STATS_KEY) ?? "{}") as Record<
      string,
      Partial<Stats>
    >;
    const s = all[id] ?? {};
    return {
      petted: s.petted ?? 0,
      caught: s.caught ?? 0,
      treats: s.treats ?? 0,
    };
  } catch {
    return { petted: 0, caught: 0, treats: 0 };
  }
}

export function bump(id: PetId, key: keyof Stats) {
  try {
    const all = JSON.parse(localStorage.getItem(STATS_KEY) ?? "{}") as Record<
      string,
      Stats
    >;
    const s = readStats(id);
    s[key] += 1;
    all[id] = s;
    localStorage.setItem(STATS_KEY, JSON.stringify(all));
  } catch {
    // Stats are a nicety; ignore storage errors.
  }
}

// --------------------------------------------------------------- drawing

export function sizeCanvas(
  canvas: HTMLCanvasElement,
  art: PetArt,
  scale: number,
) {
  canvas.width = art.w * RES;
  canvas.height = art.h * RES;
  canvas.style.width = `${art.w * scale}px`;
  canvas.style.height = `${art.h * scale}px`;
}

export function makeCanvas(art: PetArt, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.style.display = "block";
  canvas.style.imageRendering = "pixelated";
  sizeCanvas(canvas, art, scale);
  return canvas;
}

export function painter(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  let last = "";
  return (pet: Pet, frame: string) => {
    const key = `${pet.id}:${frame}`;
    if (!ctx || key === last) return;
    last = key;
    const art = PET_ART[pet.id];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    art.frame(frame).forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const color = art.colors[row[x] ?? "."];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x * RES, y * RES, RES, RES);
      }
    });
  };
}

const HEART_SVG = `<svg viewBox="0 0 7 6" shape-rendering="crispEdges" width="100%" height="100%"><path fill="${HEART_COLOR}" d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z"/></svg>`;
export const BONE_SVG = `<svg viewBox="0 0 9 4" shape-rendering="crispEdges" width="100%" height="100%"><g fill="${BONE_COLOR}"><rect x="0" y="0" width="2" height="4"/><rect x="7" y="0" width="2" height="4"/><rect x="1" y="1" width="7" height="2"/></g></svg>`;

// ----------------------------------------------------------------- effects

/** Particles draw over the page, or inside the open dialog if there is one
 *  (a modal dialog covers everything outside it). */
function fxLayer() {
  const host = document.querySelector("dialog[open]") ?? document.body;
  let layer = host.querySelector<HTMLElement>(":scope > [data-pet-fx]");
  if (!layer) {
    layer = document.createElement("div");
    layer.dataset.petFx = "";
    layer.setAttribute("aria-hidden", "true");
    layer.className =
      "pointer-events-none fixed inset-0 z-[31] overflow-hidden print:hidden";
    host.append(layer);
  }
  return layer;
}

function particle(
  className: string,
  x: number,
  y: number,
  keyframes: Keyframe[],
  duration: number,
  html = "",
) {
  const layer = fxLayer();
  if (layer.childElementCount > 60) return;
  const el = document.createElement("span");
  el.className = `absolute top-0 left-0 ${className}`;
  el.innerHTML = html;
  el.style.transform = `translate(${x}px, ${y}px)`;
  layer.append(el);
  const anim = el.animate(keyframes, {
    duration,
    easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    fill: "forwards",
  });
  anim.onfinish = () => el.remove();
}

export function dust(x: number, y: number, count = 4, spread = 1) {
  for (let i = 0; i < count; i++) {
    const dx = (Math.random() - 0.5) * 34 * spread;
    const dy = 6 + Math.random() * 12;
    const size = 4 + Math.random() * 5;
    particle(
      "rounded-full bg-faint",
      x,
      y,
      [
        {
          transform: `translate(${x}px, ${y}px) scale(1)`,
          opacity: 0.65,
          width: `${size}px`,
          height: `${size}px`,
        },
        {
          transform: `translate(${x + dx}px, ${y - dy}px) scale(0.2)`,
          opacity: 0,
          width: `${size}px`,
          height: `${size}px`,
        },
      ],
      480,
    );
  }
}

export function poof(x: number, y: number) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const r = 30 + Math.random() * 14;
    particle(
      "size-2 rounded-full bg-faint",
      x,
      y,
      [
        { transform: `translate(${x}px, ${y}px) scale(1.2)`, opacity: 0.8 },
        {
          transform: `translate(${x + Math.cos(a) * r}px, ${y + Math.sin(a) * r}px) scale(0.2)`,
          opacity: 0,
        },
      ],
      520,
    );
  }
}

export function heart(x: number, y: number, size = 14) {
  const dx = (Math.random() - 0.5) * 30;
  particle(
    "",
    x,
    y,
    [
      {
        transform: `translate(${x}px, ${y}px) scale(0.6)`,
        opacity: 1,
        width: `${size}px`,
        height: `${size}px`,
      },
      {
        transform: `translate(${x + dx}px, ${y - 46}px) scale(1)`,
        opacity: 0,
        width: `${size}px`,
        height: `${size}px`,
      },
    ],
    900,
    HEART_SVG,
  );
}

export function pawPrint(x: number, y: number) {
  particle(
    "size-1.5 rounded-[1px] bg-line-strong",
    x,
    y,
    [
      { transform: `translate(${x}px, ${y}px)`, opacity: 0.8 },
      { transform: `translate(${x}px, ${y}px)`, opacity: 0 },
    ],
    1500,
  );
}
