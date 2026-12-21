import { clipFrame, PET_ART, type ClipName } from "@/lib/pet-art";
import type { Pet } from "@/lib/pets";
import { openCard } from "./pet-card";
import {
  BONE_SVG,
  bump,
  dust,
  heart,
  makeCanvas,
  painter,
  pawPrint,
  poof,
  sizeCanvas,
} from "./pet-fx";
import {
  arc,
  arcAt,
  createWorld,
  onSegment,
  type Arc,
  type Hop,
  type Segment,
} from "./pet-world";

/**
 * The awake pet. Plain DOM + canvas on one requestAnimationFrame loop, loaded
 * only when the pet wakes. Animates transform and opacity only.
 *
 * It lives in the page (pet-world.ts): it stands on cards, photos, buttons,
 * divider lines and big letters, walks along them and jumps from one to the
 * next, going around cards and never resting on top of text. It scrolls with
 * the page; when its spot leaves the screen it hops back in.
 *
 * Behaviour: wake (stretch, hop down) → follow the pointer once it has moved
 * well away → sniff → sit (blink, wag, look up, tilt) → stroll or peek over
 * an edge → lie down → yawn → nap. Stroking it pets it, dragging picks it up,
 * clicking opens its card. Shaking the pointer sets off zoomies; double-click
 * throws a bone (the dog fetches it, the cat refuses); the cat pounces on a
 * cursor above it. D sends it back to bed on the D of "J1 Dev.".
 */

const LIE_AFTER = 11; // s without pointer movement before lying down
const SLEEP_AFTER = 17; // s without pointer movement before a nap
const COMFORT = 140; // px the pointer may move away before it follows
const WALK = 95; // px/s

type Mode =
  | "wake"
  | "move"
  | "ready" // gathering itself before a jump
  | "air"
  | "sit"
  | "sniff"
  | "peek"
  | "lie"
  | "groom"
  | "crouch"
  | "yawn"
  | "nap"
  | "petted"
  | "startled"
  | "held"
  | "away";

type Purpose = "follow" | "wander" | "zoomies" | "fetch" | "return" | "bed";

const RESTING: readonly Mode[] = [
  "sit",
  "sniff",
  "peek",
  "lie",
  "yawn",
  "nap",
  "groom",
];

export type PetEngine = {
  goToBed: () => void;
  setPet: (pet: Pet) => void;
  treat: () => void;
  /** Takes it off the page while the game is open. */
  setAway: (away: boolean, best?: number | null) => void;
  destroy: () => void;
};

export function mountPet({
  pet: initialPet,
  bed,
  pointer,
  onPlay,
  onBedded,
}: {
  pet: Pet;
  bed: () => HTMLElement | null;
  pointer: { x: number; y: number } | null;
  onPlay: () => void;
  onBedded: () => void;
}): PetEngine {
  let pet = initialPet;
  const bedRect = () => {
    const r = bed()?.getBoundingClientRect();
    return r && r.width > 0 ? r : null;
  };

  // About the size of the pet on the D, or a default off the home page, and
  // big enough to tap on a phone. Half steps keep the pixels crisp.
  const startBed = bedRect();
  const targetW = Math.max(36, Math.min(100, startBed?.width ?? 64));
  const scaleFor = (p: Pet) =>
    Math.max(1.5, Math.round((targetW / PET_ART[p.id].w) * 2) / 2);
  const W = PET_ART[pet.id].w * scaleFor(pet);
  const H = PET_ART[pet.id].h * scaleFor(pet);
  const world = createWorld(() => ({ w: W, h: H }));

  // In the page, not fixed: it scrolls with what it stands on. The z-index
  // keeps it above the content and below the header.
  const root = document.createElement("div");
  root.dataset.petSprite = "";
  root.setAttribute("aria-hidden", "true");
  root.className =
    "pointer-events-none absolute top-0 left-0 z-30 select-none print:hidden";
  const body = document.createElement("div");
  body.style.transformOrigin = "50% 100%";
  const canvas = makeCanvas(PET_ART[pet.id], scaleFor(pet));
  canvas.style.pointerEvents = "auto";
  canvas.style.cursor = "grab";
  canvas.style.touchAction = "none";
  const paint = painter(canvas);
  body.append(canvas);
  const shadow = document.createElement("div");
  shadow.className =
    "absolute bottom-[-3%] left-[20%] h-[9%] w-[60%] rounded-full bg-black/30";
  const bubble = document.createElement("span");
  bubble.className =
    "absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-sm border border-line-strong bg-surface px-1.5 py-0.5 font-mono text-xs whitespace-nowrap text-fg opacity-0 transition-opacity duration-200";
  root.append(shadow, body, bubble);
  document.body.append(root);

  let bubbleTimer = 0;
  const say = (text: string, ms = 1100) => {
    bubble.textContent = text;
    bubble.style.opacity = "1";
    window.clearTimeout(bubbleTimer);
    if (ms > 0)
      bubbleTimer = window.setTimeout(() => (bubble.style.opacity = "0"), ms);
  };
  const quiet = () => {
    window.clearTimeout(bubbleTimer);
    bubble.style.opacity = "0";
  };
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(Math.random() * list.length)];
  const speak = (ms = 900) => say(pick(pet.sounds) ?? "", ms);

  // ---- state (x, y is its top left corner, in page coordinates)
  let x = startBed ? startBed.left + window.scrollX : 0;
  let y = startBed ? startBed.bottom + window.scrollY - H : 0;
  let vx = 0;
  let facing = 1;
  let shownFacing = 1; // eases towards `facing`, so turning is a quick squash
  let mode: Mode = "sit";
  let modeTime = 0;
  let modeLength = 0;
  let sx = 1;
  let sy = 1;
  let gait = 0; // advances with distance, so the legs match the speed
  let landUntil = 0;

  /** What it stands on; null while it is in the air or held. */
  let ledge: Segment | null = null;
  let trip: { hops: Hop[]; x: number; purpose: Purpose; run: boolean } | null =
    null;
  let air: {
    path: Arc;
    t: number;
    to: Segment | null;
    clip: ClipName | null;
    then: () => void;
  } | null = null;

  let px = pointer?.x ?? window.innerWidth / 2;
  let py = pointer?.y ?? window.innerHeight * 0.6;
  let lastMove = performance.now();
  let settledAt = 0;
  let staying = false;
  let nextLook = 0;
  let nextRefresh = 0;
  let offscreenFor = 0;
  let strolls = 0;
  let nextStroll = 5;
  let zoomiesLeft = 0;
  let farStart = 0;
  let pantUntil = 0;
  let happyUntil = 0;
  let squintUntil = 0;
  let spinUntil = 0;
  let tiltFrom = 0;
  let travelled = 0;
  let nextBark = 14 + Math.random() * 14;
  let nextBlink = 2 + Math.random() * 3;
  let blinkUntil = 0;
  let nextFlick = 3 + Math.random() * 3;
  let lastPounce = 0;
  let bone: { el: HTMLElement; x: number; y: number; seg: Segment } | null =
    null;
  let swing = 0;

  const setMode = (next: Mode, length = 0) => {
    if (next !== mode) root.dataset.mode = next;
    mode = next;
    modeTime = 0;
    modeLength = length;
  };
  const feet = () => y + H;
  const screen = (dx = W / 2, dy = H - 4) =>
    [x + dx - window.scrollX, y + dy - window.scrollY] as const;
  const land = () => {
    sx = 1.18;
    sy = 0.82;
    landUntil = performance.now() + 140;
    dust(...screen(), 4);
  };
  const settle = (next: Mode = "sit", length = 0) => {
    trip = null;
    vx = 0;
    settledAt = performance.now();
    setMode(next, length);
  };

  /** Jumps to a point; `to` is the ledge it lands on. */
  const launch = (
    tx: number,
    ty: number,
    to: Segment | null,
    then: () => void,
    { rise, clip = null }: { rise?: number; clip?: ClipName | null } = {},
  ) => {
    if (Math.abs(tx - x) > 6) facing = tx > x ? 1 : -1;
    air = { path: arc(x, y, tx, ty, rise), t: 0, to, clip, then };
    ledge = null;
    vx = 0;
    sx = 0.88;
    sy = 1.14;
    setMode("air");
  };

  /** Falls to whatever is below it. */
  const drop = (then: () => void = () => settle()) => {
    world.refresh();
    const spot = world.below(x, feet());
    launch(spot.x, spot.seg.y - H, spot.seg, then, {
      rise: spot.seg.y < feet() ? 18 : 0,
    });
  };

  const travel = (
    to: { seg: Segment; x: number },
    purpose: Purpose,
    run = false,
  ) => {
    if (!ledge) return;
    trip = {
      hops: world.plan(ledge, x, to.seg, to.x),
      x: to.x,
      purpose,
      run,
    };
    setMode("move");
  };

  const pagePointer = () => [px + window.scrollX, py + window.scrollY] as const;

  function startZoomies() {
    zoomiesLeft = 5;
    say("!!", 900);
    zoom();
  }
  /** One zoomies leg: dash to a random spot on screen. */
  function zoom() {
    const seg = pick(world.visible().filter((s) => s.x1 - s.x0 > W * 0.5));
    if (!seg || zoomiesLeft <= 0) {
      pantUntil = performance.now() + 2600;
      say("*pant*", 900);
      settle();
      return;
    }
    zoomiesLeft -= 1;
    const far = x - seg.x0 > seg.x1 - x ? seg.x0 : seg.x1;
    const near = far + (seg.x0 + seg.x1 - 2 * far) * Math.random() * 0.4;
    travel({ seg, x: onSegment(seg, near) }, "zoomies", true);
  }

  /** What happens when a trip ends. */
  function arrive(purpose: Purpose) {
    vx = 0;
    if (purpose === "zoomies") zoom();
    else if (purpose === "bed") {
      const r = bedRect();
      if (!r) return leave();
      launch(
        r.left + window.scrollX,
        r.bottom + window.scrollY - H,
        null,
        finish,
      );
    } else if (purpose === "fetch" && bone) {
      bone.el.remove();
      bone = null;
      say("got it!", 700);
      const spot = world.nearest(...pagePointer(), x);
      if (spot) travel(spot, "return", true);
      else settle();
    } else if (purpose === "return") {
      const now = performance.now();
      bump(pet.id, "caught");
      speak();
      spinUntil = now + 500;
      pantUntil = now + 2400;
      settle();
    } else if (purpose === "wander") {
      const edge = ledge && (x - ledge.x0 < 4 || ledge.x1 - x < 4);
      if (edge && ledge) facing = x - ledge.x0 < 4 ? -1 : 1;
      settle(edge ? "peek" : "sniff", edge ? 1.8 : 1);
    } else {
      if (farStart > 260) bump(pet.id, "caught");
      settle("sniff", 0.9);
    }
  }

  /** Off the page: a puff of dust where it stood. */
  function leave() {
    poof(...screen(W / 2, H / 2));
    finish();
  }

  // ---- input
  const reversals: number[] = [];
  let lastDir = 0;
  let strokeDir = 0;
  let strokes = 0;
  let strokeAt = 0;
  let grab: { dx: number; dy: number; sx: number; sy: number } | null = null;
  let dragged = false;

  const onMove = (e: PointerEvent) => {
    const dx = e.clientX - px;
    px = e.clientX;
    py = e.clientY;
    const now = performance.now();
    lastMove = now;
    tiltFrom = 0;
    strolls = 0;
    if (grab) {
      if (!dragged && Math.hypot(px - grab.sx, py - grab.sy) > 7) {
        dragged = true;
        staying = false;
        trip = null;
        air = null;
        ledge = null;
        say(pet.id === "cat" ? "hey!" : "whee!", 900);
        canvas.style.cursor = "grabbing";
        setMode("held");
      }
      swing += dx * 0.012;
      return;
    }
    // Stroking it back and forth pets it.
    if (e.target === canvas && RESTING.includes(mode)) {
      const dir = Math.sign(dx);
      if (now - strokeAt > 700) strokes = 0;
      if (dir && dir !== strokeDir) {
        strokeDir = dir;
        strokes += 1;
        strokeAt = now;
      }
      if (strokes >= 3) {
        strokes = 0;
        bump(pet.id, "petted");
        if (pet.id === "cat") say("prrr", 1500);
        settle("petted", 2);
      }
      return;
    }
    if (e.target === canvas && mode === "petted") {
      modeTime = Math.min(modeTime, 0.8);
      return;
    }
    // Shake detection: quick left-right reversals set off zoomies.
    if (Math.abs(dx) > 14) {
      const dir = Math.sign(dx);
      if (lastDir && dir !== lastDir) {
        reversals.push(now);
        while (reversals.length && now - (reversals[0] ?? now) > 900)
          reversals.shift();
        if (reversals.length >= 5 && !staying && RESTING.includes(mode)) {
          reversals.length = 0;
          startZoomies();
        }
      }
      lastDir = dir;
    }
  };
  const onGrab = (e: PointerEvent) => {
    if (e.button !== 0 || mode === "away") return;
    dragged = false;
    grab = {
      dx: e.clientX + window.scrollX - x,
      dy: e.clientY + window.scrollY - y,
      sx: e.clientX,
      sy: e.clientY,
    };
    canvas.setPointerCapture(e.pointerId);
  };
  const onRelease = () => {
    if (!grab) return;
    grab = null;
    canvas.style.cursor = "grab";
    if (mode === "held") {
      swing = 0;
      drop();
    }
  };
  const onDouble = (e: MouseEvent) => {
    if (staying || !ledge || !RESTING.includes(mode)) return;
    if (
      !(e.target instanceof Element) ||
      e.target === canvas ||
      e.target.closest("a,button,input,textarea,dialog")
    )
      return;
    if (!pet.fetches) {
      say("no.", 900);
      settle("groom", 1.6);
      return;
    }
    world.refresh();
    const bx = e.clientX + window.scrollX;
    const by = e.clientY + window.scrollY;
    const rest = world.below(bx - W / 2, by);
    bone?.el.remove();
    const el = document.createElement("span");
    el.setAttribute("aria-hidden", "true");
    el.className =
      "pointer-events-none absolute top-0 left-0 z-30 h-3 w-7 print:hidden";
    el.innerHTML = BONE_SVG;
    document.body.append(el);
    const tx = rest.x + W / 2 - 14;
    const ty = rest.seg.y - 12;
    // Thrown from the pet to the pointer, then it falls onto the ledge.
    el.animate(
      [
        { transform: `translate(${x + W / 2}px, ${y}px) rotate(0deg)` },
        {
          transform: `translate(${bx - 14}px, ${by - 6}px) rotate(400deg)`,
          offset: 0.55,
          easing: "ease-in",
        },
        { transform: `translate(${tx}px, ${ty}px) rotate(720deg)` },
      ],
      { duration: 700, easing: "ease-out", fill: "forwards" },
    );
    bone = { el, x: rest.x, y: rest.seg.y, seg: rest.seg };
    say("!", 600);
    travel(rest, "fetch", true);
  };
  const onClickPet = () => {
    if (dragged) {
      dragged = false;
      return;
    }
    if (trip?.purpose === "bed" || mode === "air" || mode === "away") return;
    settle("away");
    quiet();
    root.style.opacity = "0";
    openCard({
      pet,
      from: canvas.getBoundingClientRect(),
      reduced: false,
      onPlay,
      stay: {
        staying,
        set: (next) => {
          staying = next;
          window.setTimeout(
            () => (next ? say("ok, staying", 1100) : speak(1100)),
            350,
          );
        },
      },
      onClose: () => {
        root.style.opacity = "1";
        lastMove = performance.now();
        settle();
      },
    });
  };
  // A flick of the scroll wheel surprises it.
  let scrollY = window.scrollY;
  let scrolledAt = 0;
  const onScroll = () => {
    const now = performance.now();
    const rate =
      Math.abs(window.scrollY - scrollY) / Math.max(8, now - scrolledAt);
    scrollY = window.scrollY;
    scrolledAt = now;
    if (rate > 6 && ["sit", "lie", "nap"].includes(mode) && !staying) {
      say("!", 500);
      settle("startled", 0.5);
    }
  };
  const theme = new MutationObserver(() => {
    if (document.documentElement.dataset.theme !== "light") return;
    if (!RESTING.includes(mode)) return;
    say("bright!", 1000);
    squintUntil = performance.now() + 1100;
    if (mode !== "sit") settle();
  });
  theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("dblclick", onDouble);
  window.addEventListener("scroll", onScroll, { passive: true });
  canvas.addEventListener("pointerdown", onGrab);
  canvas.addEventListener("pointerup", onRelease);
  canvas.addEventListener("pointercancel", onRelease);
  canvas.addEventListener("click", onClickPet);

  // ---- behaviour while resting
  function maybeFollow(now: number) {
    if (staying || !ledge || now < nextLook) return false;
    nextLook = now + 200;
    // Only after the pointer has really moved, and come to rest.
    if (lastMove < settledAt || now - lastMove < 180) return false;
    const [mx, my] = pagePointer();
    const spot = world.nearest(mx, my, x);
    if (!spot) return false;
    const d = Math.hypot(spot.x - x, spot.seg.y - feet());
    if (d < COMFORT || Math.hypot(x + W / 2 - mx, y + H / 2 - my) < COMFORT)
      return false;
    if (mode === "lie" || mode === "nap" || mode === "yawn") {
      say("!", 600);
      settle();
      settledAt = 0; // still wants to follow, after a beat
      nextLook = now + 450;
      return true;
    }
    if (Math.random() < pet.aloof) {
      settle("groom", 1.4 + Math.random() * 1.6);
      settledAt = 0;
      return true;
    }
    farStart = d;
    travel(spot, "follow", d > 420);
    return true;
  }

  /** Gets up for a look around: along its ledge, or over to a near one. */
  function stroll() {
    if (!ledge) return;
    strolls += 1;
    nextStroll = 4 + Math.random() * 4;
    const here = ledge;
    const close = world
      .visible()
      .filter(
        (s) =>
          s !== here &&
          Math.abs(s.y - here.y) < 220 &&
          Math.abs(onSegment(s, x) - x) < 260,
      );
    const seg = Math.random() < 0.35 ? (pick(close) ?? here) : here;
    const goal =
      Math.random() < 0.6
        ? (pick([seg.x0, seg.x1]) ?? x)
        : seg.x0 + Math.random() * (seg.x1 - seg.x0);
    const reach = Math.min(Math.max(goal, x - 260), x + 260);
    travel({ seg, x: onSegment(seg, reach) }, "wander");
  }

  /** Its spot scrolled away: it comes back in from the edge it left by. */
  function comeBack() {
    world.refresh();
    const v = world.view();
    const above = y < v.top;
    const spot = world.nearest(
      px + window.scrollX,
      above ? v.top + (v.bottom - v.top) * 0.45 : v.bottom - 120,
      x,
    );
    // No room anywhere on this screen: it waits out of sight for some.
    if (!spot?.seg.el) return;
    x = spot.x;
    y = above ? v.top - H : v.bottom + 4;
    launch(spot.x, spot.seg.y - H, spot.seg, () => settle(), {
      rise: above ? 0 : 26,
    });
  }

  // ---- loop
  let raf = 0;
  let last = performance.now();
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    modeTime += dt;
    if (mode === "away") return;

    if (now > nextRefresh && mode !== "air") {
      nextRefresh = now + (mode === "nap" ? 1500 : 450);
      world.refresh();
      // Take the fresh measurement of the ledge it stands on.
      if (ledge?.el) {
        const fresh = world.under(x, feet());
        if (fresh) ledge = fresh;
        else if (!staying && RESTING.includes(mode)) {
          // Something is in the way here now: it steps aside.
          const spot = world.nearest(x + W / 2, y + H / 2, x);
          if (spot) travel(spot, "wander");
        }
      }
    }
    if (ledge) {
      const m = world.moved(ledge);
      if (!m) {
        ledge = null;
        trip = null;
        drop();
      } else if (m.x || m.y) {
        // The page moved under it (a reveal, a resize): it goes along.
        x += m.x;
        y += m.y;
        ledge = {
          ...ledge,
          x0: ledge.x0 + m.x,
          x1: ledge.x1 + m.x,
          y: ledge.y + m.y,
          at: { x: ledge.at.x + m.x, y: ledge.at.y + m.y },
        };
      }
    }

    // Off screen for a moment, with the scroll at rest.
    const v = world.view();
    const off = y + H * 0.5 < v.top || y + H * 0.5 > v.bottom;
    offscreenFor = off ? offscreenFor + dt : 0;
    if (
      offscreenFor > 0.35 &&
      now - scrolledAt > 220 &&
      !staying &&
      mode !== "held" &&
      mode !== "air" &&
      mode !== "wake"
    ) {
      offscreenFor = 0;
      if (trip?.purpose === "bed") return leave();
      bone?.el.remove();
      bone = null;
      comeBack();
    }

    // The bottom of the screen is only a stopgap: it moves on to a real ledge.
    if (
      ledge &&
      !ledge.el &&
      !staying &&
      RESTING.includes(mode) &&
      now - scrolledAt > 400
    ) {
      const spot = world.nearest(x + W / 2, y + H / 2, x);
      if (spot?.seg.el) travel(spot, "wander");
    }

    const [mx, my] = pagePointer();
    const idle = (now - lastMove) / 1000;
    const pointerDist = Math.hypot(mx - (x + W / 2), my - (y + H / 2));
    const art = PET_ART[pet.id];
    const boned = trip?.purpose === "return";
    let clip: ClipName = "sit";
    let clipT = modeTime;
    let wiggle = 0;
    let turn = 0;

    switch (mode) {
      case "wake":
        clip = modeTime < 0.7 ? "stretch" : "stand";
        if (modeTime > 0.85) drop();
        break;

      case "move": {
        if (!trip || !ledge) {
          drop();
          break;
        }
        const hop = trip.hops[0];
        const goal = hop ? hop.x0 : onSegment(ledge, trip.x);
        const dx = goal - x;
        const top = trip.run ? pet.speed * 1.5 : WALK;
        const want = Math.sign(dx) * Math.min(top, Math.abs(dx) * 5 + 24);
        const before = Math.abs(vx);
        vx += (want - vx) * Math.min(1, dt * 9);
        const pace = Math.abs(vx);
        if (before < 150 && pace >= 150) {
          sx = 1.1;
          sy = 0.93;
          dust(...screen(W / 2 - facing * W * 0.3), 3);
        }
        const step = vx * dt;
        x = Math.abs(step) >= Math.abs(dx) ? goal : x + step;
        if (Math.abs(vx) > 12 && Math.abs(dx) > 2) facing = vx > 0 ? 1 : -1;
        const running = pace > 130;
        gait += (pace * dt) / (W * (running ? 0.2 : 0.11));
        if (pace > 14) {
          clip = boned ? "carryRun" : running ? "run" : "walk";
          clipT = Math.floor(gait) / art.clips[clip].fps;
        } else clip = boned ? "carry" : "stand";
        travelled += pace * dt;
        if (pace > 150 && travelled > 36) {
          travelled = 0;
          pawPrint(...screen(W / 2 - facing * W * 0.2, H - 3));
        }
        if (Math.abs(goal - x) < 1.5) {
          if (hop) {
            vx = 0;
            facing = hop.x1 > hop.x0 ? 1 : hop.x1 < hop.x0 ? -1 : facing;
            // It looks before a long way down, and crouches before a leap.
            const fall = hop.to.y - ledge.y;
            setMode("ready", trip.run ? 0.07 : fall > 160 ? 0.5 : 0.17);
          } else arrive(trip.purpose);
        }
        break;
      }

      case "ready": {
        const hop = trip?.hops[0];
        if (!trip || !hop || !ledge) {
          drop();
          break;
        }
        clip = modeLength > 0.4 && modeTime < 0.38 ? "peek" : "land";
        if (modeTime < modeLength) break;
        const next = trip;
        next.hops.shift();
        const m = world.moved(hop.to);
        const ty = hop.to.y + (m?.y ?? 0) - H;
        launch(hop.x1 + (m?.x ?? 0), ty, hop.to, () => {
          trip = next;
          setMode("move");
        });
        break;
      }

      case "air": {
        if (!air) {
          drop();
          break;
        }
        air.t += dt;
        const flight = air;
        const p = arcAt(flight.path, flight.t);
        const falling = p.y > y;
        clip = flight.clip ?? (falling && flight.t > 0.2 ? "fall" : "jump");
        if (boned) clip = "carryRun";
        x = p.x;
        y = p.y;
        if (flight.t >= flight.path.time) {
          x = flight.path.x1;
          y = flight.path.y1;
          ledge = flight.to;
          air = null;
          land();
          clip = "land";
          flight.then();
        }
        break;
      }

      case "held": {
        if (!grab) {
          drop();
          break;
        }
        const tx = mx - W / 2;
        const ty = my - H * 0.3;
        x += (tx - x) * Math.min(1, dt * 18);
        y += (ty - y) * Math.min(1, dt * 18);
        swing *= Math.exp(-dt * 5);
        turn = Math.max(-0.5, Math.min(0.5, swing));
        clip = "dangle";
        break;
      }

      case "sniff":
        clip = "sniff";
        if (modeTime > modeLength) setMode("sit");
        break;

      case "peek":
        clip = "peek";
        if (modeTime > modeLength) setMode("sit");
        break;

      case "startled":
        clip = "surprised";
        wiggle = Math.sin(modeTime * 60) * 0.8;
        if (modeTime > modeLength) settle();
        break;

      case "petted":
        clip = "petted";
        if (Math.random() < dt * 3)
          heart(...screen(W * (0.3 + Math.random() * 0.4), 0), 13);
        if (modeTime > modeLength) {
          happyUntil = now + 900;
          settle();
        }
        break;

      case "groom":
        clip = "groom";
        if (modeTime > modeLength) setMode("sit");
        break;

      case "crouch":
        clip = "crouch";
        wiggle = Math.sin(modeTime * 40) * 0.8;
        if (modeTime > modeLength && ledge) {
          // Leaps at the cursor and comes down on the same ledge.
          const seg = ledge;
          const tx = onSegment(seg, mx - W / 2);
          const rise = Math.min(180, Math.max(40, y - my + H * 0.4));
          lastPounce = now;
          launch(
            tx,
            seg.y - H,
            seg,
            () => {
              const got = Math.abs(px + window.scrollX - (x + W / 2)) < W;
              if (got) bump(pet.id, "caught");
              say(got ? "got it!" : "...", 800);
              settle();
            },
            { rise, clip: "pounce" },
          );
        }
        break;

      case "sit": {
        facing = mx >= x + W / 2 ? 1 : -1;
        if (maybeFollow(now)) break;
        clip = now < pantUntil ? "pant" : now < happyUntil ? "happy" : "sit";
        nextBlink -= dt;
        if (nextBlink <= 0) {
          blinkUntil = now + 140;
          nextBlink = 2.2 + Math.random() * 3.5;
        }
        // The dog wags when you're close; the cat swishes now and then.
        if (clip === "sit" && pet.wags && pointerDist < 170) clip = "wag";
        else if (clip === "sit" && !pet.wags) {
          nextFlick -= dt;
          if (nextFlick <= 0) {
            clip = "wag";
            clipT = -nextFlick;
            if (nextFlick < -1.6) nextFlick = 3 + Math.random() * 4;
          }
        }
        if (clip === "sit" && my < y - 10 && pointerDist < 280) clip = "lookUp";
        if (now < squintUntil) clip = "squint";
        else if (now < blinkUntil && clip !== "pant") clip = "blink";
        // Head tilt when you hold still nearby.
        if (!tiltFrom && idle > 1.2 && pointerDist < 200) tiltFrom = now;
        if (tiltFrom && now - tiltFrom < 900 && clip !== "pant") clip = "tilt";
        // A quick spin when it brings the bone back.
        if (now < spinUntil) {
          clip = "stand";
          facing = Math.floor((spinUntil - now) / 125) % 2 ? 1 : -1;
        }
        if (
          pet.pounces &&
          !staying &&
          ledge &&
          idle > 1.1 &&
          idle < 4 &&
          my < y + H * 0.4 &&
          y - my < 200 &&
          Math.abs(onSegment(ledge, mx - W / 2) - (mx - W / 2)) < W &&
          Math.abs(mx - (x + W / 2)) < 280 &&
          now - lastPounce > 7000
        ) {
          settle("crouch", 0.75);
          break;
        }
        nextBark -= dt;
        if (nextBark <= 0) {
          speak();
          nextBark = 14 + Math.random() * 16;
        }
        if (idle > LIE_AFTER) setMode("lie");
        else if (!staying && strolls < 2 && idle > 3 && modeTime > nextStroll)
          stroll();
        break;
      }

      case "lie":
        clip = "lie";
        if (maybeFollow(now)) break;
        nextBlink -= dt;
        if (nextBlink <= 0) {
          blinkUntil = now + 160;
          nextBlink = 2 + Math.random() * 3;
        }
        if (now < blinkUntil) clip = "lieBlink";
        if (idle > SLEEP_AFTER) setMode("yawn", 1.3);
        break;

      case "yawn":
        clip = modeTime < 0.55 ? "stretch" : "yawn";
        if (modeTime < 0.05)
          say(pet.id === "cat" ? "*stretch*" : "*yawn*", 900);
        if (modeTime > modeLength) setMode("nap");
        break;

      case "nap": {
        clip = "sleep";
        sy = 1 - 0.015 * (0.5 + 0.5 * Math.sin(modeTime * 2.2));
        const zs = "z".repeat((Math.floor(modeTime / 0.8) % 3) + 1);
        if (bubble.textContent !== zs) say(zs, 0);
        maybeFollow(now);
        break;
      }
    }
    if (mode !== "nap" && /^z+$/.test(bubble.textContent ?? "")) {
      quiet();
      bubble.textContent = "";
    }
    if (now < landUntil && (mode === "sit" || mode === "sniff")) clip = "land";

    // Squash and stretch settle back to 1; turning squashes through 0.
    if (mode !== "nap") sy += (1 - sy) * Math.min(1, dt * 12);
    sx += (1 - sx) * Math.min(1, dt * 12);
    shownFacing += (facing - shownFacing) * Math.min(1, dt * 22);

    paint(pet, clipFrame(art.clips[clip], clipT));
    root.style.transform = `translate3d(${(x + wiggle).toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    body.style.transform = `rotate(${turn.toFixed(3)}rad) scale(${(shownFacing * sx).toFixed(3)}, ${sy.toFixed(3)})`;
    shadow.style.opacity = ledge ? "1" : "0";
  };

  function destroy() {
    cancelAnimationFrame(raf);
    window.clearTimeout(bubbleTimer);
    theme.disconnect();
    world.destroy();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("dblclick", onDouble);
    window.removeEventListener("scroll", onScroll);
    bone?.el.remove();
    root.remove();
  }
  function finish() {
    destroy();
    onBedded();
  }

  // ---- entrance
  world.refresh();
  if (startBed) {
    say(pet.id === "cat" ? "*stretch*" : "*yawn*", 900);
    setMode("wake");
  } else {
    // Away from the home page it drops in from under the header.
    const v = world.view();
    const spot = world.nearest(...pagePointer(), 0);
    x = spot?.x ?? 0;
    y = v.top - H;
    if (spot)
      launch(spot.x, spot.seg.y - H, spot.seg, () => settle(), { rise: 0 });
    else drop();
    speak(1200);
  }
  raf = requestAnimationFrame(tick);

  return {
    goToBed: () => {
      if (mode === "away" || trip?.purpose === "bed") return;
      staying = false;
      bone?.el.remove();
      bone = null;
      const r = bedRect();
      const v = world.view();
      const top = r ? r.top + window.scrollY : 0;
      if (!r || top < v.top || top + r.height > v.bottom) {
        leave();
        return;
      }
      say("nap time", 900);
      const go = () => {
        world.refresh();
        const spot = world.nearest(
          r.left + window.scrollX + W / 2,
          r.bottom + window.scrollY - H / 2,
          x,
        );
        if (!spot) return leave();
        travel(spot, "bed", true);
      };
      if (ledge) go();
      else if (air) air.then = go;
      else drop(go);
    },
    setPet: (next) => {
      poof(...screen(W / 2, H / 2));
      pet = next;
      sizeCanvas(canvas, PET_ART[next.id], scaleFor(next));
      sx = 0.6;
      sy = 1.3;
      say(next.name, 1000);
    },
    treat: () => {
      if (mode === "away") return;
      bump(pet.id, "treats");
      for (let i = 0; i < 4; i++)
        window.setTimeout(() => heart(...screen(W / 2 - 7, 4)), i * 120);
      say("yum!", 900);
      happyUntil = performance.now() + 1400;
      if (ledge && RESTING.includes(mode))
        launch(x, y, ledge, () => settle(), { rise: 22 });
    },
    setAway: (away, best) => {
      root.style.opacity = away ? "0" : "1";
      canvas.style.pointerEvents = away ? "none" : "auto";
      quiet();
      if (away) {
        if (!ledge) {
          const spot = world.below(x, feet());
          x = spot.x;
          y = spot.seg.y - H;
          ledge = spot.seg;
          air = null;
        }
        settle("away");
        return;
      }
      lastMove = performance.now();
      if (best) {
        pantUntil = lastMove + 3000;
        say(`best: ${best}`, 1800);
      }
      settle();
    },
    destroy,
  };
}
