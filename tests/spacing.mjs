import assert from "node:assert/strict";
import { createSpacing, levelFor, pace, runningSpeed } from "../src/course.js";

const kinds = ["egg", "fuji", "air", "hawk"];
for (const width of [800, 950, 1400, 2200]) {
  for (const from of kinds)
    for (const to of kinds) {
      const spacing = createSpacing(() => 0);
      for (let i = 0; i < 1000; i++) {
        const level = levelFor(i);
        const speed = runningSpeed(levelFor(i + 1), width);
        const { flight, margin } = pace(level);
        const clear = (kind) =>
          kind === "hawk" ? 79 / speed : kind === "air" ? 63 / speed : flight / 2;
        const gap = spacing(from, to, i, width) / speed;
        assert(gap + 1e-9 >= clear(from) + clear(to) + margin);
      }
    }
}
// Even a repeating input must create both quick sequences and longer breaks.
for (const n of [1, 2, 3, 5, 10, 50]) {
  const spacing = createSpacing(() => 0.4);
  const gaps = Array.from(
    { length: 9 },
    (_, i) => spacing("fuji", "egg", (n - 1) * 10 + i, 800) / runningSpeed(n, 800),
  );
  assert(Math.max(...gaps) - Math.min(...gaps) > 0.8 * pace(n).flight);
}
console.log("Spacing and margins OK");
