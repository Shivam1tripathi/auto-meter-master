import {
  cities,
  highway,
  forest,
  zoneAt,
  zoneLimit,
  BLOCK,
  LANE,
  HALF_ROAD,
  junctionX,
  junctionZ,
} from "./road";
import type { Bot, Vehicle } from "./driving";
import { approach, signal, crossingAhead, type Walker } from "./rules";

// Speeds shown on the HUD are six times the simulation velocity.
const profiles = [
  { city: 60, highway: 90, launch: 3.8, acceleration: 2.6 }, // car
  { city: 50, highway: 70, launch: 4.5, acceleration: 2.25 }, // scooter
  { city: 40, highway: 55, launch: 3.1, acceleration: 1.85 }, // auto
];
export function trafficCap(car: Bot, openRoad = forest(car.x, car.z)) {
  const type = profiles[car.kind];
  if (zoneAt(car.x, car.z)) return Math.min(zoneLimit, type.city) / 6;
  return (openRoad ? type.highway : type.city) / 6;
}
type Plan = {
  x: number;
  z: number;
  dx: number;
  dz: number;
  turn: number;
  side: number;
  delay: number;
  seed: number;
  curve: number;
  entry: number;
  returnLane: number;
};
const plans = new WeakMap<Bot, Plan>();
// Allow room for the widest turn (4.4) and a small safety margin.
export const ENTRY_DISTANCE = 4.6;
export function crossingConflict(car: Bot, other: Bot) {
  const alignment = Math.cos(car.yaw - other.yaw);
  if (alignment > 0.8) return false;
  // Opposite through lanes can share the crossing unless either driver turns.
  return (
    alignment > -0.95 || !!plans.get(car)?.turn || !!plans.get(other)?.turn
  );
}
export function resetPlan(car: Bot) {
  plans.delete(car);
}
function choose(p: Plan) {
  const choices = [0, 0, -1, 1].filter((turn) => {
    const dx = turn ? -turn * p.dz : p.dx,
      dz = turn ? turn * p.dx : p.dz;
    const x = p.x + dx * BLOCK,
      z = p.z + dz * BLOCK;
    const connector = highway(x, z);
    if (BLOCK >= 84 && connector)
      return connector.vertical
        ? x === -BLOCK / 2 && dz !== 0
        : z === BLOCK && dx !== 0;
    return cities.some(
      (c, i) =>
        (!i || BLOCK >= 84) &&
        Math.abs(x - c.center * BLOCK) <= 2.5 * BLOCK &&
        Math.abs(z - c.row * BLOCK) <= 2 * BLOCK,
    );
  });
  p.seed = (Math.imul(p.seed, 1664525) + 1013904223) >>> 0;
  p.turn = choices[Math.floor((p.seed / 4294967296) * choices.length)];
}
function start(car: Bot) {
  const dx = Math.round(Math.cos(car.yaw)),
    dz = dx ? 0 : Math.sign(Math.sin(car.yaw));
  let x = junctionX(car.x),
    z = junctionZ(car.z);
  if ((x - car.x) * dx + (z - car.z) * dz < 5) {
    x += dx * BLOCK;
    z += dz * BLOCK;
  }
  const lateral = (car.x - x) * dz - (car.z - z) * dx;
  const p = {
    x,
    z,
    dx,
    dz,
    side: lateral > LANE ? 1.5 : 0.5,
    turn: 0,
    seed: car.id * 9713 + 101,
    delay: 0.25 + (car.id % 4) * 0.31,
    curve: 0,
    entry: 0,
    returnLane: 0,
  };
  choose(p);
  plans.set(car, p);
  return p;
}
// Traffic uses the same left-hand lanes as the player. Predict gaps ahead and behind before merging.
export function predict(
  car: Bot,
  dt: number,
  cars: Bot[],
  player: Vehicle,
  t: number,
  people?: Walker[],
) {
  const p = plans.get(car) ?? start(car);
  const { dx, dz, x, z, turn } = p;
  const ahead = (x - car.x) * dx + (z - car.z) * dz;
  const lateral = (car.x - x) * dz - (car.z - z) * dx;
  const live = BLOCK >= 84;
  const burst = Math.sin(t * 0.65 + car.id * 1.73);
  const rush = car.rush && burst > (live ? -0.48 : 0.02);
  const profile = profiles[car.kind];
  const openRoad = live && forest(car.x, car.z);
  const cap = live ? trafficCap(car, openRoad) : Infinity;
  const cruise =
    live && car.rush
      ? rush
        ? cap * (0.93 + 0.07 * burst)
        : cap * (0.65 + 0.025 * car.speed)
      : car.speed * (rush ? 1.85 : 1 + 0.085 * Math.sin(t * 0.85 + car.id));
  // Local drivers have distinct cruising preferences. Leave extra headroom
  // on open intercity roads without changing the player's gears.
  const target =
    openRoad && !car.rush ? cap * (0.58 + 0.075 * car.speed) : cruise;
  let goal = Math.min(cap, target) * (1 - car.damage * 0.002);
  const cruising = goal;
  // Count time in the new lane only once the merge has finished.
  if (Math.abs(lateral - p.side * LANE) < 0.1) p.delay -= dt;
  const order = car.guidance;
  let stopAtEntry = Infinity;
  let hold = false,
    rear = Infinity,
    front = Infinity;
  const facingX = Math.cos(car.yaw),
    facingZ = Math.sin(car.yaw);
  let adjacentGap = Infinity;
  let leaderSpeed = Infinity;
  let gap = Infinity,
    clear = true;
  const otherLane = (2 - p.side) * LANE;
  for (let i = -1; i < cars.length; i++) {
    const o = i < 0 ? player : cars[i];
    if (o === car) continue;
    const rx = o.x - car.x,
      rz = o.z - car.z;
    if (Math.abs(rx) > 13 || Math.abs(rz) > 13) continue;
    // Reserve room beyond the turn before entering the intersection. Once
    // committed, clear the box using the normal bumper checks.
    if (
      live &&
      turn &&
      !order &&
      !p.curve &&
      ahead >= ENTRY_DISTANCE &&
      ahead < 12
    ) {
      const exitDistance = turn * ((o.z - z) * dx - (o.x - x) * dz);
      const exitLane = turn * ((o.x - x) * dx + (o.z - z) * dz);
      const speed =
        "velocity" in o
          ? Number(o.velocity)
          : "speed" in o
            ? Number(o.speed)
            : 0;
      if (
        exitDistance >= ENTRY_DISTANCE &&
        exitDistance < ENTRY_DISTANCE + 2 &&
        Math.abs(exitLane - lateral) < 0.83 &&
        Math.abs(speed) < 0.5
      ) {
        const room = ahead - ENTRY_DISTANCE;
        goal = Math.min(goal, room * 1.8, Math.sqrt(12 * room));
        stopAtEntry = Math.min(stopAtEntry, room < 0.08 ? 0 : room);
      }
    }
    const d = rx * dx + rz * dz,
      side = rx * dz - rz * dx;
    const velocity =
      ("velocity" in o
        ? Number(o.velocity)
        : Number((o as Vehicle & { speed?: number }).speed ?? 0)) *
      (Math.cos(o.yaw) * dx + Math.sin(o.yaw) * dz);
    if (order) {
      const along = rx * facingX + rz * facingZ;
      if (Math.abs(rx * facingZ - rz * facingX) < 1.02) {
        if (along < 0)
          rear = Math.min(rear, -along - Math.max(0, velocity) * 0.65);
        else front = Math.min(front, along);
      }
    } else if (i >= 0 && cars[i].guidance) {
      const officer = cars[i].guidance!;
      const u = junctionX(officer.x),
        v = junctionZ(officer.z);
      if (Math.max(Math.abs(officer.x - u), Math.abs(officer.z - v)) < 6) {
        // Keep approaches behind the turn radius. Anyone inside must be
        // allowed to finish crossing, including the driver blocking the exit.
        const distance = (u - car.x) * dx + (v - car.z) * dz;
        if (
          !p.curve &&
          distance >= ENTRY_DISTANCE &&
          distance < 12 &&
          Math.abs((u - car.x) * dz - (v - car.z) * dx) < HALF_ROAD
        ) {
          stopAtEntry = Math.min(stopAtEntry, distance - ENTRY_DISTANCE);
          goal = Math.min(goal, Math.max(0, (distance - 5) * 1.8));
          if (distance < 5.1) hold = true;
        }
      } else {
        const behind = rx * Math.cos(officer.yaw) + rz * Math.sin(officer.yaw);
        if (d > 0 && d < 6 && Math.abs(side) < 4 && behind > 0) hold = true;
      }
    }
    const target = side + lateral;
    const merging = Math.abs(lateral - p.side * LANE) > 0.15;
    if (
      d > 0 &&
      d < gap &&
      (Math.abs(side) < 0.83 ||
        (merging && Math.abs(target - p.side * LANE) < 0.85))
    ) {
      gap = d;
      leaderSpeed = velocity;
    }
    const plan = i >= 0 ? plans.get(cars[i]) : undefined;
    const reserved =
      plan &&
      plan.dx === dx &&
      plan.dz === dz &&
      plan.side * LANE === otherLane;
    if (Math.abs(target - otherLane) < 0.96 || reserved) {
      if (d > 0) adjacentGap = Math.min(adjacentGap, d);
      const closing =
        d >= 0 ? car.velocity - velocity : velocity - car.velocity;
      const margin =
        (rush ? 2.05 : 2.85) + Math.max(0, closing) * (rush ? 0.63 : 0.93);
      if (Math.abs(d) < margin) clear = false;
    }
  }
  const light = order || live || people ? approach(car) : undefined;
  const stopForLight = light && signal(light, t).color !== "green";
  if (order && order.back > 0) {
    const unsafe =
      rear < 1.7 ||
      people?.some((w) => {
        const rx = w.x - car.x,
          rz = w.z - car.z;
        return (
          Math.abs(rx * facingZ - rz * facingX) < 1.1 &&
          Math.abs(rx * facingX + rz * facingZ) < 2.6
        );
      });
    if (
      unsafe ||
      stopForLight ||
      ahead > BLOCK - 1.6 ||
      (!p.curve && front > 3.3 && gap > 3.3)
    ) {
      order.back = 0;
      car.velocity = 0;
    } else {
      const tangent = turn < 0 ? 3.5 : 4.4,
        radius = tangent + turn * p.entry;
      const distance = Math.min(
        order.back,
        dt * Math.min(1.05, Math.max(0, -car.velocity) + dt * 2),
        p.curve ? p.curve * radius : Infinity,
      );
      const angle = p.curve ? Math.max(0, p.curve - distance / radius) : 0;
      const yaw = p.curve
        ? Math.atan2(dz, dx) + turn * angle
        : Math.atan2(dz, dx);
      car.velocity = -distance / dt;
      car.braking = false;
      car.indicator = 0;
      return {
        x: car.x - Math.cos(yaw) * distance,
        z: car.z - Math.sin(yaw) * distance,
        yaw,
        angle,
        step: distance,
      };
    }
  }
  if (order && car.velocity < 0) car.velocity = 0;
  if (
    order &&
    !order.merged &&
    !stopForLight &&
    !p.curve &&
    ahead > 5 &&
    ahead < BLOCK - 3 &&
    clear &&
    adjacentGap > 4 &&
    gap < 6
  ) {
    p.side = 2 - p.side;
    p.returnLane = 0;
    p.delay = 7;
    order.merged = true;
  }
  // If a normal merge is blocked, ease the vehicle toward the other lane.
  // The traffic step checks each increment before consuming the distance.
  const assist = order?.assist;
  if (
    assist &&
    !order?.merged &&
    !p.curve &&
    ahead > 5 &&
    ahead < BLOCK - 5 &&
    !stopForLight &&
    gap <= (rush ? 1.56 : 1.95) &&
    !crossingAhead(car, people ?? [], 3)
  ) {
    if (!assist.direction) assist.direction = lateral < LANE ? 1 : -1;
    const side = assist.direction;
    const room = side > 0 ? 1.5 * LANE - lateral : lateral - 0.5 * LANE;
    const step = Math.max(0, Math.min(assist.remaining, dt * 0.65, room));
    car.velocity = 0;
    car.braking = true;
    car.indicator = -side;
    return {
      x: car.x + dz * side * step,
      z: car.z - dx * side * step,
      yaw: Math.atan2(dz, dx),
      angle: 0,
      step,
      nudge: {
        x: car.x + dz * side * Math.min(room, assist.remaining),
        z: car.z - dx * side * Math.min(room, assist.remaining),
        yaw: Math.atan2(dz, dx),
      },
    };
  }
  const roadSection =
    ahead > (rush ? 13 : 15) && ahead < BLOCK - (rush ? 6 : 8);
  const setupTurn = live && turn !== 0 && ahead < 36;
  const desiredLane = turn < 0 ? 1.5 : 0.5;
  const overtake =
    gap < (rush ? 12 : 9) &&
    leaderSpeed < goal - (rush ? 0.65 : 1) &&
    adjacentGap > gap + 1.5;
  const returnAfterPass = p.returnLane !== 0 && adjacentGap > 10;
  // Don't dive into the back of a stationary queue to set up a turn.
  // Both lanes can complete the turn, so keep the open lane instead.
  const change = setupTurn
    ? p.side !== desiredLane && adjacentGap > 2 + car.velocity * 0.9
    : overtake || returnAfterPass;
  if (
    !order &&
    !hold &&
    roadSection &&
    clear &&
    change &&
    p.delay <= 0 &&
    Math.abs(lateral - p.side * LANE) < 0.1
  ) {
    p.returnLane = setupTurn || p.returnLane ? 0 : p.side;
    p.side = 2 - p.side;
    p.delay = (car.rush ? 5 : 6) + ((car.id * 17) % 7) * 0.25;
  }
  const shift = p.side * LANE - lateral;
  car.indicator =
    ahead < 11 && turn ? turn : Math.abs(shift) > 0.12 ? -Math.sign(shift) : 0;
  if (turn && ahead < 9)
    goal = Math.min(goal, 2.3 + Math.max(0, ahead - 4) * 0.54);
  if (gap < 13 && p.curve === 0) {
    const room = Math.max(0, gap - (rush ? 1.5 : 1.88));
    // A stopped driver reacts after seeing the leader start to roll.
    const reacting = car.velocity < 0.12 && leaderSpeed < 0.62 && room < 0.12;
    const lead = reacting ? 0 : Math.max(0, leaderSpeed);
    // Move with the queue as it pulls away. Reserve stopping room even
    // if the leader brakes to a halt, and grow the gap at cruising speed.
    const following = room * (rush ? 1.6 : 1.13) + lead * (rush ? 0.76 : 0.62);
    goal = Math.min(goal, following, Math.sqrt(lead * lead + 12 * room));
  }
  if (light && stopForLight) {
    const dist = (light.x - car.x) * light.dx + (light.z - car.z) * light.dz;
    if (dist >= 0) {
      const room = Math.max(0, dist - 0.84);
      // Start braking early enough for rush drivers and keep the nose
      // behind the stop line even if the light changes at close range.
      goal = Math.min(goal, room * 1.8, Math.sqrt(2 * 6 * room));
      stopAtEntry = Math.min(stopAtEntry, room < 0.08 ? 0 : room);
    }
  }
  // Keep the lookahead fixed throughout braking. Recomputing it from the
  // decreasing speed repeatedly lost sight of the zone and reapplied gas.
  if (live && cap > zoneLimit / 6) {
    const limit = zoneLimit / 6;
    const look = (cap * cap - limit * limit) / 12 + cap * dt;
    if (zoneAt(car.x + dx * look, car.z + dz * look))
      goal = Math.min(goal, limit);
    if (openRoad) {
      const city = profile.city / 6;
      const exit = (cap * cap - city * city) / 12 + cap * dt;
      if (!forest(car.x + dx * exit, car.z + dz * exit))
        goal = Math.min(goal, city);
    }
  }
  if (people && crossingAhead(car, people, 2.5)) goal = 0;
  if (hold) goal = 0;
  if (order) goal = Math.min(goal, 3.2);
  const launch = car.velocity < 2.2 ? profile.launch : profile.acceleration;
  // Small fluctuations in cruising preference use engine drag, not brakes.
  const coasting =
    live &&
    goal === cruising &&
    car.velocity <= cap &&
    car.velocity - goal < 0.7;
  const acc =
    goal < car.velocity
      ? coasting
        ? 1.3
        : 7
      : live
        ? launch * (rush ? 1.19 : 1)
        : rush
          ? 4.9
          : 2.3;
  car.braking = !coasting && goal < car.velocity - (car.braking ? 0.08 : 0.35);
  car.velocity +=
    Math.sign(goal - car.velocity) *
    Math.min(acc * dt, Math.abs(goal - car.velocity));
  if (car.velocity * dt >= stopAtEntry) {
    car.braking = true;
    car.velocity = 0;
  }
  const step = car.velocity * dt;
  const tangent = turn < 0 ? 3.5 : 4.4;
  if (turn && ahead <= tangent && p.curve === 0) {
    p.curve = 0.00001;
    p.entry = lateral;
  }
  if (p.curve > 0) {
    // Tangent quarter circle, with a wider arc when crossing oncoming lanes.
    const radius = tangent + turn * p.entry;
    const angle = Math.min(Math.PI / 2, p.curve + step / radius),
      s = Math.sin(angle),
      c = Math.cos(angle);
    const forward = -tangent + radius * s,
      left = p.entry - turn * radius * (1 - c);
    return {
      x: x + forward * dx + left * dz,
      z: z + forward * dz - left * dx,
      yaw: Math.atan2(dz, dx) + turn * angle,
      angle,
      step,
    };
  }
  const slide =
    Math.min(
      Math.abs(shift) * dt * (rush ? 5 : 3.6),
      Math.min(
        dt * (rush ? 2.55 : 1.73),
        Math.max(step * (rush ? 0.44 : 0.35), dt * 0.68),
      ),
    ) * Math.sign(shift);
  return {
    x: car.x + dx * step + dz * slide,
    z: car.z + dz * step - dx * slide,
    yaw: Math.atan2(dz, dx) - Math.atan2(slide, Math.max(step, dt * 2)),
    angle: 0,
    step: Math.hypot(step, slide),
  };
}
export function advance(car: Bot, next: ReturnType<typeof predict>) {
  const p = plans.get(car)!;
  car.x = next.x;
  car.z = next.z;
  car.yaw = next.yaw;
  car.d += next.step;
  if (car.guidance && car.velocity < 0)
    car.guidance.back = Math.max(0, car.guidance.back - next.step);
  p.curve = next.angle;
  if (
    p.curve >= Math.PI / 2 ||
    (!p.turn && (p.x - car.x) * p.dx + (p.z - car.z) * p.dz <= 0)
  ) {
    if (p.turn) {
      const dx = p.dx;
      p.dx = -p.turn * p.dz;
      p.dz = p.turn * dx;
    }
    p.x += p.dx * BLOCK;
    p.z += p.dz * BLOCK;
    p.curve = 0;
    p.returnLane = 0;
    choose(p);
  }
}
