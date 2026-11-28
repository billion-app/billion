/* eslint-disable */
// @ts-nocheck
/**
 * Draws one theme object with WebGL: studio light on pure black, a slow turn of
 * its own and a finger to spin it. Plain JavaScript for the web view, like the
 * election reader's engine.
 */
import { ACCENTS } from "../../design/accent";
import { rimColour, STRIDE, themeModel } from "../../utils/theme-models";
import { B_PATHS } from "../BillionMarkPaths";

const VERTEX = `#version 300 es
in vec3 position; in vec3 normal; in vec3 colour; in vec2 finish;
uniform mat3 turn; uniform vec2 fit;
out vec3 vPosition; out vec3 vNormal; out vec3 vColour; out vec2 vFinish;
void main() {
  vec3 p = turn * position;
  vPosition = p; vNormal = turn * normal; vColour = colour; vFinish = finish;
  float near = 5.0 - p.z;
  gl_Position = vec4(p.xy * fit * 5.0, -p.z * near / 3.0, near);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vPosition; in vec3 vNormal; in vec3 vColour; in vec2 vFinish;
uniform vec3 rim;
out vec4 pixel;

// Soft studio lamps on black, seen in anything shiny.
float studio(vec3 r) {
  float top = smoothstep(0.35, 0.95, r.y) * 1.1;
  float key = pow(max(dot(r, normalize(vec3(-0.65, 0.35, 0.68))), 0.0), 9.0) * 1.9;
  float strip = smoothstep(0.62, 0.78, r.x) * (1.0 - smoothstep(0.86, 0.97, r.x)) * 1.5;
  float floor_ = smoothstep(-0.2, -0.9, r.y) * 0.35;
  return 0.28 + top + key + strip + floor_;
}

void main() {
  vec3 view = normalize(vec3(0.0, 0.0, 5.0) - vPosition);
  vec3 n = normalize(vNormal);
  if (dot(n, view) < 0.0) n = -n;
  vec3 base = pow(vColour, vec3(2.2));
  float gloss = vFinish.x;
  float facing = max(dot(n, view), 0.0);

  vec3 keyDir = normalize(vec3(-0.55, 0.62, 0.56));
  vec3 fillDir = normalize(vec3(0.8, -0.05, 0.5));
  float key = max(dot(n, keyDir) * 0.85 + 0.15, 0.0);
  float fill = max(dot(n, fillDir), 0.0);
  vec3 lit = base * (0.24 + key * vec3(1.4, 1.34, 1.28) + fill * 0.34);
  float shine = pow(max(dot(n, normalize(keyDir + view)), 0.0), mix(10.0, 140.0, gloss));
  // Tinted a little, so deep colours don't turn grey where they shine.
  vec3 glint = mix(sqrt(base), vec3(1.0, 0.97, 0.93), 0.55);
  lit += glint * shine * gloss * gloss * 0.85;
  float edge = pow(1.0 - facing, 3.2);
  // Light from behind, leaning to each surface's own colour.
  lit += mix(pow(rim, vec3(2.2)), base, 0.6) * edge * 0.42;

  vec3 mirror = reflect(-view, n);
  vec3 metal = base * studio(mirror) * mix(0.75, 1.15, gloss);
  metal += vec3(1.0, 0.95, 0.8) * pow(max(dot(mirror, keyDir), 0.0), 60.0) * gloss;

  vec3 c = mix(lit, metal, vFinish.y);
  // Roll off the brightest light without draining its colour.
  float peak = max(c.r, max(c.g, c.b));
  c *= peak > 0.0 ? (1.18 * (1.0 + peak * 0.18) / (1.0 + peak * 0.55)) : 1.0;
  pixel = vec4(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

/** The Billion mark as raised work, softened so its edges catch the light. */
function billionStamp() {
  const size = 480;
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = size;
  const pen = sheet.getContext("2d");
  if (!pen) return undefined;
  // The mark is drawn in a 24-unit box.
  pen.scale(size / 24, size / 24);
  pen.fillStyle = "#fff";
  for (const d of B_PATHS) pen.fill(new Path2D(d));
  const data = pen.getImageData(0, 0, size, size).data;
  let height = Float32Array.from(
    { length: size * size },
    (_, i) => (data[i * 4 + 3] ?? 0) / 255,
  );
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [1, 0],
    [0, 1],
    [1, 0],
    [0, 1],
  ]) {
    const soft = new Float32Array(height.length);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let sum = 0;
        for (let k = -3; k <= 3; k += 1) {
          const px = Math.max(0, Math.min(size - 1, x + k * dx));
          const py = Math.max(0, Math.min(size - 1, y + k * dy));
          sum += height[py * size + px] ?? 0;
        }
        soft[y * size + x] = sum / 7;
      }
    }
    height = soft;
  }
  // Read between the dots: steps in the height would sparkle as noise.
  const dot = (x, y) =>
    x < 0 || y < 0 || x >= size || y >= size ? 0 : height[y * size + x];
  return (x, y) => {
    const px = ((x + 1) / 2) * (size - 1);
    const py = ((1 - y) / 2) * (size - 1);
    const [ix, iy] = [Math.floor(px), Math.floor(py)];
    const [fx, fy] = [px - ix, py - iy];
    return (
      (dot(ix, iy) * (1 - fx) + dot(ix + 1, iy) * fx) * (1 - fy) +
      (dot(ix, iy + 1) * (1 - fx) + dot(ix + 1, iy + 1) * fx) * fy
    );
  };
}

function compile(gl) {
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ]) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** Starts drawing on `sheet`; returns a way to stop. */
export function mountThemeStage(sheet, id, still) {
  const gl = sheet.getContext("webgl2", { antialias: true });
  if (!gl) return () => undefined;
  const program = compile(gl);
  if (!program) return () => undefined;

  const model = themeModel(id, id === "gold" ? billionStamp() : undefined);
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, model.vertices, gl.STATIC_DRAW);
  const order = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.indices, gl.STATIC_DRAW);
  gl.useProgram(program);
  let offset = 0;
  for (const [name, count] of [
    ["position", 3],
    ["normal", 3],
    ["colour", 3],
    ["finish", 2],
  ]) {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, count, gl.FLOAT, false, STRIDE * 4, offset);
    offset += count * 4;
  }
  const turnAt = gl.getUniformLocation(program, "turn");
  const fitAt = gl.getUniformLocation(program, "fit");
  gl.uniform3fv(gl.getUniformLocation(program, "rim"), rimColour(ACCENTS[id]));
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 1);

  // The turn a finger has added, how fast it is still going, and the clock.
  let added = 0;
  let speed = 0;
  let held = null;
  let time = 0;
  let last = performance.now();
  let frame = 0;

  const draw = (now) => {
    const passed = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!still) time += passed;
    if (held === null) {
      added += speed * passed;
      speed *= Math.exp(-2.4 * passed);
      // A swaying object drifts back to face the reader.
      if (model.sway !== null) added *= Math.exp(-0.7 * passed);
    }
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    const width = Math.round(sheet.clientWidth * ratio);
    const height = Math.round(sheet.clientHeight * ratio);
    if (sheet.width !== width || sheet.height !== height) {
      sheet.width = width;
      sheet.height = height;
    }
    gl.viewport(0, 0, width, height);
    // Fit an object about 2.7 units tall and 2.4 wide.
    const unit = Math.min(width / 2.4, height / 2.75);
    gl.uniform2f(fitAt, (2 * unit) / width, (2 * unit) / height);
    const own =
      model.sway === null
        ? 0.35 + time * 0.42
        : Math.sin(time * 0.55) * model.sway;
    const [s, c] = [Math.sin(own + added), Math.cos(own + added)];
    const [st, ct] = [Math.sin(model.tilt), Math.cos(model.tilt)];
    // Turned about the upright, then tipped toward the reader (by columns).
    gl.uniformMatrix3fv(turnAt, false, [
      c,
      st * s,
      -ct * s,
      0,
      ct,
      st,
      s,
      -st * c,
      ct * c,
    ]);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, model.indices.length, gl.UNSIGNED_INT, 0);
    frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);

  const down = (event) => {
    held = event.clientX;
    speed = 0;
    sheet.setPointerCapture(event.pointerId);
  };
  const move = (event) => {
    if (held === null) return;
    const turned = (event.clientX - held) * 0.012;
    held = event.clientX;
    added += turned;
    speed = turned * 50;
  };
  const up = () => {
    held = null;
  };
  sheet.addEventListener("pointerdown", down);
  sheet.addEventListener("pointermove", move);
  sheet.addEventListener("pointerup", up);
  sheet.addEventListener("pointercancel", up);
  return () => {
    cancelAnimationFrame(frame);
    sheet.removeEventListener("pointerdown", down);
    sheet.removeEventListener("pointermove", move);
    sheet.removeEventListener("pointerup", up);
    sheet.removeEventListener("pointercancel", up);
    gl.deleteBuffer(corners);
    gl.deleteBuffer(order);
    gl.deleteProgram(program);
  };
}
