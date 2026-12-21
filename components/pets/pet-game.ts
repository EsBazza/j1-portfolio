import { clipFrame, PET_ART, type ClipName } from "@/lib/pet-art";
import { BONE_COLOR, type Pet, type PetId } from "@/lib/pets";
import {
  advance,
  GATE_BOTTOM,
  GATE_TOP,
  LOW_TOP,
  newRun,
  press,
  score,
  WALL_TOP,
  type Obstacle,
  type Run,
  type RunInput,
} from "@/lib/pet-run";

/**
 * The pet's game: a three-lane runner on one 2D canvas, drawn in perspective.
 * The rules live in lib/pet-run.ts; this file draws them and handles input.
 * Loaded only when someone plays. Colours come from the site's tokens, so it
 * follows the light and dark theme.
 */

/** A billboard along the road. */
export type GameSign = { title: string; award?: string; event?: string };

const BEST_KEY = "pet-run-best";
const FAR = 62; // how far ahead is drawn
const CAMERA = 2.7; // how far the camera sits behind the pet
const NEAR = -1.9;

/** Front, top and side of each obstacle, and its lettering. */
const PAINT = {
  low: { front: "#b8473a", top: "#d9695a", side: "#8c3329", ink: "#fff4ec" },
  gate: { front: "#2f7f78", top: "#46a199", side: "#22605a", ink: "#ecfffc" },
  wall: { front: "#4a5672", top: "#66749a", side: "#363f56", ink: "#f1f4ff" },
} as const;
const FISH_COLOR = "#8fc7e8";
const EYE_COLOR = "#16202a";
/** What each pet collects, as pixels. */
const SNACKS: Record<PetId, readonly string[]> = {
  dog: ["##.....##", "#########", "#########", "##.....##"],
  cat: [
    "...####....",
    ".#######..#",
    "##o######.#",
    "###########",
    ".########.#",
    "...####...#",
  ],
};

type Box3 = {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
};

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Every frame of a clip as its own small canvas, one pixel per sprite pixel. */
function spriteSheet(id: PetId) {
  const art = PET_ART[id];
  const cache = new Map<string, HTMLCanvasElement>();
  return (clip: ClipName, t: number) => {
    const name = clipFrame(art.clips[clip], t);
    let canvas = cache.get(name);
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.width = art.w;
      canvas.height = art.h;
      const ctx = canvas.getContext("2d");
      art.frame(name).forEach((row, y) => {
        [...row].forEach((ch, x) => {
          const color = art.colors[ch];
          if (!ctx || !color) return;
          ctx.fillStyle = color;
          ctx.fillRect(x, y, 1, 1);
        });
      });
      cache.set(name, canvas);
    }
    return canvas;
  };
}

const pill =
  "inline-flex min-h-11 items-center justify-center rounded-full border px-6 text-sm";

export function openGame({
  pet,
  signs,
  reduced,
  onClose,
}: {
  pet: Pet;
  signs: GameSign[];
  reduced: boolean;
  /** Called with the best score, or null if no run was finished. */
  onClose?: (best: number | null) => void;
}) {
  const snack = pet.id === "cat" ? "fish" : "bones";
  const dialog = document.createElement("dialog");
  dialog.dataset.petGame = "ready";
  dialog.setAttribute("data-lenis-prevent", "");
  dialog.setAttribute("aria-labelledby", "pet-game-title");
  dialog.className =
    "m-auto h-dvh max-h-none w-full max-w-none overflow-hidden bg-bg p-0 text-fg outline-none backdrop:bg-black/70 sm:h-[min(88dvh,44rem)] sm:w-[min(94vw,64rem)] sm:rounded-lg sm:border sm:border-line";
  dialog.innerHTML = `
    <canvas aria-hidden="true" class="absolute inset-0 size-full touch-none select-none"></canvas>
    <dl class="pointer-events-none absolute top-4 left-4 flex gap-6">
      <div><dt class="caption text-muted">Score</dt><dd data-score class="font-display text-title font-semibold tabular-nums">0</dd></div>
      <div><dt class="caption text-muted">${pet.id === "cat" ? "Fish" : "Bones"}</dt><dd data-treats class="font-display text-title font-semibold tabular-nums">0</dd></div>
      <div><dt class="caption text-muted">Best</dt><dd data-best class="font-display text-title font-semibold tabular-nums">${readBest()}</dd></div>
    </dl>
    <button type="button" data-close aria-label="Close game" class="absolute top-3 right-3 inline-flex size-11 items-center justify-center rounded-full border border-line-strong bg-surface hover:border-fg">
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>
    </button>
    <div data-panel class="absolute inset-x-4 top-1/2 mx-auto flex max-w-sm -translate-y-1/2 flex-col items-center gap-4 rounded-lg border border-line bg-surface p-6 text-center">
      <h2 id="pet-game-title" class="font-display text-title font-semibold">${pet.name} Run</h2>
      <p data-message role="status" class="text-muted">Dodge the walls, jump the bugs, slide under the gates and grab the ${snack}.</p>
      <p data-help class="caption text-faint"><span class="pointer-coarse:hidden">Arrow keys or WASD. Space jumps.</span><span class="hidden pointer-coarse:inline">Swipe to move, jump and slide.</span></p>
      <button type="button" data-start class="${pill} border-fg bg-fg font-semibold text-bg">Start running</button>
    </div>`;
  const find = <T extends HTMLElement>(selector: string) =>
    dialog.querySelector<T>(selector);
  const canvas = find<HTMLCanvasElement>("canvas");
  const ctx = canvas?.getContext("2d");
  const panel = find("[data-panel]");
  const title = find("#pet-game-title");
  const message = find("[data-message]");
  const help = find("[data-help]");
  const startButton = find("[data-start]");
  const scoreEl = find("[data-score]");
  const treatsEl = find("[data-treats]");
  const bestEl = find("[data-best]");
  if (!canvas || !ctx) return;
  dialog.tabIndex = -1;
  document.body.append(dialog);
  dialog.showModal();
  startButton?.focus();

  // ---- state
  type Phase = "ready" | "running" | "paused" | "over";
  let phase: Phase = "ready";
  let run: Run = newRun(1);
  let best = readBest();
  let finished = false;
  let crashAt = 0;
  let landAt = 0;
  let wasUp = false;
  let shake = 0;
  let bits: { x: number; y: number; vx: number; vy: number; age: number }[] =
    [];
  const sprite = spriteSheet(pet.id);

  const setPhase = (next: Phase) => {
    phase = next;
    dialog.dataset.petGame = next;
    if (panel) panel.hidden = next === "running";
    panel?.classList.toggle("flex", next !== "running");
    if (next === "running") dialog.focus({ preventScroll: true });
  };
  const start = () => {
    run = newRun(Math.floor(Math.random() * 2 ** 31));
    bits = [];
    crashAt = 0;
    setPhase("running");
  };
  const pause = () => {
    if (phase !== "running" || run.crashed) return;
    if (title) title.textContent = "Paused";
    if (message) message.textContent = `${pet.name} is waiting for you.`;
    if (startButton) startButton.textContent = "Keep running";
    setPhase("paused");
    startButton?.focus();
  };
  const over = (hit: Obstacle) => {
    const points = score(run);
    const record = points > best;
    if (record) {
      best = points;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        // The best score is a nicety; ignore storage errors.
      }
      if (bestEl) bestEl.textContent = String(best);
    }
    finished = true;
    if (title) title.textContent = record ? "New best!" : "Run over";
    if (message)
      message.textContent = `${pet.name} hit "${hit.label}". Score ${points}, with ${run.treats} ${snack}.`;
    if (help) help.hidden = true;
    if (startButton) startButton.textContent = "Run again";
    setPhase("over");
    startButton?.focus();
  };
  const go = () => {
    if (phase === "paused") setPhase("running");
    else start();
  };

  // ---- input
  const input = (i: RunInput) => {
    if (phase === "running") press(run, i);
  };
  const KEYS: Record<string, RunInput> = {
    arrowleft: "left",
    a: "left",
    arrowright: "right",
    d: "right",
    arrowup: "jump",
    w: "jump",
    " ": "jump",
    arrowdown: "slide",
    s: "slide",
  };
  dialog.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (key === "p") {
      if (phase === "running") pause();
      else if (phase === "paused") go();
      return;
    }
    const i = KEYS[key];
    if (!i || phase !== "running") return;
    e.preventDefault();
    if (!e.repeat) input(i);
  });
  // Swipes: each 26 px of travel is one move, so one drag can chain several.
  let swipe: { x: number; y: number; moved: boolean } | null = null;
  canvas.addEventListener("pointerdown", (e) => {
    swipe = { x: e.clientX, y: e.clientY, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    if (Math.abs(dx) > Math.abs(dy)) input(dx > 0 ? "right" : "left");
    else input(dy > 0 ? "slide" : "jump");
    swipe = { x: e.clientX, y: e.clientY, moved: true };
  });
  const endSwipe = () => {
    if (swipe && !swipe.moved) input("jump");
    swipe = null;
  };
  canvas.addEventListener("pointerup", endSwipe);
  canvas.addEventListener("pointercancel", () => (swipe = null));
  startButton?.addEventListener("click", go);
  const onHide = () => {
    if (document.hidden) pause();
  };
  document.addEventListener("visibilitychange", onHide);

  // ---- size and colours
  let W = 0;
  let H = 0;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width;
    H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const styles = getComputedStyle(dialog);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  const color = {
    bg: token("--bg"),
    surface: token("--surface"),
    raised: token("--surface-2"),
    fg: token("--fg"),
    muted: token("--muted"),
    line: token("--line"),
    strong: token("--line-strong"),
    accent: token("--accent"),
  };
  const mono = help ? getComputedStyle(help).fontFamily : "monospace";
  const display = title ? getComputedStyle(title).fontFamily : "sans-serif";

  // ---- drawing
  let camX = 0;
  /** A point in the world as [x, y, scale] on the canvas. z is from the pet. */
  const project = (x: number, y: number, z: number) => {
    const lanePx = Math.min(H * 0.25, W / 3.5);
    const s = (lanePx * CAMERA) / (z + CAMERA);
    const horizon = H * 0.3;
    const height = (H * 0.54) / lanePx;
    return [W / 2 + (x - camX) * s, horizon + (height - y) * s, s] as const;
  };
  const quad = (
    points: readonly (readonly [number, number, number])[],
    fill: string,
  ) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  const block = (
    b: Box3,
    paint: { front: string; top: string; side: string },
  ) => {
    const z0 = Math.max(b.z0, NEAR);
    const z1 = Math.max(b.z1, NEAR + 0.01);
    if (b.x0 > camX)
      quad(
        [
          project(b.x0, b.y0, z0),
          project(b.x0, b.y1, z0),
          project(b.x0, b.y1, z1),
          project(b.x0, b.y0, z1),
        ],
        paint.side,
      );
    if (b.x1 < camX)
      quad(
        [
          project(b.x1, b.y0, z0),
          project(b.x1, b.y1, z0),
          project(b.x1, b.y1, z1),
          project(b.x1, b.y0, z1),
        ],
        paint.side,
      );
    quad(
      [
        project(b.x0, b.y1, z0),
        project(b.x1, b.y1, z0),
        project(b.x1, b.y1, z1),
        project(b.x0, b.y1, z1),
      ],
      paint.top,
    );
    quad(
      [
        project(b.x0, b.y0, z0),
        project(b.x1, b.y0, z0),
        project(b.x1, b.y1, z0),
        project(b.x0, b.y1, z0),
      ],
      paint.front,
    );
  };
  /** Text centred on a point, sized in world units and fitted to a width. */
  const label = (
    text: string,
    x: number,
    y: number,
    z: number,
    size: number,
    width: number,
    fill: string,
    font = mono,
  ) => {
    const [sx, sy, s] = project(x, y, z);
    const px = size * s;
    if (px < 5) return;
    ctx.font = `600 ${px}px ${font}`;
    ctx.fillStyle = fill;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Too long: a smaller size, never squashed letters.
    const wide = ctx.measureText(text).width;
    if (wide > width * s) ctx.font = `600 ${(px * width * s) / wide}px ${font}`;
    ctx.fillText(text, sx, sy);
  };

  const drawObstacle = (o: Obstacle) => {
    const z0 = o.z - run.dist;
    const z1 = z0 + o.depth;
    const paint = PAINT[o.kind];
    const x0 = o.lane - 0.43;
    const x1 = o.lane + 0.43;
    if (o.kind === "low") {
      block({ x0, x1, y0: 0, y1: LOW_TOP, z0, z1 }, paint);
      label(o.label, o.lane, LOW_TOP / 2, z0, 0.2, 0.76, paint.ink);
    } else if (o.kind === "gate") {
      for (const x of [x0, x1 - 0.07])
        block({ x0: x, x1: x + 0.07, y0: 0, y1: GATE_TOP, z0, z1 }, paint);
      block({ x0, x1, y0: GATE_BOTTOM, y1: GATE_TOP, z0, z1 }, paint);
      const y = (GATE_BOTTOM + GATE_TOP) / 2;
      label(o.label, o.lane, y, z0, 0.16, 0.76, paint.ink);
    } else {
      block({ x0, x1, y0: 0, y1: WALL_TOP, z0, z1 }, paint);
      label(o.label, o.lane, WALL_TOP * 0.62, z0, 0.24, 0.74, paint.ink);
    }
  };

  const drawSnack = (lane: number, y: number, z: number, i: number) => {
    const bob = reduced ? 0 : Math.sin(run.time * 5 + i) * 0.04;
    const [x, sy, s] = project(lane, y + 0.12 + bob, z);
    const rows = SNACKS[pet.id];
    const wide = rows[0]?.length ?? 1;
    const u = (0.38 * s) / wide;
    rows.forEach((row, r) => {
      for (const { index, 0: part } of row.matchAll(/#+|o+/g)) {
        ctx.fillStyle =
          part[0] === "o"
            ? EYE_COLOR
            : pet.id === "cat"
              ? FISH_COLOR
              : BONE_COLOR;
        // A hair taller than its row, so no seams show between rows.
        ctx.fillRect(
          x + (index - wide / 2) * u,
          sy + (r - rows.length / 2) * u,
          part.length * u,
          u + 0.6,
        );
      }
    });
  };

  const drawSign = (index: number, z: number) => {
    const sign = signs[((index % signs.length) + signs.length) % signs.length];
    if (!sign) return;
    const side = index % 2 ? 1 : -1;
    const x = side * 3.1;
    const post = { front: color.strong, top: color.strong, side: color.line };
    for (const px of [-0.7, 0.62])
      block(
        { x0: x + px, x1: x + px + 0.08, y0: 0, y1: 1, z0: z, z1: z + 0.08 },
        post,
      );
    block(
      { x0: x - 1, x1: x + 1, y0: 0.95, y1: 1.95, z0: z, z1: z + 0.1 },
      { front: color.raised, top: color.strong, side: color.line },
    );
    const { title: name, award, event } = sign;
    label(name, x, award ? 1.65 : 1.45, z, 0.3, 1.8, color.fg, display);
    if (award) label(award, x, 1.33, z, 0.15, 1.8, color.accent);
    if (event) label(event, x, 1.12, z, 0.13, 1.8, color.muted);
  };

  const drawPet = (now: number) => {
    const [x, y, s] = project(run.x, run.y, 0);
    const [, ground] = project(run.x, 0, 0);
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    const lift = Math.max(0.5, 1 - run.y * 0.4);
    ctx.ellipse(x, ground, 0.25 * s * lift, 0.06 * s * lift, 0, 0, Math.PI * 2);
    ctx.fill();
    let clip: ClipName = "backRun";
    let t = (run.dist * 1.5) / PET_ART[pet.id].clips.backRun.fps;
    if (run.crashed) clip = "crash";
    else if (run.y > 0.05) clip = "backJump";
    else if (run.sliding > 0) clip = "backSlide";
    else if (phase === "ready") {
      clip = "sit";
      t = 0;
    }
    const image = sprite(clip, t);
    const w = 1.24 * s;
    const h = (w * image.height) / image.width;
    const squash = Math.max(0, 1 - (now - landAt) / 130) * 0.16;
    ctx.save();
    ctx.translate(x, y + h * 0.05);
    ctx.rotate((run.lane - run.x) * 0.16);
    ctx.scale(1 + squash, 1 - squash);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, -w / 2, -h, w, h);
    ctx.restore();
  };

  const draw = (now: number) => {
    camX = run.x * 0.72;
    ctx.fillStyle = color.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake > 0 && !reduced)
      ctx.translate(
        (Math.random() - 0.5) * shake * 14,
        (Math.random() - 0.5) * shake * 14,
      );
    // Skyline, drifting a little as the camera moves sideways.
    const horizon = H * 0.3;
    ctx.fillStyle = color.surface;
    const step = Math.max(36, W / 18);
    for (let i = -1; i < W / step + 2; i++) {
      const tall = 14 + ((((i * 7919) % 53) + 53) % 53);
      ctx.fillRect(i * step - camX * 14, horizon - tall, step - 5, tall + 2);
    }
    // Road, moving cross lines and dashed lane lines.
    ctx.fillStyle = color.line;
    ctx.fillRect(-20, horizon, W + 40, 1);
    quad(
      [
        project(-1.55, 0, NEAR),
        project(1.55, 0, NEAR),
        project(1.55, 0, FAR),
        project(-1.55, 0, FAR),
      ],
      color.surface,
    );
    for (let z = 4 - (run.dist % 4) - 4; z < FAR; z += 4) {
      if (z < NEAR) continue;
      const [x0, y] = project(-14, 0, z);
      const [x1] = project(14, 0, z);
      ctx.globalAlpha = Math.max(0, 1 - z / FAR);
      ctx.fillStyle = color.line;
      ctx.fillRect(x0, y, x1 - x0, 1);
    }
    ctx.globalAlpha = 1;
    for (const x of [-0.5, 0.5])
      for (let z = -(run.dist % 3) - 3; z < FAR; z += 3) {
        if (z + 1.3 < NEAR) continue;
        const z0 = Math.max(z, NEAR);
        quad(
          [
            project(x - 0.02, 0, z0),
            project(x + 0.02, 0, z0),
            project(x + 0.02, 0, z + 1.3),
            project(x - 0.02, 0, z + 1.3),
          ],
          color.strong,
        );
      }
    for (const x of [-1.55, 1.52])
      quad(
        [
          project(x, 0, NEAR),
          project(x + 0.03, 0, NEAR),
          project(x + 0.03, 0, FAR),
          project(x, 0, FAR),
        ],
        color.strong,
      );

    // Everything with height, far to near, with the pet in its place.
    const things: { z: number; draw: () => void }[] = [];
    for (const o of run.obstacles) {
      const z = o.z - run.dist;
      if (z < FAR && z + o.depth > NEAR + 0.3)
        // A wall beside the pet still belongs in front of what's behind it.
        things.push({ z: z > 0 ? z : -0.01, draw: () => drawObstacle(o) });
    }
    run.snacks.forEach((t, i) => {
      const z = t.z - run.dist;
      if (!t.taken && z < FAR && z > NEAR + 0.6)
        things.push({ z, draw: () => drawSnack(t.lane, t.y, z, i) });
    });
    const first = Math.ceil((run.dist + NEAR) / 9);
    for (let i = first; i * 9 - run.dist < FAR; i++)
      things.push({
        z: i * 9 - run.dist,
        draw: () => drawSign(i, i * 9 - run.dist),
      });
    things.push({ z: 0, draw: () => drawPet(now) });
    things.sort((a, b) => b.z - a.z);
    for (const t of things) {
      // Things far away fade in instead of popping up.
      ctx.globalAlpha = Math.min(1, Math.max(0, (FAR - t.z) / 14));
      t.draw();
    }
    ctx.globalAlpha = 1;
    for (const b of bits) {
      ctx.globalAlpha = Math.max(0, 1 - b.age / 0.6);
      ctx.fillStyle = color.muted;
      ctx.fillRect(b.x, b.y, 5, 5);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  };

  // ---- loop
  let raf = 0;
  let last = performance.now();
  let shown = "";
  const tick = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (phase === "running" && !run.crashed) {
      advance(run, dt);
      if (wasUp && run.y === 0) landAt = now;
      wasUp = run.y > 0;
      const text = `${score(run)} ${run.treats}`;
      if (text !== shown) {
        shown = text;
        if (scoreEl) scoreEl.textContent = String(score(run));
        if (treatsEl) treatsEl.textContent = String(run.treats);
      }
      if (run.crashed) {
        crashAt = now;
        shake = 1;
        const [x, y] = project(run.x, 0.4, 0);
        bits = Array.from({ length: 14 }, () => ({
          x,
          y,
          vx: (Math.random() - 0.5) * 420,
          vy: -Math.random() * 380,
          age: 0,
        }));
      }
    } else if (phase === "running" && run.crashed && now - crashAt > 650) {
      over(run.crashed);
    }
    // Hit in mid-air: it tumbles to the ground.
    if (run.crashed && run.y > 0) run.y = Math.max(0, run.y - dt * 4);
    shake = Math.max(0, shake - dt * 3);
    bits = bits.filter((b) => {
      b.age += dt;
      b.vy += 1100 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      return b.age < 0.6;
    });
    draw(now);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  // ---- closing
  const close = () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    document.removeEventListener("visibilitychange", onHide);
    dialog.close();
    dialog.remove();
    onClose?.(finished ? best : null);
  };
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog || (e.target as Element).closest("[data-close]"))
      close();
  });
}
