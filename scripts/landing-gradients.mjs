/**
 * Renders the landing page's soft gradients and grain tile ahead of time, the
 * way ElevenLabs does theirs: big saturated colour shapes blurred into each
 * other and saved as images, with a separate noise tile blended on top in CSS
 * (see .landing-grain in globals.css). The browser only shows pictures, so
 * there's no banding from CSS gradients and nothing to compute while scrolling.
 *
 *   node scripts/landing-gradients.mjs
 *
 * Writes public/landing/v2/gradients/<name>.webp and public/landing/v2/noise.png.
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

// sharp ships with Next; resolve it from there so it needn't be a dependency.
const sharp = createRequire(createRequire(import.meta.url).resolve("next/package.json"))("sharp");

const OUT = "public/landing/v2/gradients";
mkdirSync(OUT, { recursive: true });

/*
 * Each gradient is a base colour and a list of shapes, in 0–1 units of the
 * canvas: [x, y, rx, ry, rotation°, colour, opacity?]. `blur` is in canvas
 * widths; bigger is softer.
 */
const GRADIENTS = {
  // Steps: "Request access", lavender clouds around a deep indigo core.
  "step-request": {
    size: [960, 588],
    base: "#d9dcff",
    blur: 0.07,
    shapes: [
      [0.08, 0.1, 0.42, 0.5, -20, "#4f59c7"],
      [0.12, 0.05, 0.2, 0.26, 10, "#10164f"],
      [0.62, 0.95, 0.3, 0.32, 30, "#5d67d8"],
      [0.58, 0.2, 0.24, 0.3, -15, "#929bff", 0.9],
      [0.95, 0.45, 0.22, 0.5, 0, "#f1f2ff"],
      [0.32, 1.05, 0.22, 0.2, 0, "#2a3290", 0.85],
    ],
  },
  // Steps: "Invite", deep blue into teal with a lime light in the corner.
  "step-invite": {
    size: [960, 588],
    base: "#123f9a",
    blur: 0.075,
    shapes: [
      [0.95, 0.0, 0.42, 0.45, 25, "#e7ffa0"],
      [0.7, 0.3, 0.34, 0.38, -10, "#8fd3b4"],
      [0.45, 0.62, 0.36, 0.34, 15, "#2b7bb0"],
      [0.05, 0.95, 0.42, 0.42, 0, "#0b1f7a"],
      [0.12, 0.1, 0.22, 0.24, 0, "#3a6fc4", 0.8],
    ],
  },
  // Steps: "Deliver and manage", pastel sky into lilac and peach.
  "step-create": {
    size: [1400, 542],
    base: "#e3e5f5",
    blur: 0.06,
    shapes: [
      [0.05, 0.3, 0.3, 0.6, 0, "#bfe0ec"],
      [0.42, 0.0, 0.25, 0.4, 0, "#eef0fb"],
      [0.72, 1.0, 0.28, 0.55, 0, "#d9a6f0", 0.85],
      [0.98, 0.15, 0.22, 0.5, 0, "#fde4dc"],
      [0.6, 0.45, 0.16, 0.3, 20, "#f3dcf2"],
    ],
  },

  // Pricing cards, one per plan. Plus is the rich one.
  "plan-free": {
    size: [800, 600],
    base: "#f1f2f6",
    blur: 0.09,
    shapes: [
      [0.15, 0.2, 0.4, 0.35, 0, "#e7e9f6"],
      [0.85, 0.9, 0.45, 0.4, 0, "#f6f1ee"],
      [0.7, 0.2, 0.25, 0.25, 0, "#fafafc"],
    ],
  },
  "plan-starter": {
    size: [800, 600],
    base: "#e6e9ff",
    blur: 0.08,
    shapes: [
      [0.1, 0.85, 0.45, 0.4, 0, "#c3ccff"],
      [0.85, 0.15, 0.35, 0.35, 0, "#f3e6f6"],
      [0.6, 0.65, 0.25, 0.3, 20, "#d7dcff"],
      [0.25, 0.1, 0.25, 0.2, 0, "#f5f6ff"],
    ],
  },
  "plan-plus": {
    size: [800, 600],
    base: "#10164f",
    blur: 0.07,
    shapes: [
      [0.22, 0.25, 0.42, 0.45, -15, "#4f59c7"],
      [0.12, 0.2, 0.2, 0.24, 0, "#929bff"],
      [0.88, 0.7, 0.36, 0.42, 20, "#080d38"],
      [0.65, 0.05, 0.25, 0.22, 0, "#2b7bb0", 0.9],
      [0.4, 1.0, 0.32, 0.24, 0, "#7b5cf0", 0.8],
      [1.0, 0.05, 0.2, 0.22, 0, "#6fa8ff", 0.7],
    ],
  },
  "plan-custom": {
    size: [800, 600],
    base: "#e4f2ee",
    blur: 0.085,
    shapes: [
      [0.85, 0.15, 0.38, 0.35, 0, "#f1ffd0"],
      [0.15, 0.85, 0.42, 0.4, 0, "#bfe0ec"],
      [0.5, 0.45, 0.25, 0.25, 0, "#d5efe4"],
    ],
  },

  // The three values (Structured learning, Keep everyone connected, Make
  // progress visible) light up with these on hover.
  "value-structured": {
    size: [700, 760],
    base: "#eef0ff",
    blur: 0.09,
    shapes: [
      [0.0, 0.0, 0.55, 0.42, 0, "#c3caff"],
      [0.95, 0.35, 0.35, 0.3, 0, "#f6f0fb"],
      [0.25, 1.0, 0.5, 0.35, 0, "#dfe3ff"],
      [0.08, 0.06, 0.2, 0.15, 0, "#a3acff", 0.8],
    ],
  },
  "value-connected": {
    size: [700, 760],
    base: "#eaf5f6",
    blur: 0.09,
    shapes: [
      [0.5, 0.0, 0.55, 0.38, 0, "#bfe0ec"],
      [1.0, 0.75, 0.4, 0.35, 0, "#f4ffd6"],
      [0.0, 0.9, 0.45, 0.35, 0, "#d4e6fb"],
      [0.42, 0.06, 0.22, 0.14, 0, "#9fcde2", 0.8],
    ],
  },
  "value-progress": {
    size: [700, 760],
    base: "#f7eff6",
    blur: 0.09,
    shapes: [
      [1.0, 0.0, 0.55, 0.42, 0, "#ecc8f2"],
      [0.0, 0.5, 0.4, 0.38, 0, "#fde7de"],
      [0.6, 1.0, 0.5, 0.35, 0, "#e3e1fb"],
      [0.92, 0.06, 0.2, 0.15, 0, "#dda9ec", 0.8],
    ],
  },
};

for (const [name, { size: [w, h], base, blur, shapes }] of Object.entries(GRADIENTS)) {
  const ellipses = shapes
    .map(([x, y, rx, ry, rot, fill, opacity = 1]) => {
      const cx = x * w;
      const cy = y * h;
      return `<ellipse cx="${cx}" cy="${cy}" rx="${rx * w}" ry="${ry * h}" fill="${fill}" fill-opacity="${opacity}" transform="rotate(${rot} ${cx} ${cy})"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${base}"/>${ellipses}</svg>`;
  // The grain on top hides any banding, so these can stay small.
  await sharp(Buffer.from(svg)).blur(blur * w).webp({ quality: 82 }).toFile(`${OUT}/${name}.webp`);
  console.log("wrote", `${OUT}/${name}.webp`);
}

/*
 * The grain: black specks of random strength. Laid over a gradient with
 * mix-blend-mode: overlay it deepens and textures the colour without greying it.
 */
const N = 256;
const noise = Buffer.alloc(N * N * 4);
for (let i = 0; i < N * N; i++) {
  // Roughly normal (sum of three uniforms), centred near 40% strength.
  const a = ((Math.random() + Math.random() + Math.random()) / 3 - 0.5) * 2.6 * 110 + 104;
  noise[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(a)));
}
await sharp(noise, { raw: { width: N, height: N, channels: 4 } }).png({ palette: true, colours: 24, compressionLevel: 9 }).toFile("public/landing/v2/noise.png");
console.log("wrote public/landing/v2/noise.png");
