import { cityId, BLOCK } from "./road";
import { scenario, dist, roads, ends, type Party } from "./game";
import { X, Z, type Vehicle } from "./driving";
import { pickup } from "./curb";

// Keep the street grid and the booked destination node fixed during a swap.
// Pick an approach with enough braking distance, favouring the current heading.
export function replacement(
  p: Party[number],
  car: Vehicle,
  blocked: number,
  turn: number,
  rider = scenario(1, turn)[0],
) {
  const old = pickup(p);
  let best = Infinity,
    next = p;
  for (const road of roads) {
    if (road === blocked) continue;
    for (const local of ends(road)) {
      const offset = cityId(car.x, car.z) * 12;
      const a = local + offset;
      if (a === p.b) continue;
      const approachNode = ends(road).find((n) => n !== local)! + offset;
      const dx = (X(a) - X(approachNode)) / BLOCK,
        dz = (Z(a) - Z(approachNode)) / BLOCK;
      const ahead = (X(a) - car.x) * dx + (Z(a) - car.z) * dz;
      const setback = Math.max(
        0.12,
        Math.min(0.88, (ahead - 44 - (turn % 12)) / BLOCK),
      );
      const candidate = {
        ...rider,
        a,
        b: p.b,
        approachNode,
        setback,
        scale: p.scale,
        limit: p.limit,
        fare: Math.round(30 + (dist(a, p.b) + setback) * p.scale * 12.6),
      };
      const bay = pickup(candidate);
      if (Math.hypot(old.x - bay.x, old.z - bay.z) < 10) continue;
      const distance = Math.hypot(car.x - bay.x, car.z - bay.z);
      const facing = dx * Math.cos(car.yaw) + dz * Math.sin(car.yaw);
      const cost =
        Math.abs(distance - 48) +
        45 * (1 - facing) +
        (ahead - setback * BLOCK < 22 ? 95 : 0);
      if (cost < best) {
        next = candidate;
        best = cost;
      }
    }
  }
  return next;
}
