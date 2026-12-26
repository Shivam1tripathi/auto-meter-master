import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const p = await browser.newPage({ viewport: { width: 1200, height: 760 } });
p.setDefaultTimeout(120000);
try {
  p.on("pageerror", console.error);
  // Keep the booking test deterministic. Start in the outer lane and leave
  // the route clear. The separate traffic tests exercise moving obstacles.
  await p.route("**/driving.ts*", async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace("z: START_Z,", "z: START_Z - 1.3,")
      .replace("return cars;", "return [];");
    await route.fulfill({ response, body });
  });
  await p.goto("http://127.0.0.1:5173/");
  // Pin the random draw for a repeatable straight trip in this browser test only.
  await p.evaluate(() => {
    const original = Math.random;
    Math.random = () => 1976 / 4294967296;
    document.querySelector("#play").click();
    document.querySelector("#findRide").click();
    document.querySelector("#local").click();
    Math.random = original;
  });

  const until = async (distance) =>
    p.waitForFunction(
      (d) =>
        parseFloat(document.querySelector(".stats").innerText.split("·")[1]) >=
        d,
      distance,
    );
  const snap = async (name) => {
    console.log(
      name,
      await p.locator(".stats").innerText(),
      await p.locator("#p0").innerText(),
    );
    await p.screenshot({ path: name + ".jpg" });
  };
  for (const [d, state, name] of [
    [2.09, "On board", "pickup"],
    [14.19, "Free Ride", "drop"],
  ]) {
    await p.keyboard.down("w");
    for (let i = 0; i < 7; i++) await p.keyboard.press("e");
    await until(d);
    await p.keyboard.up("w");
    await p.keyboard.down("Space");
    await p.waitForTimeout(1350);
    await p.keyboard.up("Space");
    if (name === "pickup") {
      await p.waitForSelector("#counterFare");
      await snap("negotiation");
      const price = async (id) =>
        Number((await p.locator(id).innerText()).split("₹")[1]);
      const counter = await price("#counterFare");
      if (!(counter > (await price("#acceptFare"))))
        throw Error("Counter must exceed offer");
      await p.click("#counterFare");
      await snap("counter");
      await p.click("#acceptFare");
      await p.waitForTimeout(850);
      const text = await p.locator("#p0").innerText();
      const cut = Number(text.match(/(\d+)% fare/)?.[1] || 0);
      if (!text.includes("₹" + (counter * (1 - cut / 100)).toFixed(2)))
        throw Error("Counter not saved");
    }
    await snap(name);
    if (name === "pickup")
      await p.locator("#p0").getByText(state, { exact: false }).waitFor();
    else await p.waitForSelector("#findRide");
  }
  if (
    !(await p.locator("#timer").innerText()).includes("1 trip") ||
    (await p.locator("#p0").isVisible())
  )
    throw Error("Expected Free Ride after drop-off");
  await p.keyboard.press("p");
  await p.evaluate(() => {
    const original = Math.random;
    Math.random = () => 1976 / 4294967296;
    document.querySelector("#retry").click();
    Math.random = original;
  });
  await p.keyboard.down("s");
  await until(4.45);
  await p.waitForTimeout(600);
  await p.keyboard.up("s");
  await snap("barrier");
  if (!(await p.locator(".stats").innerText()).includes("0 km/h · 4.46 km"))
    throw Error("Boundary stop failed");
  if ((await p.locator("#autoHealth b").innerText()) !== "97%")
    throw Error("Repeated barrier damage");
  for (let i = 2; i <= 34; i++) {
    await p.keyboard.down("w");
    await p.waitForTimeout(1100);
    await p.keyboard.up("w");
    await p.keyboard.down("s");
    await p.waitForFunction(
      (n) => document.querySelector("#autoHealth b").innerText === n + "%",
      Math.max(0, 100 - i * 3),
    );
    await p.keyboard.up("s");
  }
  await p.waitForSelector("dialog[open] #retry");
  if (!(await p.locator("dialog").innerText()).includes("Auto destroyed"))
    throw Error("Missing destruction screen");
  await p.click("#retry");
  await p.waitForFunction(
    () => document.querySelector("#autoHealth b").innerText === "100%",
  );
  console.log("Verified destruction, retry and damage reset");
} catch (e) {
  await p.screenshot({ path: "ride-failure.jpg" });
  throw e;
} finally {
  await browser.close();
}
