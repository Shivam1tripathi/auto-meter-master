# Auto Meter Master

Teen Sawari, Ek Auto, Full Jugaad!

A local browser game built with TypeScript, Vite and Three.js. Use Node 22.20 or a compatible recent release. Run `npm ci` on a fresh checkout, then `npm run dev`. Open the URL printed by Vite.

## Online leaderboard

Run the SQL migrations under supabase/migrations in filename order for a fresh Supabase project. Copy .env.example to .env.local and set the project URL and publishable key. Use the same two names as repository variables for GitHub Actions builds. Never use a service-role key in a browser.

The browser stores a random driver ID and a private credential in local storage. Clearing site data loses access to this driver and its backup. A new browser starts with a random public nickname. Select the name on the home screen to edit it or manage Free Ride backups. Names can repeat. Unnamed drivers are excluded until they save a name. Manual Free Ride backups never replace leaderboard scores.

Racing Mode shows the ten quickest drivers across all tracks, using one personal best each. Normal Mode shows the ten highest cumulative online fares from completed rides, including bonuses and tips before expenses. Offline runs and pre-existing cash are excluded. Tickets are single-use and the server checks time and amount bounds. The browser reports results, so the boards are intended for casual play. Run node database-test.mjs for the disposable PostgreSQL tests.

## Play
- Play starts in Free Ride without an assignment. Use Find ride to choose Local within your city or Intercity between Lucknow and Kanpur. Follow the boulevard east through fictional Sarju Forest to Kanpur. Return rides go west on the same highway. Both cities are also accessible in Free Ride. Press M for the read-only regional map and again to return.
- At pickup, press 1 to accept the rider's offer or 2 to counter, then 1 to confirm. You can also tap the buttons. Traffic, patience and the clock pause during the conversation, boarding and exit. Audio reactions are reserved for successful bargaining, a close overtake, a sharp lean with a passenger, major damage, traffic fines and rewarding drop-offs. The speaker button mutes their voices and game sounds. Uncollected assignments rotate after 30 seconds of driving. Use the fare controls on the rider card. Audio reactions come from the driver, passengers and nearby drivers according to traffic and trip events.
- Audio credits go to the [MemeSound Vol 1 collection](https://github.com/1BEASTFANG/whatsapp-meme-sound-stickers) and the original creators. Each filename in public/memes identifies the pack followed by its two-digit sticker number. Excerpts were trimmed and converted to mono WAV. The collection specifies personal, noncommercial use. Obtain permission from rights holders before distribution.
- Keep left. Only marked school and hospital zones have a 40 km/h limit. Look for the roadside signs and the zone name on your dashboard. Brake before the white line on red, slow for amber and yield at crossings. Emergency stops for pedestrians and red lights cost 100 points. Sustained speeding and wrong-side driving cost 50 points. Free Ride tracks penalties without ending the run.
- Use W or ↑ to accelerate up to 25 km/h, tap E while accelerating to raise the top speed in steps of 5 up to 70 km/h, S or ↓ to brake and reverse, A/D or ←/→ to steer, Space to brake, P to pause and H to honk. Touch devices have hold controls. The timer starts on the first throttle or reverse input.
- Stop in the blue roadside pickup bay, release the throttle and wait briefly for the passenger to board. Brake and release the throttle in their green drop zone to finish the fare. Use the mini-map to check traffic and heading. Cars, scooters and other autos move around the market. There are two lanes in each direction. Keep left of the double yellow lines and use the dashed white lines to change lanes. Both lanes reach the pickup zones. Crashes stop the auto and cost eight patience points.
- Free Ride removes the timer and patience limits. After a drop-off use Find ride whenever you want another passenger. The outer streets are open to manual driving. Red and white barriers mark the city limits and temporary closures. 
- The mini-map is read-only. It follows your position and updates automatically. The blue route leads to the assigned passenger. Once you agree on the fare, follow green to the destination. You can drive any open road. Daily and friend challenges reproduce the same assignment sequence for all players.
- Block lengths vary between trips. Yellow and orange mean slower traffic. Red means a temporary closure. During the baraat, wait, take the suggested detour, or tap the drum on four beats to restore patience.
- Finish for one star. Earn two at 75% efficiency and 60% satisfaction. Three requires 90% efficiency, 80% satisfaction and 15% time left.
- Daily Jugaad rotates at midnight India time. Garage paint, career stars and earnings are stored in this browser. Clearing site data clears the save.

## Verification and distribution
- Run `npm ci` with Node 22 and Chrome installed, then `npm run verify`. This runs gameplay tests, type checking, the Vite build and all four Chrome scenarios. `npm run test:browser` requires an existing build. It starts and closes its own local servers.
- Three scenarios use a controlled clock and an empty road to isolate traffic signals, rollover, fares, boarding, drop-off and damage. The smoke test runs the production bundle with live traffic.
- GitHub Actions checks pushes and pull requests. After successful checks on the current `main` commit, GitHub Actions deploys the tested `dist` artifact to [Vercel](https://auto-meter-master.vercel.app) and compares the live HTML and assets with the build. Direct Vercel Git deployments are disabled. The release job uses short-lived OIDC credentials restricted to this project and workflow on main. Repository variables `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` select the target. Re-run the workflow on `main` to retry a failed check.
- `npm run build` type-checks and produces the static dist directory for hosting at the root of a site. Localhost challenge links only work on the computer running the game. For friends on other devices, serve dist at a reachable URL and create the links from there. Challenge scores in URLs are informal and unverified.
- This prototype uses a single neighborhood, simplified traffic, synthesized effects, English controls and Hinglish dialogue. There is no account service or public leaderboard.
