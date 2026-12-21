import { clipFrame, PET_ART, type ClipName } from "@/lib/pet-art";
import type { Pet } from "@/lib/pets";
import { bump, heart, makeCanvas, painter, readStats } from "./pet-fx";

const button =
  "inline-flex min-h-11 items-center justify-center rounded-full border px-5 text-sm";
const quietButton = `${button} border-line-strong hover:border-fg`;

/**
 * The pet's card: the page dims and the pet zooms up from where it stands.
 * Move the pointer over it to pet it, or play the game, ask for a trick or
 * give a treat. Esc or clicking outside closes; it zooms back down. A native
 * <dialog> handles focus and Esc.
 */
export function openCard({
  pet,
  from,
  reduced,
  onClose,
  onPlay,
  stay,
}: {
  pet: Pet;
  from: DOMRect | null;
  reduced: boolean;
  onClose?: () => void;
  onPlay: () => void;
  /** Shows a Stay / Come here toggle (only for the awake pet). */
  stay?: { staying: boolean; set: (staying: boolean) => void };
}) {
  const stats = readStats(pet.id);
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "pet-card-name");
  dialog.dataset.petCard = "";
  dialog.className =
    "m-auto w-[min(92vw,24rem)] overflow-visible rounded-lg border border-line bg-surface p-0 text-fg backdrop:bg-black/60";

  const art = PET_ART[pet.id];
  const big = makeCanvas(art, Math.round(216 / art.w));
  big.style.cursor = "grab";
  const paint = painter(big);
  paint(pet, "sit");

  const stat = (value: number, label: string, key: string) =>
    `<div class="flex flex-col gap-1 bg-surface p-3"><dd data-stat="${key}" class="font-display text-xl font-semibold">${value}</dd><dt class="caption text-faint">${label}</dt></div>`;
  dialog.innerHTML = `
    <div class="relative flex flex-col items-center gap-5 p-6">
      <button type="button" data-close aria-label="Close" class="absolute top-2 right-2 inline-flex size-11 items-center justify-center rounded-full text-muted hover:text-fg">
        <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M3 3l10 10M13 3L3 13"/></svg>
      </button>
      <div data-stage class="relative grid place-items-center pt-4"></div>
      <div class="flex flex-col items-center gap-1 text-center">
        <p class="caption text-faint">${pet.kind} · <span data-mood>${pet.mood}</span></p>
        <h2 id="pet-card-name" class="font-display text-title font-semibold">${pet.name}</h2>
      </div>
      <dl class="grid w-full grid-cols-3 gap-px overflow-hidden rounded-md border border-line bg-line text-center">
        ${stat(stats.petted, "Pets", "petted")}
        ${stat(stats.caught, "Catches", "caught")}
        ${stat(stats.treats, "Treats", "treats")}
      </dl>
      <p data-line role="status" class="caption text-center text-faint">Move your cursor over ${pet.name} to pet</p>
      <div class="flex w-full flex-col gap-3">
        <button type="button" data-play class="${button} w-full border-fg bg-fg font-semibold text-bg">Play ${pet.name} Run</button>
        <div class="grid grid-cols-2 gap-3 ${stay ? "sm:grid-cols-3" : ""}">
          <button type="button" data-trick class="${quietButton}">Trick</button>
          <button type="button" data-treat class="${quietButton}">Treat</button>
          ${stay ? `<button type="button" data-stay aria-pressed="${stay.staying}" class="${quietButton} max-sm:col-span-2">${stay.staying ? "Come here" : "Stay"}</button>` : ""}
        </div>
      </div>
    </div>`;
  const find = (name: string) =>
    dialog.querySelector<HTMLElement>(`[data-${name}]`);
  find("stage")?.append(big);
  const mood = find("mood");
  const line = find("line");
  document.body.append(dialog);
  dialog.showModal();
  find("play")?.focus({ preventScroll: true });

  // Zoom from the small pet to the card.
  const to = big.getBoundingClientRect();
  const zoom = (reverse: boolean) => {
    if (reduced || !from) return null;
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const s = from.width / to.width;
    const frames: Keyframe[] = [
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` },
      { transform: "none" },
    ];
    if (reverse) frames.reverse();
    dialog.animate(
      reverse
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ opacity: 0 }, { opacity: 1 }],
      { duration: reverse ? 260 : 200, easing: "ease-out", fill: "forwards" },
    );
    return big.animate(frames, {
      duration: reverse ? 300 : 420,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      fill: "forwards",
    });
  };
  zoom(false);

  // Idle life on the card: blink and wag; petting makes it happy; tricks and
  // treats play a clip for a moment.
  let pettingUntil = 0;
  let acting: { clip: ClipName; from: number; until: number } | null = null;
  let travelled = 0;
  let countedThisSession = false;
  let lastX = 0;
  let raf = 0;
  const start = performance.now();
  const act = (clip: ClipName, ms: number) => {
    const now = performance.now();
    acting = { clip, from: now, until: now + ms };
  };
  const loop = (now: number) => {
    const t = (now - start) / 1000;
    const clips = art.clips;
    let frame = clipFrame(clips.sit, t);
    if (acting && now < acting.until)
      frame = clipFrame(clips[acting.clip], (now - acting.from) / 1000);
    else if (now < pettingUntil)
      frame = clipFrame(pet.wags ? clips.wag : clips.pant, t);
    else if (t % 3.2 < 0.14) frame = clipFrame(clips.blink, t);
    else if (t % 6 > 4) frame = clipFrame(clips.wag, t);
    paint(pet, frame);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const count = (key: "petted" | "treats") => {
    bump(pet.id, key);
    const el = dialog.querySelector(`[data-stat="${key}"]`);
    if (el) el.textContent = String(readStats(pet.id)[key]);
  };
  const say = (text: string) => {
    if (line) line.textContent = text;
  };
  const jump = () => {
    if (reduced) return;
    big.animate(
      [
        { transform: "none" },
        { transform: "translateY(-22px) scale(0.98, 1.04)", offset: 0.45 },
        { transform: "scale(1.05, 0.94)", offset: 0.85 },
        { transform: "none" },
      ],
      { duration: 460, easing: "ease-out" },
    );
  };

  big.addEventListener("pointermove", (e) => {
    travelled += Math.abs(e.clientX - lastX);
    lastX = e.clientX;
    pettingUntil = performance.now() + 450;
    if (mood) mood.textContent = "happy";
    if (travelled > 70) {
      travelled = 0;
      heart(e.clientX - 7, e.clientY - 20, 16);
      if (!countedThisSession) {
        countedThisSession = true;
        count("petted");
      }
    }
  });

  let closing = false;
  const close = (then?: () => void) => {
    if (closing) return;
    closing = true;
    const anim = zoom(true);
    const finish = () => {
      cancelAnimationFrame(raf);
      dialog.close();
      dialog.remove();
      onClose?.();
      then?.();
    };
    if (anim) anim.onfinish = finish;
    else finish();
  };
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("click", (e) => {
    const target = e.target as Element;
    if (target.closest("[data-play]")) close(onPlay);
    else if (target.closest("[data-trick]")) {
      // The cat does what it wants.
      if (Math.random() < pet.aloof) {
        act("refuse", 1300);
        say(`${pet.name} says no.`);
      } else {
        act("trick", 1900);
        say(`${pet.name} gives you a paw, then a high five.`);
      }
    } else if (target.closest("[data-treat]")) {
      act("happy", 1500);
      jump();
      count("treats");
      const r = big.getBoundingClientRect();
      heart(r.left + r.width / 2, r.top + 20, 18);
      say("Yum!");
    } else if (stay && target.closest("[data-stay]")) {
      stay.staying = !stay.staying;
      stay.set(stay.staying);
      close();
    } else if (target === dialog || target.closest("[data-close]")) close();
  });
}
