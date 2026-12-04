"use client";

import { useEffect, useRef } from "react";

/*
 * The footer's growth trees, drawn from the design's own artwork: every
 * character of it is cut out at build time (scripts/landing-trees.mjs) and
 * animated on a canvas.
 *
 * - Grow: the first time the trees come into view, the ground draws in and
 *   each tree grows up its trunk and out along its branches.
 * - At rest: a slow breeze and the odd glint.
 * - Breeze: characters scatter around the cursor and spring back; brush a
 *   crown hard and leaves come loose.
 * - Seasons: click (or tap) a tree and it sheds its leaves, then grows them back.
 *
 * Nothing is fetched until the footer is near, nothing runs while it's off
 * screen, and with reduced motion the finished artwork is drawn once.
 */

type Data = {
  width: number;
  height: number;
  ground: number;
  tint: [number, number, number];
  sheetScale: number;
  trees: number[];
  stride: number;
  glyphs: number[];
};

type Glyph = {
  sx: number; sy: number; sw: number; sh: number; // in the sheet
  ax: number; ay: number; gw: number; gh: number; // in artwork px
  tree: number; order: number; hn: number; wood: boolean;
  tx: number; ty: number; x: number; y: number; vx: number; vy: number;
  show: number; white: boolean; alpha: number; scale: number;
  rd: number; ph: number; glint: number; pop: number;
  fall: null | { x: number; y: number; vx: number; vy: number; spin: number; landed: number; until: number };
};

/* Trunk positions on the 1440px frame, less the artwork's 20px inset. */
const TREE_X = [53, 216, 375, 548, 792, 1175];
/* When each tree starts growing and how long it takes, in seconds: all six are up in about 3s. */
const GROW_AT = [0.15, 0.35, 0.55, 0.75, 1.0, 1.3];
const GROW_FOR = [0.3, 0.45, 0.6, 0.8, 1.0, 1.35];
const APPEAR = 0.3;
const SEASON = 4.6;

export function FooterTrees({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rnd = Math.random;

    let data: Data | null = null;
    let glyphs: Glyph[] = [];
    let pool: number[] = [];
    let ink: HTMLCanvasElement | null = null;
    let glow: HTMLCanvasElement | null = null;
    // The sheets resized once per layout to screen pixels; drawing from them
    // is a straight copy instead of a high-quality resample per character.
    let inkFit: HTMLCanvasElement | null = null;
    let glowFit: HTMLCanvasElement | null = null;
    let fit = 1; // screen px per sheet px
    let W = 0, H = 0, DPR = 1, S = 1;
    let visible = false;
    // The trees only start growing once the visitor reaches the bottom of the page.
    let reachedBottom = false;
    let frame = 0;
    let grownAt = -1; // when Grow started; -1 until the trees are first seen
    let last = 0;
    const seasons: number[] = [];
    const pointer = { x: 0, y: 0, at: -1e9, inside: false };
    let cancelled = false;

    /* ---- loading ---- */
    const load = async () => {
      const [json, img] = await Promise.all([
        fetch("/landing/v2/trees.json").then((r) => r.json() as Promise<Data>),
        new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.src = "/landing/v2/trees-glyphs.webp";
        }),
      ]);
      if (cancelled) return;
      data = json;
      // The sheet is a grayscale mask: turn it into lavender ink, and a white copy for glints.
      const tinted = (rgb: [number, number, number]) => {
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(img, 0, 0);
        const px = g.getImageData(0, 0, c.width, c.height);
        for (let i = 0; i < px.data.length; i += 4) {
          px.data[i + 3] = px.data[i];
          px.data[i] = rgb[0];
          px.data[i + 1] = rgb[1];
          px.data[i + 2] = rgb[2];
        }
        g.putImageData(px, 0, 0);
        return c;
      };
      ink = tinted(json.tint);
      glow = tinted([255, 255, 255]);

      const v = json.glyphs;
      glyphs = [];
      for (let i = 0; i < v.length; i += json.stride) {
        glyphs.push({
          sx: v[i], sy: v[i + 1], sw: v[i + 2], sh: v[i + 3],
          ax: v[i + 4] / 10, ay: v[i + 5] / 10, tree: v[i + 6],
          order: v[i + 7] / 1000, hn: v[i + 8] / 1000, wood: v[i + 9] === 1,
          gw: v[i + 10] / 10, gh: v[i + 11] / 10,
          tx: 0, ty: 0, x: 0, y: 0, vx: 0, vy: 0, show: glyphs.length, white: false,
          alpha: 0, scale: 1, rd: rnd(), ph: rnd(), glint: 0, pop: 0, fall: null,
        });
      }
      const sizes = glyphs.map((g) => Math.max(g.sw, g.sh)).sort((a, b) => a - b);
      const med = sizes[sizes.length >> 1];
      pool = glyphs.flatMap((g, i) => (Math.max(g.sw, g.sh) > med * 0.6 && Math.max(g.sw, g.sh) < med * 1.4 ? [i] : []));
      seasons.length = 0;
      json.trees.forEach(() => seasons.push(-1));
      layout();
      if (still) draw();
      else if (visible) start();
    };

    /* ---- sizing ---- */
    const layout = () => {
      if (!data) return;
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      S = W / data.width; // css px per artwork px
      fit = (S / data.sheetScale) * DPR;
      const resized = (sheet: HTMLCanvasElement | null) => {
        if (!sheet) return null;
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(sheet.width * fit));
        c.height = Math.max(1, Math.round(sheet.height * fit));
        const g = c.getContext("2d")!;
        g.imageSmoothingQuality = "high";
        g.drawImage(sheet, 0, 0, c.width, c.height);
        return c;
      };
      inkFit = resized(ink);
      glowFit = resized(glow);
      for (const g of glyphs) {
        g.tx = g.ax * S;
        g.ty = g.ay * S;
        if (!g.x) {
          g.x = g.tx;
          g.y = g.ty;
        }
      }
      if (still || !frame) draw();
    };

    /* ---- motion ---- */
    const treeHeight = (g: Glyph) => (g.tree >= 0 && data ? data.trees[g.tree] * S : 0);
    const gust = (x: number, now: number) => {
      const w = Math.sin(now * 0.32 - (x / W) * 2.4);
      return w > 0 ? w ** 8 : 0;
    };
    const sway = (g: Glyph, now: number) => {
      if (still || g.tree < 0) return 0;
      const amp = treeHeight(g) * 0.018;
      let d = (Math.sin(now * 0.8 + g.tx * 0.003) * 0.6 + gust(g.tx, now) * 1.6) * amp * g.hn * g.hn;
      if (!g.wood) d += Math.sin(now * 2.2 + g.ph * 6.28) * 0.35 * g.hn;
      return d;
    };
    const anyGlyph = () => pool[(rnd() * pool.length) | 0];

    const settle = (g: Glyph, now: number) => {
      g.x = g.tx + sway(g, now);
      g.y = g.ty;
      g.vx = g.vy = 0;
      g.scale = 1;
      g.alpha = 1;
      g.white = false;
      if (still || g.wood) return;
      if (g.glint > now) g.white = true;
      else if (rnd() < 0.0008) g.glint = now + 0.3 + rnd() * 0.4;
    };
    /** A character arriving: it flickers through others, bright, then settles. */
    const appear = (g: Glyph, self: number, age: number, now: number) => {
      if (age < 0) {
        g.alpha = 0;
        return;
      }
      if (age < APPEAR) {
        const k = age / APPEAR;
        if (rnd() < 0.45) g.show = anyGlyph();
        g.white = true;
        g.alpha = Math.min(1, age / 0.1);
        g.scale = 1 + (1 - k) * 0.6;
        g.x = g.tx + sway(g, now) * k;
        g.y = g.ty;
        return;
      }
      g.show = self;
      settle(g, now);
    };
    const drift = (g: Glyph, dt: number, now: number, fadeFor: number) => {
      const f = g.fall!;
      const u = S * 1.4;
      if (f.landed < 0) {
        f.vy = Math.min(f.vy + 50 * u * dt, (26 + g.rd * 30) * u);
        const wind = (5 + gust(f.x, now) * 30 + Math.sin(now * 1.7 + g.ph * 9) * 16) * u;
        f.vx += (wind - f.vx) * Math.min(1, dt * 2);
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.spin += dt * (3 + g.rd * 4);
        g.white = false;
        g.alpha = 0.85;
        g.scale = 0.75 + 0.25 * Math.abs(Math.cos(f.spin)); // tumbling
        const floor = (data!.ground - 1 - g.ph * 3) * S;
        if (f.y >= floor) {
          f.y = floor;
          f.landed = now;
        }
      } else {
        g.scale = 0.7;
        g.alpha = Math.max(0, 1 - (now - f.landed) / fadeFor) * 0.85;
      }
      g.x = f.x;
      g.y = f.y;
    };

    const update = (now: number, dt: number) => {
      const t = now - grownAt;
      const growing = t < GROW_AT[5] + GROW_FOR[5] + APPEAR;
      const cursorOn = pointer.inside && now - pointer.at < 2.5;
      const R = H * 0.2;
      const u = S * 1.4;

      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];

        if (growing) {
          const startAt = g.tree < 0 ? 0.1 + (g.tx / W) * 1.1 : GROW_AT[g.tree] + g.order * GROW_FOR[g.tree];
          if (t - startAt < APPEAR) {
            appear(g, i, t - startAt, now);
            continue;
          }
        }

        // Seasons: this tree sheds its leaves, then grows them back.
        const season = g.tree >= 0 ? seasons[g.tree] : -1;
        if (season >= 0 && !g.wood) {
          const s = now - season;
          const detach = 0.1 + g.rd * 1.3;
          const regrow = 2.8 + g.order * 1.2;
          if (s >= detach && s < regrow) {
            g.fall ??= { x: g.x, y: g.y, vx: 0, vy: 0, spin: g.ph * 6, landed: -1, until: 0 };
            drift(g, dt, now, 1.8);
            continue;
          }
          if (s >= regrow) {
            g.fall = null;
            appear(g, i, s - regrow, now);
            continue;
          }
        }

        // Loose leaves knocked off by the cursor drift down, then grow back.
        if (g.fall && g.fall.until) {
          if (now < g.fall.until) {
            drift(g, dt, now, 1.2);
            continue;
          }
          g.fall = null;
          g.x = g.tx;
          g.y = g.ty;
          g.pop = now;
        }

        if (g.pop && now - g.pop < APPEAR) {
          appear(g, i, now - g.pop, now);
          continue;
        }

        // Breeze: spring back to place, pushed away by the cursor.
        const gx = g.tx + sway(g, now);
        let ax = (gx - g.x) * 45 - g.vx * 7;
        let ay = (g.ty - g.y) * 45 - g.vy * 7;
        let hot = false;
        if (cursorOn && g.tree >= 0) {
          const dx = g.x - pointer.x;
          const dy = g.y - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < R) {
            const force = (1 - d / R) ** 2 * (g.wood ? (g.hn < 0.3 ? 900 : 2200) : 5200) * u;
            ax += (dx / d) * force;
            ay += (dy / d) * force;
            hot = d < R * 0.55;
          }
        }
        const resting = !cursorOn && Math.abs(g.vx) + Math.abs(g.vy) < 0.5 && Math.abs(gx - g.x) + Math.abs(g.ty - g.y) < 0.5;
        if (resting) {
          g.show = i;
          settle(g, now);
          continue;
        }
        g.vx += ax * dt;
        g.vy += ay * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.alpha = 1;
        g.scale = 1;
        if (hot && rnd() < 0.3) {
          g.show = anyGlyph();
          g.white = true;
        } else if (!hot) {
          g.show = i;
          g.white = false;
        }
        if (!g.wood && g.vx * g.vx + g.vy * g.vy > (380 * u) ** 2 && rnd() < 0.05) {
          g.fall = { x: g.x, y: g.y, vx: g.vx * 0.3, vy: Math.min(0, g.vy * 0.2), spin: 0, landed: -1, until: now + 3 + rnd() * 2 };
        }
      }
      seasons.forEach((s, i) => {
        if (s >= 0 && now - s > SEASON) seasons[i] = -1;
      });
    };

    /* ---- drawing ---- */
    const draw = () => {
      if (!inkFit || !glowFit) return;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingQuality = "low";
      const k = S / data!.sheetScale; // css px per sheet px
      let alpha = 1;
      ctx.globalAlpha = 1;
      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];
        if (still) {
          g.x = g.tx;
          g.y = g.ty;
          g.alpha = 1;
          g.show = i;
        }
        if (g.alpha <= 0.01) continue;
        const s = glyphs[g.show];
        const w = s.sw * k * g.scale;
        const h = s.sh * k * g.scale;
        if (g.alpha !== alpha) ctx.globalAlpha = alpha = g.alpha;
        ctx.drawImage(g.white ? glowFit : inkFit, s.sx * fit, s.sy * fit, s.sw * fit, s.sh * fit, g.x - w / 2, g.y - h / 2, w, h);
      }
      ctx.globalAlpha = 1;
    };

    const tick = (ms: number) => {
      const now = ms / 1000;
      const dt = Math.min(1 / 30, now - last || 1 / 60);
      last = now;
      if (grownAt < 0) grownAt = now;
      update(now, dt);
      draw();
      frame = visible ? requestAnimationFrame(tick) : 0;
    };
    const start = () => {
      if (!frame && data && reachedBottom) frame = requestAnimationFrame(tick);
    };
    const atBottom = () =>
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
    const onScroll = () => {
      if (!atBottom()) return;
      reachedBottom = true;
      window.removeEventListener("scroll", onScroll);
      if (visible && !still) start();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    /* ---- wiring ---- */
    // Fetch when the footer is a screen away; animate only while it's visible.
    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        nearby.disconnect();
        load().catch(() => {});
      },
      { rootMargin: "100% 0px" },
    );
    nearby.observe(canvas);
    const watcher = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !still) start();
      },
      { threshold: 0.15 },
    );
    watcher.observe(canvas);
    const resizer = new ResizeObserver(layout);
    resizer.observe(canvas);

    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      // offsetX/Y are already relative to the canvas, without a layout read.
      Object.assign(pointer, { x: e.offsetX, y: e.offsetY, at: performance.now() / 1000, inside: true });
    };
    const onLeave = () => {
      pointer.inside = false;
    };
    // Shake the tree nearest the click or tap.
    const onClick = (e: MouseEvent) => {
      if (!data || still) return;
      const { x } = local(e as PointerEvent);
      let nearest = 0;
      TREE_X.forEach((tx, i) => {
        if (Math.abs(tx * S - x) < Math.abs(TREE_X[nearest] * S - x)) nearest = i;
      });
      if (seasons[nearest] < 0) seasons[nearest] = performance.now() / 1000;
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      nearby.disconnect();
      watcher.disconnect();
      resizer.disconnect();
      window.removeEventListener("scroll", onScroll);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-label="Rows of trees drawn in text characters, growing from a seed to a full tree"
      role="img"
      className={className}
    />
  );
}
