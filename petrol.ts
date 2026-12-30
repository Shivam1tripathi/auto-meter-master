import { cities, BLOCK, HALF_ROAD, LOT } from "./road";
// Service sites keep their road centreline as the address. Both facilities
// face +Z, with a dedicated pull-in lane behind the north curb.
export const serviceSetback = 9.5;
export const serviceOffset = HALF_ROAD + serviceSetback - 6.8;
export const islandEdge = 4.4 + 0.115 / 2;
export const drivewayDepth = serviceSetback - islandEdge;
export type ServiceJob = {
  kind: "fuel" | "repair";
  progress: number;
  cost: number;
  amount: number;
};
export const forecourtHalfWidth = () => (1.5 * LOT) / Math.round(LOT / 6);
type Point = { x: number; z: number };
export function atServiceBay(car: Point, site: Point) {
  return (
    Math.abs(car.x - site.x) <= forecourtHalfWidth() / 3 &&
    Math.abs(car.z - site.z + serviceOffset) <= 0.9
  );
}
export function insideDriveway(
  x: number,
  z: number,
  site: Point,
  radius: number,
) {
  const depth = site.z - z - HALF_ROAD;
  if (depth < -radius || depth > drivewayDepth - radius) return false;
  // The sidewalk ends at the curb, so a tyre can arc around the exposed corner.
  const margin = forecourtHalfWidth() - Math.abs(x - site.x);
  return margin >= 0 && Math.hypot(margin, Math.min(0, depth)) >= radius;
}
export const capacity = 4.2,
  price = 50,
  delivery = 75;
export function stations() {
  const tile = LOT / Math.round(LOT / 6);
  const d = HALF_ROAD + 3.5 * tile;
  return cities.flatMap(({ center: offset, row }) =>
    [
      [-1.5 * BLOCK - d, BLOCK],
      [1.5 * BLOCK + d, BLOCK],
      [-0.5 * BLOCK + d, 0],
      [0.5 * BLOCK - d, -BLOCK],
    ].map(([x, z]) => ({
      x: x + offset * BLOCK,
      z: z + row * BLOCK,
      horizontal: true,
      name: "Petrol",
    })),
  );
}
export const repairRate = 2;
export function garages() {
  const d = HALF_ROAD + 4.5 * (LOT / Math.round(LOT / 6));
  return cities.flatMap(({ center, row }) =>
    [
      [-0.5, 1],
      [1.5, -1],
    ].map(([x, z]) => ({
      x: (center + x) * BLOCK - d,
      z: (row + z) * BLOCK,
      horizontal: true,
      name: "Repair",
    })),
  );
}
export function tank(initial = 2.8) {
  let litres = initial,
    paid = 0;
  function consume(units: number) {
    litres = Math.max(0, litres - (units * 0.05) / 20);
  }
  function quote(atPump: boolean, amount = capacity) {
    if (!atPump) return litres === 0 ? delivery : 0;
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return Math.round(Math.min(amount, capacity - litres) * price);
  }
  function fill(atPump: boolean, amount = capacity) {
    const cost = quote(atPump, amount);
    if (cost) {
      litres = atPump ? Math.min(capacity, litres + amount) : 1;
      paid += cost;
    }
    return cost;
  }
  return {
    get litres() {
      return litres;
    },
    get paid() {
      return paid;
    },
    consume,
    quote,
    fill,
  };
}
