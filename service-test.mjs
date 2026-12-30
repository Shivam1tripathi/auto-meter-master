import assert from "node:assert/strict";

export default async function service(p) {
  const run = (seconds) => p.evaluate((t) => window.sim.advance(t), seconds);
  async function park(garage, street = false) {
    await p.evaluate(
      ([garage, street]) => {
        const { car, pumps, workshops, serviceOffset, advance } = window.sim;
        const s = (garage ? workshops : pumps)[0];
        Object.assign(car, {
          x: s.x,
          z: s.z - (street ? 1 : serviceOffset),
          speed: 0,
          yaw: 0,
          damage: 35,
        });
        advance(0);
      },
      [garage, street],
    );
  }
  const state = () =>
    p.evaluate(() => {
      const { car, fuel } = window.sim;
      return [car.x, car.z, car.damage, fuel.litres, fuel.paid];
    });
  await park(false, true);
  assert.equal(await p.isVisible("#refuel"), false);
  await park(false);
  const before = await state();
  assert.ok(await p.isDisabled("#refuel"));
  await p.keyboard.press("f");
  await run(4);
  assert.deepEqual(await state(), before);
  await park(true);
  await p.keyboard.press("r");
  assert.ok(await p.isDisabled("#repair"));
  await p.keyboard.press("r");
  await run(4);
  assert.equal((await state())[2], 35);
  await p.evaluate(() => {
    window.sim.save.cash = 95;
  });
  await park(false);
  const clocks = () => p.evaluate(() => window.sim.clocks());
  const [traffic, trip] = await clocks();
  await p.keyboard.press("f");
  await p.keyboard.press("f");
  await p.keyboard.down("w");
  await run(1.6);
  await p.keyboard.up("w");
  assert.deepEqual(await state(), before);
  assert.ok(await p.isVisible("#serviceStatus"));
  const [moving, paused] = await clocks();
  assert.ok(moving - traffic > 1.5);
  assert.equal(paused, trip);
  await run(2);
  const after = await state();
  assert.equal(after[4] - before[4], 25);
  assert.ok(Math.abs(after[3] - before[3] - 0.5) < 1e-6);
  await park(true);
  await p.keyboard.press("r");
  await p.locator("#repairQuote input").fill("10");
  await p.keyboard.press("r");
  await run(1);
  assert.equal((await state())[2], 35);
  await run(3);
  assert.equal((await state())[2], 25);
  await p.click("#home");
  await p.reload();
  await p.click("#play");
  await p.waitForFunction(() => window.sim?.car.damage === 25);
  await p.evaluate(() => {
    const { car, workshops, serviceOffset, advance } = window.sim;
    car.x = workshops[0].x;
    car.z = workshops[0].z - serviceOffset;
    advance(0);
  });
  await p.keyboard.press("c");
  await p.keyboard.press("r");
  await p.keyboard.press("r");
  await run(4);
  assert.equal((await state())[2], 0);
  assert.equal(await p.isVisible("#repair"), false);
  assert.equal(await p.evaluate(() => window.sim.save.cash), 0);
  await p.evaluate(() => {
    window.sim.fuel.consume(5000);
    window.sim.advance(0);
  });
  await p.keyboard.press("f");
  assert.equal((await state())[3], 0);
  await p.click("#fuelAdvance");
  assert.equal((await state())[3], 1);
  assert.deepEqual(
    await p.evaluate(() => [window.sim.save.cash, window.sim.save.fuelDue]),
    [0, 75],
  );
}
