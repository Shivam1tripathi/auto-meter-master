import type { Bot, Vehicle } from "./driving";
import {
  highway,
  cities,
  BLOCK,
  junctionX,
  junctionZ,
  laneOffset,
} from "./road";
import {
  crossingAhead,
  type Walker,
  lights,
  signal,
  violations,
} from "./rules";
import { ENTRY_DISTANCE, resetPlan } from "./commute";

// At most 30% of one lane per order, even when the driver stays stuck.
export const POLICE_NUDGE = 0.48;
type Watch = { distance: number; idle: number };
type Patrol = { clock: number; tick: number; watch: Map<Bot, Watch> };
const patrols = new WeakMap<Bot[], Patrol>();
export function resetPatrol(cars: Bot[]) {
  patrols.delete(cars);
}

// Follow a continuous queue back from each closed stop line, including long tails.
function waitingForGreen(cars: Bot[], time: number) {
  const waiting = new Set<Bot>();
  for (const l of lights) {
    if (signal(l, time).color === "green") continue;
    const queue: { car: Bot; d: number; side: number }[] = [];
    for (const car of cars) {
      if (car.damage >= 100) continue;
      const x = l.x - car.x,
        z = l.z - car.z;
      const d = x * l.dx + z * l.dz,
        side = z * l.dx - x * l.dz;
      if (d < -0.1 || d > BLOCK - 6 || side < 0 || side > 3.3) continue;
      if (Math.cos(car.yaw) * l.dx + Math.sin(car.yaw) * l.dz > 0.78)
        queue.push({ car, d, side });
    }
    queue.sort((a, b) => a.d - b.d);
    const tail = [0, 0];
    for (const { car, d, side } of queue) {
      const lane = side < 1.6 ? 0 : 1;
      if (d - tail[lane] > 4.8) continue;
      waiting.add(car);
      tail[lane] = d;
    }
  }
  return waiting;
}

export function manageFlow(
  cars: Bot[],
  dt: number,
  time: number,
  player: Vehicle,
  blocked: (x: number, z: number) => boolean,
  people: Walker[] = [],
) {
  if (BLOCK < 84 || !cars.length) return 0;
  let patrol = patrols.get(cars);
  if (!patrol) {
    patrol = {
      clock: 0,
      tick: 0,
      watch: new Map(cars.map((car) => [car, { distance: car.d, idle: 0 }])),
    };
    patrols.set(cars, patrol);
  }
  patrol.clock += dt;
  if (patrol.clock < 0.25 - 1e-8) return 0;
  const elapsed = patrol.clock,
    tick = ++patrol.tick;
  patrol.clock = 0;
  const waiting = waitingForGreen(cars, time);
  const donors: Bot[] = [],
    stalled: Bot[] = [];
  let directed = 0;
  const priority: Bot[] = [];
  for (const car of cars) {
    const w = patrol.watch.get(car) ?? { idle: 0, distance: car.d };
    w.idle =
      waiting.has(car) || car.d - w.distance > elapsed * 0.14
        ? 0
        : w.idle + elapsed;
    w.distance = car.d;
    patrol.watch.set(car, w);
    if (car.guidance) {
      if (time >= car.guidance.until || waiting.has(car) || car.damage >= 100) {
        if (car.velocity < 0) car.velocity = 0;
        car.guidance = undefined;
        w.idle = 0;
      } else {
        priority.push(car);
        const order = car.guidance;
        if (
          w.idle >= 1.25 &&
          !order.assist &&
          car.stun <= 0 &&
          !crossingAhead(car, people, 3)
        ) {
          order.back = 0;
          order.assist = { remaining: POLICE_NUDGE, direction: 0 };
        }
      }
      continue;
    }
    if (
      w.idle >= 5 &&
      car.damage < 100 &&
      car.stun <= 0 &&
      !crossingAhead(car, people, 3)
    )
      stalled.push(car);
    else if (
      !waiting.has(car) &&
      !w.idle &&
      !car.damage &&
      Math.max(Math.abs(car.x - player.x), Math.abs(car.z - player.z)) > 85
    )
      donors.push(car);
  }
  function place(
    car: Bot,
    horizontal: boolean,
    along: number,
    cross: number,
    dir: number,
    outer: boolean,
  ) {
    const side = dir * laneOffset(outer);
    const x = horizontal ? along : cross + side,
      z = horizontal ? cross - side : along;
    if (
      (!cities.some(
        (c) =>
          Math.abs(x - c.center * BLOCK) <= 2.5 * BLOCK + 3 &&
          Math.abs(z - c.row * BLOCK) <= 2 * BLOCK + 3,
      ) &&
        !(horizontal
          ? cross === BLOCK && highway(x, z)
          : cross === -BLOCK / 2 && highway(x, z))) ||
      Math.max(Math.abs(x - junctionX(x)), Math.abs(z - junctionZ(z))) < 9 ||
      Math.max(Math.abs(x - player.x), Math.abs(z - player.z)) < 54 ||
      blocked(x, z)
    )
      return false;
    if (
      cars.some(
        (o) =>
          o !== car &&
          Math.abs(o.x - x) < (horizontal ? 6 : 1.1) &&
          Math.abs(o.z - z) < (horizontal ? 1.1 : 6),
      )
    )
      return false;
    Object.assign(car, {
      x,
      z,
      yaw: horizontal ? (dir > 0 ? 0 : Math.PI) : (dir * Math.PI) / 2,
      velocity: car.speed,
      indicator: 0,
      braking: false,
      damage: 0,
      dents: [],
      stun: 0,
      police: violations(),
    });
    resetPlan(car);
    return true;
  }
  // Give drivers already in the junction first chance to leave.
  const inside = (car: Bot) =>
    Math.max(
      Math.abs(car.x - junctionX(car.x)),
      Math.abs(car.z - junctionZ(car.z)),
    ) < ENTRY_DISTANCE;
  stalled.sort((a, b) => Number(inside(b)) - Number(inside(a)));
  // Give one driver at a time room to reverse and merge. Leave wrecks in place.
  for (const car of stalled) {
    if (priority.some((o) => Math.hypot(o.x - car.x, o.z - car.z) < 10))
      continue;
    const dx = Math.cos(car.yaw),
      dz = Math.sin(car.yaw);
    // Start at the head of a queue. Followers wait for their leader to pull out.
    if (
      stalled.some((o) => {
        const x = o.x - car.x,
          z = o.z - car.z,
          d = x * dx + z * dz;
        return (
          d > 0 &&
          d < 3.5 &&
          Math.abs(x * dz - z * dx) < 0.85 &&
          Math.cos(o.yaw - car.yaw) > 0.8
        );
      })
    )
      continue;
    car.guidance = {
      x: car.x,
      z: car.z,
      yaw: car.yaw,
      until: time + 5,
      back: inside(car) ? 0 : 1.35,
      merged: false,
    };
    car.velocity = 0;
    priority.push(car);
    patrol.watch.get(car)!.idle = 0;
    if (Math.hypot(car.x - player.x, car.z - player.z) < 28) directed++;
  }
  if (cars.length < 100) return directed;
  // Feed both directions beyond the fog, including cross streets before a turn.
  for (const horizontal of [true, false]) {
    const cross = horizontal ? junctionZ(player.z) : junctionX(player.x);
    if (Math.abs(cross - (horizontal ? player.z : player.x)) > 32) continue;
    const center = horizontal ? player.x : player.z;
    for (const end of [-1, 1]) {
      const counts = [0, 0, 0, 0];
      for (const car of cars) {
        const d = ((horizontal ? car.x : car.z) - center) * end;
        const offset = horizontal ? cross - car.z : car.x - cross;
        if (d < 0 || d > 68 || Math.abs(offset) > 3.2) continue;
        counts[(offset > 0 ? 0 : 2) + (Math.abs(offset) > 1.6 ? 1 : 0)]++;
      }
      const target =
        end * (horizontal ? Math.cos(player.yaw) : Math.sin(player.yaw)) > 0.5
          ? 3
          : 2;
      for (let i = 0; i < 4 && donors.length; i++) {
        const lane = (tick + i) % 4;
        if (counts[lane] >= target) continue;
        const car = donors[(tick * 31) % donors.length];
        if (
          place(
            car,
            horizontal,
            center + end * (55 + ((tick * 7) % 13)),
            cross,
            lane < 2 ? 1 : -1,
            lane % 2 === 1,
          ) ||
          place(
            car,
            horizontal,
            center + end * 77,
            cross,
            lane < 2 ? 1 : -1,
            lane % 2 === 1,
          )
        ) {
          donors.splice((tick * 31) % donors.length, 1);
          break;
        }
      }
    }
  }
  return directed;
}
