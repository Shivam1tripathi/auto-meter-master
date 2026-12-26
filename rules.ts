import { cities, HALF_ROAD, BLOCK, SCALE, junctionX, junctionZ } from "./road";
import type { Vehicle } from "./driving";
import { zoneAt, zoneLimit } from "./road";
export function speedLimit({ x, z }: { x: number; z: number }) {
  return zoneAt(x, z) ? zoneLimit : Infinity;
}
const junctionLayout = [
  [-5, 10, 1.6],
  [5, 0, 7],
  [-15, 0, 12],
  [-5, -10, 4],
  [15, 10, 10],
  [15, -10, 2],
];
const layout = () =>
  (BLOCK >= 84
    ? cities.flatMap((c, i) =>
        junctionLayout.map(([x, z, o]) => [
          x + c.center * 10,
          z + c.row * 10,
          o + i * 4,
        ]),
      )
    : junctionLayout
  ).map(([x, z, o]) => [x * SCALE, z * SCALE, o]);
export let junctions = layout();
export const stopLine = HALF_ROAD + 1.15;
const makeLights = () =>
  junctions.flatMap(([x, z, offset]) =>
    [0, 1, 2, 3].map((i) => {
      const dx = [1, 0, -1, 0][i],
        dz = [0, 1, 0, -1][i];
      return { x: x - dx * stopLine, z: z - dz * stopLine, dx, dz, offset };
    }),
  );
export let lights = makeLights();
export type Light = (typeof lights)[number];
// Fixed phases: pedestrian clearance, east/west, all red, north/south, all red.
export const CYCLE = 36;
export function signal(l: Light, t: number) {
  const phase = (t + l.offset) % CYCLE,
    start = l.dx ? 8 : 22;
  const color =
    phase < start || phase >= start + 13
      ? "red"
      : phase < start + 11
        ? "green"
        : "amber";
  const next =
    color === "red"
      ? phase < start
        ? start
        : start + CYCLE
      : start + (color === "green" ? 11 : 13);
  return { color, seconds: Math.max(1, Math.ceil(next - phase)) };
}
export function approach(car: Vehicle) {
  const dx = Math.cos(car.yaw),
    dz = Math.sin(car.yaw);
  let nearest = Infinity,
    found: Light | undefined;
  for (const l of lights) {
    if (l.dx * dx + l.dz * dz < 0.78) continue;
    const d = (l.x - car.x) * l.dx + (l.z - car.z) * l.dz;
    if (
      d >= -0.1 &&
      d < 36 &&
      d < nearest &&
      Math.abs((l.x - car.x) * l.dz - (l.z - car.z) * l.dx) < HALF_ROAD
    ) {
      nearest = d;
      found = l;
    }
  }
  return found;
}
const makeCrossings = () => [
  ...lights
    .filter((l) => l.dx + l.dz === 1)
    .map((l) => ({
      x: l.x + l.dx * 0.65,
      z: l.z + l.dz * 0.65,
      dx: -l.dz,
      dz: l.dx,
      offset: l.offset,
      cycle: CYCLE,
    })),
  { x: 0, z: BLOCK, dx: 0, dz: 1, cycle: 14, offset: 7 },
  { x: BLOCK, z: 0, dx: 0, dz: 1, cycle: 13, offset: 3 },
  { x: -BLOCK / 2, z: -BLOCK / 2, dx: 1, dz: 0, cycle: 15, offset: 8 },
];
export let crossings = makeCrossings();
export function refreshSignals() {
  junctions = layout();
  lights = makeLights();
  crossings = makeCrossings();
}
export function pedestrians(t: number) {
  return crossings.flatMap((c, i) =>
    Array.from({ length: i % 3 === 0 ? 3 : 1 }, (_, j) => {
      const time = t + c.offset,
        phase = time % c.cycle;
      const f = Math.min(1, Math.max(0, (phase - 0.31 * j) / 4.6)),
        dir = (Math.floor(time / c.cycle) + j) % 2 ? 1 : -1;
      const side = (f - 0.5) * (2 * HALF_ROAD + 0.16) * dir,
        along = (j - 1) * 0.305 + Math.sin(f * Math.PI) * 0.08;
      return {
        x: c.x + c.dx * side + c.dz * along,
        z: c.z + c.dz * side - c.dx * along,
        yaw: Math.atan2(dir * c.dz, dir * c.dx),
        lift: 0,
        tilt: 0,
        moving: f > 0 && f < 1,
      };
    }),
  );
}
export type Walker = ReturnType<typeof pedestrians>[number];
export function crossingAhead(v: Vehicle, people: Walker[], range: number) {
  const dx = Math.cos(v.yaw),
    dz = Math.sin(v.yaw);
  return people.some((p) => {
    if (!p.moving) return false;
    const a = p.x - v.x,
      b = p.z - v.z,
      d = dx * a + dz * b;
    return d > 0 && d < range && Math.abs(a * dz - b * dx) < 0.67;
  });
}
export function mustYield(car: Vehicle, t: number, people: Walker[]) {
  const l = approach(car);
  if (
    l &&
    signal(l, t).color !== "green" &&
    (l.x - car.x) * l.dx + (l.z - car.z) * l.dz < 1.05
  )
    return true;
  return crossingAhead(car, people, 1.5);
}
export function wrongSide(v: Vehicle) {
  const dx = Math.cos(v.yaw),
    dz = Math.sin(v.yaw);
  const x = v.x - junctionX(v.x),
    z = v.z - junctionZ(v.z);
  return (
    (Math.abs(dx) > 0.85 && Math.abs(x) > HALF_ROAD && z * dx > 0.19) ||
    (Math.abs(dz) > 0.85 && Math.abs(z) > HALF_ROAD && -x * dz > 0.19)
  );
}
export function coaching(
  car: Vehicle & { speed: number; roll: number },
  crossing: boolean,
  light: Light | undefined,
  t: number,
) {
  const warnings: string[] = [];
  if (crossing && car.speed > 0.3)
    warnings.push("Pedestrian ahead · Brake and yield");
  if (light && signal(light, t).color === "red" && car.speed > 0.3) {
    const distance =
      (light.x - car.x) * light.dx + (light.z - car.z) * light.dz;
    if (distance < (car.speed * car.speed) / 30 + car.speed * 0.65 + 1.4)
      warnings.push("Red light · Brake before the line");
  }
  if (Math.abs(car.roll) > 0.13)
    warnings.push("Wheel lifting · Straighten out");
  if (car.speed > 0.8 && wrongSide(car))
    warnings.push("Wrong side · Return to the left");
  const limitKph = speedLimit(car);
  if (!Number.isFinite(limitKph) && car.speed * 6 > zoneLimit + 0.5) {
    const ahead = zoneAt(
      car.x + Math.cos(car.yaw) * car.speed * 2,
      car.z + Math.sin(car.yaw) * car.speed * 2,
    );
    if (ahead)
      warnings.push(ahead.name + " ahead · Slow to " + zoneLimit + " km/h");
  }
  if (car.speed * 6 > limitKph + 0.5)
    warnings.push("Speeding · Slow to " + limitKph + " km/h");
  return warnings;
}
export function violations() {
  let fast = 0,
    wrong = 0,
    cool = 0,
    penalty = 0;
  function check(
    before: Vehicle,
    after: Vehicle & { speed: number },
    time: number,
    dt: number,
    nearMiss: boolean,
  ) {
    cool = Math.max(0, cool - dt);
    const l = approach(before);
    const red =
      l &&
      signal(l, time).color === "red" &&
      (l.x - before.x) * l.dx + (l.z - before.z) * l.dz > 0 &&
      (l.x - after.x) * l.dx + (l.z - after.z) * l.dz <= 0;
    fast = after.speed * 6 > speedLimit(after) + 0.5 ? fast + dt : 0;
    wrong = after.speed > 0.8 && wrongSide(after) ? wrong + dt : 0;
    let reason = "",
      cost = 0;
    if (nearMiss && cool <= 0) {
      reason = "Yield to pedestrians";
      cost = 100;
      cool = 2;
    } else if (red) {
      reason = "Red light";
      cost = 100;
    } else if (wrong > 0.45) {
      reason = "Keep left";
      cost = 50;
      wrong = -Infinity;
    } else if (fast > 1) {
      reason = "Speeding";
      cost = 50;
      fast = -Infinity;
    }
    penalty += cost;
    return cost ? "Traffic police · " + reason + " · −₹" + cost / 5 : "";
  }
  return {
    check,
    get fines() {
      return penalty / 5;
    },
    get total() {
      return penalty;
    },
  };
}
