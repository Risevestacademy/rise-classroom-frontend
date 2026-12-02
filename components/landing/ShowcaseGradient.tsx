"use client";

import { useEffect, useRef } from "react";

/*
 * The product showcase's backdrop, drawn live instead of shipping a video: a
 * wall of glass tiles lit from behind by slow-drifting glows (a lavender one
 * and two deep indigo ones), as in the design's "gradients.sh loop" still.
 * Each tile takes the light at its centre, so the glows read as pixels.
 */
const FRAGMENT = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform float uScale;

vec3 glow(vec2 p, vec2 at, float radius, vec3 colour) {
  vec2 d = p - at;
  return colour * exp(-dot(d, d) / (radius * radius));
}

vec3 lightAt(vec2 q) {
  // Measured in screen heights so the glows keep their size on any width.
  vec2 p = q / uRes.y;
  float w = uRes.x / uRes.y;
  float t = uTime;
  vec3 c = vec3(0.012, 0.016, 0.04);
  c += glow(p, vec2(w * (0.42 + 0.05 * sin(t * 0.21)), 0.56 + 0.07 * cos(t * 0.17)), 0.27, vec3(0.62, 0.64, 1.0));
  c += glow(p, vec2(w * (0.65 + 0.04 * cos(t * 0.13)), 0.78 + 0.06 * sin(t * 0.19)), 0.22, vec3(0.10, 0.10, 0.62));
  c += glow(p, vec2(w * (0.78 + 0.05 * sin(t * 0.11 + 1.3)), 0.08 + 0.05 * cos(t * 0.15)), 0.2, vec3(0.12, 0.13, 0.7));
  c += glow(p, vec2(w * (0.3 + 0.06 * cos(t * 0.09 + 2.0)), 0.25 + 0.06 * sin(t * 0.12)), 0.22, vec3(0.13, 0.16, 0.42));
  // Darker towards the sides, like the reference.
  float edge = smoothstep(0.0, 0.32, q.x / uRes.x) * smoothstep(1.0, 0.68, q.x / uRes.x);
  return c * mix(0.25, 1.0, edge);
}

void main() {
  float pitch = 66.0 * uScale;
  float gap = 3.0 * uScale;
  vec2 p = gl_FragCoord.xy;
  vec2 local = mod(p, pitch);
  vec2 centre = (floor(p / pitch) + 0.5) * pitch;
  vec3 tile = mix(lightAt(centre), lightAt(p), 0.15);

  // A brighter rim just inside each tile, and a faint inner square.
  float edgeDist = min(min(local.x, local.y), min(pitch - local.x, pitch - local.y)) - gap;
  float rim = 1.0 - smoothstep(0.0, 5.0 * uScale, edgeDist);
  float inner = 1.0 - smoothstep(0.0, 1.2 * uScale, abs(edgeDist - 8.0 * uScale));
  tile *= 1.0 + 0.16 * rim + 0.07 * inner;

  float line = 1.0 - step(gap, min(local.x, local.y));
  vec3 colour = mix(tile, tile * 0.18, line);
  gl_FragColor = vec4(colour, 1.0);
}
`;

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export function ShowcaseGradient() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return; // The CSS gradient behind the canvas stays as the fallback.

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uScale = gl.getUniformLocation(program, "uScale");

    // The tiles are soft anyway, so 1.5x is plenty on sharp screens.
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let visible = false;
    const start = performance.now();

    const draw = () => {
      gl.uniform1f(uTime, still ? 8 : (performance.now() - start) / 1000 + 8);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const loop = () => {
      draw();
      frame = visible && !still ? requestAnimationFrame(loop) : 0;
    };
    const resize = () => {
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      // Tiles are sized for the 1440px design and shrink a little on small screens.
      gl.uniform1f(uScale, dpr * Math.min(1, Math.max(0.6, canvas.clientWidth / 1440)));
      draw();
    };
    resize();
    canvas.dataset.ready = "true";

    const resizer = new ResizeObserver(resize);
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    });
    watcher.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      watcher.disconnect();
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div
      aria-hidden
      className="absolute inset-0 -z-10 bg-[radial-gradient(40%_55%_at_42%_45%,#5b5fd1_0%,#1b1e5c_45%,#03040c_80%)]"
    >
      <canvas ref={ref} className="size-full opacity-0 transition-opacity duration-700 data-[ready=true]:opacity-100" />
    </div>
  );
}
