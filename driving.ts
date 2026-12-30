import {
  BLOCK,
  cities,
  nodeCenter,
  nodeRow,
  highway,
  forest,
  links,
  roadHeight,
  MEDIAN_HALF,
  dividerRuns,
  CROSSING_GAP,
  resizeRoads,
  SCALE,
  junctionX,
  junctionZ,
  LOT,
  AUTO_SCALE,
  AUTO_RADIUS,
  AUTO_REACH,
  RAIL_INSET,
  HIGHWAY_MEDIAN,
  HALF_ROAD,
  START_Z,
  START_APPROACH,
  laneOffset,
} from "./road";
import { garages, stations, insideDriveway } from "./petrol";
import { crossings, refreshSignals, violations, type Walker } from "./rules";
import { markPanel, type Bodywork } from "./bodywork";
import { manageFlow, resetPatrol, POLICE_NUDGE } from "./flow";
import {
  predict,
  advance,
  resetPlan,
  crossingConflict,
  ENTRY_DISTANCE,
} from "./commute";
import { ends, roads } from "./game";
export const X = (i: number) => ((i % 4) - 1.5 + nodeCenter(i)) * BLOCK,
  Z = (i: number) => (((i % 12) >> 2) - 1 + nodeRow(i)) * BLOCK;
export const startX = () => X(8) - (BLOCK >= 84 ? START_APPROACH : 0);
export type Vehicle = { x: number; z: number; yaw: number };
export type Bot = Vehicle & {
  kind: number;
  id: number;
  velocity: number;
  guidance?: {
    x: number;
    z: number;
    yaw: number;
    until: number;
    back: number;
    merged: boolean;
    assist?: { remaining: number; direction: number };
  };
  rush: boolean;
  indicator: number;
  braking: boolean;
  damage: number;
  dents: Bodywork;
  stun: number;
  police: ReturnType<typeof violations>;
  speed: number;
  d: number;
  loop: number[][];
};
const loops = [
  [-15, 15, 0, 10],
  [-5, 5, -10, 10],
  [-15, 5, -10, 0],
  [-5, 15, -10, 10],
  [5, 15, 0, 10],
  [-15, -5, -10, 10],
  [-5, 15, -10, 0],
  [-15, 15, -10, 10],
  [5, 15, -10, 10],
  [-15, 5, 0, 10],
  [-5, 5, -10, 0],
  [-15, 15, -10, 0],
  [-15, -5, 0, 10],
  [-5, 15, 0, 10],
  [5, 15, -10, 0],
  [-15, 15, -10, 10],
];
function position(bot: Bot, d: number) {
  const p = bot.loop;
  let n = d % (2 * (Math.abs(p[0][0] - p[2][0]) + Math.abs(p[0][1] - p[2][1])));
  for (let j = 0; j < 4; j++) {
    const [x, z] = p[j],
      [u, v] = p[(j + 1) % 4],
      len = Math.hypot(u - x, v - z);
    if (n <= len) {
      // Blend through the intersection with a quadratic arc tangent to each lane.
      const radius = 1.28;
      if (n < radius || len - n < radius) {
        const k = n < radius ? j : (j + 1) % 4;
        const t = 0.5 + (n < radius ? n : n - len) / (2 * radius);
        const center = p[k],
          prev = p[(k + 3) % 4],
          next = p[(k + 1) % 4];
        const axis = (i: number) => {
          const incoming = Math.sign(center[i] - prev[i]),
            outgoing = Math.sign(next[i] - center[i]);
          return [
            center[i] +
              radius * (t * t * outgoing - (1 - t) * (1 - t) * incoming),
            (1 - t) * incoming + t * outgoing,
          ];
        };
        const [cx, vx] = axis(0),
          [cz, vz] = axis(1);
        return { x: cx, z: cz, yaw: Math.atan2(vz, vx) };
      }
      return {
        x: x + ((u - x) * n) / len,
        z: z + ((v - z) * n) / len,
        yaw: Math.atan2(v - z, u - x),
      };
    }
    n -= len;
  }
  throw Error("Invalid traffic loop");
}
export function fleet(level: number, day: number) {
  const cars: Bot[] = [];
  const total = Math.min(16, 6 + level) * (BLOCK >= 84 ? 48 : 1);
  const boulevard = 24 + 4 * Math.floor(level / 3);
  for (let i = 0; i < total; i++) {
    let [a, b, c, d] = loops[i % loops.length].map((n) => n * SCALE);
    const offset = (i % 2 ? -1 : 1) * laneOffset(i % 4 >= 2);
    a -= offset;
    b += offset;
    c -= offset;
    d += offset;
    const loop = [
      [a, c],
      [b, c],
      [b, d],
      [a, d],
    ];
    if (i % 2) loop.reverse();
    const preference = ((i * 7) % 11) / 10;
    const speed =
      BLOCK >= 84
        ? [
            3.6 + 3.45 * preference,
            3.15 + 3.35 * preference,
            2.8 + 2.55 * preference,
          ][i % 3]
        : 2.15 + ((i * 7) % 11) * 0.22;
    const bot = {
      x: 0,
      z: 0,
      yaw: 0,
      loop,
      kind: i % 3,
      id: i,
      velocity: Math.min(speed, 6.6),
      rush: i % 4 === 1 || i % 7 === 3,
      indicator: 0,
      braking: false,
      damage: 0,
      dents: [] as Bodywork,
      stun: 0,
      police: violations(),
      speed,
      d: (((i * 19 + day * 3 + 12) % 77) * BLOCK) / 24,
    };
    if (BLOCK >= 84) {
      // The opening boulevard carries a dense commuter wave. Distribute the
      // rest across all four lanes on each of the 48 remaining street segments.
      const opening = i < boulevard;
      const idx = opening ? i : i - boulevard,
        rank = idx % 192;
      const slot = opening ? i % 4 : (rank * 83 + day * 17) % 192;
      const s = Math.floor(slot / 4);
      const segment = opening ? 16 : s >= 16 ? s + 1 : s,
        horizontal = segment < 25;
      const direction = slot % 4 < 2 ? 1 : -1,
        side = laneOffset(slot % 2 === 0) * direction;
      const wave = Math.floor(idx / (opening ? 4 : 192));
      const count = opening
        ? boulevard / 4
        : Math.ceil((total - boulevard - rank) / 192);
      const start = horizontal
        ? ((segment % 5) - 2.5) * BLOCK
        : (Math.floor((segment - 25) / 6) - 2) * BLOCK;
      const cross = horizontal
        ? (Math.floor(segment / 5) - 2) * BLOCK
        : (((segment - 25) % 6) - 2.5) * BLOCK;
      const f = ((slot * 37 + day * 11 + wave * 59) % 101) / 101;
      let along = opening
        ? start +
          (direction > 0 ? 17 : 9) +
          wave * Math.min(12, (BLOCK - 30) / count) +
          (slot % 2) * 5 +
          f * 2
        : start + 7 + ((wave + 0.16 + 0.68 * f) * (BLOCK - 14)) / count;
      // Reserve the last stretch of the western approach for the opening wave.
      if (segment === 15)
        along =
          start +
          7 +
          ((wave + 0.16 + 0.68 * f) * (BLOCK - START_APPROACH - 23)) / count;
      if (opening && wave === 0) along -= START_APPROACH;
      // Let a fast commuter approach the starting auto from behind.
      if (opening && i === 4) {
        bot.x = startX() - 4.3;
        bot.z = Z(8) - laneOffset(true);
        bot.rush = true;
        bot.velocity = 7.6;
        cars.push(bot);
        continue;
      }
      if (opening && i === 0) bot.rush = true;
      bot.x = horizontal ? along : cross + side;
      bot.z = horizontal ? cross - side : along;
      bot.yaw = horizontal
        ? direction > 0
          ? 0
          : Math.PI
        : (direction * Math.PI) / 2;
      cars.push(bot);
      continue;
    }
    for (let j = 0; j < 60; j++) {
      Object.assign(bot, position(bot, bot.d));
      if (
        Math.hypot(bot.x - X(8), bot.z - START_Z) > 4 &&
        !(
          BLOCK >= 84 &&
          bot.z < BLOCK &&
          bot.z > BLOCK - HALF_ROAD &&
          bot.x > X(8) &&
          bot.x - X(8) < 16
        ) &&
        !cars.some((o) => Math.hypot(o.x - bot.x, o.z - bot.z) < 3.6)
      )
        break;
      bot.d += 2.2;
    }
    cars.push(bot);
  }
  if (BLOCK >= 84) {
    for (const car of cars) {
      if (car.id < boulevard) continue;
      const slot = car.id - boulevard;
      if (slot < 16) {
        const dir = slot % 2 === 0 ? 1 : -1;
        car.x = (3 + (slot + 0.5) / 8) * BLOCK;
        car.z = BLOCK - dir * laneOffset(slot % 4 < 2);
        car.yaw = dir > 0 ? 0 : Math.PI;
      } else if (car.id % 3 === 2) {
        const location = cities[1 + (Math.floor(car.id / 3) % 4)];
        car.x += location.center * BLOCK;
        car.z += location.row * BLOCK;
      }
    }
  }
  return cars;
}
// Re-distribute the fleet between rides without carrying over stale turn plans.
export function resizeFleet(bots: Bot[], level: number, day: number) {
  resetPatrol(bots);
  const next = fleet(level, day);
  bots.forEach((bot, i) => {
    const { x, z, yaw, d, loop } = next[i];
    Object.assign(bot, {
      x,
      z,
      yaw,
      d,
      loop,
      indicator: 0,
      braking: false,
      guidance: undefined,
    });
    resetPlan(bot);
  });
}
function segment(e: number, x: number, z: number) {
  const [a, b] = ends(e),
    u = X(a),
    v = Z(a);
  return Math.max(
    Math.abs(x - (u + X(b)) / 2) - (u == X(b) ? 0 : BLOCK / 2),
    Math.abs(z - (v + Z(b)) / 2) - (v == Z(b) ? 0 : BLOCK / 2),
  );
}
export type Barrier = { x: number; z: number; acrossX: boolean };
export const boundary: Barrier[] = [];
let forecourts: ReturnType<typeof stations> = [];
export function configureCity(scale: number) {
  resizeRoads(scale);
  forecourts = BLOCK >= 84 ? [...stations(), ...garages()] : [];
  refreshSignals();
  boundary.length = 0;
  for (const { center, row } of BLOCK >= 84 ? cities : [cities[0]]) {
    for (const sign of [-1, 1]) {
      for (let i = -2.5; i <= 2.5; i++) {
        const x = (center + i) * BLOCK,
          z = (row + sign * 2.5) * BLOCK;
        if (BLOCK >= 84 && highway(x, z)?.vertical) continue;
        boundary.push({ x, z, acrossX: true });
      }
      for (let j = -2; j <= 2; j++) {
        const x = (center + sign * 3) * BLOCK,
          z = (row + j) * BLOCK;
        if (BLOCK >= 84 && highway(x, z)) continue;
        boundary.push({ x, z, acrossX: false });
      }
    }
  }
}
configureCity(1);
export function medianGap(x: number, z: number, horizontal: boolean) {
  return crossings.some(
    (c) => c.x === x && c.z === z && (horizontal ? c.dz : c.dx) !== 0,
  )
    ? CROSSING_GAP
    : 0;
}
export function barricade(e: number): Barrier {
  const [a, b] = ends(e);
  return { x: (X(a) + X(b)) / 2, z: (Z(a) + Z(b)) / 2, acrossX: X(a) === X(b) };
}
function touches(bar: Barrier, x: number, z: number, r: number) {
  return (
    Math.abs(x - bar.x) < (bar.acrossX ? HALF_ROAD : 0.12) + r &&
    Math.abs(z - bar.z) < (bar.acrossX ? 0.12 : HALF_ROAD) + r
  );
}
function blocked(e: number, x: number, z: number) {
  return e >= 0 && touches(barricade(e), x, z, 0.72);
}
// Match collision against physical city blocks and the same barriers drawn in 3D.
export function contact(x: number, z: number, block: number) {
  if (
    boundary.some((b) => touches(b, x, z, AUTO_RADIUS)) ||
    (block >= 0 && touches(barricade(block), x, z, AUTO_RADIUS))
  )
    return "barrier";
  if (BLOCK >= 84 && forest(x, z)) {
    const cross = Math.abs(highway(x, z)!.vertical ? x + BLOCK / 2 : z - BLOCK);
    if (cross > HALF_ROAD + RAIL_INSET - AUTO_RADIUS) return "wall";
    return cross < HIGHWAY_MEDIAN + AUTO_RADIUS ? "divider" : "";
  }
  const cx = junctionZ(x),
    cz = junctionX(z);
  const alongX = Math.abs(x - cx),
    alongZ = Math.abs(z - cz);
  // Circle against the actual painted divider rectangles. Expanding both
  // axes by the entire radius creates square phantom corners at every cut.
  const solid = (along: number, cross: number, gap: number) => {
    const lateral = Math.max(0, cross - MEDIAN_HALF);
    return dividerRuns(gap).some(([start, end]) => {
      const longitudinal = Math.max(start - along, 0, along - end);
      return (
        lateral * lateral + longitudinal * longitudinal <
        AUTO_RADIUS * AUTO_RADIUS
      );
    });
  };
  if (
    Math.abs(z - junctionZ(z)) < MEDIAN_HALF + AUTO_RADIUS &&
    solid(alongX, Math.abs(z - junctionZ(z)), medianGap(cx, junctionZ(z), true))
  )
    return "divider";
  if (
    Math.abs(x - junctionX(x)) < MEDIAN_HALF + AUTO_RADIUS &&
    solid(
      alongZ,
      Math.abs(x - junctionX(x)),
      medianGap(junctionX(x), cz, false),
    )
  )
    return "divider";
  const dx = Math.abs(x - junctionZ(x)),
    dz = Math.abs(z - junctionX(z));
  if (
    Math.hypot(Math.max(0, dx - LOT / 2), Math.max(0, dz - LOT / 2)) <
    AUTO_RADIUS
  ) {
    if (forecourts.some((site) => insideDriveway(x, z, site, AUTO_RADIUS)))
      return "";
    return "wall";
  }
  return "";
}
function clearance(a: Vehicle, b: Vehicle) {
  let min = Infinity;
  for (const t of [-0.31, 0.31])
    for (const s of [-0.29, 0.29]) {
      const dx = a.x + t * Math.cos(a.yaw) - b.x - s * Math.cos(b.yaw);
      const dz = a.z + t * Math.sin(a.yaw) - b.z - s * Math.sin(b.yaw);
      min = Math.min(min, Math.hypot(dx, dz));
    }
  return min;
}
// Reuse cell lists so drivers only compare against nearby traffic.
const cells = new Map<number, Bot[]>(),
  neighbors: Bot[] = [];
const cellKey = (x: number, z: number) =>
  Math.floor(x / 16) * 1024 + Math.floor(z / 16);
function indexTraffic(cars: Bot[]) {
  for (const cell of cells.values()) cell.length = 0;
  for (const car of cars) {
    const key = cellKey(car.x, car.z);
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = []));
    cell.push(car);
  }
}
function nearbyTraffic(car: Bot) {
  const key = cellKey(car.x, car.z);
  neighbors.length = 0;
  for (let x = -1; x <= 1; x++)
    for (let z = -1; z <= 1; z++) {
      const cell = cells.get(key + x * 1024 + z);
      if (cell) for (const other of cell) neighbors.push(other);
    }
  return neighbors;
}
export function trafficStep(
  cars: Bot[],
  dt: number,
  block: number,
  player: Vehicle,
  time = 0,
  people?: Walker[],
  onNudge?: () => void,
) {
  const directed = manageFlow(
    cars,
    dt,
    time,
    player,
    (x, z) => blocked(block, x, z),
    people,
  );
  indexTraffic(cars);
  for (const car of cars) {
    if (car.damage >= 100) continue;
    if (car.stun > 0) {
      car.stun -= dt;
      car.velocity = 0;
      car.braking = true;
      continue;
    }
    const local = nearbyTraffic(car);
    const next = predict(car, dt, local, player, time, people);
    if (next.step === 0) continue;
    // Check the entire remaining nudge each frame in case someone moves into it.
    const target = next.nudge;
    if (
      target &&
      (contact(target.x, target.z, block) ||
        contact(next.x, next.z, block) ||
        clearance(target, player) < 0.85 ||
        local.some(
          (o) =>
            o !== car &&
            Math.abs(o.x - target.x) < 2 &&
            Math.abs(o.z - target.z) < 2 &&
            clearance(target, o) < 0.85,
        ) ||
        people?.some(
          (w) =>
            Math.hypot(w.x - target.x, w.z - target.z) < 1.2 ||
            Math.hypot(w.x - next.x, w.z - next.z) < 1.2,
        ))
    )
      continue;
    if (
      car.velocity < 0 &&
      (contact(next.x, next.z, block) ||
        people?.some((w) => Math.hypot(w.x - next.x, w.z - next.z) < 1.2))
    ) {
      car.velocity = 0;
      car.braking = true;
      if (car.guidance) car.guidance.back = 0;
      continue;
    }
    // Reserve the crossing before turns begin, so cars cannot lock bumpers mid-turn.
    const u = junctionX(next.x),
      v = junctionZ(next.z);
    const range = (o: Vehicle) =>
      Math.max(Math.abs(o.x - u), Math.abs(o.z - v));
    if (
      range(next) < ENTRY_DISTANCE &&
      range(car) >= ENTRY_DISTANCE &&
      local.some(
        (o) =>
          o !== car && range(o) < ENTRY_DISTANCE && crossingConflict(car, o),
      )
    ) {
      car.velocity = 0;
      car.braking = true;
      continue;
    }

    if (blocked(block, next.x, next.z)) {
      car.braking = true;
      car.velocity = 0;
      continue;
    }
    const gap =
      Math.abs(next.x - player.x) < 3 && Math.abs(next.z - player.z) < 3
        ? clearance(next, player)
        : Infinity;
    if (gap < (car.kind === 1 ? 0.52 : 0.8) && gap < clearance(car, player)) {
      car.velocity = 0;
      car.braking = true;
      continue;
    }
    if (
      local.some((other) => {
        if (
          other === car ||
          Math.abs(other.x - next.x) > 2.6 ||
          Math.abs(other.z - next.z) > 2.6
        )
          return false;
        const d = clearance(next, other);
        return (
          d < (other.kind === 1 || car.kind === 1 ? 0.58 : 0.84) &&
          d < clearance(car, other)
        );
      })
    ) {
      car.velocity = 0;
      car.braking = true;
      continue;
    }
    // Tickets accrue without freezing a moving vehicle mid-manoeuvre.
    car.police.check(car, { ...next, speed: car.velocity }, time, dt, false);
    if (next.nudge && car.guidance?.assist) {
      const assist = car.guidance.assist;
      if (
        assist.remaining === POLICE_NUDGE &&
        Math.hypot(car.x - player.x, car.z - player.z) < 28
      )
        onNudge?.();
      assist.remaining = Math.max(0, assist.remaining - next.step);
    }
    advance(car, next);
  }
  return directed;
}
const speedSteps = [25, 30, 35, 40, 45, 50, 55, 60, 65, 70];
export function driver() {
  const car = {
    x: startX(),
    z: START_Z,
    steer: 0,
    lift: 0,
    vertical: 0,
    pitch: 0,
    sway: 0,
    braking: false,
    roll: 0,
    tipped: false,
    damage: 0,
    dents: [] as Bodywork,
    otherLoss: 0,
    yaw: 0,
    speed: 0,
    gear: 0,
    distance: 0,
  };
  function shiftUp() {
    car.gear = Math.min(car.gear + 1, speedSteps.length - 1);
  }
  // Crossing order stays stable as pedestrian positions are sampled each tick.
  const reactions = new Map<
    number,
    { x: number; z: number; dx: number; dz: number; age: number; force: number }
  >();
  function animateHits(people: Walker[], dt: number) {
    for (const [i, r] of reactions) {
      r.age += dt;
      const w = people[i];
      if (!w || r.age >= 2) {
        reactions.delete(i);
        continue;
      }
      const flight = Math.min(1, r.age / (0.45 + 0.35 * r.force));
      const recover = Math.max(0, r.age - 1);
      const blend = recover * recover * (3 - 2 * recover);
      const distance = (0.65 + 1.55 * r.force) * flight;
      w.x += (r.x + r.dx * distance - w.x) * (1 - blend);
      w.z += (r.z + r.dz * distance - w.z) * (1 - blend);
      w.lift = 4 * flight * (1 - flight) * (0.3 + 0.95 * r.force);
      w.tilt = 1.42 * Math.sin((flight * Math.PI) / 2) * (1 - blend);
      w.moving = false;
    }
  }
  // Only a new approach can cause damage. Sustained contact stays latched.
  let lastContact: string | Bot | undefined;
  let contactX = 0,
    contactZ = 0;
  function impactDamage(target: string | Bot) {
    const stepSpeed = car.speed;
    // A low closing speed in a moving queue should be a nudge, not a
    // full-speed crash. A wreck or stunned vehicle is stationary.
    const relative =
      typeof target === "string" || target.damage >= 100 || target.stun > 0
        ? 0
        : target.velocity;
    const angle = typeof target === "string" ? 0 : target.yaw - car.yaw;
    const force = Math.hypot(
      stepSpeed - relative * Math.cos(angle),
      relative * Math.sin(angle),
    );
    car.speed = 0;
    if (lastContact === target) return 0;
    lastContact = target;
    contactX = car.x;
    contactZ = car.z;
    // Scale impact severity with kinetic energy, keeping light taps minor.
    const kph = force * 6;
    if (kph < 3) return 0;
    const loss = Math.max(1, Math.ceil(Math.round(0.014 * kph * kph) / 2));
    car.damage = Math.min(100, car.damage + loss);
    const dir = Math.sign(stepSpeed);
    const other =
      typeof target === "string"
        ? {
            x: car.x + dir * Math.cos(car.yaw),
            z: car.z + dir * Math.sin(car.yaw),
            yaw: car.yaw,
          }
        : target;
    markPanel(car.dents, car, other, loss);
    return loss;
  }
  // Positive roll lifts the right rear wheel. Once past balance, gravity takes over.
  function fall(dt: number) {
    if (!car.tipped) return;
    car.roll =
      Math.sign(car.roll) *
      Math.min(
        Math.PI / 2,
        Math.abs(car.roll) + dt * (1.4 + 2 * Math.abs(car.roll)),
      );
  }
  let heightBefore = 0;
  function move(
    dt: number,
    keys: Set<string>,
    bots: Bot[],
    block: number,
    slow: Map<number, number>,
    people: Walker[] = [],
    wet = false,
  ) {
    if (car.tipped) {
      fall(dt);
      return "";
    }
    if (car.damage >= 100) {
      car.speed = 0;
      return "";
    }
    const oldSpeed = car.speed;
    const gas = Number(keys.has("up")) - Number(keys.has("down"));
    const turn = Number(keys.has("right")) - Number(keys.has("left"));
    const lane = roads.find(
      (e) =>
        segment(e, car.x, car.z) < HALF_ROAD &&
        ends(e).every(
          (i) => Math.hypot(car.x - X(i), car.z - Z(i)) > HALF_ROAD,
        ),
    );
    if (gas <= 0 || keys.has("brake")) car.gear = 0;
    const cap =
      (speedSteps[car.gear] / 6) *
      (1 - car.damage * 0.002) *
      (lane == null ? 1 : (slow.get(lane) ?? 1));
    const brake = keys.has("brake");
    const aim = brake ? 0 : gas > 0 ? cap : gas < 0 ? -3 : 0;
    const acc = brake
      ? wet
        ? 11
        : 15
      : gas * car.speed < 0
        ? wet
          ? 8
          : 11
        : gas
          ? 6.4
          : 3.65;
    car.speed +=
      Math.sign(aim - car.speed) *
      Math.min(Math.abs(aim - car.speed), acc * dt);
    car.braking = brake || gas * oldSpeed < 0;
    // Bicycle geometry: the front wheel can steer at rest, but heading
    // changes only over the signed distance the wheels actually cover.
    const wheelbase = 1.83 * AUTO_SCALE * 1.06;
    const speed = Math.abs(car.speed);
    const maxRate = Math.max(0.82, 1.52 - speed * 0.1);
    const lock = Math.min(0.48, Math.atan2(wheelbase * maxRate, speed));
    car.steer +=
      (turn * lock - car.steer) * (1 - Math.exp(-(turn ? 8 : 14) * dt));
    car.steer = Math.max(-lock, Math.min(lock, car.steer));
    const yawRate = (car.speed * Math.tan(car.steer)) / wheelbase;
    const yaw = car.yaw + yawRate * dt;
    const lateral = car.speed * yawRate;
    // Compress the suspension on landing and let gravity pull the wheels down over a crest.
    const dxWheel = Math.cos(car.yaw),
      dzWheel = Math.sin(car.yaw);
    const height = (offset: number) =>
      roadHeight(car.x + dxWheel * offset, car.z + dzWheel * offset);
    const front = height(0.52),
      rear = height(-0.32),
      ground = (front + rear) * 0.5;
    car.vertical -= 9.81 * dt;
    car.lift += car.vertical * dt;
    if (car.lift < ground) {
      car.vertical = Math.max(
        0,
        Math.min(1.25, (ground - heightBefore) / Math.max(dt, 0.008)),
        car.vertical < -0.35 ? -car.vertical * 0.13 : 0,
      );
      car.lift = ground;
    }
    heightBefore = ground;
    car.pitch +=
      ((front - rear) / 0.84 +
        ((car.speed - oldSpeed) / dt) * 0.004 -
        car.pitch) *
      (1 - Math.exp(-10 * dt));
    car.sway += (-lateral * 0.009 - car.sway) * (1 - Math.exp(-7 * dt));
    const lean =
      Math.sign(lateral) * Math.max(0, Math.abs(lateral) - 4.3) * 0.21;
    const rising = Math.abs(lean) > Math.abs(car.roll);
    car.roll += (lean - car.roll) * (1 - Math.exp(-(rising ? 3.4 : 8) * dt));
    if (Math.abs(car.roll) >= 0.55) {
      car.tipped = true;
      car.speed = 0;
      car.damage = 100;
      return "rollover";
    }
    if (!car.speed) return "";
    const sign = Math.sign(car.speed);
    const ux = sign * Math.cos(yaw),
      uz = sign * Math.sin(yaw);
    const struck = people.findIndex((w) => {
      if (!w.moving) return false;
      const rx = w.x - car.x,
        rz = w.z - car.z;
      const ahead = rx * ux + rz * uz;
      return (
        ahead > 0 &&
        ahead < 0.72 + Math.abs(car.speed) * dt &&
        Math.abs(rx * uz - rz * ux) < 0.45
      );
    });
    if (struck >= 0) {
      const force = Math.abs(car.speed);
      if (force <= 1.3) {
        car.speed = 0;
        return "yield";
      }
      impactDamage("person" + struck);
      const { x, z } = people[struck];
      reactions.set(struck, {
        x,
        z,
        dx: ux,
        dz: uz,
        age: 0,
        force: force / 6.5,
      });
      return "pedestrian";
    }
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw),
      step = dt * car.speed;
    const x = car.x + step * dx,
      z = car.z + step * dz;
    const nose = Math.sign(step) * AUTO_REACH;
    const impact =
      contact(x, z, block) || contact(x + dx * nose, z + dz * nose, block);
    if (impact) return impactDamage(impact) ? impact : "";
    for (const bot of bots) {
      if (Math.abs(bot.x - x) > 2 || Math.abs(bot.z - z) > 2) continue;
      const dist = clearance({ ...car, x, z, yaw }, bot);
      const separation = bot.kind === 1 ? 0.46 : bot.kind === 2 ? 0.57 : 0.74;
      if (dist < separation && dist < clearance(car, bot)) {
        const force = Math.abs(car.speed);
        const loss = impactDamage(bot);
        if (loss) {
          car.otherLoss = Math.min(100 - bot.damage, loss);
          bot.damage += car.otherLoss;
          if (car.otherLoss > 0)
            markPanel(bot.dents, bot, car, car.otherLoss, bot.kind);
          bot.stun = 0.45 + force * 0.08;
          return "crash";
        }
        return "";
      }
    }
    if (Math.hypot(x - contactX, z - contactZ) > 0.2) lastContact = undefined;
    car.yaw = yaw;
    car.distance += Math.abs(step);
    car.x = x;
    car.z = z;
    return "";
  }
  return { car, move, animateHits, fall, shiftUp };
}
