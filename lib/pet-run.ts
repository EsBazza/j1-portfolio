// The rules of the pet's game: a three-lane runner. No drawing and no DOM, so
// the same code runs in the game (components/pets/pet-game.ts) and in tests.
//
// Units: one lane is 1 wide. `dist` is how far the pet has run; obstacles and
// treats sit at fixed distances ahead of it.

export type Lane = -1 | 0 | 1;
export type RunInput = "left" | "right" | "jump" | "slide";

/** low: jump over it. gate: slide under it. wall: change lanes. */
export type ObstacleKind = "low" | "gate" | "wall";

export type Obstacle = {
  kind: ObstacleKind;
  lane: Lane;
  z: number;
  depth: number;
  label: string;
};
export type Treat = { lane: Lane; z: number; y: number; taken: boolean };

export type Run = {
  time: number;
  dist: number;
  speed: number;
  lane: Lane;
  x: number;
  y: number;
  vy: number;
  sliding: number;
  treats: number;
  obstacles: Obstacle[];
  snacks: Treat[];
  crashed: Obstacle | null;
  /** Set by a jump or slide pressed a moment too early. */
  queued: { input: "jump" | "slide"; until: number } | null;
  nextRow: number;
  random: () => number;
};

const LANES: readonly Lane[] = [-1, 0, 1];
const START_SPEED = 9;
const MAX_SPEED = 20;
const ACCELERATION = 0.2;
const GRAVITY = 27;
const JUMP = 8.4;
const SLIDE_TIME = 0.6;
const VIEW = 70; // rows are laid out this far ahead
const STEP = 1 / 120;

export const LOW_TOP = 0.45;
export const GATE_BOTTOM = 0.62;
export const GATE_TOP = 1.15;
export const WALL_TOP = 1.5;

const LABELS: Record<ObstacleKind, readonly string[]> = {
  low: ["bug", "null", "typo"],
  gate: ["merge conflict", "code freeze"],
  wall: ["404", "deadline", "legacy code"],
};

/** A small seeded random generator (mulberry32), so runs can be replayed. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newRun(seed: number): Run {
  const run: Run = {
    time: 0,
    dist: 0,
    speed: START_SPEED,
    lane: 0,
    x: 0,
    y: 0,
    vy: 0,
    sliding: 0,
    treats: 0,
    obstacles: [],
    snacks: [],
    crashed: null,
    queued: null,
    nextRow: 26,
    random: seeded(seed),
  };
  layRows(run);
  return run;
}

export const score = (run: Run) => Math.floor(run.dist) + run.treats * 10;

/** Adds rows until the view is full. Every row can be passed. */
function layRows(run: Run) {
  const { random } = run;
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(random() * list.length)] as T;
  while (run.nextRow < run.dist + VIEW) {
    const z = run.nextRow;
    const [a, b, c] = [...LANES]
      .map((lane) => ({ lane, key: random() }))
      .sort((p, q) => p.key - q.key)
      .map((p) => p.lane) as [Lane, Lane, Lane];
    let depth = 0;
    const put = (kind: ObstacleKind, lane: Lane) => {
      const d = kind === "wall" ? 1 + Math.floor(random() * 3) * 2.5 : 0.35;
      depth = Math.max(depth, d);
      run.obstacles.push({
        kind,
        lane,
        z,
        depth: d,
        label: pick(LABELS[kind]),
      });
    };

    // `c` is always the way through: open, or passable with a jump or slide.
    let through: "open" | "low" | "gate" = "open";
    const roll = random();
    if (z < 90) {
      put(pick(["low", "gate", "wall"] as const), a);
    } else if (roll < 0.18) {
      through = "low";
      for (const lane of LANES) put("low", lane);
    } else if (roll < 0.34) {
      through = "gate";
      for (const lane of LANES) put("gate", lane);
    } else if (roll < 0.68) {
      put("wall", a);
      put("wall", b);
      if (z > 220 && random() < 0.5) {
        through = pick(["low", "gate"] as const);
        put(through, c);
      }
    } else {
      put("wall", a);
      put(pick(["low", "gate"] as const), b);
    }

    if (random() < 0.7) {
      for (let i = 0; i < 5; i++) {
        const dz = (i - 2) * 1.3;
        const y =
          through === "low" ? Math.max(0.3, 1.25 - dz * dz * 0.16) : 0.3;
        run.snacks.push({ lane: c, z: z + dz, y, taken: false });
      }
    }
    // Time between rows shrinks from 1.25 s to 0.9 s as it speeds up.
    const pace = Math.min(1, (z - 26) / 900);
    const speed = START_SPEED + (MAX_SPEED - START_SPEED) * pace;
    run.nextRow = z + depth + speed * (1.25 - 0.35 * pace);
  }
}

export function press(run: Run, input: RunInput) {
  if (run.crashed) return;
  if (input === "left") run.lane = Math.max(-1, run.lane - 1) as Lane;
  else if (input === "right") run.lane = Math.min(1, run.lane + 1) as Lane;
  else if (input === "jump") {
    if (run.y > 0) run.queued = { input, until: run.time + 0.14 };
    else {
      run.vy = JUMP;
      run.y = 0.001;
      run.sliding = 0;
    }
  } else if (run.y > 0) {
    // Slide in the air: drop fast, then slide.
    run.vy = -13;
    run.queued = { input, until: run.time + 0.4 };
  } else run.sliding = SLIDE_TIME;
}

function hits(run: Run, o: Obstacle) {
  const ahead = o.z - run.dist;
  if (ahead > 0.3 || ahead + o.depth < -0.25) return false;
  if (Math.abs(run.x - o.lane) > 0.6) return false;
  if (o.kind === "low") return run.y < LOW_TOP * 0.8;
  if (o.kind === "gate") {
    const height = run.sliding > 0 ? 0.45 : 0.9;
    return run.y + height > GATE_BOTTOM;
  }
  return true;
}

/** Moves the game on by `dt` seconds. */
export function advance(run: Run, dt: number) {
  for (let left = dt; left > 0 && !run.crashed; left -= STEP) {
    const s = Math.min(STEP, left);
    run.time += s;
    run.speed = Math.min(MAX_SPEED, run.speed + ACCELERATION * s);
    run.dist += run.speed * s;
    run.x += (run.lane - run.x) * Math.min(1, s * 15);
    if (run.sliding > 0) run.sliding -= s;
    if (run.y > 0) {
      run.vy -= GRAVITY * s;
      run.y += run.vy * s;
      if (run.y <= 0) {
        run.y = 0;
        run.vy = 0;
        const next = run.queued;
        run.queued = null;
        if (next && run.time <= next.until) press(run, next.input);
      }
    }
    for (const snack of run.snacks) {
      if (snack.taken || Math.abs(snack.z - run.dist) > 0.5) continue;
      if (Math.abs(run.x - snack.lane) > 0.5) continue;
      if (Math.abs(run.y + 0.3 - snack.y) > 0.75) continue;
      snack.taken = true;
      run.treats += 1;
    }
    run.crashed = run.obstacles.find((o) => hits(run, o)) ?? null;
  }
  run.obstacles = run.obstacles.filter((o) => o.z + o.depth > run.dist - 4);
  run.snacks = run.snacks.filter((t) => !t.taken && t.z > run.dist - 4);
  layRows(run);
}
