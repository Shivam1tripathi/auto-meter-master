import assert from "node:assert/strict";
export default async function rollover(p) {
  await p.keyboard.down("w");
  for (let i = 0; i < 7; i++) await p.keyboard.press("e");
  await p.evaluate(() => window.sim.advance(1.8));
  assert.match(await p.innerText(".stats"), /60 km\/h BOOST/);
  await p.keyboard.down("a");
  await p.evaluate(() => {
    for (
      let i = 0;
      i < 120 &&
      !document.querySelector("#note").textContent.includes("wheel lifting");
      i++
    )
      window.sim.advance(1 / 60);
  });
  assert.match(await p.innerText("#note"), /wheel lifting/);
  await p.evaluate(() => window.sim.advance(4));
  assert.match(await p.innerText("dialog[open]"), /Rollover/);
  await p.waitForSelector("dialog[open] #retry");
}
