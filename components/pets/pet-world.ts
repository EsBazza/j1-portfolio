/**
 * The page as the pet sees it. Cards, photos, buttons, divider lines and big
 * letters are ledges it can stand on; cards and text are things it must not
 * cover. Everything is in page coordinates (they don't change on scroll).
 *
 * `scan` finds the ledges, `route` plans walks and jumps between them that
 * go around cards instead of across them.
 */

export type Box = { l: number; t: number; r: number; b: number };

/** A stretch the pet can walk. x0 and x1 are its own left edge, y its feet. */
export type Segment = {
  x0: number;
  x1: number;
  y: number;
  /** The element it belongs to; null for the bottom of the screen. */
  el: Element | null;
  /** Where that element was when this was measured. */
  at: { x: number; y: number };
};

export type Hop = { from: Segment; x0: number; to: Segment; x1: number };

type Source =
  | { kind: "box" | "top" | "bottom"; el: Element }
  | { kind: "text"; el: Element; range: Range; size: number; font: string };

type Ledge = { l: number; r: number; y: number; el: Element; own?: Box };

const EDGE = 8;
const BIG_TEXT = 26; // px; letters this big can be stood on
export const GRAVITY = 2200;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(Math.max(v, lo), hi);

export const onSegment = (s: Segment, x: number) => clamp(x, s.x0, s.x1);

// ------------------------------------------------------------------- jumps

export type Arc = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  v: number;
  time: number;
};

/** A jump under gravity from one point to another. */
export function arc(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  rise = Math.max(18, Math.abs(x1 - x0) * 0.2),
): Arc {
  const up = Math.max(rise, y0 - y1 + rise, 0);
  const time =
    Math.sqrt((2 * up) / GRAVITY) +
    Math.sqrt((2 * Math.max(0, up + y1 - y0)) / GRAVITY);
  return {
    x0,
    y0,
    x1,
    y1,
    v: Math.sqrt(2 * GRAVITY * up),
    time: Math.max(time, 0.12),
  };
}

export function arcAt(a: Arc, t: number) {
  return {
    x: a.x0 + (a.x1 - a.x0) * Math.min(1, t / a.time),
    y: a.y0 - a.v * t + (GRAVITY * t * t) / 2,
  };
}

// ---------------------------------------------------------------- planning

/** The best jump between two segments, starting from `x` on the first. */
function bestHop(
  a: Segment,
  b: Segment,
  x: number,
  solids: readonly Box[],
  w: number,
  h: number,
) {
  const starts = [onSegment(a, x), a.x0, a.x1, onSegment(a, (b.x0 + b.x1) / 2)];
  let best: { x0: number; x1: number; cost: number } | null = null;
  for (const x0 of new Set(starts)) {
    for (const x1 of new Set([onSegment(b, x0), b.x0, b.x1])) {
      const dy = b.y - a.y;
      const d = Math.hypot(x1 - x0, dy);
      let cost = Math.abs(x - x0) + d * (1 + Math.max(-dy, d * 0.6) / 260);
      if (best && cost >= best.cost) continue;
      // Crossing a card on the way costs a lot, so it finds a way around.
      const path = arc(x0, a.y, x1, b.y);
      for (let i = 1; i < 10; i++) {
        const p = arcAt(path, (path.time * i) / 10);
        const l = p.x + w * 0.25;
        const r = p.x + w * 0.75;
        const t = p.y - h * 0.6;
        const hit = solids.some(
          (s) => s.l < r && s.r > l && s.t < p.y - 3 && s.b > t,
        );
        if (hit) cost += 140;
      }
      if (!best || cost < best.cost) best = { x0, x1, cost };
    }
  }
  return best;
}

const gap = (a: Segment, b: Segment) =>
  Math.hypot(Math.max(0, b.x0 - a.x1, a.x0 - b.x1), a.y - b.y);

/** The jumps that lead from `x` on one segment to another (Dijkstra). */
export function route(
  segments: readonly Segment[],
  solids: readonly Box[],
  from: Segment,
  x: number,
  to: Segment,
  goalX: number,
  w: number,
  h: number,
): Hop[] {
  if (from === to) return [];
  const nodes = [...new Set([from, to, ...segments])];
  const state = new Map(
    nodes.map((n) => [
      n,
      { cost: Infinity, x: 0, hop: null as Hop | null, done: false },
    ]),
  );
  const start = state.get(from);
  if (!start) return [];
  start.cost = 0;
  start.x = x;
  for (;;) {
    let here: Segment | null = null;
    let low = Infinity;
    for (const [n, s] of state)
      if (!s.done && s.cost < low) {
        low = s.cost;
        here = n;
      }
    if (!here || here === to) break;
    const a = here;
    const now = state.get(a);
    if (!now) break;
    now.done = true;
    const near = nodes
      .filter((n) => n !== a && !state.get(n)?.done)
      .sort((p, q) => gap(a, p) - gap(a, q))
      .slice(0, 10);
    if (!near.includes(to)) near.push(to);
    for (const b of near) {
      const next = state.get(b);
      const hop = bestHop(a, b, now.x, solids, w, h);
      if (!next || !hop) continue;
      const cost =
        now.cost + hop.cost + (b === to ? Math.abs(goalX - hop.x1) : 0);
      if (cost < next.cost) {
        next.cost = cost;
        next.x = hop.x1;
        next.hop = { from: a, x0: hop.x0, to: b, x1: hop.x1 };
      }
    }
  }
  const hops: Hop[] = [];
  let at: Segment | null = to;
  while (at && at !== from) {
    const hop: Hop | null = state.get(at)?.hop ?? null;
    if (!hop) return [{ from, x0: onSegment(from, x), to, x1: goalX }];
    hops.unshift(hop);
    at = hop.from;
  }
  return hops;
}

// ----------------------------------------------------------------- reading

/** False for `transparent` and any colour with zero alpha. */
const shows = (color: string) =>
  color !== "transparent" &&
  !/^rgba\(.*,\s*0(\.0+)?\)$|\/\s*0(\.0+)?%?\)$/.test(color);

const measure = document.createElement("canvas").getContext("2d");

/** What on this page could be a ledge or an obstacle. */
function collect(): Source[] {
  const sources: Source[] = [];
  const styles = new Map<Element, CSSStyleDeclaration>();
  for (const el of document.querySelectorAll("main *, footer *")) {
    if (!(el instanceof HTMLElement) || el.closest("[data-pet-bed]")) continue;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.display === "contents") continue;
    styles.set(el, cs);
    const line = (side: "Top" | "Bottom" | "Left") =>
      parseFloat(cs[`border${side}Width`]) > 0 &&
      shows(cs[`border${side}Color`]);
    const solid =
      /^(IMG|VIDEO|CANVAS|INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ||
      shows(cs.backgroundColor) ||
      (line("Top") && line("Left"));
    if (solid) sources.push({ kind: "box", el });
    else {
      if (line("Top")) sources.push({ kind: "top", el });
      if (line("Bottom")) sources.push({ kind: "bottom", el });
    }
  }
  for (const root of document.querySelectorAll("main, footer")) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      const cs = el && styles.get(el);
      if (!el || !cs || !n.textContent?.trim() || !shows(cs.color)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      sources.push({
        kind: "text",
        el,
        range,
        size: parseFloat(cs.fontSize),
        font: `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
      });
    }
  }
  return sources;
}

/** Cuts [from, to] out of a list of spans. */
function cut(spans: [number, number][], from: number, to: number) {
  return spans.flatMap(([a, b]): [number, number][] => {
    if (to <= a || from >= b) return [[a, b]];
    const left: [number, number][] = from > a ? [[a, from]] : [];
    return to < b ? [...left, [to, b]] : left;
  });
}

export type World = ReturnType<typeof createWorld>;

export function createWorld(size: () => { w: number; h: number }) {
  let sources: Source[] = [];
  let collected = 0;
  let shape = "";
  // Text and cards that arrive late (live status, reveals) change the map.
  let changed = false;
  const watcher = new MutationObserver(() => (changed = true));
  watcher.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
  });
  let segments: Segment[] = [];
  let solids: Box[] = [];

  const headerBottom = () =>
    document.querySelector("body > header")?.getBoundingClientRect().bottom ??
    0;

  /** The part of the page on screen, below the header. */
  const view = () => ({
    top: window.scrollY + headerBottom(),
    bottom: window.scrollY + window.innerHeight,
  });

  function refresh() {
    const now = performance.now();
    const main = document.getElementById("main");
    const nextShape = `${location.pathname} ${main?.scrollHeight} ${window.innerWidth}`;
    if (
      nextShape !== shape ||
      now - collected > 5000 ||
      (changed && now - collected > 300)
    ) {
      changed = false;
      sources = collect();
      collected = now;
      shape = nextShape;
    }
    const { w, h } = size();
    const ox = window.scrollX;
    const oy = window.scrollY;
    const vw = document.documentElement.clientWidth;
    const near = (r: DOMRect) =>
      r.bottom > -window.innerHeight * 0.5 &&
      r.top < window.innerHeight * 1.5 &&
      r.width > 0;
    const toBox = (r: DOMRect): Box => ({
      l: r.left + ox,
      t: r.top + oy,
      r: r.right + ox,
      b: r.bottom + oy,
    });

    const ledges: Ledge[] = [];
    const texts: Box[] = [];
    solids = [];
    for (const s of sources) {
      if (s.kind === "text") {
        const rects = [...s.range.getClientRects()].filter(near);
        if (!rects.length) continue;
        const big = s.size >= BIG_TEXT && measure;
        let ascent = 0;
        let glyph = 0;
        if (big) {
          big.font = s.font;
          const m = big.measureText(s.range.toString());
          ascent = m.fontBoundingBoxAscent;
          glyph = m.actualBoundingBoxAscent;
        }
        for (const r of rects) {
          const box = toBox(r);
          if (big) {
            // Trim the line box down to the letters themselves.
            const base = box.t + ascent;
            box.t = base - glyph;
            box.b = base;
            ledges.push({ l: box.l, r: box.r, y: box.t, el: s.el, own: box });
          } else {
            const trim = (box.b - box.t) * 0.14;
            box.t += trim;
            box.b -= trim;
          }
          texts.push(box);
        }
        continue;
      }
      const r = s.el.getBoundingClientRect();
      if (!near(r) || r.width < w * 0.6) continue;
      if (
        !s.el.checkVisibility({
          opacityProperty: true,
          visibilityProperty: true,
        })
      )
        continue;
      const box = toBox(r);
      if (s.kind !== "box") {
        const y = s.kind === "top" ? box.t : box.b;
        ledges.push({ l: box.l, r: box.r, y, el: s.el });
      } else if (
        r.height > 3 &&
        // Full-width sections are ground to walk over; photos never are.
        (r.width < vw * 0.92 || /^(IMG|VIDEO)$/.test(s.el.tagName))
      ) {
        solids.push(box);
        ledges.push({ l: box.l, r: box.r, y: box.t, el: s.el, own: box });
      } else if (r.height <= 3) {
        ledges.push({ l: box.l, r: box.r, y: box.t, el: s.el });
      }
    }

    // A ledge is walkable where nothing would be covered by the pet.
    const pad = w * 0.04;
    const blockers = [...solids, ...texts];
    const found: Segment[] = [];
    for (const { l, r, y, el, own } of ledges) {
      let x0 = l - w * 0.15;
      let x1 = r - w * 0.85;
      if (x1 < x0) x0 = x1 = (l + r - w) / 2;
      x0 = Math.max(x0, EDGE);
      x1 = Math.min(x1, vw - w - EDGE);
      if (x1 < x0) continue;
      let spans: [number, number][] = [[x0, x1]];
      for (const b of blockers) {
        if (b === own || b.t >= y - 4 || b.b <= y - h * 0.96) continue;
        spans = cut(spans, b.l - w + pad, b.r - pad);
        if (!spans.length) break;
      }
      const at = el.getBoundingClientRect();
      for (const [a, b] of spans) {
        const twin = found.find(
          (f) => Math.abs(f.y - y) < 4 && f.x0 <= b + 2 && f.x1 >= a - 2,
        );
        if (twin) {
          twin.x0 = Math.min(twin.x0, a);
          twin.x1 = Math.max(twin.x1, b);
        } else {
          found.push({
            x0: a,
            x1: b,
            y,
            el,
            at: { x: at.left + ox, y: at.top + oy },
          });
        }
      }
    }
    segments = found;
  }

  /** Segments fully on screen; the bottom of the screen if there are none. */
  function visible(): Segment[] {
    const { h } = size();
    const v = view();
    const list = segments.filter((s) => s.y - h > v.top && s.y < v.bottom - 2);
    return list.length ? list : [floor()];
  }

  function floor(): Segment {
    const { w } = size();
    return {
      x0: EDGE,
      x1: document.documentElement.clientWidth - w - EDGE,
      y: window.scrollY + window.innerHeight - 2,
      el: null,
      at: { x: 0, y: 0 },
    };
  }

  /** The segment under the pet's feet, if any. */
  function under(x: number, feet: number, slack = 6) {
    return (
      segments.find(
        (s) =>
          Math.abs(s.y - feet) <= slack &&
          x >= s.x0 - slack &&
          x <= s.x1 + slack,
      ) ?? null
    );
  }

  /** The place to stand that is closest to a point, beside it if possible. */
  function nearest(px: number, py: number, fromX: number) {
    const { w, h } = size();
    const side = fromX + w / 2 < px ? -1 : 1;
    let best: { seg: Segment; x: number } | null = null;
    let low = Infinity;
    for (const seg of visible()) {
      const x = onSegment(seg, px - w / 2 + side * (w * 0.5 + 14));
      const d = Math.hypot(x + w / 2 - px, (seg.y - h / 2 - py) * 1.15);
      if (d < low) {
        low = d;
        best = { seg, x };
      }
    }
    return best;
  }

  /** Where something dropped at a point comes to rest. */
  function below(x: number, feet: number) {
    let best: { seg: Segment; x: number } | null = null;
    let low = Infinity;
    for (const seg of visible()) {
      const at = onSegment(seg, x);
      const drop = seg.y - feet;
      const d = (drop < -2 ? 900 - drop : drop) + Math.abs(at - x) * 2.5;
      if (d < low) {
        low = d;
        best = { seg, x: at };
      }
    }
    return best ?? { seg: floor(), x };
  }

  /** How far a segment's element moved since it was measured (null: gone). */
  function moved(seg: Segment) {
    if (!seg.el)
      return { x: 0, y: window.scrollY + window.innerHeight - 2 - seg.y };
    if (!seg.el.isConnected) return null;
    const r = seg.el.getBoundingClientRect();
    if (r.width === 0) return null;
    return {
      x: r.left + window.scrollX - seg.at.x,
      y: r.top + window.scrollY - seg.at.y,
    };
  }

  return {
    refresh,
    destroy: () => watcher.disconnect(),
    visible,
    under,
    nearest,
    below,
    moved,
    view,
    plan: (from: Segment, x: number, to: Segment, goalX: number) => {
      const { w, h } = size();
      return route(visible(), solids, from, x, to, goalX, w, h);
    },
  };
}
