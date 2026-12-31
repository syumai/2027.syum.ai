import { levelSize, levelFor, pace, minimumGap, createSpacing, airRadius } from "./course.js";
import { unlock, sounds } from "./effects.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import sheepURL from "../assets/sheep.glb?url";
import foodURL from "../assets/syumai.bin?url";
import meta from "../assets/syumai-40mm.json";
const canvas = document.querySelector("canvas");
let c = canvas.getContext("2d");
const { PI, sin, cos, min, max, floor, abs } = Math,
  TAU = PI * 2;
// Use the same stretch of course ahead of the sheep on every screen.
const lookahead = 635;
const X = 410.8;
// Spawn off camera so zoom changes never affect the opening timing.
const spawnDistance = 984.2;
let W,
  H,
  G,
  unit,
  clock = 0,
  scroll = 0,
  phase = "title",
  age = 0,
  score = 0,
  best = 0,
  jump = -1,
  buffer = 0,
  things = [],
  particles = [],
  speed = 0,
  nextDistance = 0,
  spawned = 0,
  spacing,
  sequence = [],
  paused = false;
try {
  best = Number(localStorage.syumai27Seen) || 0;
} catch {}
function resize() {
  W = max(800, (innerWidth / innerHeight) * 820);
  H = (W * innerHeight) / innerWidth;
  G = H * (H > 1100 ? 0.71 : 0.8);
  unit = innerWidth / W;
  const pixel = min(1.5, devicePixelRatio, 1800 / innerWidth) * unit;
  canvas.width = W * pixel;
  canvas.height = H * pixel;
  c.setTransform(pixel, 0, 0, pixel, 0, 0);
  paintFloor();
  paintSky();
}

function oval(x, y, a, b, color, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, a, b, angle, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function path(d, color, line = 0) {
  let p = new Path2D(d);
  if (line) {
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = color;
    c.lineWidth = line;
    c.stroke(p);
  } else {
    c.fillStyle = color;
    c.fill(p);
  }
}
function at(x, y, s, fn, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  fn();
  c.restore();
}
function gradient(y, h, ...colors) {
  let g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((a, i) => g.addColorStop(i / (colors.length - 1), a));
  return g;
}
function rect(x, y, w, h, col, r = 0) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = col;
  c.fill();
}
function text(t, x, y, size, color, outline = 0) {
  c.font =
    "900 " +
    size +
    'px "Arial Rounded MT Bold","Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif';
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineJoin = "round";
  if (outline) {
    c.strokeStyle = "#fffdf1";
    c.lineWidth = outline;
    c.strokeText(t, x, y);
  }
  c.fillStyle = color;
  c.fillText(t, x, y);
}
function sparkle(x, y, s, color = "#fff9bf") {
  at(x, y, s, () =>
    path("M0 -1 Q.1 -.08 .78 0 Q.09 .09 0 1 Q-.1 .08 -.78 0 Q-.1 -.08 0 -1", color),
  );
}
function cloud(x, y, s) {
  at(x, y, s, () => {
    const col = "#fffef1db";
    path(
      "M-136 0 Q-132 -17 -101 -17 Q-93 -53 -50 -40 C-24 -116 54 -78 60 -39 Q100 -48 109 -19 Q142 -19 147 0Z",
      col,
    );
    rect(-98, 8, 175, 6, col, 4);
    rect(91, 8, 35, 6, col, 4);
  });
}
function hills(y, r, rate, col, seed) {
  const shift = (scroll * rate) % (r * 10);
  for (let i = -1; i < W / r + 12; i++) {
    const h = r * (0.5 + 0.31 * cos((i * TAU) / 5 + seed));
    oval(i * r - shift, y + r * 0.32, r * 1.05, h + r * 0.32, col);
  }
}
function pine(x, y, s) {
  at(x, y, s, () => {
    rect(-5, -79, 10, 86, "#427371", 4);
    for (let i = 0; i < 3; i++) {
      const w = 52 - 11 * i,
        h = -23 - 30 * i;
      oval(0, h, w, 23, "#347776");
      oval(-8, h - 6, w * 0.82, 19, "#589e88");
      oval(-5, h - 14, w * 0.79, 12, "#fff9e8");
    }
  });
}
// Cache the stationary gold wave pattern separately from the scrolling lane.
const floorPanel = document.createElement("canvas");
function paintFloor() {
  const h = H - G + 26;
  const scale = canvas.width / W;
  floorPanel.width = canvas.width;
  floorPanel.height = Math.ceil(h * scale);
  const ctx = floorPanel.getContext("2d");
  ctx.scale(scale, scale);
  const seam = 102;
  const depth = h - seam;
  const wash = ctx.createLinearGradient(0, seam, 0, h);
  wash.addColorStop(0, "#fff8e8");
  wash.addColorStop(1, "#ffdfa4");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, h);
  const r = min(88, max(54, depth * 0.31));
  ctx.lineWidth = r * 0.046;
  ctx.strokeStyle = "#fff9e9";
  for (let j = Math.ceil(depth / (r * 0.5)); j >= 0; j--) {
    const y = h - j * r * 0.5 + r * 0.28;
    for (let x = W / 2 - (j % 2) * r - Math.ceil(W / (4 * r)) * 2 * r; x < W + r; x += r * 2) {
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(x, y, r, PI, TAU);
      ctx.fill();
      for (let ring = 1; ring <= 4; ring++) {
        ctx.beginPath();
        ctx.arc(x, y, (r * ring) / 4, PI, TAU);
        ctx.stroke();
      }
    }
  }
  const fade = ctx.createLinearGradient(0, seam, 0, h);
  fade.addColorStop(0, "#fff6e4");
  fade.addColorStop(0.45, "#fff4dca8");
  fade.addColorStop(1, "#fff4dc26");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, W, h);
  const shadow = ctx.createLinearGradient(0, seam, 0, seam + 16);
  shadow.addColorStop(0, "#b264272e");
  shadow.addColorStop(1, "#b2642700");
  ctx.fillStyle = shadow;
  ctx.fillRect(0, seam, W, 16);
}
const skyPanel = document.createElement("canvas");
function paintSky() {
  const screen = c;
  const ratio = canvas.width / W;
  skyPanel.width = canvas.width;
  skyPanel.height = Math.ceil(G * ratio);
  c = skyPanel.getContext("2d");
  c.setTransform(ratio, 0, 0, ratio, 0, 0);

  rect(0, 0, W, G, gradient(0, G, "#69cbea", "#a9e4ed", "#ffe3ae"));
  const sx = W * 0.765,
    sy = G * 0.76,
    R = min(111, W * 0.105);
  at(sx, sy, 1, () => {
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24);
      path("M0 0 L-155 -2000 H155Z", "#fff8c629");
    }
    oval(0, 0, R + 14, R + 14, "#fffbcd66");
    oval(0, 0, R, R, gradient(-R, R * 2, "#ff735d", "#ffb350"));
  });
  c = screen;
}
function background() {
  c.clearRect(0, 0, W, H);
  c.drawImage(skyPanel, 0, 0, W, G);
  for (let i = 0; i < 8; i++) {
    const x =
      ((((i * 0.319 * W - scroll * 0.06 - clock * 4) % (W + 410)) + W + 410) % (W + 410)) - 180;
    cloud(x, G * (0.22 + ((i * 7) % 9) * 0.064), 0.47 + (i % 4) * 0.19);
  }
  for (let i = 0; i < 21; i++) {
    const x = ((i * 0.713) % 1) * W,
      y = ((i * 0.347) % 1) * G * 0.9;
    oval(x, y, 2.6, 2.6, "#ffffffc2");
  }
  hills(G * 0.96, 182, 0.125, "#93c9ba", 0);
  hills(G, 125, 0.25, "#65afa1", 2);
  for (let i = 0; i < W / 319 + 2; i++) {
    const x = i * 319 - ((scroll * 0.38) % 319);
    const edge = G - 110 * (W / (cam.right - cam.left) - 1);
    pine(x, edge - 21, 0.85);
    pine(x + 52, edge - 16, 0.6);
  }
  c.drawImage(floorPanel, 0, G - 26, W, H - G + 26);
  for (let i = 0; i < 18; i++) {
    let x = W * ((0.852 * i + 1 - ((clock * 0.024) % 1) + 1) % 1),
      y = ((i * 0.224 + clock * 0.061) % 1) * H;
    oval(x, y, 5, 2.5, "#fffef4ce", i + clock * 2);
  }
}
function logo() {
  const scale = min(W / 704, H / 740, 1.17);
  at(W / 2, H * (H > 1100 ? 0.232 : 0.19), scale, () => {
    const two = "M-53 -43 C-48 -102 60 -97 51 -31 Q50 -3 21 19 L-53 75 L55 75";
    const zero = "M0 -82 C-76 -82 -76 80 0 80 C76 80 76 -82 0 -82Z";
    const seven = "M-56 -77 H58 Q5 -16 -20 78";
    const numbers = [two, zero, two, seven];
    for (const [thick, col, dy] of [
      [67, "#b74c35", 9],
      [66, "#ffbd49", 6],
      [64, "#fffced", 0],
      [46, gradient(-80, 155, "#ff8b39", "#fc443d"), 0],
      [24, "#fff6db", 0],
      [14, gradient(-80, 155, "#ff8b39", "#fc443d"), 0],
    ]) {
      numbers.forEach((d, i) => at((i - 1.5) * 155, dy, 0.91, () => path(d, col, thick)));
    }
    for (const side of [-1, 1]) {
      sparkle(side * 310, -80, 21);
      sparkle(side * 329, -48, 10, "white");
      sparkle(side * 290, 105, 12);
    }
  });
}
const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
document.body.append(renderer.domElement);
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(0, 1, 1, 0, 1, 6000);
scene.add(new T.HemisphereLight(0xfffbef, 0xbba6cb, 1.64));
for (const [x, y, z, p] of [
  [4, 7, 4, 2.22],
  [-2, 4, -5, 1.72],
]) {
  const l = new T.DirectionalLight(0xfff2dc, p);
  l.position.set(x, y, z);
  scene.add(l);
}
const angle = 0.205;
let redraw = true;
// Only the track, characters and jumps need a multisampled WebGL surface.
const aboveTrack = 438,
  trackHeight = aboveTrack + 80;
let renderScale = 1;
let frames = 0,
  elapsed = 0;
// Lower only the 3D resolution on devices missing frames over a sustained interval.
function sampleFrame(dt) {
  if (paused || settled() || dt > 0.12) return;
  elapsed += dt;
  frames++;
  if (elapsed < 1) return;
  const fps = frames / elapsed;
  const previous = renderScale;
  if (fps < 43) renderScale = max(0.65, renderScale - 0.18);
  if (renderScale !== previous) sizeTrack();
  frames = elapsed = 0;
}
function sizeTrack() {
  const height = trackHeight * unit;
  const pixelRatio = min(devicePixelRatio, 2, Math.sqrt(1200000 / (innerWidth * height)));
  renderer.setDrawingBufferSize(innerWidth, height, pixelRatio * renderScale);
  renderer.domElement.style.height = height + "px";
  renderer.domElement.style.top = (G - aboveTrack) * unit + "px";
}
function fit() {
  redraw = true;
  renderScale = 1;
  frames = elapsed = 0;
  resize();
  sizeTrack();
  Object.assign(cam, { left: 0, right: W, top: G, bottom: G - H });
  cam.position.set(0, 3000 * sin(angle), 3000 * cos(angle));
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
}
fit();
addEventListener("resize", fit);
function group(parent = scene) {
  const g = new T.Group();
  parent.add(g);
  return g;
}
const mats = new Map();
function mesh(g, geo, col, x = 0, y = 0, z = 0) {
  if (!mats.has(col)) mats.set(col, new T.MeshStandardMaterial({ color: col, roughness: 0.74 }));
  const m = new T.Mesh(geo, mats.get(col));
  g.add(m);
  m.position.set(x, y, z);
  return m;
}
const sphere = new T.SphereGeometry(1, 18, 12);
function ball(g, col, x, y, z, a, b, d) {
  const m = mesh(g, sphere, col, x, y, z);
  m.scale.set(a, b, d);
  return m;
}
function box(g, col, x, y, z, w, h, d) {
  return mesh(g, new T.BoxGeometry(w, h, d), col, x, y, z);
}
// Snow-covered running lane
box(scene, 0xfff4da, 0, -6, 6, 30000, 12, 356);
box(scene, 0xf3ba70, 0, -17, 6, 30000, 10, 350);
box(scene, 0xec6652, 0, -31, 6, 30000, 18, 348);
// Reuse one low-poly track detail mesh for the whole row.
const marks = new T.InstancedMesh(
  new T.SphereGeometry(1, 10, 6),
  new T.MeshStandardMaterial({ roughness: 0.74 }),
  96,
);
for (let i = 0; i < 32; i++) {
  for (const [j, [x, y, z, w, h, d, color]] of [
    [0, 0, 108, 19, 1.4, 8, 0xe6cba9],
    [34, 0, 105, 6, 1, 5, 0xe6cba9],
    [34, -31, 181, 5, 5, 2, 0xffe1a0],
  ].entries()) {
    marks.setMatrixAt(i * 3 + j, new T.Matrix4().makeScale(w, h, d).setPosition(i * 146 + x, y, z));
    marks.setColorAt(i * 3 + j, new T.Color(color));
  }
}
scene.add(marks);
const shadeGeo = new T.CircleGeometry(1, 36);
function shade(w) {
  const m = new T.Mesh(
    shadeGeo,
    new T.MeshBasicMaterial({
      color: 0x634048,
      transparent: true,
      opacity: 0.19,
      depthWrite: false,
    }),
  );
  m.rotation.x = -PI / 2;
  m.scale.set(w, w * 0.69, 1);
  scene.add(m);
  return m;
}
function dumplings(food) {
  const parts = [];
  let offset = 0;
  for (const col of meta.colors) {
    const [n, l] = new Uint32Array(food, offset, 2);
    offset += 8;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Float32Array(food, offset, n * 3), 3));
    offset += n * 12;
    geo.setIndex(new T.BufferAttribute(new Uint32Array(food, offset, l), 1));
    offset += l * 4;
    geo.computeVertexNormals();
    const color = new T.Color(col);
    const colors = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) color.toArray(colors, 3 * k);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  bodies = new T.InstancedMesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 }),
    10,
  );
  const shadowMaterial = new T.MeshBasicMaterial({
    color: 0x634048,
    transparent: true,
    opacity: 0.19,
    depthWrite: false,
  });
  shadows = new T.InstancedMesh(shadeGeo, shadowMaterial, 10);
  for (const batch of [bodies, shadows]) {
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(batch);
  }
  return Array.from({ length: 10 }, () => {
    const shadow = new T.Object3D();
    shadow.rotation.x = -PI / 2;
    return { m: new T.Object3D(), shadow };
  });
}
let pack, bodies, shadows;
const settleTime = 0.55;
function settled() {
  return phase === "lost" && age >= settleTime;
}
function flock() {
  const caught = phase === "lost";
  const progress = caught ? min(1, age / settleTime) : 0;
  const motion = 1 - progress * progress * (3 - 2 * progress);
  const scale = min(1.16, W / 1220);
  // A slow, shared change of pace under the individual hops.
  const sway = reduced.matches ? 0 : 24 * sin(clock * 1.6) + 7 * sin(clock * 2.7);
  // Keep the front rows in view when little of the track fits behind the sheep.
  const gap = T.MathUtils.lerp(
    124 + sway * 0.36,
    118 + (58 + sway) * scale,
    T.MathUtils.smoothstep(W, 800, 1150),
  );
  pack.forEach(({ m, shadow }, i) => {
    const row = i < 4 ? 0 : i < 7 ? 1 : 2,
      j = i - [0, 4, 7][row];
    const rate = 1.48 + (i % 4) * 0.085;
    const t = (clock * rate + i * 0.371) % 1;
    const s = (1.46 + row * 0.13) * scale;
    const offset = (j * 69 + (row === 1 ? 34 : 0)) * scale;
    const restGap = offset + (row === 2 ? 64 : 20);
    const x = caught
      ? X - T.MathUtils.lerp(restGap, pack[i].landingGap, motion)
      : X - gap - offset + sin(clock * 4 + i) * 6;
    const z = -134 + row * 121;
    const bounce = 4 * t * (1 - t) * (34 + (i % 3) * 17);
    // Each pursuer reaches the apex when the obstacle is directly below it.
    let h = bounce;
    if (phase === "play") {
      for (const o of things) {
        if (altitude(o) > 0) continue;
        const reach = max(158, speed * pace(level()).flight * 0.32);
        const distance = (o.x - x) / reach;
        const peak = (o.kind === "fuji" ? 148 : 142) + row * 11 + (i % 3) * 5;
        h = max(h, peak * (1 - distance * distance));
      }
    }
    if (caught) h = pack[i].landingHeight * motion;
    m.position.set(x, h, z);
    m.scale.set(s, s * (1 + motion * (-0.09 + 0.15 * sin(t * PI))), s);
    m.rotation.set(
      0.08 * sin(t * TAU) * motion,
      0.45 + 0.16 * sin(i * 31),
      0.14 * cos(t * TAU) * motion,
    );
    shadow.position.set(x, 1, z);
    shadow.scale.set(s * 18, s * 14, 1);
    m.updateMatrix();
    shadow.updateMatrix();
    bodies.setMatrixAt(i, m.matrix);
    shadows.setMatrixAt(i, shadow.matrix);
  });
  bodies.instanceMatrix.needsUpdate = true;
  shadows.instanceMatrix.needsUpdate = true;
}
function fuji() {
  const g = new T.Group();
  const rings = [
    [0, 0],
    [68, 0],
    [73, 4],
    [72, 9],
    [56, 23],
    [40, 43],
    [40, 43],
    [28, 64],
    [20, 81],
    [16, 84],
    [0, 84],
  ];
  const geo = new T.LatheGeometry(
    rings.map(([r, h]) => new T.Vector2(r, h)),
    64,
  );
  const colors = [],
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = (TAU * floor(i / rings.length)) / 64,
      j = i % rings.length;
    if (j === 5 || j === 6) {
      const v = sin(a * 9) * 5 + 7;
      p.setY(i, 43 + v);
      p.setX(i, (40 - v * 0.57) * sin(a));
      p.setZ(i, (40 - v * 0.57) * cos(a));
    }
    colors.push(...new T.Color(j >= 6 ? 0xfaffff : j >= 4 ? 0x5598ed : 0x3154a4).toArray());
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true }));
  g.add(m);
  return g;
}
function egg() {
  const g = new T.Group();
  const pts = [
    [0, 0],
    [13, 1],
    [23, 5],
    [30, 15],
    [32, 27],
    [30, 38],
    [24, 50],
    [18, 63],
    [15, 74],
    [10, 80],
    [0, 82],
  ];
  const m = mesh(
    g,
    new T.LatheGeometry(
      pts.map(([x, y]) => new T.Vector2(x, y)),
      36,
    ),
    0x7735b8,
  );
  m.material.roughness = 0.31;
  ball(g, 0x36205e, 0, 78, 0, 18, 8, 18);
  for (let i = 0; i < 5; i++) {
    const a = (i * TAU) / 5;
    const leaf = ball(g, 0x36205e, 16 * sin(a), 72, 16 * cos(a), 7, 12, 4);
    leaf.rotation.order = "YXZ";
    leaf.rotation.y = a;
    leaf.rotation.x = -0.51;
  }
  mesh(g, new T.CylinderGeometry(5, 4, 19, 12), 0x382559, 3, 89, 0).rotation.z = -0.38;
  return g;
}
function hawk() {
  const g = new T.Group();
  ball(g, 0xa45a30, 0, 32, 0, 41, 23, 22);
  const cream = 0xffe6af,
    cap = 0x69432f,
    mask = 0x39252a;
  ball(g, cream, -11, 24, 0, 31, 17, 21);
  ball(g, cream, -33, 37, 0, 23, 19, 21);
  ball(g, cap, -33, 50, 0, 26, 21, 23);
  // Tapered bill with a dark, recurved tip.
  const hook = new T.Shape();
  hook.moveTo(-56, 49);
  hook.bezierCurveTo(-71, 51, -78, 42, -72, 30);
  hook.quadraticCurveTo(-71, 39, -56, 38);
  hook.closePath();
  mesh(
    g,
    new T.ExtrudeGeometry(hook, {
      depth: 6,
      bevelThickness: 2,
      bevelSize: 1,
      bevelSegments: 4,
    }),
    0x382834,
    0,
    0,
    -3,
  );
  ball(g, 0xffb421, -56, 44, 0, 10, 8, 11);
  for (const side of [-1, 1]) {
    // Dark eye stripe and contrasting supercilium follow the head contour.
    ball(g, mask, -34, 49, side * 19, 21, 9, 5).rotation.z = 0.09;
    ball(g, 0xffbe22, -45, 50, side * 22, 7.9, 8, 3.2);
    ball(g, 0x201722, -46.4, 50.4, side * 24.5, 4.7, 5.4, 1.9);
    ball(g, 0xfffdf3, -48, 52, side * 26.2, 1.6, 1.6, 0.8);
    ball(g, cream, -36, 59.5, side * 19, 18.5, 3.6, 4.6).rotation.z = 0.29;
    ball(g, mask, -42, 57.3, side * 23, 10, 1.9, 3).rotation.z = 0.29;
    ball(g, mask, -59, 46, side * 9.7, 2, 1.15, 1);
    for (let i = 0; i < 3; i++) {
      ball(g, 0xa46138, -29 + i * 8, 26 - i * 2, side * (17 + i * 1.7), 2, 4, 1.7).rotation.z =
        0.35;
    }
    const w = group(g);
    w.name = "wing" + side;
    w.position.set(-6, 39, side * 12);
    for (let i = 0; i < 5; i++) {
      const f = ball(
        w,
        i % 2 ? 0x874022 : 0x693321,
        25 + i * 6,
        19 - i * 4,
        side * (31 - i * 3),
        32,
        8,
        9,
      );
      f.rotation.order = "YXZ";
      f.rotation.y = -side * 0.82;
      f.rotation.z = 0.61 - i * 0.13;
    }
    ball(w, 0xc17032, 13, 8, side * 13, 29, 11, 17).rotation.y = -side * 0.69;
    ball(g, 0xffa226, -8, 10, side * 9, 10, 5, 6);
  }

  ball(g, 0x6e351f, 39, 38, 0, 30, 7, 14).rotation.z = 0.32;
  return g;
}
const models = { fuji: fuji(), egg: egg(), hawk: hawk() };
models.air = models.egg;
function spawn(kind, x) {
  const m = models[kind].clone();
  scene.add(m);
  things.push({
    kind,
    x,
    m,
    shadow: shade(kind === "fuji" ? 64 : 32),
    passed: false,
  });
}
function remove(o) {
  scene.remove(o.m, o.shadow);
  o.shadow.material.dispose();
}
function clearThings() {
  things.forEach(remove);
  things = [];
}
function altitude(o) {
  return o.kind === "air" || o.kind === "hawk" ? 139 + 8 * sin(clock * 3 + o.x * 0.003) : 0;
}
function obstacle(o) {
  const h = altitude(o);
  const remaining = phase === "lost" && !o.passed && h === 0 ? max(0, 1 - age * 4) : 1;
  o.m.visible = o.shadow.visible = remaining > 0;
  o.m.scale.setScalar(remaining);
  o.shadow.material.opacity = 0.19 * remaining;
  o.m.position.set(o.x, h, 0);
  o.shadow.position.set(o.x, 1, 0);
  if (o.kind === "hawk") {
    for (const side of [-1, 1])
      o.m.getObjectByName("wing" + side).rotation.x = side * 0.88 * sin(clock * 10);
    o.m.rotation.y = 0.25;
  }
  if (o.kind === "air") {
    o.m.rotation.z = 0.36 * sin(clock * 3);
    o.m.rotation.y = clock * 2;
  }
  if (o.kind === "egg") o.m.rotation.y = 0.42;
}
let hero, mixer, pose;
const sheepShadow = shade(68);
// Lock the duration at takeoff so crossing a level boundary never cuts a jump short.
let jumpTime = pace(1).flight;
function height() {
  const u = max(0, jump / jumpTime);
  return 4 * 192 * u * (1 - u);
}
function player() {
  const a = phase === "lost" ? 0 : sin(clock * 19),
    h = height();
  hero.position.set(X, h, 0);
  hero.rotation.y = 0.84;
  hero.scale.setScalar(2240);
  if (jump >= 0) {
    pose.time = 0.15 + (0.52 * jump) / jumpTime;
    mixer.update(0);
  } else {
    pose.time = 0;
    mixer.update(0);
    for (const [i, n] of ["ForeL", "ForeR", "HindL", "HindR"].entries())
      hero.getObjectByName(n).rotation.x = a * [1, -1, -1, 1][i] * 0.55;
    hero.getObjectByName("Head").rotation.x = phase === "lost" ? 0 : 0.08 * sin(clock * 38);
    hero.getObjectByName("Tail").rotation.x = a * 0.46;
    hero.position.y = 5 * a * a;
  }
  if (phase === "lost") {
    const tilt = T.MathUtils.smoothstep(age, 0, 0.24);
    hero.rotation.z = tilt * 0.48;
    hero.position.y = max(0, h - 1000 * age * age) + 12 * tilt;
  } else hero.rotation.z = 0;
  sheepShadow.position.set(X, 1, 0);
  sheepShadow.material.opacity = 0.22 - h * 0.00075;
}
function burst() {
  for (let i = 0; i < 9; i++)
    particles.push({
      x: X - 36 + Math.random() * 55,
      y: -13,
      vx: -Math.random() * 195,
      vy: -Math.random() * 125,
      life: 0.32,
    });
}
const result = document.querySelector("#result");
const share = document.querySelector("#share");
let counts;
function level() {
  return levelFor(score);
}
function refillSequence(forLevel) {
  if (forLevel === 1) {
    sequence = ["egg", "air", "hawk", "fuji"];
    for (let j = 3; j > 0; j--) {
      const k = floor(Math.random() * (j + 1));
      [sequence[j], sequence[k]] = [sequence[k], sequence[j]];
    }
    return;
  }
  // Pair fly-unders with immediate jumps, then introduce uneven runs of jumps.
  const patterns =
    forLevel === 2
      ? ["AGAG", "GAGG", "AGGA", "GAAG"]
      : ["AGGAG", "GAGAG", "AGGGA", "GGAAG", "AAGAG", "GAGGA"];
  const pattern = patterns[floor(Math.random() * patterns.length)];
  sequence = Array.from(pattern, (type) =>
    type === "G" ? (Math.random() < 0.5 ? "egg" : "fuji") : Math.random() < 0.5 ? "air" : "hawk",
  );
}
let levelUpAt = -Infinity;
function countEncounter(kind) {
  counts[kind === "air" ? "egg" : kind]++;
  score = counts.fuji + counts.hawk + counts.egg;
  if (score % levelSize === 0) levelUpAt = clock;
}
function showResult() {
  const { fuji, hawk, egg } = counts;
  for (const [id, value] of Object.entries({
    ...counts,
    total: score,
    best,
    level: level(),
  })) {
    document.getElementById(id).textContent = value;
  }
  const intent = new URL("https://x.com/intent/tweet");
  intent.searchParams.set(
    "text",
    `🎍 2027年の初夢は… 🐑💨
🗻 ${fuji}富士　🦅 ${hawk}鷹　🍆 ${egg}なすび
🏆 合計${score}点　✨ レベル${level()}
#syumai2027`,
  );
  if (
    location.protocol === "https:" &&
    !["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
  )
    intent.searchParams.set("url", location.origin + location.pathname);
  share.href = intent.href;
  result.hidden = false;
}
let intro = false;
function start() {
  intro = phase === "title";
  result.hidden = true;
  counts = { fuji: 0, hawk: 0, egg: 0 };
  clearThings();
  phase = "play";
  score = 0;
  levelUpAt = -Infinity;
  jump = -1;
  age = 0;
  spawned = 0;
  spacing = createSpacing();
  nextDistance = spawnDistance + pace(1).speed * 0.28;
  buffer = 0;
  particles = [];
  sequence = ["fuji", "hawk", "egg", "air"];
}
function input() {
  unlock();
  if (!hero) return;
  if (paused) {
    paused = false;
    return;
  }
  if (phase === "title" || settled()) start();
  else if (phase === "play" && (jump < 0 || jump > jumpTime - 0.12)) buffer = 0.13;
}
addEventListener("keydown", (e) => {
  if (e.target.closest?.("#sound")) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) input();
  }
  if (e.code === "Escape" && phase === "play" && !e.repeat) paused = !paused;
});
addEventListener("pointerdown", (e) => {
  if (e.button === 0 && e.isPrimary && !share.contains(e.target) && !e.target.closest("#sound"))
    input();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && phase === "play") paused = true;
});
function hit(o) {
  const dx = abs(o.x - X),
    h = height(),
    alt = altitude(o);
  if (o.kind === "fuji") return dx < 89 && h < 76 - max(0, dx - 49) * 1.45;
  if (o.kind === "egg") return dx < 65 && h < 81;
  return dx < airRadius[o.kind] && h + 87 > alt && h < alt + (o.kind === "air" ? 86 : 72);
}
function step(dt) {
  if (settled()) return;
  clock += dt;
  age += dt;
  if (phase === "lost") {
    particles = [];
    return;
  }
  speed = pace(level()).speed;
  scroll += dt * (phase === "title" ? 155 : speed);
  if (phase === "title") return;
  if (jump >= 0) {
    jump += dt;
    if (jump >= jumpTime) {
      jump = -1;
      burst();
    }
  }
  if (buffer > 0 && jump < 0) {
    jumpTime = pace(level()).flight;
    jump = 0;
    sounds.jump();
    buffer = 0;
    burst();
  }
  buffer -= dt;
  while (nextDistance <= spawnDistance) {
    const kind = sequence.shift();
    spawn(kind, X + nextDistance);
    if (!sequence.length) refillSequence(levelFor(spawned + 1));
    nextDistance += spacing(kind, sequence[0], spawned);
    spawned++;
  }
  nextDistance -= speed * dt;
  for (const o of things) {
    o.x -= speed * dt;
    if (!o.passed && hit(o)) {
      countEncounter(o.kind);
      for (const member of pack) {
        member.landingHeight = member.m.position.y;
        member.landingGap = X - member.m.position.x;
      }
      phase = "lost";
      age = 0;
      best = max(best, score);
      showResult();
      sounds.end();
      try {
        localStorage.syumai27Seen = best;
      } catch {}
      return;
    }
    if (!o.passed && o.x < X - 90) {
      countEncounter(o.kind);
      if (score % levelSize === 0) sounds.level();
      else sounds.pass();
      o.passed = true;
    }
  }
  while (things.length && things[0].x < cam.left - 110) remove(things.shift());
  for (const p of particles) {
    p.life -= dt;
    p.x += dt * p.vx;
    p.y += dt * p.vy;
    p.vy += dt * 360;
  }
  particles = particles.filter((p) => p.life > 0);
}
const ui = document.createElement("canvas");
document.body.append(ui);
const pen = ui.getContext("2d");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
// Match the 2D effects to the track without scaling the HUD.
function trackTransform() {
  const zoom = W / (cam.right - cam.left);
  c.translate(0, G + 76);
  c.scale(zoom, zoom);
  c.translate(-cam.left, -76);
}
function celebrate(t) {
  if (t < 0 || t > 1.35) return;
  c.save();
  c.globalAlpha = min(1, (1.35 - t) / 0.35);
  if (!reduced.matches) {
    c.save();
    trackTransform();
    // Keep the approach to the right clear.
    const colors = ["#ff5348", "#ffab01", "#fff9bf", "#19babb", "#ff86b7"];
    for (let i = 0; i < 50; i++) {
      const u = t - (i % 6) * 0.032;
      if (u < 0) continue;
      const a = i * 2.4;
      const x = X + sin(a) * (75 + u * 260) - u * 99;
      const y = -58 - u * (360 + ((i * 97) % 430)) + 450 * u * u;
      if (y > 50 || x > X + 196) continue;
      at(x, y, 1, () => rect(-4, -7, 8, 14, colors[i % 5], 1), a + u * 8);
    }
    const r = 83 + min(1, t * 2) * 43;
    for (let i = 0; i < 11; i++) {
      const a = (i * TAU) / 11 + t * 1.7;
      const x = X + r * cos(a),
        y = -height() - 60 + r * 0.8 * sin(a);
      const size = 11 + 6 * sin(i + t * 11);
      sparkle(x, y, size + 4, "#ffa317");
      sparkle(x, y, size, "#fffde4");
    }
    c.restore();
  }
  const zoom = reduced.matches ? 1 : min(1, t * 9 + 0.25) + 0.13 * sin(min(PI, t * 14));
  at(W / 2, H / 2, zoom * min(1.14, W / 810), () => {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      path("M128 -19 H211 L189 5 L211 30 H128Z", "#ce3930");
      path("M149 13 L168 26 H149Z", "#933123");
      sparkle(225, -14, 18, "#ffad14");
      sparkle(241, 8, 9, "#ffad14");
      c.restore();
    }
    rect(-171, -39, 342, 76, "#f39922", 23);
    rect(-171, -43, 342, 75, "#fff5b0", 23);
    rect(-165, -37, 330, 63, "#f45330", 18);
    text("LEVEL " + level(), 0, -3, 42, "#fffef0");
    for (const x of [-123, 123])
      for (const y of [-14, 1]) at(x, y, 1, () => path("M-12 6 L0 -4 L12 6", "#ffe26a", 6));
  });
  c.restore();
}

let hudKey;
function hud() {
  const raised = clock - levelUpAt < 1;
  const key = [phase, paused, score, best, raised, W, H, unit, devicePixelRatio].join(":");
  // Move the static logo as a compositor layer instead of rasterizing text every frame.
  ui.style.transform =
    phase === "title" && !reduced.matches ? "translateY(" + sin(clock * 2) * 7 * unit + "px)" : "";
  if (key === hudKey && !particles.length) return;
  hudKey = particles.length ? null : key;
  const ratio = min(2, devicePixelRatio, 2450 / innerWidth);
  const w = Math.round(innerWidth * ratio),
    h = Math.round(innerHeight * ratio);
  if (ui.width !== w || ui.height !== h) {
    ui.width = w;
    ui.height = h;
  }
  pen.setTransform(w / W, 0, 0, h / H, 0, 0);
  pen.clearRect(0, 0, W, H);
  const sky = c;
  c = pen;
  if (particles.length) {
    c.save();
    trackTransform();
    for (const p of particles) oval(p.x, p.y, 26 * p.life, 23 * p.life, "#fffef6cd");
    c.restore();
  }
  const big = min(1.55, H / 810),
    touch = matchMedia("(pointer:coarse)").matches;
  if (phase === "title") logo();
  if (phase === "play" && !paused) {
    // Leave room above the jump apex on short landscape screens.
    const hudScale = min(1, H / 930);
    at(W / 2, H * 0.14 * hudScale, big * hudScale, () => {
      text("LEVEL  " + level(), 0, -67, 29, raised ? "#e84723" : "#254e70", 7);
      if (raised) for (const side of [-1, 1]) sparkle(side * 96, -68, 15, "#fff49d");
      text(String(score), 0, 0, 75, "#255177", 12);
      text("BEST  " + max(best, score), 0, 58, 22, "#295475", 6);
      for (let i = 0; i < levelSize; i++) {
        rect((i - levelSize / 2) * 18 + 1, 80, 16, 10, "#fffdf1", 4);
        rect(
          (i - levelSize / 2) * 18 + 2,
          81,
          14,
          8,
          i < score % levelSize ? "#ef5834" : "#a6d3dc",
          3,
        );
      }
      const fontSize = score >= 1000 ? 21 : 26;
      rect(-193, 109, 386, 52, "#fffdf1ec", 26);
      text(counts.fuji + "富士", -124, 136, fontSize, "#2d70bd");
      text(counts.hawk + "鷹", -12, 136, fontSize, "#a95124");
      text(counts.egg + "なすび", 111, 136, fontSize, "#703ca0");
    });
  }
  if (paused) {
    text("ひとやすみ", W / 2, H * 0.244, min(76 * big, W / 6.1), "#ef5140", 18);
    text(
      score + " 個クリア   /   BEST " + best,
      W / 2,
      H * 0.244 + 93 * big,
      32 * big,
      "#204b68",
      9,
    );
  }
  if (phase !== "play" || paused) {
    const msg = paused ? "再開" : phase === "lost" ? "もう一度" : "スタート";
    const label = touch ? "タップで" + msg : "スペースキー・クリックで" + msg;
    text(label, W / 2, min(H * 0.925, G + 157 * big), min(W / 21, 27 * big), "#21475e", 8);
  }
  c = sky;
}
// Keep the front edge of the track aligned with the painted panel during the pullback.
function frameCamera() {
  const t =
    phase === "title" ? 0 : phase === "play" && intro && !reduced.matches ? min(1, age / 0.68) : 1;
  const close = 1 - t * t * (3 - 2 * t);
  // Leave room for the flock on narrow screens and the jump apex on ultrawide ones.
  const playZoom = min(1.29, W / 850);
  const titleZoom = min(H / 610, W / 525, 1.52);
  const zoom = T.MathUtils.lerp(playZoom, titleZoom, close);
  // Interpolate in screen space so the sheep never slides past its final position.
  const ahead = T.MathUtils.lerp(
    lookahead * playZoom,
    W / 2 - titleZoom * min(161, W * 0.15),
    close,
  );
  cam.right = X + ahead / zoom;
  cam.left = cam.right - W / zoom;
  cam.top = (aboveTrack + 76) / zoom - 76;
  cam.bottom = cam.top - trackHeight / zoom;
  cam.updateProjectionMatrix();
}
function draw() {
  frameCamera();
  background();
  if (phase === "play" && !paused) celebrate(clock - levelUpAt);
  marks.position.x = floor(cam.left / 146) * 146 - (scroll % 146);
  marks.count = min(96, 3 * (Math.ceil((cam.right - marks.position.x) / 146) + 1));
  flock();
  player();
  things.forEach(obstacle);
  renderer.render(scene, cam);
  hud();
}
let last = 0;
function frame(t) {
  sampleFrame((t - last) * 0.001);
  let dt = min(0.08, (t - last) * 0.001);
  last = t;
  if (settled() && !redraw) {
    requestAnimationFrame(frame);
    return;
  }
  redraw = false;
  if (!paused)
    while (dt > 0) {
      const s = min(1 / 120, dt);
      step(s);
      dt -= s;
    }
  draw();
  if (!TEST) requestAnimationFrame(frame);
}
async function init() {
  const [{ scene: model, animations }, food] = await Promise.all([
    new GLTFLoader().loadAsync(sheepURL),
    fetch(foodURL).then((r) => {
      if (!r.ok) throw new Error("Failed to load dumplings");
      return r.arrayBuffer();
    }),
  ]);
  pack = dumplings(food);
  hero = model;
  scene.add(hero);
  mixer = new T.AnimationMixer(hero);
  pose = mixer.clipAction(animations[1]).play();

  if (!TEST) requestAnimationFrame(frame);
}
init();
if (TEST)
  window.gameTest = {
    state: () => ({
      phase,
      level: level(),
      score,
      counts,
      paused,
      jump,
      best,
      pack: pack?.length,
      zoom: W / (cam.right - cam.left),
      cameraLeft: cam.left,
      viewportWidth: Math.round(W * unit),
      lookahead: cam.right - X,
      playerFraction: (X - cam.left) / (cam.right - cam.left),
      gap: pack && X - Math.max(...pack.map(({ m }) => m.position.x)),
      pursuers: pack?.map(({ m }) => [m.position.x, m.position.y]),
      passed: things
        .filter((o) => o.passed)
        .map((o) => ({
          kind: o.kind,
          x: o.x,
          visible: o.m.visible,
          scale: o.m.scale.x,
        })),
      grounded: pack?.every(({ m }) => m.position.y === 0),
      ready: !!hero,
      next: things.filter((o) => !o.passed).map((o) => [o.kind, (o.x - X) / speed]),
    }),
    runCourse(target, offset = 0, fps = 120) {
      start();
      for (let i = 0; i < target * fps * 3 && score < target && phase === "play"; i++) {
        const upcoming = things.find((o) => o.x > X && altitude(o) === 0);
        const { flight, margin } = pace(level());
        // Hit the frame nearest to the target instead of always rounding late.
        const lead = flight / 2 + offset * margin * 0.4;
        if (upcoming && (upcoming.x - X) / speed <= lead + 0.5 / fps && jump < 0) input();
        for (let j = 0; j < 120 / fps; j++) step(1 / 120);
      }
      return {
        score,
        phase,
        speed: pace(level()).speed,
        flight: pace(level()).flight,
        level: level(),
        ground: minimumGap("fuji", "egg", level()),
        air: minimumGap("hawk", "fuji", level()),
      };
    },
    advance(seconds) {
      while (seconds > 0) {
        const t = min(1 / 120, seconds);
        if (!paused) step(t);
        seconds -= t;
      }
      draw();
    },
  };
