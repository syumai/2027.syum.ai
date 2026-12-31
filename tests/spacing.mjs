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

// Level 1 stays accessible, and levels 6–11 keep a noticeable step in speed.
// By 100 points the player should already be within 5% of maximum speed.
for (const width of [800, 950, 1400, 2200]) {
  const speed = (level) => runningSpeed(level, width);
  assert(speed(1) > 490 && speed(1) < 560);
  for (let l = 6; l <= 11; l++) {
    assert(speed(l) >= speed(l - 1) * 1.045);
    assert(pace(l).flight < pace(l - 1).flight);
    assert(pace(l).margin < pace(l - 1).margin);
  }
  assert(speed(11) >= 1.6 * speed(5));
  assert(speed(11) >= 0.95 * speed(10000));
}
