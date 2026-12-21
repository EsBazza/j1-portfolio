import { expect, test, type Page } from "@playwright/test";
import {
  advance,
  newRun,
  press,
  score,
  type Lane,
  type Run,
} from "../lib/pet-run";

const sprite = "[data-pet-sprite]";

/** Wakes the pet and waits until it stands still somewhere. */
async function wake(page: Page) {
  await page.goto("/");
  await page.locator("[data-pet-bed]").click();
  await atRest(page);
}

const atRest = (page: Page) =>
  expect(page.locator(sprite)).toHaveAttribute(
    "data-mode",
    /^(sit|sniff|peek|lie|groom)$/,
    { timeout: 8000 },
  );

/** Text, photos and controls the pet's body covers right now. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const p = document
      .querySelector("[data-pet-sprite] canvas")
      ?.getBoundingClientRect();
    if (!p) return ["no pet"];
    const body = {
      l: p.left + p.width * 0.1,
      r: p.right - p.width * 0.1,
      t: p.top + p.height * 0.1,
      b: p.bottom - 6,
    };
    const covered: string[] = [];
    for (const el of document.querySelectorAll(
      "main :is(img, button, input, textarea)",
    )) {
      if (!el.checkVisibility({ opacityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (
        r.left + 6 < body.r &&
        r.right - 6 > body.l &&
        r.top + 6 < body.b &&
        r.bottom - 6 > body.t
      )
        covered.push(el.tagName);
    }
    const walker = document.createTreeWalker(
      document.getElementById("main")!,
      NodeFilter.SHOW_TEXT,
    );
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent?.trim()) continue;
      const cs = getComputedStyle(el);
      if (parseFloat(cs.fontSize) >= 30) continue; // big letters are ledges
      if (cs.color === "rgba(0, 0, 0, 0)" || !el.checkVisibility()) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects())
        if (
          r.left < body.r &&
          r.right > body.l &&
          r.top + r.height * 0.2 < body.b &&
          r.bottom - r.height * 0.2 > body.t
        )
          covered.push(n.textContent.trim());
    }
    return covered;
  });

test("the awake pet stands beside text and photos, not on them", async ({
  page,
}) => {
  await wake(page);
  const size = page.viewportSize()!;
  for (const [fx, fy] of [
    [0.3, 0.75],
    [0.7, 0.3],
    [0.5, 0.95],
    [0.15, 0.68],
  ] as const) {
    await page.mouse.move(size.width * fx, size.height * fy, { steps: 6 });
    await page.waitForTimeout(500);
    await atRest(page);
    expect(await covered(page)).toEqual([]);
  }
});

test("the pet comes back into view after a scroll", async ({ page }) => {
  await wake(page);
  for (const id of ["projects", "skills", "contact"]) {
    await page.evaluate(
      (to) => document.getElementById(to)?.scrollIntoView(),
      id,
    );
    await expect(async () => {
      const box = await page.locator(sprite).boundingBox();
      expect(box!.y).toBeGreaterThan(0);
      expect(box!.y).toBeLessThan(page.viewportSize()!.height);
    }).toPass({ timeout: 8000 });
    await atRest(page);
    expect(await covered(page), id).toEqual([]);
  }
});

test("the pet can be picked up and dropped, and petted", async ({ page }) => {
  await wake(page);
  const pet = page.locator(sprite);
  const canvas = page.locator(`${sprite} canvas`);
  const size = page.viewportSize()!;
  const centre = async () => {
    const box = (await canvas.boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height * 0.6] as const;
  };
  await page.mouse.move(...(await centre()));
  await page.mouse.down();
  await page.mouse.move(size.width * 0.6, size.height * 0.35, { steps: 8 });
  await expect(pet).toHaveAttribute("data-mode", "held");
  await page.mouse.up();
  await atRest(page);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(await covered(page)).toEqual([]);

  const [x, y] = await centre();
  for (let i = 0; i < 6; i++)
    await page.mouse.move(x + (i % 2 ? 14 : -14), y, { steps: 2 });
  await expect(pet).toHaveAttribute("data-mode", "petted");
});

test("clicking the pet opens its card, and Play starts the game", async ({
  page,
}) => {
  await wake(page);
  await page.locator(`${sprite} canvas`).click();
  await page.getByRole("button", { name: "Play Byte Run" }).click();
  const game = page.locator("[data-pet-game]");
  await expect(game).toHaveAttribute("data-pet-game", "ready");
  await page.getByRole("button", { name: "Start running" }).click();
  await expect(game).toHaveAttribute("data-pet-game", "running");
  // Left alone it runs into something, and the game says what.
  await expect(game).toHaveAttribute("data-pet-game", "over", {
    timeout: 25000,
  });
  await expect(game.getByRole("status")).toContainText("Byte hit");
  await page.keyboard.press("Escape");
  await expect(game).toHaveCount(0);
  await atRest(page);
});

// ------------------------------------------------------- the game's rules

/** Plays well: reads the next row, picks a lane, jumps or slides in time. */
function play(run: Run, metres: number) {
  while (!run.crashed && run.dist < metres) {
    const ahead = run.obstacles.filter((o) => o.z + o.depth > run.dist - 0.3);
    const z = Math.min(...ahead.map((o) => o.z));
    const row = ahead.filter((o) => o.z === z);
    const at = (lane: Lane) => row.find((o) => o.lane === lane);
    const rank = (lane: Lane) => {
      const o = at(lane);
      return o ? (o.kind === "wall" ? 9 : 1) : 0;
    };
    const lanes = ([-1, 0, 1] as const)
      .slice()
      .sort(
        (a, b) =>
          rank(a) - rank(b) || Math.abs(a - run.lane) - Math.abs(b - run.lane),
      );
    const goal = lanes[0]!;
    if (goal !== run.lane) press(run, goal < run.lane ? "left" : "right");
    const o = at(run.lane);
    const reach = (z - run.dist) / run.speed;
    if (o && reach < 0.12 && run.y === 0) {
      if (o.kind === "low") press(run, "jump");
      if (o.kind === "gate" && run.sliding <= 0) press(run, "slide");
    }
    advance(run, 1 / 60);
  }
  return run;
}

test("every row of the game can be passed", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const run = play(newRun(seed), 2500);
    expect(run.crashed, `seed ${seed} at ${Math.round(run.dist)} m`).toBeNull();
    expect(score(run)).toBeGreaterThan(2500);
  }
});

test("standing still loses", () => {
  const run = newRun(7);
  for (let i = 0; i < 60 * 60 && !run.crashed; i++) advance(run, 1 / 60);
  expect(run.crashed).not.toBeNull();
});
