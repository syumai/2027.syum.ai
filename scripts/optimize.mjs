import { MeshoptSimplifier as opt } from "meshoptimizer";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import fs from "node:fs";
await opt.ready;
const geo = new STLLoader().parse(
  Uint8Array.from(fs.readFileSync("assets/syumai-40mm.stl")).buffer,
);
geo.rotateX(-Math.PI / 2);
const meta = JSON.parse(fs.readFileSync("assets/syumai-40mm.json"));
let start = 0;
const chunks = [];
meta.triangles.forEach((n, i) => {
  const part = new T.BufferGeometry();
  part.setAttribute(
    "position",
    new T.BufferAttribute(geo.attributes.position.array.slice(start, start + n * 9), 3),
  );
  start += n * 9;
  const g = mergeVertices(part, 0.0001),
    p = g.attributes.position.array;
  const [index] = opt.simplify(
    Uint32Array.from(g.index.array),
    p,
    3,
    [3000, 420, 400, 650][i] * 3,
    0.008,
  );
  const [map, count] = opt.compactMesh(index);
  const pos = new Float32Array(count * 3);
  map.forEach((k, j) => {
    if (k < count) pos.set(p.subarray(3 * j, 3 * j + 3), 3 * k);
  });
  chunks.push(
    Buffer.from(new Uint32Array([count, index.length]).buffer),
    Buffer.from(pos.buffer),
    Buffer.from(index.buffer),
  );
});
fs.writeFileSync("assets/syumai.bin", Buffer.concat(chunks));
