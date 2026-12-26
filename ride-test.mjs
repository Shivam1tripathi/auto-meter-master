import assert from "node:assert/strict";
export default async function ride(p) {
  await p.click("#findRide");
  await p.click("#local");
  const run = (t) => p.evaluate((t) => window.sim.advance(t), t);
  // Start each approach on the correct side of the assigned curb.
  async function approach() {
    await p.evaluate(() => {
      const { car, bay } = window.sim;
      const { x, z, dx, dz } = bay();
      Object.assign(car, {
        x: x - dx * 5,
        z: z - dz * 5,
        yaw: Math.atan2(dz, dx),
      });
    });
    await p.keyboard.down("w");
    await run(1.4);
    await p.keyboard.up("w");
    await p.keyboard.down("Space");
    await run(1);
    await p.keyboard.up("Space");
  }
  await approach();
  const price = async (id) => Number((await p.innerText(id)).split("₹")[1]);
  const counter = await price("#counterFare");
  assert.ok(counter > (await price("#acceptFare")));
  await p.click("#counterFare");
  assert.equal(await price("#acceptFare"), counter);
  await p.click("#acceptFare");
  await run(4);
  assert.match(await p.innerText("#p0"), /On board/);
  assert.ok((await p.innerText("#p0")).includes("₹" + counter.toFixed(2)));
  await approach();
  await run(4);
  assert.ok(await p.isVisible("#findRide"));
  const profile = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("amm1")),
  );
  assert.equal(profile.rides, 1);
  assert.ok(profile.fares > 0);
  assert.equal(await price("#cashBalance"), profile.cash);
  assert.equal(await price("#earnedToday"), profile.fares);
  assert.ok(!(await p.isVisible("#p0")));
  await p.keyboard.press("p");
  await p.click("#retry");
  await p.evaluate(async () => {
    // The west road now continues to Jaipur. Reverse into a closed outer road.
    const { BLOCK } = await import("/road.ts");
    Object.assign(window.sim.car, { x: -3 * BLOCK + 8, z: -0.8, yaw: 0 });
  });
  await p.keyboard.down("s");
  await p.evaluate(() => {
    const { advance, car } = window.sim;
    for (let n = 0; n < 60 && !car.damage; n++) advance(0.1);
  });
  assert.equal(await p.innerText("#autoHealth b"), "97%");
  await run(0.6);
  const stopped = await p.evaluate(() => window.sim.car.distance);
  assert.equal(await p.innerText("#speedGauge"), "0");
  await run(0.6);
  assert.equal(await p.evaluate(() => window.sim.car.distance), stopped);
  await p.keyboard.up("s");
  for (let i = 2; i <= 34; i++) {
    await p.keyboard.down("w");
    await run(1.1);
    await p.keyboard.up("w");
    await p.keyboard.down("s");
    await run(2.4);
    await p.keyboard.up("s");
    assert.equal(
      await p.innerText("#autoHealth b"),
      Math.max(0, 100 - i * 3) + "%",
    );
  }
  await run(2);
  assert.match(await p.innerText("dialog[open]"), /Auto destroyed/);
  await p.click("#retry");
  assert.equal(await p.innerText("#autoHealth b"), "100%");
}
