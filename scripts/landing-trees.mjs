/**
 * Cuts the footer's "Growth trees" artwork into its characters so the footer
 * can animate them without doing this work in the browser.
 *
 *   node scripts/landing-trees.mjs <artwork.png>
 *
 * The artwork is the image fill of "Growth trees — original artwork" in the
 * landing page Figma (node 6969:71199), exported at its original 4096px size.
 * Writes public/landing/v2/trees-glyphs.webp (every character packed into one
 * sheet) and public/landing/v2/trees.json (where each one sits and how it grows).
 */
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";

// sharp ships with Next; resolve it from there so it needn't be a dependency.
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");

const source = process.argv[2];
if (!source) throw new Error("Pass the artwork PNG: node scripts/landing-trees.mjs <artwork.png>");

/* Measured on the 1440px Figma frame: the artwork spans x 20–1420. */
const ART_X = 20;
const ART_W = 1400;
const GROUND = 397; // the dotted ground line, in artwork px
const TREES = [
  { x: 73, roots: 16 }, // seed
  { x: 236, roots: 14 }, // sprout
  { x: 395, roots: 16 }, // sapling
  { x: 568, roots: 26 }, // young tree
  { x: 812, roots: 64 }, // tree
  { x: 1195, roots: 115 }, // big tree
];
const SPLITS = [150, 315, 480, 650, 952];
/* The sheet is kept at this share of the artwork's size: about 1.75x the footer at 1440px. */
const SHEET_SCALE = 0.6;

const { data, info } = await sharp(source).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const IW = info.width;
const IH = info.height;
const K = IW / ART_W;

/* ---- connected pieces of ink ---- */
const N = IW * IH;
const parent = new Int32Array(N).fill(-1);
const find = (a) => {
  while (parent[a] !== a) {
    parent[a] = parent[parent[a]];
    a = parent[a];
  }
  return a;
};
const join = (a, b) => {
  a = find(a);
  b = find(b);
  if (a !== b) {
    if (a < b) parent[b] = a;
    else parent[a] = b;
  }
};
for (let y = 0; y < IH; y++) {
  for (let x = 0; x < IW; x++) {
    const i = y * IW + x;
    if (data[i * 4 + 3] <= 40) continue;
    parent[i] = i;
    if (x > 0 && parent[i - 1] >= 0) join(i, i - 1);
    if (y > 0) {
      const j = i - IW;
      if (parent[j] >= 0) join(i, j);
      if (x > 0 && parent[j - 1] >= 0) join(i, j - 1);
      if (x < IW - 1 && parent[j + 1] >= 0) join(i, j + 1);
    }
  }
}
const boxes = new Map();
for (let i = 0; i < N; i++) {
  if (parent[i] < 0) continue;
  const r = (parent[i] = find(i));
  const x = i % IW;
  const y = (i / IW) | 0;
  let b = boxes.get(r);
  if (!b) boxes.set(r, (b = { r, x0: x, y0: y, x1: x, y1: y, n: 0 }));
  if (x < b.x0) b.x0 = x;
  if (x > b.x1) b.x1 = x;
  if (y < b.y0) b.y0 = y;
  if (y > b.y1) b.y1 = y;
  b.n++;
}
const pieces = [...boxes.values()].filter((b) => b.n >= 4);
const sizes = pieces.map((b) => Math.max(b.x1 - b.x0, b.y1 - b.y0) + 1).sort((a, b) => a - b);
const med = sizes[Math.floor(sizes.length / 2)];

/* Characters that touch come out as one piece; cut those into character-sized tiles. */
const glyphs = [];
for (const b of pieces) {
  const w = b.x1 - b.x0 + 1;
  const h = b.y1 - b.y0 + 1;
  if (w <= med * 2.2 && h <= med * 2.2) {
    glyphs.push(b);
    continue;
  }
  const nx = Math.ceil(w / (med * 1.1));
  const ny = Math.ceil(h / (med * 1.1));
  for (let ty = 0; ty < ny; ty++) {
    for (let tx = 0; tx < nx; tx++) {
      const cx0 = b.x0 + Math.floor((tx * w) / nx);
      const cx1 = b.x0 + Math.floor(((tx + 1) * w) / nx) - 1;
      const cy0 = b.y0 + Math.floor((ty * h) / ny);
      const cy1 = b.y0 + Math.floor(((ty + 1) * h) / ny) - 1;
      const t = { r: b.r, x0: 1e9, y0: 1e9, x1: -1, y1: -1, n: 0 };
      for (let y = cy0; y <= cy1; y++) {
        for (let x = cx0; x <= cx1; x++) {
          if (parent[y * IW + x] !== b.r) continue;
          if (x < t.x0) t.x0 = x;
          if (x > t.x1) t.x1 = x;
          if (y < t.y0) t.y0 = y;
          if (y > t.y1) t.y1 = y;
          t.n++;
        }
      }
      if (t.n >= 4) glyphs.push(t);
    }
  }
}

/* ---- pack every character into one sheet, keeping only its own pixels ---- */
const PAD = 6;
const SHEET = 2048;
let cx = PAD;
let cy = PAD;
let row = 0;
for (const g of glyphs) {
  g.w = g.x1 - g.x0 + 1;
  g.h = g.y1 - g.y0 + 1;
  if (cx + g.w + PAD > SHEET) {
    cx = PAD;
    cy += row + PAD;
    row = 0;
  }
  g.sx = cx;
  g.sy = cy;
  cx += g.w + PAD;
  row = Math.max(row, g.h);
}
const sheetH = cy + row + PAD;
const sheet = Buffer.alloc(SHEET * sheetH * 4);
for (const g of glyphs) {
  for (let y = 0; y < g.h; y++) {
    for (let x = 0; x < g.w; x++) {
      const si = (g.y0 + y) * IW + g.x0 + x;
      if (parent[si] !== g.r) continue;
      data.copy(sheet, ((g.sy + y) * SHEET + g.sx + x) * 4, si * 4, si * 4 + 4);
    }
  }
  g.cx = (g.x0 + g.x1 + 1) / 2 / K;
  g.cy = (g.y0 + g.y1 + 1) / 2 / K;
}

/* ---- which tree each character belongs to ---- */
const pts = glyphs.map((g) => {
  const fx = g.cx + ART_X;
  let tree = SPLITS.findIndex((s) => fx < s);
  if (tree < 0) tree = TREES.length - 1;
  const ground = g.cy > GROUND - 9 && Math.abs(fx - TREES[tree].x) > TREES[tree].roots;
  return { g, tree: ground ? -1 : tree, order: 0, hn: 0, wood: true };
});

/* ---- grow along the branches: shortest paths up from each tree's base ---- */
const R = (med / K) * 2.1;
const heights = TREES.map((t, ti) => {
  const nodes = pts.filter((p) => p.tree === ti);
  const top = Math.min(...nodes.map((p) => p.g.cy));
  const height = Math.max(GROUND - top, 10);
  const baseX = t.x - ART_X;
  const n = nodes.length;
  const dist = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const cells = new Map();
  const key = (x, y) => x + "," + y;
  nodes.forEach((p, i) => {
    const k = key(Math.floor(p.g.cx / R), Math.floor(p.g.cy / R));
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  });
  // A binary heap keyed on distance.
  const queue = [];
  const push = (item) => {
    queue.push(item);
    for (let c = queue.length - 1; c > 0; ) {
      const p = (c - 1) >> 1;
      if (queue[p][0] <= queue[c][0]) break;
      [queue[p], queue[c]] = [queue[c], queue[p]];
      c = p;
    }
  };
  const pop = () => {
    const top = queue[0];
    const last = queue.pop();
    if (queue.length) {
      queue[0] = last;
      for (let c = 0; ; ) {
        const l = 2 * c + 1;
        const r = l + 1;
        let m = c;
        if (l < queue.length && queue[l][0] < queue[m][0]) m = l;
        if (r < queue.length && queue[r][0] < queue[m][0]) m = r;
        if (m === c) break;
        [queue[m], queue[c]] = [queue[c], queue[m]];
        c = m;
      }
    }
    return top;
  };
  const nearest = nodes
    .map((p, i) => [Math.hypot(p.g.cx - baseX, (p.g.cy - GROUND) * 1.5), i])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3);
  for (const [d, i] of nearest) {
    dist[i] = d;
    push([d, i]);
  }
  while (queue.length) {
    const [d, i] = pop();
    if (d > dist[i]) continue;
    const p = nodes[i].g;
    const gx = Math.floor(p.cx / R);
    const gy = Math.floor(p.cy / R);
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        for (const j of cells.get(key(gx + ox, gy + oy)) ?? []) {
          const q = nodes[j].g;
          const e = Math.hypot(q.cx - p.cx, q.cy - p.cy);
          if (e > R) continue;
          // Climbing is cheaper than going sideways, so paths run up the trunk before they spread.
          const w = e * (q.cy < p.cy ? 1 : 1.4);
          if (d + w < dist[j]) {
            dist[j] = d + w;
            from[j] = i;
            push([d + w, j]);
          }
        }
      }
    }
  }
  let max = 0;
  for (let i = 0; i < n; i++) if (dist[i] < Infinity) max = Math.max(max, dist[i]);
  for (let i = 0; i < n; i++) {
    if (dist[i] === Infinity) dist[i] = max + Math.hypot(nodes[i].g.cx - baseX, nodes[i].g.cy - GROUND) * 0.2;
  }
  max = Math.max(...dist);
  // Wood is what many paths run through; the rest is foliage.
  const below = new Int32Array(n);
  for (const i of [...nodes.keys()].sort((a, b) => dist[b] - dist[a])) {
    if (from[i] >= 0) below[from[i]] += below[i] + 1;
  }
  nodes.forEach((p, i) => {
    p.order = dist[i] / (max || 1);
    p.hn = Math.max(0, Math.min(1, (GROUND - p.g.cy) / height));
    p.wood = below[i] >= 5 || p.hn < 0.12 || height < 30;
  });
  return Math.round(height * 10) / 10;
});

/* ---- write ---- */
const outW = Math.round(SHEET * SHEET_SCALE);
const outH = Math.round(sheetH * SHEET_SCALE);
/* Every character is the same lavender, only brighter or fainter, so the sheet
   is stored as a grayscale mask (ink x brightness) and tinted in the browser.
   That's about a seventh of the size of a full-colour sheet. */
const TINT = [216, 216, 255];
const mask = Buffer.alloc(SHEET * sheetH);
for (let i = 0; i < mask.length; i++) {
  mask[i] = Math.round((sheet[i * 4 + 3] * Math.max(sheet[i * 4], sheet[i * 4 + 1], sheet[i * 4 + 2])) / 255);
}
await sharp(mask, { raw: { width: SHEET, height: sheetH, channels: 1 } })
  .resize(outW, outH, { kernel: "lanczos3" })
  .webp({ quality: 85, effort: 6 })
  .toFile("public/landing/v2/trees-glyphs.webp");

const s = SHEET_SCALE;
const round = (v) => Math.round(v);
const flat = [];
for (const p of pts) {
  const g = p.g;
  flat.push(
    round(g.sx * s), round(g.sy * s), Math.max(1, round(g.w * s)), Math.max(1, round(g.h * s)),
    round(g.cx * 10), round(g.cy * 10), p.tree, round(p.order * 1000), round(p.hn * 1000), p.wood ? 1 : 0,
    round((g.w / K) * 10), round((g.h / K) * 10),
  );
}
writeFileSync(
  "public/landing/v2/trees.json",
  JSON.stringify({
    width: ART_W,
    height: Math.round(IH / K),
    ground: GROUND,
    tint: TINT,
    /* Sheet pixels per artwork pixel. */
    sheetScale: Math.round(K * SHEET_SCALE * 10000) / 10000,
    trees: heights,
    stride: 12,
    glyphs: flat,
  }),
);
console.log(`${glyphs.length} characters, median ${med}px, sheet ${outW}x${outH}`);
