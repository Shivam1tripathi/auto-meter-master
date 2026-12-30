import { chromium } from "playwright-core";
import { createServer, preview } from "vite";
import assert from "node:assert/strict";

// Only the isolated dev server gets the deterministic game clock. Smoke tests
// use the untouched production bundle, with real traffic and animation frames.
const fixture = {
  name: "simulation-clock",
  enforce: "pre",
  transform(code, id) {
    if (!id.endsWith("/main.ts")) return;
    const marker = "switchView(view);";
    assert.ok(code.includes(marker));
    return code.replace(
      marker,
      marker +
        `
   bots.length=0;
   window.sim={
     car, rules, fuel, serviceOffset, pumps, workshops, save,bots,clocks:()=>[trafficTime,elapsed],bay:()=>stopBay(active()),
     advance(seconds){
       for(let n=0;n<Math.round(seconds*60)&&!over;n++)tick(1/60);
       if(!over)refresh();
     }
   };
   return;
 `,
    );
  },
};
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const name of [
    "crossing-test",
    "rollover-test",
    "ride-test",
    "service-test",
    "smoke",
  ]) {
    const production = name === "smoke";
    const options = { host: "127.0.0.1", port: 5193, strictPort: false };
    const server = production
      ? await preview({ preview: options })
      : await createServer({
          cacheDir: "node_modules/.vite-tests",
          server: { ...options, hmr: false },
          plugins: [fixture],
        });
    try {
      if (!production) await server.listen();
      const p = await browser.newPage({
        viewport: { width: 1200, height: 760 },
      });
      // Browser tests never submit scores to a live leaderboard.
      let driverName = null;
      await p.route("**/rest/v1/rpc/amm_*", (route) => {
        const request = route.request();
        if (request.method() === "OPTIONS")
          return route.fulfill({ status: 204 });
        const body = request.postDataJSON();
        if (request.url().endsWith("amm_top_ten"))
          return route.fulfill({ json: [] });
        if (body.action_name === "name") driverName = body.payload.name;
        return route.fulfill({ json: { name: driverName } });
      });
      const errors = [];
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e);
      });
      p.setDefaultTimeout(30000);
      await p.goto(server.resolvedUrls.local[0]);
      await p.waitForSelector("#play");
      if (!production) {
        await p.evaluate(() => {
          const original = Math.random;
          try {
            Math.random = () => 1976 / 4294967296;
            document.querySelector("#play").click();
          } finally {
            Math.random = original;
          }
        });
        await p.waitForFunction(() => !!window.sim);
      }
      const test = await import("./" + name + ".mjs");
      await test.default(p);
      assert.deepEqual(errors, []);
      console.log("Passed", name);
      await p.close();
    } finally {
      await server.close();
    }
  }
} finally {
  await browser.close();
}
