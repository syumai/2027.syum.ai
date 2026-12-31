export const levelSize = 10;
export function levelFor(score) {
  return 1 + Math.floor(score / levelSize);
}

// Distances use the same world coordinates as the camera. Durations are seconds.
const stages = [
  { speed: 545, cap: 0.7, flight: 0.79, margin: 0.18 },
  { speed: 815, cap: 0.9, flight: 0.62, margin: 0.13 },
  { speed: 1030, cap: 1.08, flight: 0.5, margin: 0.09 },
  { speed: 1210, cap: 1.21, flight: 0.43, margin: 0.065 },
  { speed: 1350, cap: 1.29, flight: 0.39, margin: 0.05 },
  { speed: 1540, cap: 1.44, flight: 0.355, margin: 0.046 },
  { speed: 1750, cap: 1.59, flight: 0.325, margin: 0.042 },
  { speed: 1970, cap: 1.74, flight: 0.3, margin: 0.038 },
  { speed: 2190, cap: 1.88, flight: 0.28, margin: 0.035 },
  { speed: 2420, cap: 2.0, flight: 0.26, margin: 0.032 },
  { speed: 2650, cap: 2.1, flight: 0.245, margin: 0.03 },
];
export function pace(level) {
  if (level <= stages.length) return stages[level - 1];
  // 100 points starts level 11. Beyond it, approach a bounded endgame.
  const extra = level - stages.length;
  const t = extra / (extra + 5);
  const peak = stages.at(-1);
  return {
    speed: peak.speed + 120 * t,
    cap: peak.cap + 0.1 * t,
    flight: peak.flight - 0.01 * t,
    margin: peak.margin - 0.003 * t,
  };
}
export function runningSpeed(level, width) {
  const { speed, cap } = pace(level);
  return Math.min(speed, width * cap);
}
export const airRadius = { hawk: 79, air: 63 };
export function minimumGap(from, to, level, width) {
  const { flight, margin } = pace(level);
  const speed = runningSpeed(level, width);
  // A ground obstacle sits at a jump's midpoint. Stay grounded for the
  // horizontal collision radius on either side of a flying obstacle.
  const clearance = (kind) => (airRadius[kind] ? airRadius[kind] / speed : flight / 2);
  const bothFlying = airRadius[from] && airRadius[to];
  return Math.max(clearance(from) + clearance(to), bothFlying ? flight * 0.63 : 0) + margin;
}

// Group tight and medium gaps into short runs, with a longer break between runs.
export function createSpacing(random = Math.random) {
  let left = 0;
  return (from, to, index, width) => {
    const level = levelFor(index);
    const nextLevel = levelFor(index + 1);
    const { flight } = pace(level);
    const minimum = minimumGap(from, to, level, width);
    let extra;
    if (level !== nextLevel) {
      // A pending obstacle can already be visible when the speed changes.
      extra = 0.24 + random() * 0.24;
      left = 0;
    } else if (left === 0) {
      left = 2 + Math.floor(random() * 3);
      extra = flight * (0.22 + random() * 0.42);
    } else if (--left === 0) {
      extra = flight * (0.72 + random() * 0.58);
    } else {
      extra = flight * random() ** 2 * 0.35;
    }
    // Measure from centre to centre, using the faster speed across a level boundary.
    return (minimum + extra) * runningSpeed(nextLevel, width);
  };
}
