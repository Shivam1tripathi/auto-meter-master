export const laps = 2,
  halfWidth = 8,
  lanes = [-6, -2, 2, 6],
  gridSize = 12,
  maxKph = 100,
  maxSpeed = maxKph / 3.6;
// Straights meet quarter circles tangentially. Distances are measured along the centreline.
const radius = 16,
  arc = (radius * Math.PI) / 2;
export const powers = {
  mystery: { label: "Mystery", color: "#ffce26" },
  shield: { label: "Shield", color: "#35e0ff" },
  grip: { label: "Grip", color: "#50f0a4" },
};
const types = ["mystery", "shield", "grip"] as const;
export type DrumHit = { time: number; direction: number; speed: number };
const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
function racer(side: number) {
  return {
    s: 0,
    done: 0,
    side,
    speed: 0,
    ghost: 0,
    inverted: 0,
    cornerPro: 0,
    pickupsTaken: 0,
    grip: 0,
    shield: 0,
    speedDelta: 0,
    speedTimer: 0,
    frozen: 0,
    thawSpeed: 0,
    heading: 0,
    steer: 0,
    braking: false,
    impact: 0,
    drum: 0,
    altitude: 0,
    vertical: 0,
    flying: false,
    flightStart: 0,
    jumpDistance: 0,
    landing: 0,
  };
}
export type Racer = ReturnType<typeof racer>;
export type Input = { turn: number; limit: number; brake: boolean };
export const raceCapKph = (r: Racer) => maxKph + r.speedDelta;
function slow(r: Racer, factor: number) {
  if (!r.shield) r.speed *= factor;
}

const specs = [
  {
    id: "pink-city",
    name: "Pink City GP",
    obstacle: "Drums",
    spacing: 135,
    sides: [0, -4, 4, 0, 4, -4],
    points: [],
  },
  {
    id: "ghats",
    name: "Ghat Run",
    obstacle: "Tyres",
    spacing: 150,
    sides: [-2, 4, 2, -4],
    points: [
      [480, 65],
      [480, -530],
      [100, -530],
      [100, -225],
      [-130, -225],
      [-130, -530],
      [-430, -530],
      [-430, 65],
    ],
  },
  {
    id: "harbour",
    name: "Harbour Sprint",
    obstacle: "Crates",
    spacing: 160,
    sides: [4, 0, -2, 2, -4],
    points: [
      [400, 65],
      [400, -120],
      [600, -120],
      [600, -450],
      [185, -450],
      [185, -600],
      [-355, -600],
      [-355, -300],
      [-500, -300],
      [-500, 65],
    ],
  },
];
function makeCircuit(spec: (typeof specs)[number], layoutRandom: () => number) {
  const segments: {
    start: number;
    x: number;
    z: number;
    yaw: number;
    k: number;
  }[] = [];
  const corners: { start: number; sign: number }[] = [];
  let x = 0,
    z = 65,
    yaw = 0,
    distance = 0;
  // Stretch only the straights so the eight bends retain their braking zones.
  const stretch = (5 * (466 + 8 * arc) - 8 * arc) / 466;
  function straight(metres: number) {
    segments.push({ start: distance, x, z, yaw, k: 0 });
    x += metres * Math.cos(yaw);
    z += metres * Math.sin(yaw);
    distance += metres;
  }
  function turn(sign: number) {
    corners.push({ start: distance, sign });
    segments.push({ start: distance, x, z, yaw, k: sign / radius });
    const exit = yaw + (sign * Math.PI) / 2;
    x += (Math.sin(exit) - Math.sin(yaw)) * radius * sign;
    z += (Math.cos(yaw) - Math.cos(exit)) * radius * sign;
    yaw = exit;
    distance += arc;
  }

  if (spec.id === "pink-city") {
    straight(98 * stretch);
    turn(-1);
    straight(41 * stretch);
    turn(-1);
    straight(44 * stretch);
    turn(1);
    straight(37 * stretch);
    turn(-1);
    straight(111 * stretch);
    turn(-1);
    straight(39 * stretch);
    turn(-1);
    straight(15 * stretch);
    turn(1);
    straight(39 * stretch);
    turn(-1);
    straight(42 * stretch);
  } else {
    // Trim each rectangular vertex by one turn radius on both sides.
    const path = [[0, 65], ...spec.points, [0, 65]];
    for (let i = 1; i < path.length; i++) {
      const [u, v] = path[i],
        dx = u - path[i - 1][0],
        dz = v - path[i - 1][1];
      const last = i === path.length - 1;
      straight(Math.hypot(dx, dz) - (i === 1 || last ? radius : 2 * radius));
      if (!last)
        turn(Math.sign(dx * (path[i + 1][1] - v) - dz * (path[i + 1][0] - u)));
    }
  }
  const length = distance,
    finish = length * laps;

  const hazards = segments.flatMap((segment, i) => {
    if (segment.k) return [];
    const span = (segments[i + 1]?.start ?? length) - segment.start;
    const rows = Math.floor(span / spec.spacing);
    return Array.from({ length: rows }, (_, j) => ({
      s: segment.start + (span * (j + 1)) / (rows + 1),
      side: spec.sides[(i + j) % spec.sides.length],
    }));
  });

  const pickups = Array.from({ length: 4 }, (_, i) => {
    const row = hazards[Math.floor((i * hazards.length) / 4)];
    return {
      s: row.s - 55,
      sides: lanes,
      kind: types[i % types.length],
    };
  });
  // The first straight carries an elevated highway with smooth approach grades.
  const bridge = {
    start: 55,
    end: Math.min(495, corners[0].start - 20),
    height: 9,
    approach: 84,
  };
  function deck(s: number) {
    const pos = s % length;
    const t = clamp(
      Math.min(pos - bridge.start, bridge.end - pos) / bridge.approach,
      0,
      1,
    );
    return bridge.height * t * t * (3 - 2 * t);
  }
  const slope = (s: number) => (deck(s + 0.2) - deck(s - 0.2)) / 0.4;
  // Each ramp occupies one lane. Leave a clear landing zone even at 120 km/h.
  const ramps = [{ s: 154, side: -2 }];
  for (const fraction of [0.36, 0.68]) {
    for (let s = Math.round(length * fraction); s < length - 100; s += 5) {
      if (corners.some((c) => s < c.start + arc + 16 && s + 94 > c.start))
        continue;
      if ([...hazards, ...pickups].some((p) => p.s > s - 8 && p.s < s + 76))
        continue;
      ramps.push({ s, side: ramps.length === 1 ? 2 : -6 });
      break;
    }
  }
  // Reserve two straight sections, away from jumps and pickups.
  const narrows = segments
    .flatMap((seg, i) => {
      if (!i || seg.k) return [];
      const end = (segments[i + 1]?.start ?? length) - 45;
      for (let start = seg.start + 45; start + 155 <= end; start += 15) {
        if (
          ramps.some((r) => r.s + 94 > start && r.s < start + 155) ||
          pickups.some((p) => p.s > start - 5 && p.s < start + 160)
        )
          continue;
        return [start];
      }
      return [];
    })
    .slice(0, 2);
  // Fill the largest gaps without moving the original pickups or stunt sections.
  for (let extra = 0; extra < 3; extra++) {
    let best = 0,
      clearance = 200;
    for (let s = 100; s < length - 100; s += 5) {
      if (
        corners.some((c) => s > c.start - 75 && s < c.start + arc + 40) ||
        ramps.some((r) => s > r.s - 55 && s < r.s + 94) ||
        narrows.some((n) => s > n - 30 && s < n + 175) ||
        pickups.some((p) => Math.abs(p.s - s) <= 200) ||
        hazards.some((h) => Math.abs(h.s - s) < 40)
      )
        continue;
      const gap = Math.min(
        ...pickups
          .filter((p) => p.kind === "mystery")
          .map((p) => {
            const d = Math.abs(p.s - s);
            return Math.min(d, length - d);
          }),
      );
      if (gap > clearance) {
        best = s;
        clearance = gap;
      }
    }
    if (best) pickups.push({ s: best, sides: lanes, kind: "mystery" });
  }
  pickups.sort((a, b) => a.s - b.s);
  // Pick a third clear straight and shuffle the merge order once per race.
  const candidates: number[] = [];
  for (let start = 500; start < length - 175; start += 5) {
    if (
      corners.some((c) => start < c.start + 55 && start + 155 > c.start - 45) ||
      ramps.some((r) => start < r.s + 94 && start + 155 > r.s - 25) ||
      pickups.some((p) => start < p.s + 10 && start + 155 > p.s - 10) ||
      narrows.some((n) => start < n + 170 && start + 155 > n - 15)
    )
      continue;
    candidates.push(start);
  }
  narrows.push(candidates[Math.floor(layoutRandom() * candidates.length)]);
  narrows.sort((a, b) => a - b);
  const counts = [1, 2, 3];
  const merges = narrows.map((start) => ({
    start,
    count: counts.splice(Math.floor(layoutRandom() * counts.length), 1)[0],
  }));
  const laneSets = [[], [0], [-2, 2], [-4, 0, 4], lanes];
  function mergeAt(s: number) {
    const pos = s % length;
    return merges.find((m) => pos >= m.start && pos <= m.start + 155);
  }
  function laneScale(s: number) {
    const m = mergeAt(s);
    if (!m) return 1;
    const d = (s % length) - m.start;
    return 1 - ((4 - m.count) * Math.min(1, d / 50, (155 - d) / 50)) / 4;
  }
  const roadEdge = (s: number) => halfWidth * laneScale(s) - 0.91;
  // A single lane needs an unobstructed exit. Keep obstacles off all tapers.
  for (let i = hazards.length - 1; i >= 0; i--)
    if (mergeAt(hazards[i].s)) hazards.splice(i, 1);
  const rampLength = 12,
    rise = 2.4;
  function rampHeight(s: number, side: number) {
    const pos = s % length;
    const ramp = ramps.find(
      (p) =>
        pos >= p.s && pos <= p.s + rampLength && Math.abs(p.side - side) < 1.87,
    );
    return ramp ? (rise * (pos - ramp.s)) / rampLength : 0;
  }
  function track(s: number, offset = 0) {
    const pos = ((s % length) + length) % length;
    let i = segments.length - 1;
    while (i > 0 && segments[i].start > pos) i--;
    const a = segments[i],
      t = pos - a.start,
      yaw = a.yaw + a.k * t;
    const dx = a.k
      ? (Math.sin(yaw) - Math.sin(a.yaw)) / a.k
      : t * Math.cos(yaw);
    const dz = a.k
      ? (Math.cos(a.yaw) - Math.cos(yaw)) / a.k
      : t * Math.sin(yaw);
    return {
      x: a.x + dx - Math.sin(yaw) * offset,
      z: a.z + dz + Math.cos(yaw) * offset,
      yaw,
    };
  }
  // A ridge offset from one straight may overhang another. Test the full
  // horizontal radius plus a margin larger than half the road sampling interval.
  function ridgePositions() {
    const road = Array.from({ length: 1800 }, (_, i) =>
      track((i * length) / 1800),
    );
    return Array.from({ length: 190 }, (_, i) => ({
      ...track((i * length) / 190, 95 + Math.sin(i * 3) * 24),
      i,
    })).filter(({ x, z }) =>
      road.every(
        (p) => (p.x - x) ** 2 + (p.z - z) ** 2 > (halfWidth + 32 + 4) ** 2,
      ),
    );
  }
  function curve(s: number, span = 3) {
    return angle(track(s + span).yaw - track(s - span).yaw) / (2 * span);
  }
  // Track coordinates measure distance along the road and lateral displacement.
  // Subtract the road's rotation so a neutral steering input drives straight.
  function drive(r: Racer, dt: number, input: Input) {
    const brake = input.brake;
    const turn = r.inverted ? -input.turn : input.turn;
    r.ghost = Math.max(0, r.ghost - dt);
    r.inverted = Math.max(0, r.inverted - dt);
    r.cornerPro = Math.max(0, r.cornerPro - dt);
    r.grip = Math.max(0, r.grip - dt);
    r.shield = Math.max(0, r.shield - dt);
    if (r.frozen > 0) {
      if (r.frozen > dt + 1e-9) {
        r.frozen -= dt;
        return;
      }
      r.frozen = 0;
      r.speed = r.thawSpeed;
    }
    if (r.speedTimer > dt + 1e-9) r.speedTimer -= dt;
    else r.speedTimer = r.speedDelta = 0;
    const cap = raceCapKph(r) / 3.6;
    const boosted = r.speedDelta > 0 && input.limit > 0;
    const limit = boosted && input.limit >= maxSpeed ? cap : input.limit;
    r.drum = Math.max(0, r.drum - dt);
    r.impact = Math.max(0, r.impact - dt);
    r.braking = brake;
    if (!r.flying)
      r.speed = clamp(
        r.speed +
          dt *
            (brake
              ? r.cornerPro
                ? -18
                : -10.8
              : r.speed < limit
                ? boosted
                  ? 13
                  : 6.4
                : -2.6),
        0,
        cap,
      );
    r.steer += (turn - r.steer) * (1 - Math.exp(-dt * 10));
    const curvature = curve(r.s, 1);
    const ds = (r.speed * Math.cos(r.heading) * dt) / (1 - curvature * r.side);
    // Tyres share grip between braking and steering. Fast entries run wide.
    const grip = r.flying
      ? 0
      : (brake ? 11 : 15) * (r.cornerPro ? 1.6 : r.grip ? 1.35 : 1);
    const yawRate = Math.min(
      1.42,
      r.speed * 0.24,
      grip / Math.max(0.1, r.speed),
    );
    r.heading = clamp(
      r.heading + r.steer * yawRate * dt - curvature * ds,
      -1.35,
      1.35,
    );
    r.side += r.speed * Math.sin(r.heading) * dt;
    r.s += ds;
    r.landing = Math.max(0, r.landing - dt);
    const surface = rampHeight(r.s, r.side);
    if (!r.flying && r.altitude > surface + 0.01) {
      r.flying = true;
      r.flightStart = r.s;
      r.vertical =
        r.altitude > rise - 0.15
          ? (r.speed * Math.cos(r.heading) * rise) / rampLength
          : 0;
    }
    if (r.flying) {
      r.altitude += r.vertical * dt - 4.905 * dt * dt;
      r.vertical -= 9.81 * dt;
      if (r.altitude <= surface) {
        r.altitude = surface;
        r.vertical = 0;
        r.flying = false;
        r.jumpDistance = r.s - r.flightStart;
        if (r.jumpDistance > 3) r.landing = 1.35;
      }
    } else r.altitude = surface;
    const edge = roadEdge(r.s);
    if (Math.abs(r.side) > edge) {
      const direction = Math.sign(r.side);
      r.side = direction * edge;
      if (direction * r.heading > 0 || edge < roadEdge(r.s - 0.1)) {
        if (!r.impact)
          slow(r, Math.max(0.32, 0.83 - 0.94 * Math.sin(Math.abs(r.heading))));
        r.heading = -direction * 0.16;
        r.impact = 0.45;
      }
    }
  }
  // Look through the next bend, brake before turn-in, and commit to a passing lane.
  // Cars a lap apart can still occupy the same piece of road.
  const roadGap = (a: Racer, b: Racer) =>
    a.s - b.s - Math.round((a.s - b.s) / length) * length;
  function pilot(r: Racer, other: Racer, line: number, pace = 1) {
    let limit = raceCapKph(r) / 3.6;
    for (let d = 0; d <= 48; d += 3) {
      const k = Math.abs(curve(r.s + d));
      if (k > 0.002)
        limit = Math.min(limit, Math.sqrt((10.4 * pace ** 2) / k + 15 * d));
    }
    const gap = roadGap(other, r);
    if (gap > 2.7 && gap < 10 && Math.abs(other.side - r.side) < 1.9)
      limit = Math.min(limit, other.speed + Math.max(0, gap - 4));
    const target = clamp((line - r.side) * 0.12, -0.27, 0.27);
    const rate =
      (curve(r.s + r.speed * 0.13) * r.speed) / (1 - curve(r.s) * r.side);
    return {
      limit,
      brake: r.speed > limit + 0.25,
      turn: clamp(
        (rate + 4 * (target - r.heading)) /
          Math.min(1.42, 15 / Math.max(0.1, r.speed)),
        -1,
        1,
      ),
    };
  }
  function race(random: () => number = Math.random) {
    const racers = Array.from({ length: gridSize }, (_, id) => {
      const slot = id === 0 ? 9 : id <= 9 ? id - 1 : id;
      return { ...racer(lanes[slot % 4]), s: -Math.floor(slot / 4) * 5 - 2 };
    });
    const [you, ...bots] = racers;
    const drivers = bots.map((bot, i) => ({
      home: bot.side,
      lane: bot.side,
      pace: 0.88 + 0.13 * random(),
      reaction: random() * 0.28,
      next: 0,
      input: { turn: 0, limit: 0, brake: false },
      plans: Array.from({ length: laps }, () => ({
        turns: corners.map(() => (random() < 0.12 ? 6 + random() * 8 : 48)),
        drums: hazards.map(() => (random() < 0.16 ? 5 + random() * 10 : 39)),
      })),
    }));
    let time = -3,
      winner = "",
      contact = 0;
    const items = pickups.map((item) => ({
      ...item,
      collected: -1,
      taken: new Int8Array(gridSize).fill(-1),
    }));
    let pickupMessage = "",
      pickupUntil = 0,
      collected = 0;
    function freeze(r: Racer) {
      r.thawSpeed = r.speed;
      r.speed = 0;
      r.frozen = 2;
    }
    function changeSpeed(r: Racer, delta: number) {
      r.speedDelta = delta;
      r.speedTimer = 5;
      r.speed = clamp(r.speed + delta / 3.6, 0, raceCapKph(r) / 3.6);
    }
    function mystery(rider: Racer) {
      const roll = Math.floor(random() * 8);
      const eligible = racers.filter(
        (b) => b !== rider && !b.done && b.s < finish && !b.frozen,
      );
      if (roll === 4) {
        rider.ghost = 6;
        return "Ghost · Pass through rivals & obstacles";
      }
      if (roll === 5) {
        rider.inverted = 3;
        return "Steering reversed · A ↔ D";
      }
      if (roll === 6 && eligible.length) {
        const leader = eligible.reduce((a, b) => (a.s > b.s ? a : b));
        changeSpeed(leader, -15);
        changeSpeed(rider, 15);
        return "Speed steal · +15 km/h from top rival";
      }
      if (roll === 7) {
        rider.cornerPro = 7;
        return "Corner Pro · Stronger brakes & grip";
      }
      if (roll < 2 || !eligible.length) {
        const delta = (roll === 1 ? -1 : 1) * (5 + Math.floor(random() * 16));
        changeSpeed(rider, delta);
        return (delta > 0 ? "+" : "") + delta + " km/h · 5s";
      }
      if (roll === 2) {
        freeze(rider);
        return "You froze! · 2s";
      }
      const count = 1 + Math.floor(random() * eligible.length);
      for (let n = 0; n < count; n++) {
        const index = Math.floor(random() * eligible.length);
        freeze(eligible.splice(index, 1)[0]);
      }
      return (
        count + (count === 1 ? " rival frozen" : " rivals frozen") + " · 2s"
      );
    }
    function collect(rider: Racer, id: number) {
      const lap = Math.floor(rider.s / length);
      if (lap < 0) return;
      for (const item of items) {
        if (
          item.taken[id] >= lap ||
          Math.abs((rider.s % length) - item.s) > 1.5 ||
          !item.sides.some((side) => Math.abs(rider.side - side) <= 2)
        )
          continue;
        item.taken[id] = lap;
        rider.pickupsTaken++;
        let message: string;
        if (item.kind === "mystery") message = mystery(rider);
        else {
          rider[item.kind] = item.kind === "grip" ? 8 : 12;
          message = powers[item.kind].label + " active";
        }
        if (rider === you) {
          item.collected = lap;
          collected++;
          pickupUntil = time + 1.6;
          pickupMessage = message;
        }
      }
    }
    const hits = hazards.map<DrumHit | undefined>(() => undefined);
    const cooldown = new Float64Array(gridSize * gridSize);
    const previous = new Float64Array(gridSize);
    function steer(bot: Racer, index: number) {
      const d = drivers[index];
      if (time < d.reaction || time < d.next) return d.input;
      d.next = time + 0.075;
      const pos = bot.s % length;
      const plan = d.plans[Math.max(0, Math.floor(bot.s / length))];
      const row = hazards.find(
        ({ s }, i) => !hits[i] && s - pos >= -2 && s - pos < plan.drums[i],
      );
      // Look for a clear passing lane, including faster cars approaching from behind.
      let best = Infinity;
      let target = d.lane;
      const merge = mergeAt(bot.s + 32);
      const options = merge ? laneSets[merge.count] : lanes;
      for (const lane of options) {
        let cost = Math.abs(lane - d.lane) + 0.25 * Math.abs(lane - d.home);
        if (row && Math.abs(row.side - lane) < 2.6) cost += 55;
        for (const other of racers) {
          if (
            other === bot ||
            other.done ||
            other.ghost ||
            Math.abs(other.side - lane) > 2.1
          )
            continue;
          const gap = roadGap(other, bot);
          if (gap > 0 && gap < 22)
            cost += (22 - gap) * (other.speed < bot.speed - 0.5 ? 1.7 : 0.32);
          if (lane !== d.lane && gap >= -7 && gap < 5) cost += 80;
        }
        if (cost < best) {
          best = cost;
          target = lane;
        }
      }
      // Finish lining up before the lip. Steering has no grip in mid-air.
      const ramp = ramps.find(
        (p) =>
          pos >= p.s - 12 &&
          pos <= p.s + rampLength &&
          Math.abs(bot.side - p.side) < 1.6,
      );
      if (ramp && !row) target = ramp.side;
      d.lane = target;
      let front = bot;
      for (const other of racers) {
        if (
          !other.done &&
          !other.ghost &&
          roadGap(other, bot) > 0 &&
          Math.abs(other.side - bot.side) < 2 &&
          (front === bot || roadGap(other, bot) < roadGap(front, bot))
        )
          front = other;
      }
      const gap = front === bot ? Infinity : roadGap(front, bot);
      const next = corners.findIndex((c) => c.start > pos);
      const bend = curve(bot.s + 8);
      const line = bend ? target * 0.72 : target;
      const input = pilot(bot, front, line, d.pace);
      if (
        next >= 0 &&
        (next === 0 || pos >= corners[next - 1].start + arc) &&
        gap > 10 &&
        corners[next].start - pos > plan.turns[next] &&
        corners[next].start - pos < 48
      ) {
        input.brake = false;
        input.limit = maxSpeed;
      }
      // A stopped auto needs forward motion to steer into its passing lane.
      if (
        gap < 5 &&
        front.speed < 0.5 &&
        Math.abs(front.side - line) > 2 &&
        gap > 2.6 &&
        bot.speed < 1.5
      ) {
        input.limit = 1.5;
        input.brake = false;
      } else if (gap < 5 && bot.speed > front.speed) input.brake = true;
      d.input = input;
      return input;
    }
    function checkDrums(r: Racer) {
      if (r.altitude > 1.5) return;
      const pos = r.s % length;
      for (let i = 0; i < hazards.length; i++) {
        const { s, side } = hazards[i];
        if (s > pos + 1.8) break;
        if (
          hits[i] ||
          Math.abs(pos - s) > 1.8 ||
          Math.abs(r.side - side) > 1.93
        )
          continue;
        hits[i] = { time, direction: r.side > side ? -1 : 1, speed: r.speed };
        slow(
          r,
          spec.id === "ghats" ? 0.42 : spec.id === "harbour" ? 0.65 : 0.55,
        );
        r.drum = 0.75;
      }
    }
    function collide(i: number, j: number) {
      const a = racers[i],
        b = racers[j];
      if (a.frozen || b.frozen || a.ghost || b.ghost) return;
      const dx = roadGap(a, b),
        dz = a.side - b.side;
      if (Math.abs(a.altitude - b.altitude) > 2) return;
      if (Math.abs(dx) >= 2.45 || Math.abs(dz) >= 1.65) return;
      const pair = i * gridSize + j;
      if (time >= cooldown[pair]) {
        const closing = Math.hypot(
          a.speed * Math.cos(a.heading) - b.speed * Math.cos(b.heading),
          a.speed * Math.sin(a.heading) - b.speed * Math.sin(b.heading),
        );
        const factor = clamp(0.9 - 0.02 * closing, 0.5, 0.9);
        slow(a, factor);
        slow(b, factor);
      }
      cooldown[pair] = time + 0.3;
      if (!i) contact = 0.3;
      if (Math.abs(dx) > 1.7 || Math.min(roadEdge(a.s), roadEdge(b.s)) < 1.65) {
        const [front, back] = dx > 0 ? [a, b] : [b, a];
        back.s -= 2.45 - Math.abs(dx);
        if (!back.shield) back.speed = Math.min(back.speed, front.speed);
      } else {
        const edge = Math.min(roadEdge(a.s), roadEdge(b.s));
        const center = clamp((a.side + b.side) / 2, -edge + 0.84, edge - 0.84),
          sign = dz < 0 ? -1 : 1;
        a.side = center + sign * 0.84;
        b.side = center - sign * 0.84;
        a.heading = sign * 0.1;
        b.heading = -sign * 0.1;
      }
    }
    function step(dt: number, input: Input) {
      if (winner) return;
      time += dt;
      if (time < 0) return;
      contact = Math.max(0, contact - dt);
      for (let i = 0; i < bots.length; i++)
        if (!bots[i].done) steer(bots[i], i);
      for (let i = 0; i < gridSize; i++) {
        const r = racers[i];
        if (r.done) continue;
        previous[i] = r.s;
        drive(r, dt, i === 0 ? input : drivers[i - 1].input);
        if (!r.frozen && !r.ghost) checkDrums(r);
      }
      for (let i = 0; i < gridSize; i++) {
        const r = racers[i];
        if (!r.done && !r.frozen && r.s < finish) collect(r, i);
      }
      for (let i = 0; i < gridSize; i++)
        if (!racers[i].done)
          for (let j = i + 1; j < gridSize; j++)
            if (!racers[j].done) collide(i, j);
      racers.forEach((r, i) => {
        if (!r.done && r.s >= finish)
          r.done = time - (dt * (r.s - finish)) / (r.s - previous[i]);
      });
      if (you.done)
        winner = bots.some((b) => b.done && b.done < you.done)
          ? "rival"
          : "player";
    }
    return {
      racers,
      items,
      get collected() {
        return collected;
      },
      get pickupMessage() {
        return time < pickupUntil ? pickupMessage : "";
      },
      you,
      bots,
      step,
      get position() {
        return (
          1 +
          bots.filter((b) =>
            you.done ? b.done && b.done < you.done : b.done || b.s > you.s,
          ).length
        );
      },
      get nearest() {
        return bots.reduce((best, b) =>
          !b.done &&
          (best.done || Math.abs(b.s - you.s) < Math.abs(best.s - you.s))
            ? b
            : best,
        );
      },
      hits,
      get time() {
        return time;
      },
      get winner() {
        return winner;
      },
      get contact() {
        return contact;
      },
    };
  }

  const samples = Array.from({ length: 1800 }, (_, i) =>
    track((i * length) / 1800),
  );
  const xs = samples.map((p) => p.x),
    zs = samples.map((p) => p.z);
  const bounds = {
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...zs),
    bottom: Math.max(...zs),
  };
  function clearOfRoad(x: number, z: number, r: number) {
    return samples.every(
      (p) => (x - p.x) ** 2 + (z - p.z) ** 2 > (r + halfWidth + 4) ** 2,
    );
  }
  const walls =
    spec.id === "pink-city"
      ? [
          [-93, 96, 17],
          [-340, -553, 25],
          [390, -278, 21],
          [-450, -195, 9],
        ]
          .flatMap(([x, z, n]) =>
            Array.from({ length: n }, (_, i) => ({ x: x + 12 * i, z, i })),
          )
          .filter((p) => clearOfRoad(p.x, p.z, 8))
      : [];
  return {
    ...spec,
    narrows,
    merges,
    mergeAt,
    laneScale,
    deck,
    slope,
    bridge,
    ramps,
    rampLength,
    rise,
    rampHeight,
    track,
    length,
    finish,
    corners,
    hazards,
    ridgePositions,
    curve,
    pickups,
    race,
    bounds,
    clearOfRoad,
    walls,
  };
}
export const circuits = specs.map((spec) => makeCircuit(spec, () => 0.5));
export type Circuit = (typeof circuits)[number];
export function drawCircuit(previous: string | null, random = Math.random) {
  const pool = specs.filter((c) => c.id !== previous);
  return makeCircuit(pool[Math.floor(random() * pool.length)], random);
}
