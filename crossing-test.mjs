import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 760 } });
  p.setDefaultTimeout(50000);
  await p.goto("http://127.0.0.1:5173/");
  await p.evaluate(() => {
    const original = Math.random;
    Math.random = () => 1976 / 4294967296;
    document.querySelector("#play").click();
    Math.random = original;
  });
  await p.keyboard.down("w");
  const until = async (d) =>
    p.waitForFunction(
      (dist) =>
        parseFloat(document.querySelector(".stats").innerText.split("·")[1]) >=
        dist,
      d,
    );
  // Pulse the accelerator below the speed limit and stop before the first light.
  await p.evaluate(
    () =>
      new Promise((resolve) => {
        let throttle = true;
        function cruise() {
          const [speed, distance] = document
            .querySelector(".stats")
            .innerText.split("·")
            .map(parseFloat);
          if (distance >= 5.63) {
            resolve();
            return;
          }
          if ((throttle && speed >= 22) || (!throttle && speed < 13)) {
            throttle = !throttle;
            window.dispatchEvent(
              new KeyboardEvent(throttle ? "keydown" : "keyup", {
                code: "KeyW",
              }),
            );
          }
          requestAnimationFrame(cruise);
        }
        cruise();
      }),
  );
  await p.keyboard.up("w");
  await p.keyboard.down("Space");
  await p.waitForTimeout(600);
  await p.keyboard.up("Space");
  console.log(
    "Stopped",
    await p.locator(".stats").innerText(),
    await p.locator("#law").innerText(),
  );
  await p.screenshot({ path: "crosswalk.jpg" });
  await p.waitForSelector("#law .green");
  await p.keyboard.down("w");
  await until(5.89);
  await p.keyboard.up("w");
  await p.keyboard.down("Space");
  await p.waitForTimeout(1100);
  await p.keyboard.up("Space");
  // Pickups are now before the junction. Going straight through the light
  // in the inner lane must not trigger the pickup dialog.
  if (await p.locator("#acceptFare").count()) throw Error("Junction pickup");
  const result = await p.locator(".stats").innerText();
  console.log("Crossed", result, await p.locator("#p0").innerText());
  if (result.includes("Fines")) throw Error("Unexpected penalty");
} finally {
  await browser.close();
}
