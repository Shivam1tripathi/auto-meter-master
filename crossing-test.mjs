import assert from "node:assert/strict";
export default async function crossing(p) {
  const advance = (t) => p.evaluate((t) => window.sim.advance(t), t);
  await p.keyboard.down("w");
  // First signal is one block beyond the starting junction.
  await p.evaluate(async () => {
    const { BLOCK } = await import("/road.ts");
    const { car, advance } = window.sim;
    const stop = -0.5 * BLOCK - 4.35;
    for (let i = 0; i < 3600 && car.x < stop - 2; i++) advance(1 / 60);
    if (Math.abs(car.x - stop) > 2.1) throw Error("Did not approach signal");
  });
  await p.keyboard.up("w");
  await p.keyboard.down("Space");
  await advance(0.6);
  await p.keyboard.up("Space");
  await p.screenshot({ path: "crosswalk.jpg" });
  await p.evaluate(() => {
    for (let i = 0; i < 380 && !document.querySelector("#law .green"); i++)
      window.sim.advance(0.1);
  });
  assert.ok(await p.locator("#law .green").count(), "Green signal missing");
  await p.keyboard.down("w");
  await advance(2.8);
  await p.keyboard.up("w");
  await p.keyboard.down("Space");
  await advance(1);
  await p.keyboard.up("Space");
  assert.equal(await p.locator("#acceptFare").count(), 0);
  assert.equal(await p.evaluate(() => window.sim.rules.fines), 0);
  assert.equal(
    await p.locator("#law .green").count(),
    0,
    "Still approaching signal",
  );
}
