import {
  tripScale,
  HALF_ROAD,
  BLOCK,
  KM_PER_BLOCK,
  junctionX,
  junctionZ,
} from "./road";
import { ids, dist, scenario, path, type Party } from "./game";
import { X, Z } from "./driving";

// Replaying a challenge should reproduce the same customers and locations.
export function dispatch(seed: number) {
  let previous = "";
  let lengthSeed = seed;
  function pick<T>(items: T[]) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return items[Math.floor((seed / 4294967296) * items.length)];
  }
  return (level: number, origin = 8, free = false) => {
    const party: Party = [],
      used = new Set([origin]);
    let at = origin;
    const count = free ? 1 : Math.min(level, 3);
    const pool = Array.from({ length: 8 }, (_, i) => scenario(1, i)[0]);
    for (let i = 0; i < count; i++) {
      const rider = pick(
        pool.filter(
          (p) => p.name !== previous && !party.some((r) => r.name === p.name),
        ),
      );
      previous = rider.name;
      const stop = (max: number) => {
        const available = ids.filter((n) => !used.has(n));
        const nearby = available.filter((n) => dist(at, n) <= max);
        const pool = nearby.length ? nearby : available;
        const straight = pool.filter((n) => X(n) === X(at) || Z(n) === Z(at));
        const choices = straight.length ? straight : pool;
        const longer = choices.filter((n) => dist(at, n) >= 2);
        const node = pick(max > 2 && longer.length ? longer : choices);
        used.add(node);
        at = node;
        return node;
      };
      const a = stop(2),
        b = stop(3);
      const scale = tripScale(lengthSeed);
      lengthSeed = (Math.imul(lengthSeed, 22695477) + 1) >>> 0;
      const originNode = i ? party[i - 1].b : origin;
      const approachNode = [
        originNode,
        ...path(originNode, a, -1, new Map()),
      ].at(-2)!;
      const setback = 0.21 + ((lengthSeed >>> 8) % 19) * 0.01;
      party.push({
        ...rider,
        approachNode,
        setback,
        scale,
        a,
        b,
        fare: Math.round(30 + (dist(a, b) + setback) * scale * 12.6),
        limit:
          (level === 8 && i === 0 ? 65 : rider.limit + 15) +
          ((dist(i ? party[i - 1].b : origin, a) + dist(a, b)) *
            (Math.round(scale * 16.8) - 24)) /
            3.5,
      });
    }
    return party;
  };
}
export const assignedDistance = (party: Party) =>
  party.reduce(
    (sum, p, i) => sum + dist(i ? party[i - 1].b : 8, p.a) + dist(p.a, p.b),
    0,
  );

export function guidance(
  a: number,
  b: number,
  goal: number,
  block: number,
  slow: Map<number, number>,
): number[][] {
  if (goal < 0) return [];
  // Both city grids share the same street layout. Connect their east/west gateways.
  const east = goal >= 12;
  if (a > 2.5 * BLOCK && a < 5.5 * BLOCK && Math.abs(b - BLOCK) < 4) {
    const gateway = (east ? 5.5 : 2.5) * BLOCK;
    return [
      [gateway, BLOCK],
      ...guidance(gateway, BLOCK, goal, block, slow).slice(1),
    ];
  }
  if (east && a >= 4 * BLOCK)
    return guidance(a - 8 * BLOCK, b, goal - 12, -1, new Map()).map(
      ([x, z]) => [x + 8 * BLOCK, z],
    );
  if (east || a >= 4 * BLOCK) {
    const gate = (east ? 2.5 : 5.5) * BLOCK;
    const exit = (east ? 5.5 : 2.5) * BLOCK;
    const entry = guidance(a, b, east ? 11 : 20, block, slow);
    if (Math.abs(b - BLOCK) < 4 && Math.abs(a - gate) < BLOCK) entry.length = 0;
    return [
      ...entry,
      [gate, BLOCK],
      [exit, BLOCK],
      ...guidance(exit, BLOCK, goal, block, slow).slice(1),
    ];
  }
  const u = Math.max(-2.5 * BLOCK, Math.min(2.5 * BLOCK, junctionX(a)));
  const v = Math.max(-2 * BLOCK, Math.min(2 * BLOCK, junctionZ(b)));
  const cx = Math.max(X(0), Math.min(X(3), u)),
    cz = Math.max(Z(0), Math.min(Z(8), v));
  const node = (cx - X(0)) / BLOCK + 4 * ((cz - Z(0)) / BLOCK);
  const points = [[u, v]];
  if (u !== cx) points.push([cx, v]);
  if (v !== cz) points.push([cx, cz]);
  for (const n of path(node, goal, block, slow)) points.push([X(n), Z(n)]);
  // Skip the last junction once the driver is already heading down the correct street.
  if (points.length > 1) {
    const [x, z] = points[1];
    if (
      (x - u) * (a - u) + (z - v) * (b - v) >
      HALF_ROAD * Math.hypot(x - u, z - v)
    )
      points.shift();
  }
  return points;
}

// Look along the current street to the first change of direction on the GPS.
export function turnCue(
  car: { x: number; z: number; yaw: number },
  points: number[][],
) {
  const angle = (Math.round(car.yaw / (Math.PI / 2)) * Math.PI) / 2;
  const dx = Math.round(Math.cos(angle)),
    dz = Math.round(Math.sin(angle));
  for (let i = 0; i + 1 < points.length; i++) {
    const [x, z] = points[i],
      [u, v] = points[i + 1];
    const ahead = (x - car.x) * dx + (z - car.z) * dz;
    if (
      ahead < -HALF_ROAD ||
      Math.abs((x - car.x) * dz - (z - car.z) * dx) > HALF_ROAD
    )
      return "";
    const cross = dx * (v - z) - dz * (u - x);
    if (Math.abs(cross) <= HALF_ROAD) continue;
    const side = cross > 0 ? "right" : "left";
    return (
      "Turn " +
      side +
      (ahead <= HALF_ROAD
        ? " now"
        : " in " + Math.round((ahead * KM_PER_BLOCK * 100) / BLOCK) * 10 + " m")
    );
  }
  return "";
}
