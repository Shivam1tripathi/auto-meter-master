import { configureCity, fleet, trafficStep } from "./driving";
import { landmarks, zoneAt, zoneLimit, zoneRadius } from "./road";

export function checkTrafficBraking() {
  configureCity(5);
  const observer = { x: 500, z: 100, yaw: 0 };
  // A rush driver must see one continuous braking event before entering
  // either orientation of a restricted zone, even at lower frame rates.
  for (const fps of [30, 60, 120]) {
    for (const site of landmarks.slice(0, 2)) {
      const cars = fleet(1, 0).slice(0, 1);
      const car = cars[0];
      const distance = zoneRadius + 10;
      Object.assign(car, {
        x: site.x + (site.horizontal ? -distance : -0.8),
        z: site.z + (site.horizontal ? -0.8 : distance),
        yaw: site.horizontal ? 0 : -Math.PI / 2,
        velocity: 9.8,
        id: 0,
        speed: 5,
        kind: 0,
        rush: true,
        damage: 0,
      });
      let braking = false,
        toggles = 0,
        entered = false;
      for (let frame = 0; frame < 3 * fps; frame++) {
        trafficStep(cars, 1 / fps, -1, observer, frame / fps, []);
        if (braking !== car.braking) toggles++;
        braking = car.braking;
        if (zoneAt(car.x, car.z)) {
          entered = true;
          if (car.velocity * 6 > zoneLimit + 1e-6)
            throw new Error("Traffic entered a restricted zone over the limit");
        }
      }
      if (toggles !== 2 || !entered)
        throw new Error(
          `${site.name} at ${fps} fps: ${toggles} brake changes, entered=${entered}`,
        );
    }
  }
  // Driver 16 plans a left turn. The preferred lane contains a stopped
  // vehicle just beyond the minimum merge clearance, but too close to stop.
  const pair = fleet(1, 0).slice(0, 2);
  Object.assign(pair[0], {
    x: 3.5,
    z: 83.2,
    yaw: 0,
    kind: 0,
    velocity: 9.8,
    rush: true,
    id: 16,
  });
  Object.assign(pair[1], {
    x: 14,
    z: 81.6,
    yaw: 0,
    velocity: 0,
    stun: 5,
  });
  for (let frame = 0; frame < 60; frame++) {
    trafficStep(pair, 1 / 60, -1, observer, frame / 60, []);
    if (pair[0].braking || Math.abs(pair[0].z - 83.2) > 0.01)
      throw new Error("Driver merged into a stopped queue on the approach");
  }
  const queue = fleet(1, 0).slice(0, 2);
  Object.assign(queue[0], {
    id: 16,
    x: 34,
    z: 81.6,
    yaw: 0,
    velocity: 3,
    rush: false,
  });
  Object.assign(queue[1], {
    x: 39.6,
    z: 78.9,
    yaw: -Math.PI / 2,
    velocity: 0,
    stun: 5,
  });
  for (let i = 0; i < 195; i++)
    trafficStep(queue, 1 / 60, -1, observer, i / 60, []);
  if (queue[0].x > 42 - 4.6) throw Error("Blocked turn occupied junction");
  queue.pop();
  for (let i = 195; i < 375; i++)
    trafficStep(queue, 1 / 60, -1, observer, i / 60, []);
  if (queue[0].z >= 79) throw Error("Turn did not resume after lane cleared");
  console.log("Passed continuous school and hospital braking and turn setup");
}
