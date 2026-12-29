export default async function smoke(p) {
  await p.waitForSelector("#play");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(650);
  await p.screenshot({ path: "menu.jpg" });
  const initialNickname = await p.textContent("#driverProfile");
  const driverId = await p.evaluate(() => localStorage.getItem("amm.driverId"));
  if (
    !driverId ||
    !initialNickname ||
    initialNickname !==
      (await p.evaluate(() => localStorage.getItem("amm.driverName")))
  )
    throw Error("Missing random driver name");
  await p.reload();
  await p.click("#driverProfile");
  if ((await p.inputValue("#driverName")) !== initialNickname)
    throw Error("Nickname changed on reload");
  for (const value of ["Riya", "Riya 2"]) {
    await p.fill("#driverName", value);
    await p.click("#saveDriver");
    await p.waitForFunction(
      (v) => localStorage.getItem("amm.driverName") === v,
      value,
    );
  }
  await p.reload();
  await p.click("#driverProfile");
  if (
    (await p.inputValue("#driverName")) !== "Riya 2" ||
    (await p.evaluate(() => localStorage.getItem("amm.driverId"))) !== driverId
  )
    throw Error("Driver changed on reload");
  await p.click("#closeBoard");
  await p.click("#leaderboard");
  if (await p.locator("#standings input").count())
    throw Error("Leaderboard contains profile editor");
  await p.click("#normalTab");
  await p.waitForSelector('#normalTab[aria-pressed="true"]');
  await p.click("#rankTab");
  await p.click("#closeBoard");
  // Keep software WebGL rendering affordable during the race countdown.
  const originalSize = p.viewportSize();
  await p.setViewportSize({ width: 800, height: 500 });
  await p.click("#racingMode");
  await p.waitForSelector("#raceAction");
  if (
    (await p.innerText("#raceTitle")) !== "Ability Racing" ||
    (await p.locator("#raceChoices, #switchRace").count())
  )
    throw Error("Expected direct ability race entry");
  await p.click("#raceAction");
  await p.waitForSelector("#powerStatus");
  await p.keyboard.down("w");
  if (await p.locator('#raceGear, #racePad [data-key="shift"]').count())
    throw Error("Unexpected race gear control");
  await p.waitForFunction(
    () => Number(document.querySelector("#raceKph").textContent) > 40,
    undefined,
    { timeout: 120000 },
  );
  await p.keyboard.up("w");
  await p.keyboard.press("Escape");
  const firstCircuit = await p.textContent("#trackName");
  await p.click("#raceRestart");
  if ((await p.textContent("#trackName")) === firstCircuit)
    throw Error("Race restart repeated the same circuit");
  await p.click("#racePause");
  await p.click("#raceExit");
  await p.setViewportSize(originalSize);
  await p.waitForSelector("#home #play");
  await p.evaluate(() => {
    document.querySelector("#play").click();
    if (document.querySelector("#home"))
      throw Error("Play left wallpaper visible");
  });
  await p.waitForSelector('#ride[data-view="follow"]');
  await p.waitForTimeout(650);
  await p.screenshot({ path: "parked.jpg" });
  if (await p.locator("#horn,#lights").count())
    throw Error("Unexpected horn or lights button");
  await p.keyboard.press("h");
  await p.keyboard.press("l");
  await p.keyboard.press("l");
  const stats = () => p.innerText("#speedGauge");
  if ((await p.isVisible("#go")) || (await p.locator(".stats").count()))
    throw Error("Unexpected driving footer details");
  await p.waitForSelector("#cashBalance");
  await p.waitForSelector("#earnedToday");
  if (await p.locator("#camera,#undo,#clear").count())
    throw Error("Route controls still visible");
  const initial = await p.locator("#radar").evaluate((el) => el.toDataURL());
  await p.waitForFunction(
    (before) => document.querySelector("#radar").toDataURL() !== before,
    initial,
  );
  const r = await p.locator("#radar").boundingBox();
  await p.mouse.click(r.x + 50, r.y + 65);
  await p.keyboard.press("m");
  await p.keyboard.press("r");
  if (
    (await p.isVisible("#p0")) ||
    (await p.locator("#mapTools.onTrip").count())
  )
    throw Error("Unexpected route selection");
  await p.waitForSelector("#mapLocate");
  await p.click("#mapAll");
  await p.click("#mapLocate");
  await p.click("#mapBack");
  await p.waitForSelector("#mapLocate", { state: "hidden" });
  console.log("Map is read-only");
  await p.waitForTimeout(800);
  if ((await stats()) !== "0") throw Error("Uncommanded movement");
  await p.keyboard.down("w");
  await p.waitForFunction(
    () => Number(document.querySelector("#speedGauge").textContent) > 0,
  );
  await p.waitForTimeout(780);
  await p.keyboard.up("w");
  await p.keyboard.down("Space");
  await p.waitForTimeout(820);
  await p.keyboard.up("Space");
  console.log("Braked", await stats());
  await p.screenshot({ path: "manual.jpg" });
  const parked = await stats();
  await p.waitForTimeout(620);
  if (parked !== (await stats())) throw Error("Did not stay stopped");
  await p.keyboard.down("ArrowLeft");
  await p.waitForTimeout(570);
  await p.keyboard.up("ArrowLeft");
  await p.screenshot({ path: "turn.jpg" });
  await p.keyboard.down("ArrowDown");
  await p.waitForTimeout(640);
  await p.keyboard.up("ArrowDown");
  console.log("Reverse", await stats());
  await p.keyboard.press("p");
  await p.click("#exit");
  await p.click("#play");
  await p.click("#findRide");
  await p.click("#cancelChoice");
  if (await p.locator("#p0").isVisible())
    throw Error("Customer assigned before selection");
  await p.click("#findRide");
  await p.click("#local");
  await p.waitForSelector("#p0");
  await p.keyboard.press("p");
  await p.click("#retry");
  await p.click("#findRide");
  if ((await p.innerText("#intercity small")) !== "Random destination")
    throw Error("Intercity destination shown before selection");
  await p.click("#intercity");
  const route = await p.innerText("#booking h2");
  await p.click("#rejectTrip");
  if ((await p.innerText("#booking h2")) === route)
    throw Error("Repeated the rejected destination");
  await p.click("#acceptTrip");
  await p.waitForSelector("#p0");
  if ((await p.locator("#ride h2").innerText()) !== "Intercity")
    throw Error("Wrong ride type");
  await p.keyboard.down("ArrowUp");
  await p.waitForTimeout(1300);
  await p.keyboard.up("ArrowUp");
  console.log("Finale", await stats());
  await p.screenshot({ path: "traffic.jpg" });
  await p.click("#pause");
  await p.waitForSelector("#pit");
  const paused = await stats();
  await p.waitForTimeout(350);
  if ((await stats()) !== paused) throw Error("Ride continued while paused");
  await p.click("#resume");
  await p.waitForSelector("#p0");
  if ((await p.innerText("#ride h2")) !== "Intercity")
    throw Error("Resume lost the active ride");
  await p.click("button#home");
  await p.waitForSelector("#home #play");
  if (await p.locator("#ride, dialog[open]").count())
    throw Error("Home left the ride or pause dialog open");
}
