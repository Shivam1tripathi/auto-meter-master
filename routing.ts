import {
  cities,
  highway,
  BLOCK,
  HALF_ROAD,
  junctionX,
  junctionZ,
} from "./road";
import { edge } from "./game";

type Position = { x: number; z: number };
type Bay = Position & { dx: number; dz: number; fromX: number; fromZ: number };
const nodes = cities.flatMap(({ center, row }, id) =>
  Array.from({ length: 30 }, (_, k) => {
    const i = Math.floor(k / 5),
      j = k % 5;
    return {
      x: center + i - 2.5,
      z: row + j - 2,
      local:
        id === 0 && i > 0 && i < 5 && j > 0 && j < 4 ? (j - 1) * 4 + i - 1 : -1,
    };
  }),
);
const links = nodes.map((n) =>
  nodes.flatMap((m, j) => {
    const span = Math.abs(n.x - m.x) + Math.abs(n.z - m.z);
    if (span !== 1) {
      if (span !== 3) return [];
      const road = highway(
        ((n.x + m.x) * BLOCK) / 2,
        ((n.z + m.z) * BLOCK) / 2,
      );
      if (!road || (road.vertical ? n.x !== m.x : n.z !== m.z)) return [];
    }
    return [
      { j, span, id: n.local < 0 || m.local < 0 ? -2 : edge(n.local, m.local) },
    ];
  }),
);
let cached:
  | {
      goal: number;
      blocked: number;
      slow: Map<number, number>;
      size: number;
      dist: Float64Array;
      next: Int16Array;
    }
  | undefined;
function pathsTo(goal: number, blocked: number, slow: Map<number, number>) {
  if (
    cached &&
    cached.goal === goal &&
    cached.blocked === blocked &&
    cached.slow === slow &&
    cached.size === BLOCK
  )
    return cached;
  const dist = new Float64Array(nodes.length).fill(Infinity),
    next = new Int16Array(nodes.length).fill(-1);
  const done = new Uint8Array(nodes.length);
  dist[goal] = 0;
  for (;;) {
    let i = -1,
      best = Infinity;
    for (let j = 0; j < nodes.length; j++)
      if (!done[j] && dist[j] < best) {
        i = j;
        best = dist[j];
      }
    if (i < 0) break;
    done[i] = 1;
    for (const { id, j, span } of links[i]) {
      if (id === blocked) continue;
      const following = nodes[next[i]];
      const bend =
        following &&
        (nodes[j].x === nodes[i].x) !== (following.x === nodes[i].x);
      const cost = best + (span * BLOCK) / (slow.get(id) || 1) + (bend ? 1 : 0);
      if (cost < dist[j]) {
        dist[j] = cost;
        next[j] = i;
      }
    }
  }
  return (cached = { goal, blocked, slow, size: BLOCK, dist, next });
}
export function roadPath(
  car: Position & { yaw: number },
  bay: Bay,
  blocked: number,
  slow: Map<number, number>,
) {
  const { x, z, dx, dz, fromX, fromZ } = bay;
  const along = (x - car.x) * dx + (z - car.z) * dz;
  const side = (car.x - fromX) * dz - (car.z - fromZ) * dx;
  const start = (car.x - fromX) * dx + (car.z - fromZ) * dz;
  const last = [x, z];
  if (
    along >= -2.65 &&
    start >= -HALF_ROAD &&
    Math.abs(side) <= HALF_ROAD &&
    (side >= 0 || Math.abs(start) <= HALF_ROAD)
  )
    return [last];
  const goal = nodes.findIndex(
    (n) => n.x * BLOCK === fromX && n.z * BLOCK === fromZ,
  );
  if (goal < 0) return [last];
  const { dist, next } = pathsTo(goal, blocked, slow);
  const ax = junctionX(car.x),
    az = junctionZ(car.z);
  const link = highway(car.x, car.z);
  const vertical = link
    ? link.vertical
    : Math.abs(car.x - ax) < Math.abs(car.z - az);
  const heading = vertical ? Math.sin(car.yaw) : Math.cos(car.yaw);
  let pick = -1,
    best = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i].x * BLOCK,
      b = nodes[i].z * BLOCK;
    if (vertical ? a !== ax : b !== az) continue;
    const delta = vertical ? b - car.z : a - car.x;
    const length = Math.abs(delta);
    if (
      length > BLOCK &&
      !(
        link &&
        Math.abs((vertical ? b : a) - link.center * BLOCK) === 1.5 * BLOCK
      )
    )
      continue;
    if (
      Math.abs(car.x - ax) <= HALF_ROAD &&
      Math.abs(car.z - az) <= HALF_ROAD &&
      length > HALF_ROAD &&
      !link
    )
      continue;
    const score =
      dist[i] + length + (delta * heading < -HALF_ROAD ? BLOCK * 2.1 : 0);
    if (score < best) {
      pick = i;
      best = score;
    }
  }
  const path: number[][] = [];
  for (let i = pick; i >= 0; i = next[i]) {
    const a = nodes[i].x * BLOCK,
      b = nodes[i].z * BLOCK;
    const p = path.at(-2),
      q = path.at(-1);
    if (p && q && ((p[0] === a && q[0] === a) || (p[1] === b && q[1] === b)))
      path.pop();
    path.push([a, b]);
  }
  path.push(last);
  return path;
}
