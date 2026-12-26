import { BLOCK, HALF_ROAD, LANE } from "./road";
import { X, Z, type Vehicle } from "./driving";
import { stations, garages } from "./petrol";
import { roadPath } from "./routing";
import type { Party } from "./game";
type Rider = Party[number];
export const bayLength = 2.65,
  bayWidth = 1.26;
export function pickup(p: Rider) {
  return bay(
    p.a,
    Math.sign(X(p.a) - X(p.approachNode)),
    Math.sign(Z(p.a) - Z(p.approachNode)),
    p.setback,
  );
}
export function dropoff(p: Rider) {
  const dx = Math.sign(X(p.b) - X(p.a)),
    dz = Math.sign(Z(p.b) - Z(p.a));
  return bay(p.b, dx, dx ? 0 : dz, 0.27);
}
export function stopBay(p: Rider) {
  return p.state ? dropoff(p) : pickup(p);
}
function bay(end: number, dx: number, dz: number, setback: number) {
  const margin = Math.min(0.25 * BLOCK, 19);
  const distance = Math.max(margin, Math.min(BLOCK - margin, BLOCK * setback));
  let x = X(end) - dx * distance;
  const z = Z(end) - dz * distance;
  if (dx === 1)
    for (const s of [...stations(), ...garages()]) {
      if (z === s.z && Math.abs(s.x - x) < 10)
        x = s.x + (s.x > X(end) - BLOCK / 2 ? -11 : 11);
    }
  return {
    dx,
    dz,
    fromX: X(end) - dx * BLOCK,
    fromZ: Z(end) - dz * BLOCK,
    x: x + dz * 1.31 * LANE,
    z: z - dx * 1.31 * LANE,
    u: x + dz * (HALF_ROAD + 0.12),
    v: z - dx * (HALF_ROAD + 0.12),
  };
}
export function transferAt(
  p: Rider,
  car: Pick<Vehicle, "x" | "z" | "yaw">,
  exit: boolean,
) {
  const { u: x, v: z } = exit ? dropoff(p) : pickup(p);
  const dx = x - car.x,
    dz = z - car.z;
  const side = Math.sign(dz * Math.cos(car.yaw) - dx * Math.sin(car.yaw)) || -1;
  const duration = Math.min(3.2, 1.2 + Math.hypot(dx, dz) * 0.48);
  return { rider: p, exit, x, z, side, duration, age: 0 };
}
export type Transfer = ReturnType<typeof transferAt>;
export function bayError(p: Rider, car: Pick<Vehicle, "x" | "z">) {
  const { x, z, dx, dz } = stopBay(p),
    a = car.x - x,
    b = car.z - z;
  return Math.hypot(
    (a * dx + b * dz) / bayLength,
    (a * dz - b * dx) / bayWidth,
  );
}
export function directions(
  car: Vehicle,
  p: Rider | undefined,
  block: number,
  slow: Map<number, number>,
) {
  if (!p) return [];
  const route = roadPath(car, stopBay(p), block, slow);
  return route;
}
