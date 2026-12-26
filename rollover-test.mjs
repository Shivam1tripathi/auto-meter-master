import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 760 },
  });
  page.setDefaultTimeout(12000);
  page.on("pageerror", console.error);
  await page.goto("http://127.0.0.1:5173/");
  await page.click("#play");
  await page.keyboard.down("w");
  for (let i = 0; i < 7; i++) await page.keyboard.press("e");
  await page.waitForFunction(() =>
    document.querySelector(".stats").innerText.includes("60 km/h BOOST"),
  );
  await page.keyboard.down("a");
  await page.waitForFunction(() =>
    document.querySelector("#note").innerText.includes("wheel lifting"),
  );
  await page.screenshot({ path: "lift.jpg" });
  await page.waitForFunction(() =>
    document.querySelector("#law").innerText.includes("Rollover"),
  );
  await page.waitForTimeout(600);
  await page.screenshot({ path: "rolled.jpg" });
  await page.waitForSelector("dialog[open] #retry");
  console.log(await page.locator("dialog").innerText());
} finally {
  await browser.close();
}
