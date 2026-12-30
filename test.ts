import {
  raceCapKph,
  circuits,
  drawCircuit,
  maxSpeed,
  halfWidth,
} from "./circuit";
import {
  scenario,
  shortest,
  traffic,
  dist,
  edge,
  ids,
  roads,
  path,
  duration,
  rating,
} from "./game";
import { dispatch, assignedDistance, guidance, turnCue } from "./dispatch";
{
  const {
    race,
    track,
    finish,
    hazards,
    corners,
    length: lapLength,
    ridgePositions,
  } = circuits[0];
  const throttle = { turn: 0, limit: maxSpeed, brake: false };
  for (const c of circuits) {
    assert(drawCircuit(c.id).id !== c.id);
    assert(c.pickups.filter((p) => p.kind === "mystery").length === 5);
    for (const kind of ["shield", "grip"])
      assert(c.pickups.filter((p) => p.kind === kind).length === 1);
    c.pickups.forEach((p, i) => {
      const next = c.pickups[i + 1]?.s ?? c.length + c.pickups[0].s;
      assert(next - p.s > 200 && c.laneScale(p.s) === 1);
      assert(c.ramps.every((r) => p.s < r.s || p.s > r.s + 94));
    });
    assert(
      c.pickups.every((item) =>
        c.hazards.every((h) => Math.abs(h.s - item.s) > 30),
      ),
    );
    const start = c.track(0),
      end = c.track(c.length - 0.01);
    assert(Math.hypot(start.x - end.x, start.z - end.z) < 0.02);
    for (let s = 0; s < c.length; s += 0.5) {
      const p = c.track(s);
      assert(
        c.walls.every((w) => Math.hypot(w.x - p.x, w.z - p.z) > halfWidth + 8),
      );
    }
    assert(
      c.ramps.length === 3 &&
        c.deck(0) === 0 &&
        c.deck(165) === 9 &&
        c.deck(c.bridge.end) === 0,
    );
    for (const ramp of c.ramps) {
      const run = c.race(() => 0.5);
      for (let i = 0; i < 361; i++) run.step(1 / 120, throttle);
      Object.assign(run.you, { ...ramp, speed: maxSpeed });
      let highest = 0;
      for (let i = 0; i < 330; i++) {
        run.step(1 / 120, throttle);
        highest = Math.max(highest, run.you.altitude);
        assert(c.rampHeight(run.you.s, 6) === 0);
      }
      assert(
        highest > 3 &&
          !run.you.flying &&
          run.you.altitude === 0 &&
          run.you.jumpDistance > 30,
      );
    }
    const impact = c.race(() => 0.5);
    for (let i = 0; i < 361; i++) impact.step(1 / 120, throttle);
    Object.assign(impact.you, { ...c.hazards[0], speed: maxSpeed });
    impact.step(1 / 120, throttle);
    assert(impact.you.speed < maxSpeed && raceCapKph(impact.you) === 100);
    assert(
      c.merges
        .map((m) => m.count)
        .sort()
        .join("") === "123",
    );
    for (const { start, count } of c.merges) {
      assert(c.laneScale(start) === 1 && c.laneScale(start + 155) === 1);
      assert(c.laneScale(start + 60) * halfWidth === count * 2);
      const squeeze = c.race(() => 0.5);
      for (let i = 0; i < 361; i++) squeeze.step(1 / 120, throttle);
      Object.assign(squeeze.you, { s: start + 25, side: 6.4, speed: maxSpeed });
      squeeze.step(1 / 120, throttle);
      assert(squeeze.you.impact > 0 && squeeze.you.speed < maxSpeed);
    }
    const allLanes = c.race(() => 0.1);
    for (let n = 0; n < 361; n++) allLanes.step(1 / 120, throttle);
    for (const [index, row] of allLanes.items.entries()) {
      assert(row.sides.join(",") === "-6,-2,2,6");
      for (let i = 0; i < 4; i++)
        Object.assign(allLanes.racers[i], {
          s: row.s,
          side: row.sides[i],
          speed: 0,
        });
      allLanes.step(1 / 120, throttle);
      assert(
        allLanes.racers.slice(0, 4).every((r) => r.pickupsTaken === index + 1),
      );
      allLanes.you.side = 0;
      allLanes.step(1 / 120, throttle);
      assert(allLanes.collected === index + 1);
    }
    const competition = c.race(() => 0.5);
    for (let n = 0; n < 85000 && !competition.bots.every((b) => b.done); n++)
      competition.step(1 / 120, { limit: 0, turn: 0, brake: false });
    assert(competition.bots.every((b) => b.done && b.pickupsTaken > 0));
    console.log("Passed track checks", c.name, c.obstacle, c.pickups.length);
  }
  const idle = race(() => 0.5);
  assert(idle.racers.length === 12 && idle.bots.length === 11);
  assert(new Set(idle.racers.map((r) => r.side)).size === 4);
  assert(new Set(idle.racers.map((r) => r.s)).size === 3);
  assert(Math.abs(lapLength - 3335.31) < 0.01);
  for (let i = 0; i < 350; i++) idle.step(1 / 120, throttle);
  assert(idle.racers.every((r) => !r.speed));
  const parked = { ...throttle, limit: 0 };
  const ridge = ridgePositions();
  assert(ridge.length > 0);
  for (let s = 0; s < lapLength; s += 0.5) {
    const p = track(s);
    assert(
      ridge.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > halfWidth + 32),
    );
  }
  assert(idle.items.length === 7);
  const power = race(() => 0.1);
  const advance = (n: number) => {
    for (let i = 0; i < n; i++) power.step(1 / 120, parked);
  };
  advance(361);
  const mystery = power.items[0],
    shield = power.items.find((p) => p.kind === "shield")!,
    grip = power.items.find((p) => p.kind === "grip")!;
  const collect = (item: typeof mystery, lap = 0) => {
    Object.assign(power.you, {
      s: item.s + lap * lapLength,
      side: item.sides[1],
      speed: 0,
      heading: 0,
    });
    advance(1);
  };
  assert(mystery.kind === "mystery");
  for (const roll of [0, 0.49, 0.55, 0.75, 0.999]) {
    let draw = roll;
    const trial = race(() => {
      const result = draw;
      draw = roll;
      return result;
    });
    for (let i = 0; i < 361; i++) trial.step(1 / 120, parked);
    const player = trial.you;
    Object.assign(player, {
      s: mystery.s,
      side: mystery.sides[1],
      speed: maxSpeed,
    });
    draw = roll / 2;
    trial.step(1 / 120, throttle);
    assert(trial.collected === 1 && !!trial.pickupMessage);
    if (roll < 0.5) {
      const delta = roll === 0 ? 5 : -12;
      assert(player.speedDelta === delta && raceCapKph(player) === 100 + delta);
      assert(Math.round(player.speed * 3.6) === 100 + delta);
      Object.assign(player, { s: 300, side: -2 });
      for (let i = 0; i < 600; i++) trial.step(1 / 120, throttle);
      assert(!player.speedTimer && raceCapKph(player) === 100);
    } else {
      const frozen = trial.racers.filter((r) => r.frozen);
      assert(frozen.length === (roll === 0.55 ? 1 : roll === 0.75 ? 9 : 11));
      assert(frozen.includes(player) === (roll === 0.55));
      const positions = frozen.map((r) => r.s);
      for (let i = 0; i < 239; i++) trial.step(1 / 120, throttle);
      assert(frozen.every((r, i) => r.s === positions[i] && r.speed === 0));
      for (let i = 0; i < 25; i++) trial.step(1 / 120, throttle);
      assert(frozen.every((r, i) => !r.frozen && r.s > positions[i]));
    }
  }
  for (const roll of [0.55, 0.65, 0.8, 0.95]) {
    const trial = race(() => roll);
    for (let i = 0; i < 361; i++) trial.step(1 / 120, parked);
    const p = trial.you;
    Object.assign(p, { s: mystery.s, side: mystery.sides[1], speed: 20 });
    trial.step(1 / 120, throttle);
    if (roll === 0.55) {
      assert(p.ghost === 6);
      Object.assign(p, { s: hazards[0].s, side: hazards[0].side });
      trial.step(1 / 120, throttle);
      assert(!trial.hits[0] && !p.drum);
      p.s += 10;
      Object.assign(trial.bots[0], { s: p.s, side: p.side });
      trial.step(1 / 120, throttle);
      assert(!trial.hits[0] && !trial.contact);
    } else if (roll === 0.65) {
      trial.step(1 / 120, { ...throttle, turn: 1 });
      assert(p.inverted > 0 && p.steer < 0);
    } else if (roll === 0.8) {
      assert(
        raceCapKph(p) === 115 &&
          trial.bots.filter((b) => raceCapKph(b) === 85).length === 1,
      );
    } else {
      const speed = p.speed;
      trial.step(1 / 120, { ...parked, brake: true });
      assert(p.cornerPro > 0 && speed - p.speed > 0.14);
    }
    // Isolate expiry from fresh speed steals by bots arriving at the pickup.
    trial.items[0].taken.fill(0);
    for (let i = 0; i < 850; i++) trial.step(1 / 120, parked);
    assert(
      !p.ghost &&
        !p.inverted &&
        !p.cornerPro &&
        trial.racers.every((r) => raceCapKph(r) === 100),
    );
  }
  const shared = race(() => 0.8);
  for (let i = 0; i < 361; i++) shared.step(1 / 120, parked);
  Object.assign(shared.you, { s: 200, side: 2 });
  Object.assign(shared.bots[0], { s: mystery.s, side: mystery.sides[1] });
  shared.step(1 / 120, parked);
  assert(
    shared.bots[0].speedDelta === 15 &&
      shared.you.speedDelta === -15 &&
      shared.collected === 0 &&
      shared.items[0].collected === -1,
  );
  Object.assign(shared.bots[0], { s: 220 });
  Object.assign(shared.you, { s: mystery.s, side: mystery.sides[1] });
  shared.step(1 / 120, parked);
  assert(shared.collected === 1 && shared.you.speedDelta === 15);
  collect(mystery);
  assert(power.you.speedTimer === 5);
  collect(shield);
  assert(power.you.shield === 12);
  Object.assign(power.you, { side: 7.08, heading: 0.65, speed: 24 });
  advance(1);
  assert(power.you.impact > 0 && power.you.speed > 23);
  power.you.speed = 0;
  advance(1450);
  assert(!power.you.speedTimer && !power.you.shield);
  collect(grip);
  collect(grip);
  assert(power.you.grip === 8 - 1 / 120 && power.collected === 3);
  collect(grip, 1);
  assert(power.you.grip === 8 && power.collected === 4);

  console.log("Passed full ridge clearance and shared ability pickups");
  let peak = 0;
  for (let i = 0; i < 85000 && !idle.bots.every((b) => b.done); i++) {
    idle.step(1 / 120, parked);
    peak = Math.max(peak, ...idle.bots.map((b) => b.speed));
  }
  assert(
    peak === 100 / 3.6 &&
      raceCapKph(idle.you) === 100 &&
      idle.bots.every((b) => b.done),
  );
  assert(idle.bots.every((b) => raceCapKph(b) === 100) && idle.position === 12);
  function ready() {
    const r = race(() => 0.5);
    for (let i = 0; i < 361; i++) r.step(1 / 120, { ...throttle, limit: 0 });
    return r;
  }
  for (const c of corners) {
    const delta = track(c.start + 26).yaw - track(c.start - 1).yaw;
    assert(Math.abs(delta - (c.sign * Math.PI) / 2) < 1e-6);
  }
  assert(Math.abs(track(lapLength - 0.01).x + 0.01) < 1e-6);
  for (const who of ["you", "bot"] as const) {
    const game = ready(),
      r = who === "you" ? game.you : game.bots[0];
    Object.assign(r, {
      s: hazards[0].s - 1.9,
      side: hazards[0].side,
      speed: 20,
    });
    game.step(1 / 120, throttle);
    assert(
      !!game.hits[0] && r.drum > 0 && r.speed < 15 && raceCapKph(r) === 100,
    );
    const slowed = r.speed;
    game.step(1 / 120, throttle);
    // Bots can still be waiting for their starting reaction timer.
    assert(who === "you" ? r.speed > slowed : r.speed >= slowed - 10.8 / 120);
  }
  assert(!ready().hits.some(Boolean));
  const wall = ready();
  Object.assign(wall.you, { side: -7.08, heading: -0.65, speed: 24 });
  wall.step(1 / 120, throttle);
  assert(wall.you.speed < 24 && raceCapKph(wall.you) === 100);
  const hit = ready();
  Object.assign(hit.you, { s: 0, side: 0, speed: 25 });
  Object.assign(hit.bots[0], { s: 2.5, side: 0, speed: 4 });
  hit.step(1 / 120, throttle);
  assert(hit.you.speed < 25 && hit.bots[0].speed < 4);
  assert(raceCapKph(hit.you) === 100 && raceCapKph(hit.bots[0]) === 100);
  Object.assign(hit.you, { s: 250, side: -2, heading: 0 });
  for (let i = 0; i < 550; i++) hit.step(1 / 120, throttle);
  assert(hit.you.speed === maxSpeed);
  const scrape = ready();
  Object.assign(scrape.you, { side: -7.08, heading: -0.65, speed: 6 });
  scrape.step(1 / 120, throttle);
  assert(scrape.you.speed < 6 && raceCapKph(scrape.you) === 100);
  const pileup = ready();
  Object.assign(pileup.bots[3], { s: 50, side: 0, speed: 25 });
  Object.assign(pileup.bots[6], { s: 52.5, side: 0, speed: 5 });
  pileup.step(1 / 120, parked);
  assert(
    pileup.bots[3].speed < 25 &&
      pileup.bots[6].speed < 5 &&
      pileup.you.speed === 0,
  );
  const straight = ready();
  for (let i = 0; i < 4600; i++) straight.step(1 / 120, throttle);
  assert(raceCapKph(straight.you) === 100);
  for (const r of straight.racers)
    assert(Math.abs(r.side) < halfWidth && r.speed <= raceCapKph(r) / 3.6);
  const duel = ready();
  Object.assign(duel.you, { s: finish - 80, speed: maxSpeed });
  for (let i = 0; i < 500 && !duel.winner; i++) duel.step(1 / 120, throttle);
  assert(duel.winner === "player" && duel.position === 1);
  const pack = ready();
  pack.racers.forEach((r, i) =>
    Object.assign(r, { s: finish - (i === 0 ? 12 : i * 3), speed: 18 }),
  );
  for (let i = 0; i < 120 && !pack.winner; i++) pack.step(1 / 120, throttle);
  assert(pack.winner === "rival" && pack.position === 4);
  const result = duel.time;
  duel.step(1 / 120, throttle);
  assert(result === duel.time);
  console.log("Passed race countdown, barriers, rival pace, win and loss");
}
function assert(condition: boolean) {
  if (!condition) throw Error("Test failed");
}
assert(
  turnCue({ x: -36, z: 23.325, yaw: 0 }, [
    [-36, 24],
    [-12, 24],
    [-12, 0],
  ]) === "Turn left in 1200 m",
);
assert(
  turnCue({ x: -14, z: 23.325, yaw: 0 }, [
    [-12, 24],
    [-12, 48],
  ]) === "Turn right now",
);
assert(
  turnCue({ x: -36, z: 23.325, yaw: 0 }, [
    [-36, 24],
    [-12, 24],
  ]) === "",
);
for (let seed = 0; seed < 200; seed++) {
  const batch = dispatch(seed)(10);
  assert(JSON.stringify(batch) === JSON.stringify(dispatch(seed)(10)));
  assert(new Set(batch.map((r) => r.name)).size === 3);
  assert(new Set(batch.flatMap((r) => [8, r.a, r.b])).size === 7);
  assert(assignedDistance(batch) >= 6);
  const next = dispatch(seed);
  let prev = next(3, 8, true)[0];
  for (let k = 0; k < 10; k++) {
    const rider = next(3, prev.b, true)[0];
    assert(
      rider.name !== prev.name && rider.a !== prev.b && rider.a !== rider.b,
    );
    prev = rider;
  }
}
assert(guidance(-36, 24, 9, edge(8, 9), new Map()).length > 2);
assert(guidance(-36, 24, 9, -1, new Map()).length === 2);
console.log(
  "Passed random dispatch, repeatable challenges and automatic detours",
);
for (const e of roads)
  for (const i of ids)
    for (const j of ids) {
      let cur = i;
      for (const v of path(i, j, e, new Map())) {
        assert(dist(cur, v) == 1 && edge(cur, v) != e);
        cur = v;
      }
      assert(cur == j);
    }
for (let k = 1; k <= 87; k++) {
  const l = Math.min(k, 10),
    day = k > 10 ? k : 0,
    p = scenario(l, day);
  assert(new Set(p.flatMap((r) => [8, r.a, r.b])).size === p.length * 2 + 1);
  let best = Infinity;
  function visit(at: number, time: number) {
    if (p.every((r) => r.state == 2)) {
      best = Math.min(time, best);
      return;
    }
    for (const r of p)
      if (r.state < 2) {
        const v = r.state ? r.b : r.a;
        let u = at,
          t = time;
        for (const n of path(u, v, -1, traffic(l, day, t))) {
          t += 2.7 / (traffic(l, day, t).get(edge(u, n)) || 1);
          u = n;
        }
        if (t > r.limit - 6) continue;
        r.state++;
        visit(v, t + 1.5);
        r.state--;
      }
  }
  visit(8, 0);
  assert(best + (l == 10 ? 17 : l >= 5 ? 7 : 0) < duration(l));
  if (!day)
    console.log(
      "Level",
      l,
      "minimum segments",
      shortest(p),
      "estimated drive + boarding",
      Math.ceil(best),
    );
}
assert(
  rating(90, 80, 0.15) == 3 &&
    rating(89, 80, 0.15) == 2 &&
    rating(70, 100, 0.5) == 1,
);
import {
  driver,
  fleet,
  trafficStep,
  boundary,
  contact,
  barricade,
} from "./driving";
import {
  LANE,
  HALF_ROAD,
  AUTO_RADIUS,
  atStop,
  dividerRuns,
  MEDIAN_HALF,
  RAIL_INSET,
  cities,
} from "./road";
for (const lane of [-1.5, -0.5, 0.5, 1.5]) {
  const { car, move } = driver();
  car.z = 24 + lane * LANE;
  for (let k = 0; k < 365; k++)
    move(1 / 60, new Set(["up"]), [], -1, new Map());
  assert(car.x > -13 && atStop(car.x + 12, car.z - 24));
}
for (const direction of ["left", "right"]) {
  const sim = driver();
  const step = (keys: string[], count: number) => {
    for (let i = 0; i < count; i++)
      sim.move(1 / 60, new Set(keys), [], -1, new Map());
  };
  sim.car.z = direction === "right" ? 22 : 23.325;
  for (let j = 0; j < 7; j++) sim.shiftUp();
  step(["up"], 100);
  assert(sim.car.speed === 10 && sim.car.roll === 0);
  step(["up", direction], 22);
  assert(
    (direction === "right" ? 1 : -1) * sim.car.roll > 0.15 && !sim.car.tipped,
  );
  step(["brake"], 45);
  assert(Math.abs(sim.car.roll) < 0.01 && !sim.car.tipped);
  const fast = driver();
  fast.car.z = direction === "right" ? 22 : 23.325;
  fast.car.speed = 10;
  for (let j = 0; j < 7; j++) fast.shiftUp();
  let flips = 0;
  for (let i = 0; i < 90; i++)
    if (
      fast.move(1 / 60, new Set(["up", direction]), [], -1, new Map()) ===
      "rollover"
    )
      flips++;
  assert(
    flips === 1 &&
      fast.car.tipped &&
      fast.car.damage === 100 &&
      fast.car.speed === 0 &&
      Math.abs(fast.car.roll) === Math.PI / 2,
  );
  const safe = driver();
  safe.car.z = direction === "right" ? 22 : 23.325;
  safe.car.speed = 40 / 6;
  for (let i = 0; i < 3; i++) safe.shiftUp();
  for (let i = 0; i < 35; i++)
    safe.move(1 / 60, new Set(["up", direction]), [], -1, new Map());
  assert(!safe.car.tipped && Math.abs(safe.car.roll) > 0.1);
}
console.log(
  "Passed boost, wheel lift, recovery and rollover in both directions",
);
const curb = driver();
Object.assign(curb.car, { x: -24, z: 24.675, yaw: Math.PI / 2 });
for (let k = 0; k < 120; k++)
  curb.move(1 / 60, new Set(["up"]), [], -1, new Map());
assert(
  curb.car.z > 24 + 1.5 * LANE &&
    curb.car.z < 24 + HALF_ROAD - AUTO_RADIUS &&
    curb.car.speed === 0,
);
console.log("Passed four-lane travel, pickup zones and curb limits");
const { car, move } = driver();
const drive = (key: string, n: number, bots: ReturnType<typeof fleet> = []) => {
  for (let j = 0; j < n; j++) move(1 / 60, new Set([key]), bots, -1, new Map());
};
drive("", 120);
assert(car.x === -36 && car.speed === 0);
drive("up", 70);
assert(car.x > -33);
drive("brake", 30);
assert(car.speed === 0);
const before = car.x;
drive("down", 30);
assert(car.x < before);
drive("brake", 30);
const parkedPose = [car.x, car.z, car.yaw];
drive("left", 65);
assert(car.steer < -0.47);
drive("right", 65);
assert(car.steer > 0.47);
assert([car.x, car.z, car.yaw].every((v, i) => v === parkedPose[i]));
drive("", 45);
assert(Math.abs(car.steer) < 0.001);
for (const key of ["left", "right"]) {
  for (const gas of ["up", "down"]) {
    const sim = driver();
    for (let f = 0; f < 24; f++)
      sim.move(1 / 60, new Set([key, gas]), [], -1, new Map());
    assert(
      sim.car.yaw * (key === "right" ? 1 : -1) * (gas === "up" ? 1 : -1) > 0.1,
    );
  }
}
console.log("Passed parked steering, reverse steering and wheel centering");
const bots = fleet(10, 0);
assert(bots.length === 16 && fleet(1, 0).length === 7);
const p = driver();
for (let k = 0; k < 1200; k++) {
  trafficStep(bots, 1 / 60, -1, p.car);
  assert(bots.every((b) => Math.hypot(b.x - p.car.x, b.z - p.car.z) > 0.5));
}
for (let interval = 0; interval < 7; interval++) {
  const before = bots.map((b) => b.d);
  for (let step = 0; step < 600; step++) trafficStep(bots, 1 / 60, -1, p.car);
  assert(bots.filter((b, i) => b.d - before[i] > 1).length >= 8);
}
const obstacle = {
  ...bots[0],
  dents: [] as (typeof bots)[0]["dents"],
  x: -32,
  z: p.car.z,
  yaw: 0,
};
for (let j = 0; j < 100; j++)
  p.move(1 / 60, new Set(["up"]), [obstacle], -1, new Map());
assert(
  p.car.damage > 0 &&
    obstacle.damage === p.car.damage &&
    !!p.car.dents[0] &&
    !!obstacle.dents[1] &&
    p.car.speed === 0 &&
    p.car.x < -33.2,
);
const loss = p.car.damage,
  otherLoss = obstacle.damage;
for (let i = 0; i < 160; i++)
  assert(p.move(1 / 60, new Set(["up"]), [obstacle], -1, new Map()) === "");
assert(p.car.damage === loss && obstacle.damage === otherLoss);
assert(curb.car.damage > 0);
for (const [kph, expected] of [
  [5, 1],
  [25, 5],
  [40, 11],
  [70, 35],
]) {
  const crash = driver();
  crash.car.speed = kph / 6;
  crash.car.gear = Math.max(0, (kph - 25) / 5);
  const stopped = {
    ...obstacle,
    dents: [] as typeof obstacle.dents,
    x: crash.car.x + 1.342,
    damage: 0,
    velocity: 0,
  };
  crash.move(1 / 60, new Set(["up"]), [stopped], -1, new Map());
  assert(
    crash.car.damage === expected &&
      stopped.damage === expected &&
      crash.car.otherLoss === expected,
  );
  assert(crash.car.dents[0]!.x > 0 && stopped.dents[1]!.x < 0);
}
// A small speed difference should not count as a high speed impact.
{
  const sim = driver();
  sim.car.speed = 25 / 6;
  const leader = {
    ...obstacle,
    damage: 0,
    stun: 0,
    velocity: 24 / 6,
    x: sim.car.x + 1.345,
    z: sim.car.z,
    yaw: 0,
  };
  sim.move(1 / 60, new Set(["up"]), [leader], -1, new Map());
  assert(sim.car.speed === 0 && sim.car.damage === 0 && leader.damage === 0);
}
const reversing = driver();
for (let i = 0; i < 1300; i++) {
  reversing.move(1 / 60, new Set(["down"]), [], -1, new Map());
  reversing.move(0.001, new Set(["down"]), [], -1, new Map());
}
assert(reversing.car.damage === 3 && reversing.car.speed === 0);
for (let i = 0; i < 60 && p.car.damage < 100; i++) {
  const prior = p.car.damage;
  for (const [key, frames] of [
    ["down", 45],
    ["up", 100],
  ] as const)
    for (let j = 0; j < frames; j++)
      p.move(1 / 60, new Set([key]), [obstacle], -1, new Map());
  assert(p.car.damage > prior && obstacle.damage >= p.car.damage);
}
assert(p.car.damage === 100);
const wreckX = p.car.x;
p.move(1 / 60, new Set(["down"]), [], -1, new Map());
assert(p.car.x === wreckX && p.car.speed === 0);
console.log("Passed vehicle destruction and contact checks");
for (const b of boundary) {
  assert(contact(b.x, b.z, -1) === "barrier");
}
for (const e of roads) {
  const b = barricade(e);
  assert(
    contact(b.x, b.z, e) === "barrier" && contact(b.x, b.z, -1) !== "barrier",
  );
}
for (let x = -60; x <= 60; x += 24)
  for (let z = -59; z <= 59; z += 0.1) assert(!contact(x + 0.675, z, -1));
for (let z = -48; z <= 48; z += 24)
  for (let x = -71; x <= 71; x += 0.1) assert(!contact(x, z + 0.675, -1));
console.log("Passed outer roads and barrier tests");
console.log("Passed manual driving, collision and traffic tests");
console.log("Passed routing, career, daily rotation and star checks");
import {
  approach,
  signal,
  violations,
  crossingAhead,
  wrongSide,
  pedestrians,
  mustYield,
} from "./rules";
const street = { x: -16.5, z: 23.2, yaw: 0, speed: 4 };
const light = approach(street)!;
assert(
  signal(light, 1).color === "red" &&
    signal(light, 8).color === "green" &&
    signal(light, 18.3).color === "amber",
);
assert(mustYield(street, 1, []) && !mustYield(street, 8, []));
assert(!wrongSide(street) && wrongSide({ ...street, z: 25 }));
const charges = violations();
const beyond = { ...street, x: -16.2 };
charges.check(street, beyond, 1, 0.05, false);
charges.check(beyond, beyond, 1.05, 0.05, false);
assert(charges.total === 100);
charges.check(street, beyond, 8, 0.05, false);
assert(charges.total === 100);
for (let i = 0; i < 80; i++)
  charges.check(street, { ...street, speed: 8 }, 5, 1 / 60, false);
assert(charges.total === 150);
for (let i = 0; i < 45; i++)
  charges.check({ ...street, z: 25 }, { ...street, z: 25 }, 5, 1 / 60, false);
assert(charges.total === 200);
const walkers = pedestrians(0.3);
assert(crossingAhead(street, walkers, 1.5));
const safety = driver();
Object.assign(safety.car, { ...street, x: -16.35 });
assert(
  safety.move(1 / 60, new Set(["up"]), [], -1, new Map(), walkers) ===
    "pedestrian",
);
assert(safety.car.speed === 0);
const airborne = pedestrians(0.6);
safety.animateHits(airborne, 0.3);
assert(airborne.some((w) => w.lift > 0.5 && w.tilt > 0 && !w.moving));
const landed = pedestrians(2.5);
safety.animateHits(landed, 1.9);
assert(landed.every((w) => !w.lift && !w.tilt));
charges.check(street, street, 6, 0.02, true);
charges.check(street, street, 6.02, 0.02, true);
assert(charges.total === 300 && charges.fines === 60);
assert(safety.car.damage > 0);
const patrol = violations();
for (let k = 0; k < 600; k++)
  patrol.check(street, { ...street, speed: 8 }, 5, 1 / 60, false);
assert(patrol.fines === 10);
patrol.check(street, street, 5, 1 / 60, false);
for (let k = 0; k < 90; k++)
  patrol.check(street, { ...street, speed: 8 }, 5, 1 / 60, false);
assert(patrol.fines === 20);
const live = fleet(10, 0);
let moving = 0;
for (let i = 0; i < 1800; i++) {
  const prev = live.map((b) => b.d);
  trafficStep(live, 1 / 60, -1, p.car, i / 60, pedestrians(i / 60));
  if (i > 1200)
    moving += live.filter(
      (bot, j) => bot.d > prev[j] && bot.d - prev[j] < 1,
    ).length;
}
console.log("Mean moving traffic at busy signals:", moving / 600);
assert(moving > 2);
console.log("Passed signal, pedestrian, speed and direction checks");
import { bargain, payment } from "./fares";
for (let i = 0; i < 8; i++) {
  const rider = scenario(1, i)[0];
  const paid = payment({ ...rider, fare: 42, impacts: 1 });
  assert(
    paid.deduction === 0.84 && paid.total === 41.16 + paid.tip + paid.bonus,
  );
  assert(payment({ ...rider, fare: 42, impacts: 2 }).deduction === 1.68);
  const { offer, counter, quote } = bargain(rider);
  assert(offer < counter && counter <= quote);
  assert(
    payment({ ...rider, fare: counter }).total -
      payment({ ...rider, fare: offer }).total ===
      counter - offer,
  );
}
console.log("Passed fare checks for all eight passengers");
import { configureCity, X, Z } from "./driving";
import { tripScale, BLOCK, KM_PER_BLOCK, START_APPROACH } from "./road";
import { crossings } from "./rules";
const scales = new Set(
  Array.from({ length: 100 }, (_, seed) => tripScale(seed)),
);
assert(scales.size === 5);
const sequence = dispatch(1976);
const lengths = Array.from({ length: 50 }, () => sequence(1, 8, true)[0].scale);
assert(new Set(lengths).size === 5);
for (const scale of scales) {
  configureCity(scale);
  assert(BLOCK === Math.round(scale * 16.8) && scale >= 5 && scale <= 9);
  for (const c of crossings) assert(!contact(c.x, c.z, -1));
  const gaps = Math.round(BLOCK / 48);
  for (let gapIndex = 1; gapIndex < 2 * gaps; gapIndex++) {
    if (gapIndex === gaps) continue;
    const d = (gapIndex * BLOCK) / (2 * gaps);
    for (const direction of [-1, 1]) {
      for (const horizontal of [true, false]) {
        const x = X(8) + (horizontal ? d : 0),
          z = Z(8) - (horizontal ? 0 : d);
        assert(
          contact(x + (horizontal ? 4 : 0), z + (horizontal ? 0 : 4), -1) ===
            "divider",
        );
        const sim = driver();
        Object.assign(sim.car, {
          x: x - (horizontal ? 0 : direction * 2),
          z: z - (horizontal ? direction * 2 : 0),
          yaw: horizontal
            ? (direction * Math.PI) / 2
            : direction > 0
              ? 0
              : Math.PI,
        });
        for (let i = 0; i < 80; i++)
          sim.move(1 / 60, new Set(["up"]), [], -1, new Map());
        assert(sim.car.damage === 0 && sim.car.distance > 4);
      }
    }
  }
  for (const n of ids) assert(!contact(X(n), Z(n), -1));
  for (const e of roads) {
    const b = barricade(e);
    const u = b.x + (b.acrossX ? 0 : 4),
      v = b.z + (b.acrossX ? 4 : 0);
    assert(contact(u, v, -1) === "divider");
    for (const lane of [-1.5, -0.5, 0.5, 1.5])
      assert(
        !contact(
          u + (b.acrossX ? lane * LANE : 0),
          v + (b.acrossX ? 0 : lane * LANE),
          -1,
        ),
      );
  }
  for (const dir of [-1, 1]) {
    const target = dir === 1 ? 22 : 8;
    const sim = driver();
    Object.assign(sim.car, {
      x: (dir === 1 ? 2.45 : 5.55) * BLOCK,
      z: BLOCK - dir * 0.8,
      yaw: dir === 1 ? 0 : Math.PI,
    });
    const route = guidance(sim.car.x, sim.car.z, target, -1, new Map());
    assert(
      route.at(-1)![0] === X(target) &&
        route.every((point) => point[1] === BLOCK),
    );
    for (
      let n = 0;
      n < 8000 && dir * (sim.car.x - 4 * BLOCK) < 1.55 * BLOCK;
      n++
    )
      sim.move(1 / 60, new Set(["up"]), [], -1, new Map());
    assert(
      sim.car.damage === 0 && dir * (sim.car.x - 4 * BLOCK) >= 1.55 * BLOCK,
    );
  }
  assert(
    contact(4 * BLOCK, BLOCK + 4, -1) === "wall" &&
      contact(4 * BLOCK, BLOCK, -1) === "divider",
  );
  const trip = dispatch(1976)(3, 8, true)[0];
  assert(
    trip.a === 9 &&
      trip.b === 11 &&
      trip.fare === Math.round(30 + (2 + trip.setback) * 63) &&
      trip.scale === 5 &&
      Math.abs(KM_PER_BLOCK - Math.round(scale * 16.8) * 0.05) < 0.001,
  );
  assert(fleet(1, 0).length === 336 && fleet(10, 0).length === 768);
  const spawn = driver().car;
  assert(spawn.x === X(8) - START_APPROACH && !contact(spawn.x, spawn.z, -1));
  for (const day of [0, 20233, 20918]) {
    const vehicles = fleet(10, day);
    assert(vehicles.every((v) => Math.hypot(v.x - spawn.x, v.z - spawn.z) > 4));
    assert(
      !vehicles.some(
        (v) =>
          v.x >= spawn.x && v.x < spawn.x + 12 && Math.abs(v.z - spawn.z) < 1,
      ),
    );
  }
  const rush = fleet(3, 0),
    boost = driver();
  for (let j = 0; j < 7; j++) boost.shiftUp();
  for (let j = 1; j <= 105; j++) {
    trafficStep(rush, 1 / 60, -1, boost.car, j / 60, []);
    boost.move(1 / 60, new Set(["up"]), rush, -1, new Map());
  }
  assert(boost.car.speed === 10 && boost.car.damage === 0);
  const bounce = driver();
  for (let j = 0; j < 7; j++) bounce.shiftUp();
  let peak = 0;
  for (let j = 0; j < 240; j++) {
    bounce.move(1 / 60, new Set(["up"]), [], -1, new Map());
    assert(bounce.car.lift >= 0);
    peak = Math.max(peak, bounce.car.lift);
  }
  assert(peak > 0.015 && bounce.car.lift < 0.005);
  const sim = driver();
  for (let i = 0; i < 5000 && sim.car.x < X(9); i++)
    sim.move(1 / 60, new Set(["up"]), [], -1, new Map());
  assert(
    sim.car.damage === 0 &&
      Math.abs(sim.car.distance - BLOCK - START_APPROACH) < 0.12,
  );
  Object.assign(sim.car, { x: X(8) + 10, z: Z(8) - 1, yaw: Math.PI / 2 });
  for (let i = 0; i < 120; i++)
    sim.move(1 / 60, new Set(["up"]), [], -1, new Map());
  assert(sim.car.damage > 0 && sim.car.z < Z(8) && sim.car.speed === 0);
}
console.log(
  "Passed extended trips, median collisions and open crossings for all five lengths",
);
import { pickup, bayError, directions } from "./curb";
for (let seed = 0; seed < 150; seed++) {
  for (const p of dispatch(seed)(3)) {
    configureCity(p.scale);
    const bay = pickup(p),
      start = {
        x: X(p.approachNode),
        z: Z(p.approachNode),
        yaw: Math.atan2(bay.dz, bay.dx),
      };
    const goal = directions(start, p, -1, new Map()).at(-1)!;
    assert(goal[0] === bay.x && goal[1] === bay.z);
    assert(bayError(p, bay) === 0 && bayError(p, { x: X(p.a), z: Z(p.a) }) > 1);
    assert(!contact(bay.x, bay.z, -1));
    for (const b of [bay, dropoff(p)]) {
      const d = Math.hypot(b.x - b.fromX, b.z - b.fromZ);
      assert(d >= 18 && d < BLOCK - 18);
    }
    const deal = bargain(p);
    assert(deal.counter > deal.offer + 14 && deal.counter <= deal.quote);
    assert(payment({ ...p, precision: 15 }).total === payment(p).total + 15);
  }
}
configureCity(5);
{
  const sim = driver();
  const run = (...keys: string[]) => {
    for (let i = 0; i < 70; i++)
      sim.move(1 / 60, new Set(keys), [], -1, new Map());
  };
  for (const cap of [25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 70]) {
    run("up");
    assert(Math.round(sim.car.speed * 6) === cap);
    sim.shiftUp();
  }
  run();
  run("up");
  assert(sim.car.speed === 25 / 6);
  sim.shiftUp();
  run("up", "brake");
  assert(sim.car.gear === 0);
}
import { coaching, CYCLE, lights, speedLimit } from "./rules";
import { landmarks, zoneRadius } from "./road";
const l = lights[0];
const openRoad = { x: 0, z: -BLOCK - 1, yaw: 0, speed: 70 / 6, roll: 0 };
function speedFine(v: typeof openRoad) {
  const check = violations();
  for (let n = 0; n < 90; n++) check.check(v, v, 0, 1 / 60, false);
  return check.fines;
}
assert(speedLimit(openRoad) === Infinity && speedFine(openRoad) === 0);
assert(
  !coaching(openRoad, false, undefined, 0).some((w) => w.includes("Speed")),
);
for (const site of landmarks) {
  for (const sign of [-1, 1]) {
    const v = {
      ...openRoad,
      x: site.x + (site.horizontal ? 0 : sign),
      z: site.z - (site.horizontal ? sign : 0),
      yaw: (site.horizontal ? 0 : Math.PI / 2) + (sign < 0 ? Math.PI : 0),
    };
    assert(
      speedLimit(v) === 40 &&
        speedFine(v) === 10 &&
        speedFine({ ...v, speed: 40 / 6 }) === 0,
    );
    assert(
      coaching(v, false, undefined, 0).some((w) => w.includes("Speeding")),
    );
    const approach = {
      ...v,
      x: v.x - Math.cos(v.yaw) * (zoneRadius + 9),
      z: v.z - Math.sin(v.yaw) * (zoneRadius + 9),
    };
    assert(speedLimit(approach) === Infinity && speedFine(approach) === 0);
    assert(
      coaching(approach, false, undefined, 0).some((w) =>
        w.includes(site.name + " ahead"),
      ),
    );
  }
}
assert(
  coaching({ ...street, z: 25, roll: 0 }, false, undefined, 0).some((w) =>
    w.includes("Wrong side"),
  ),
);
for (let t = 0; t < CYCLE; t += 0.25) {
  const a = signal(l, t),
    b = signal(lights[1], t);
  assert(a.color === "red" || b.color === "red");
  assert(a.seconds >= 1 && signal(l, t + CYCLE).color === a.color);
  if (a.seconds > 1) assert(signal(l, t + 1).seconds === a.seconds - 1);
}
import { trafficCap } from "./commute";
// A queue with a mixture of through and turning drivers should clear on
// one green. No creeping past the stop line during the preceding red.
{
  configureCity(5);
  const face = lights[0],
    green = 8 - face.offset;
  const line = fleet(1, 0).slice(0, 6);
  line.forEach((v, i) =>
    Object.assign(v, {
      x: face.x - 0.92 - i * 1.88,
      z: face.z - 0.8,
      yaw: 0,
      velocity: 0,
      rush: false,
      id: i * 3,
      kind: 0,
    }),
  );
  const observer = { x: 500, z: 100, yaw: 0 };
  for (let n = -60; n <= 540; n++) {
    trafficStep(line, 1 / 60, -1, observer, green + n / 60, []);
    if (n < 0) assert(line[0].x < face.x);
    if (n === 60) assert(line.every((v) => v.velocity > 0.3));
  }
  assert(line.every((v) => v.x > face.x));
  for (const [kind, city, highway] of [
    [0, 60, 90],
    [1, 50, 70],
    [2, 40, 55],
  ]) {
    const v = line[kind];
    Object.assign(v, { kind, x: 0, z: BLOCK - 0.8 });
    assert(trafficCap(v) * 6 === city);
    Object.assign(v, { x: 4 * BLOCK });
    assert(trafficCap(v) * 6 === highway);
    Object.assign(v, { x: landmarks[0].x, z: landmarks[0].z });
    assert(trafficCap(v) * 6 === 40);
  }
  console.log("Passed green queue release and vehicle-specific speeds");
}
// Both lanes must see the same signal, including from the reverse directions.
for (let i = 0; i < lights.length; i += 4) {
  for (let j = 0; j < 4; j++) {
    const face = lights[i + j],
      opposite = lights[i + ((j + 2) % 4)];
    for (let t = 0; t < CYCLE; t += 0.5) {
      const a = signal(face, t),
        b = signal(opposite, t);
      assert(a.color === b.color && a.seconds === b.seconds);
      assert(
        a.color === "red" ||
          signal(lights[i + ((j + 1) % 4)], t).color === "red",
      );
    }
    for (const lane of [0.5 * LANE, 1.5 * LANE]) {
      const { dx, dz } = face;
      const pos = {
        x: face.x - dx * 6 + dz * lane,
        z: face.z - dz * 6 - dx * lane,
        yaw: Math.atan2(dz, dx),
      };
      assert(approach(pos) === face);
      if (i !== 0) continue;
      const cars = fleet(1, 0).slice(0, 1),
        bot = cars[0];
      Object.assign(bot, pos, { velocity: 10, speed: 10, rush: true, stun: 0 });
      const observer = { x: face.x + 50, z: face.z + 50, yaw: 0 };
      const distance = () => (face.x - bot.x) * dx + (face.z - bot.z) * dz;
      const green = (dx ? 8 : 22) - face.offset;
      for (let frame = -150; frame < 0; frame++) {
        trafficStep(cars, 1 / 60, -1, observer, green + frame / 60, []);
        assert(distance() >= 0.83);
      }
      assert(bot.velocity === 0);
      for (let frame = 0; frame < 150; frame++)
        trafficStep(cars, 1 / 60, -1, observer, green + frame / 60, []);
      assert(distance() < 0);
    }
  }
}
console.log("Passed four-way signals, countdowns and stops in both lanes");
// A faster driver behind a slower one must pass, clear the vehicle and merge back.
// Give the full passing manoeuvre a straight of at least 110 units before the next red light.
configureCity(7);
const pair = fleet(3, 0).slice(0, 2);
pair.forEach((bot, i) =>
  Object.assign(bot, {
    x: X(8) + 24 + i * 7,
    z: Z(8) - 2.4,
    yaw: 0,
    speed: i ? 2 : 5,
    velocity: i ? 2 : 5,
    rush: false,
    id: 1 + i,
  }),
);
let passed = false;
const parked = driver().car;
for (let f = 0; f < 660; f++) {
  trafficStep(pair, 1 / 60, -1, parked, f / 60, []);
  const [a, b] = pair;
  if (a.x > b.x && a.z - b.z > 1.2) passed = true;
  assert(Math.hypot(a.x - b.x, a.z - b.z) > 1);
}
assert(
  passed && pair[0].x > pair[1].x + 5 && Math.abs(pair[0].z - pair[1].z) < 0.1,
);
console.log(
  "Passed warnings, fixed light cycle, countdown, overtake and return",
);
// Check visible, completed merges on the opening straight, excluding turns.
{
  const traffic = fleet(10, 0),
    player = driver(),
    keys = new Set(["up"]);
  const initial = traffic.map((v) => v.z),
    merged = new Set<number>(),
    speeding = new Set<number>();
  let passedPlayer = false;
  for (let n = 0; n < 600; n++) {
    trafficStep(traffic, 1 / 60, -1, player.car, n / 60, []);
    player.move(1 / 60, keys, traffic, -1, new Map());
    for (const bot of traffic) {
      if (bot.id === 4 && bot.x > player.car.x + 2) passedPlayer = true;
      if (
        Math.abs(bot.x - X(8)) < 6 ||
        bot.x > X(9) - 6 ||
        bot.x < player.car.x ||
        bot.x > player.car.x + 25 ||
        Math.abs(bot.z - Z(8)) > 3 ||
        Math.abs(initial[bot.id] - Z(8)) > 3
      )
        continue;
      if (Math.abs(bot.z - initial[bot.id]) > 1.35) merged.add(bot.id);
      if (bot.velocity > 7) speeding.add(bot.id);
    }
  }
  console.log(
    "Nearby drivers changing lanes:",
    merged.size,
    "above 42 km/h:",
    speeding.size,
  );
  assert(merged.size >= 4 && speeding.size >= 2 && passedPlayer);
}
// Even an impatient driver holds a clear lane without a reason to pass.
{
  const solo = fleet(1, 0).slice(0, 1);
  const v = solo[0];
  Object.assign(v, { x: X(8) + 12, z: Z(8) - 2.4, yaw: 0, rush: true });
  const lane = v.z;
  for (let j = 0; j < 420; j++) {
    trafficStep(solo, 1 / 60, -1, parked, j / 60, []);
    assert(Math.abs(v.z - lane) < 0.01);
  }
}
// An officer must let the vehicle inside the box leave first, then release
// the instructed lane while even a rushing third driver waits outside.
{
  const player = driver().car;
  const [lead, exiting, rushing] = fleet(1, 0).slice(0, 3);
  const x = X(8),
    z = Z(8);
  Object.assign(lead, {
    x: x - 4.65,
    z: z - 0.8,
    yaw: 0,
    velocity: 0,
    stun: 0,
    guidance: {
      x: x - 4.65,
      z: z - 0.8,
      yaw: 0,
      until: 5,
      back: 0,
      merged: false,
    },
  });
  Object.assign(exiting, {
    x: x + 0.8,
    z: z - 2,
    yaw: Math.PI / 2,
    velocity: 0,
    stun: 0,
  });
  Object.assign(rushing, {
    x: x - 2.4,
    z: z + 6,
    yaw: -Math.PI / 2,
    velocity: 8,
    rush: true,
    stun: 0,
  });
  const line = [lead, exiting, rushing];
  for (let i = 1; i <= 290; i++) {
    trafficStep(line, 1 / 60, -1, player, i / 60, []);
    assert(rushing.z >= z + 4.59);
    if (i === 90) assert(exiting.z > z);
  }
  assert(
    exiting.z > z + 5 &&
      Math.hypot(lead.x - (x - 4.65), lead.z - (z - 0.8)) > 2,
  );
  for (let i = 291; i <= 660; i++)
    trafficStep(line, 1 / 60, -1, player, i / 60, []);
  assert(rushing.z < z + 4);
}
// A jam must clear through continuous driving, not a change of spawn point.
{
  const observer = driver().car,
    jam = fleet(1, 0).slice(0, 2);
  const x = observer.x + 10,
    z = observer.z;
  Object.assign(jam[0], {
    x,
    z,
    yaw: 0,
    velocity: 0,
    rush: false,
    damage: 9,
    stun: 5.05,
  });
  Object.assign(jam[1], { x: x + 1.55, z, yaw: 0, velocity: 0, damage: 100 });
  let reversed = false,
    merged = false,
    directed = false;
  for (let frame = 1; frame <= 660; frame++) {
    const old = { ...jam[0] };
    if (trafficStep(jam, 1 / 60, -1, observer, frame / 60, [])) directed = true;
    assert(Math.hypot(old.x - jam[0].x, old.z - jam[0].z) < 0.25);
    if (jam[0].velocity < 0 && jam[0].x < x - 0.3) reversed = true;
    if (jam[0].x > x + 2 && jam[0].z < z - 1) merged = true;
  }
  assert(directed && reversed && merged && jam[0].damage === 9);
}
// A driver cannot back into a person, the player or another vehicle.
for (const obstacle of ["person", "player", "car"]) {
  const player = driver().car;
  const x = player.x + 10,
    z = player.z;
  const jam = fleet(1, 0).slice(0, obstacle === "car" ? 3 : 2);
  Object.assign(jam[0], { x, z, yaw: 0, velocity: 0, rush: false, stun: 5.05 });
  Object.assign(jam[1], { x: x + 1.55, z, yaw: 0, velocity: 0, damage: 100 });
  const rear = { x: x - 1.5, z, yaw: 0 };
  if (obstacle === "player") Object.assign(player, rear);
  if (obstacle === "car")
    Object.assign(jam[2], rear, { velocity: 0, damage: 100 });
  const walkers =
    obstacle === "person" ? [{ ...rear, lift: 0, tilt: 0, moving: true }] : [];
  let called = false;
  for (let n = 1; n <= 380; n++) {
    if (trafficStep(jam, 1 / 60, -1, player, n / 60, walkers)) called = true;
    assert(jam[0].velocity >= 0 && jam[0].x >= x - 0.001);
  }
  assert(called);
}
// A boxed-in bot ignores its first order. The officer can ease it aside
// once, but must leave a crossing pedestrian and the player's auto alone.
for (const obstacle of ["none", "walker", "player", "bot"]) {
  const observer = driver().car,
    x = observer.x + 10,
    z = observer.z;
  const jam = fleet(1, 0).slice(0, 4);
  const stuck = jam[0];
  Object.assign(stuck, { x, z, yaw: 0, velocity: 0, rush: false, damage: 9 });
  for (const [i, dx, dz] of [
    [1, 1.55, 0],
    [2, -1.55, 0],
    [3, obstacle === "bot" ? 0 : 2.2, obstacle === "bot" ? -1 : -1.6],
  ]) {
    Object.assign(jam[i], {
      x: x + dx,
      z: z + dz,
      yaw: 0,
      velocity: 0,
      damage: 100,
    });
  }
  if (obstacle === "player") Object.assign(observer, { x, z: z - 1 });
  const walkers =
    obstacle === "walker"
      ? [{ x, z: z - 1, yaw: 0, moving: true, tilt: 0, lift: 0 }]
      : [];
  let nudges = 0;
  for (let frame = 1; frame <= 540; frame++) {
    const old = stuck.z;
    trafficStep(jam, 1 / 60, -1, observer, frame / 60, walkers, () => nudges++);
    assert(Math.abs(stuck.z - old) < 0.012);
    assert(stuck.x === x && stuck.damage === 9);
    if (frame < 375 || obstacle !== "none")
      assert(Math.abs(stuck.z - z) < 1e-6);
  }
  assert(nudges === (obstacle === "none" ? 1 : 0));
  if (obstacle === "none") {
    assert(Math.abs(z - stuck.z - 0.48) < 1e-6);
    jam.pop();
    for (let f = 541; f <= 780; f++)
      trafficStep(jam, 1 / 60, -1, observer, f / 60, []);
    assert(stuck.x > x + 2 && stuck.z < z - 1);
  }
}
console.log("Passed delayed police nudge, clearance and return to driving");
// A wreck remains where it stopped. Red-light queues keep their place.

{
  const patrolCars = fleet(1, 0).slice(0, 4);
  const observer = driver().car;
  const stop = lights[0];
  for (const [i, v] of patrolCars.entries()) {
    Object.assign(v, {
      x: stop.x - 1 - i * 2.2,
      z: stop.z - 0.8,
      yaw: 0,
      velocity: 0,
      stun: 15,
    });
  }
  const wreck = patrolCars[3];
  Object.assign(wreck, { x: observer.x + 12, z: observer.z, damage: 100 });
  let interventions = 0;
  for (let j = 1; j <= 360; j++) {
    interventions += trafficStep(patrolCars, 1 / 60, -1, observer, j / 60, []);
    if (j <= 300) assert(wreck.damage === 100);
  }
  assert(
    interventions === 0 &&
      wreck.damage === 100 &&
      wreck.x === observer.x + 12 &&
      wreck.z === observer.z,
  );
  for (let j = 0; j < 3; j++) assert(patrolCars[j].x === stop.x - 1 - j * 2.2);
  // Six seconds of red must not count toward the timer on green.
  for (let j = 361; j <= 480; j++)
    trafficStep(patrolCars, 1 / 60, -1, observer, j / 60, []);
  assert(patrolCars[0].x === stop.x - 1);
}
{
  configureCity(9);
  const traffic = fleet(1, 0),
    probe = driver().car;
  let samples = 0,
    populated = 0,
    incoming = 0;
  for (let j = 1; j <= 2700; j++) {
    const t = j / 30;
    probe.x = X(8) + 6.5 * t;
    trafficStep(traffic, 1 / 30, -1, probe, t, pedestrians(t));
    if (j % 30 === 0 && t > 33) {
      samples++;
      const visible = traffic.filter(
        (v) =>
          v.x > probe.x &&
          v.x < probe.x + 45 &&
          Math.abs(v.z - Z(8)) < 3.2 &&
          v.velocity > 0.5,
      );
      if (visible.length) populated++;
      if (visible.some((v) => Math.cos(v.yaw) < -0.8)) incoming++;
    }
  }
  console.log(
    "Long drive samples",
    samples,
    "moving traffic",
    populated,
    "oncoming",
    incoming,
  );
  assert(populated >= samples * 0.9 && incoming >= samples * 0.7);
  configureCity(5);
}
import { closePass, dialogue, takes } from "./chatter";
import { newProfile, record, advanceDay, targetFor, timeText } from "./profile";
{
  const p = newProfile();
  assert(timeText(p.seconds) === "6:00 AM" && timeText(540) === "12:00 AM");
  record(p, "fares", 1200);
  record(p, "petrol", 25);
  record(p, "fines", 10);
  assert(p.cash === 1165 && p.rides === 1 && p.violations === 1);
  assert(!advanceDay(p, 719));
  const report = advanceDay(p, 1)!;
  assert(
    report.met &&
      report.net === 815 &&
      report.cash === 815 &&
      p.fares === 0 &&
      p.dayNumber === 2,
  );
  const reload = JSON.parse(JSON.stringify(p));
  assert(
    !advanceDay(reload, 1) &&
      reload.cash === 815 &&
      reload.rides === 1 &&
      reload.violations === 1,
  );
  assert(
    targetFor(2) === 1300 &&
      !advanceDay(reload, 719)!.met &&
      reload.cash === 465,
  );
}
import {
  tank,
  stations,
  garages,
  atServiceBay,
  serviceOffset,
  forecourtHalfWidth,
  drivewayDepth,
} from "./petrol";
{
  const fuel = tank();
  assert(
    fuel.litres === 2.8 && fuel.fill(false) === 0 && fuel.quote(true) === 70,
  );
  assert(fuel.fill(true, 0.5) === 25 && Number(fuel.litres) === 3.3);
  assert(
    fuel.fill(true, 2) === 45 &&
      Number(fuel.litres) === 4.2 &&
      fuel.fill(true) === 0,
  );
  fuel.consume(400);
  assert(fuel.fill(true, 1) === 50);
  fuel.consume(2500);
  assert(
    Number(fuel.litres) === 0 &&
      fuel.fill(false) === 75 &&
      Number(fuel.litres) === 1 &&
      fuel.paid === 195,
  );
}
import { transferAt, dropoff } from "./curb";
{
  const lines = dialogue(() => 0);
  assert(lines("fine", 1) === "memes/603.wav");
  assert(!lines("damage", 3) && !lines("fine", 30));
  assert(lines("damage", 31) === "memes/621.wav");
  for (const id of Object.values(takes))
    assert(new Set(Object.values(takes)).size === 7 && id > 0);
  const car = { x: 0, z: 0, yaw: 0, speed: 10 },
    bot = { x: -0.04, z: 1, yaw: 0, velocity: 4 };
  assert(closePass(car, bot, 1 / 60));
  for (const change of [
    { yaw: Math.PI },
    { x: 2 },
    { x: -1 },
    { z: 1.6 },
    { velocity: 12 },
  ]) {
    assert(!closePass(car, { ...bot, ...change }, 1 / 60));
  }
  for (const scale of [5, 6, 7, 8, 9]) {
    configureCity(scale);
    for (const site of landmarks) {
      assert(speedLimit(site) === 40);
    }
    const rider = dispatch(1976)(1)[0],
      bay = pickup(rider);
    const position = { x: bay.x, z: bay.z, yaw: Math.atan2(bay.dz, bay.dx) };
    const entry = transferAt(rider, position, false);
    assert(entry.side === -1 && entry.x === bay.u && entry.z === bay.v);
    const stop = dropoff(rider);
    const exit = transferAt(
      rider,
      { ...stop, yaw: Math.atan2(stop.dz, stop.dx) },
      true,
    );
    assert(exit.x === stop.u && exit.z === stop.v && exit.side === -1);
  }
  configureCity(5);
}
console.log(
  "Passed landmark zones, boarding sides and contextual meme reactions",
);
for (let scale = 5; scale <= 9; scale++) {
  configureCity(scale);
  // Sweep the two rounded corners of every median cut on both road axes.
  for (const { center, row } of cities) {
    for (const [, end] of dividerRuns(0)) {
      for (const sign of [-1, 1]) {
        const offset = sign * (end + 0.8 * AUTO_RADIUS),
          side = MEDIAN_HALF + 0.8 * AUTO_RADIUS;
        const x = center * BLOCK,
          z = row * BLOCK;
        assert(!contact(x + offset, z + side, -1));
        assert(!contact(x + BLOCK / 2 + side, z + BLOCK / 2 + offset, -1));
        assert(contact(x + offset, z, -1) === "divider");
        assert(
          contact(x + BLOCK / 2, z + BLOCK / 2 + offset, -1) === "divider",
        );
      }
    }
  }
  for (const sign of [-1, 1]) {
    const edge = HALF_ROAD + RAIL_INSET - AUTO_RADIUS;
    assert(!contact(4 * BLOCK, BLOCK + sign * (edge - 0.01), -1));
    assert(contact(4 * BLOCK, BLOCK + sign * (edge + 0.01), -1) === "wall");
  }
  for (const kind of [1, 2]) {
    const sim = driver();
    const other = {
      ...bots[0],
      kind,
      x: sim.car.x + 2,
      z: sim.car.z - (kind === 1 ? 0.49 : 0.63),
      yaw: 0,
    };
    for (let i = 0; i < 90; i++)
      sim.move(1 / 60, new Set(["up"]), [other], -1, new Map());
    assert(sim.car.damage === 0 && sim.car.x > other.x + 1);
  }
  assert(garages().length === 10);
  for (const site of [...garages(), ...stations()]) {
    const { x, z } = site;
    const bay = { x, z: z - serviceOffset };
    assert(!atServiceBay({ x, z: z - 2 }, site) && atServiceBay(bay, site));
    const rear = z - HALF_ROAD - drivewayDepth + AUTO_RADIUS;
    assert(!contact(x, rear + 0.01, -1));
    assert(contact(x, rear - 0.01, -1) === "wall");
    for (const side of [-1, 1]) {
      const mouth = x + side * (forecourtHalfWidth() - AUTO_RADIUS * 0.8);
      assert(!contact(mouth, z - HALF_ROAD + AUTO_RADIUS * 0.8, -1));
      assert(contact(mouth, z - HALF_ROAD + AUTO_RADIUS * 0.4, -1) === "wall");
    }
    // Sweep both approaches, the bay, and the protected curb outside.
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        assert(
          !contact(x + sign * 6 * (1 - t), z - 2 - (serviceOffset - 2) * t, -1),
        );
      }
      assert(
        contact(x + sign * (forecourtHalfWidth() + 0.5), bay.z, -1) === "wall",
      );
    }
    assert(!contact(x, bay.z - 1.3, -1));
    assert(contact(x, bay.z - 2.3, -1) === "wall");
    for (const sign of [-1, 1]) {
      for (let i = 0; i <= 60; i++) {
        const t = i / 60;
        // Pull in at one end, pass the pump, merge at the opposite end.
        assert(
          !contact(
            x + sign * (t * 14 - 7),
            z - 2 - (serviceOffset - 2) * Math.min(1, t * 3, (1 - t) * 3),
            -1,
          ),
        );
      }
    }
  }
  assert(stations().length === 20);
  for (const mid of [-4, 4]) {
    for (const dir of [-1, 1]) {
      for (let i = -160; i <= 160; i++)
        assert(!contact((mid + i / 100) * BLOCK, BLOCK - dir * 0.8, -1));
      assert(contact(mid * BLOCK, BLOCK, -1) === "divider");
      assert(contact(mid * BLOCK, BLOCK + 4, -1) === "wall");
    }
  }
  for (const mid of [-3.5, 3.5]) {
    for (const dir of [-1, 1]) {
      for (let i = -160; i <= 160; i++)
        assert(!contact(-BLOCK / 2 + dir * 0.8, (mid + i / 100) * BLOCK, -1));
      assert(contact(-BLOCK / 2, mid * BLOCK, -1) === "divider");
      assert(contact(-BLOCK / 2 + 4, mid * BLOCK, -1) === "wall");
      const sim = driver();
      Object.assign(sim.car, {
        x: -BLOCK / 2 + dir * 0.8,
        z: (mid - dir * 1.55) * BLOCK,
        yaw: (dir * Math.PI) / 2,
      });
      const keys = new Set(["up"]);
      for (
        let i = 0;
        i < 8000 && dir * (sim.car.z - mid * BLOCK) < 1.55 * BLOCK;
        i++
      )
        sim.move(1 / 60, keys, [], -1, new Map());
      assert(
        sim.car.damage === 0 && dir * (sim.car.z - mid * BLOCK) >= 1.55 * BLOCK,
      );
    }
  }
  for (const a of [8, 20, 32, 44, 56])
    for (const b of [10, 22, 34, 46, 58]) {
      if (Math.floor(a / 12) === Math.floor(b / 12)) continue;
      const p = { ...dispatch(123)(1)[0], a, b, state: 1 };
      const path = directions(
        { x: X(a), z: Z(a), yaw: X(a) < X(b) ? 0 : Math.PI },
        p,
        -1,
        new Map(),
      );
      assert(path.length > 1);
      let prev = [X(a), Z(a)];
      for (const pt of path.slice(0, -1)) {
        assert(pt[0] === prev[0] || pt[1] === prev[1]);
        if (Math.abs(pt[1] - prev[1]) > 4 * BLOCK) assert(pt[0] === -BLOCK / 2);
        if (Math.abs(pt[0] - prev[0]) > 5 * BLOCK) assert(pt[1] === BLOCK);
        prev = pt;
      }
      assert(path.at(-1)![0] === dropoff(p).x);
    }
  for (const s of stations()) assert(!contact(s.x, s.z - 2, -1));
  for (const east of [true, false]) {
    const p = {
      ...dispatch(123)(1)[0],
      state: 1,
      a: east ? 8 : 22,
      b: east ? 22 : 8,
    };
    const start = { x: X(p.a), z: Z(p.a), yaw: east ? 0 : Math.PI };
    const path = directions(start, p, -1, new Map());
    const stop = dropoff(p);
    assert(path.at(-1)![0] === stop.x && path.at(-1)![1] === stop.z);
    assert(
      path.some(
        ([x, z]) => z === BLOCK && (east ? x >= 5.5 * BLOCK : x <= 2.5 * BLOCK),
      ),
    );
    assert(
      bayError(p, stop) === 0 && bayError(p, { x: X(p.b), z: Z(p.b) }) > 1,
    );
  }
}
import { checkTrafficBraking } from "./commute.test";
checkTrafficBraking();
configureCity(5);
const rushHour = fleet(3, 0),
  stationary = driver().car;
let passSignals = 0,
  fastTraffic = 0,
  turns = 0;
for (let frame = 0; frame < 3600; frame++) {
  const t = frame / 60;
  trafficStep(rushHour, 1 / 60, -1, stationary, t, pedestrians(t));
  for (const vehicle of rushHour) {
    assert(!contact(vehicle.x, vehicle.z, -1));
    if (vehicle.indicator && Math.abs(Math.sin(2 * vehicle.yaw)) > 0.12)
      passSignals++;
    if (vehicle.velocity > 5.5) fastTraffic++;
    if (Math.abs(Math.sin(2 * vehicle.yaw)) > 0.7) turns++;
  }
}
assert(passSignals > 0 && fastTraffic > 0 && turns > 0);
console.log(
  "Passed curb pickup, fare separation, precision tip and live traffic checks",
);
