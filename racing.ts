import {
  drawCircuit,
  laps,
  gridSize,
  maxSpeed,
  raceCapKph,
  powers,
} from "./circuit";
import { raceScene } from "./raceScene";
import "./racing.css";
import { startRanked, finishRanked } from "./leaderboard";

const format = (t: number) =>
  Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0");

export function racing(
  modal: HTMLDialogElement,
  beep: (f: number, d: number, end?: number) => void,
) {
  modal.classList.add("racing");
  modal.innerHTML = `<section id="race">
 <div class="raceHud">
 <div class="raceRank"><strong id="position"></strong><span> / ${gridSize}</span><b id="gap"></b><b id="botSpeed"></b></div>
 <div class="raceTime"><span id="lap"></span><b id="raceTime"></b></div>
 <button id="racePause" aria-label="Pause race">Ⅱ</button>
 <div id="turnCall"></div><div id="powerStatus"></div>
 <canvas id="trackMap" width="470" height="340" aria-label="Circuit map"></canvas>
 <div id="raceSpeed"><strong id="raceKph"></strong> km/h <b id="yourCap"></b></div>
 <div id="raceCue"></div>
 <div id="racePad"><button data-key="left">◀</button><button data-key="right">▶</button><i></i><button data-key="brake">Brake</button><button data-key="up">▲</button></div>
 </div>
 <div id="racePanel"><div><span class="raceKicker" id="trackName"></span>
 <h2 id="raceTitle"></h2>
 <p id="raceInfo"></p>
 <p id="raceRecord"></p>
 <button class="gold" id="raceAction"></button><button id="raceRestart">Restart</button><button id="raceExit">Main menu</button>
 </div></div>
 </section>`;
  const el = (id: string) => modal.querySelector<HTMLElement>("#" + id)!;
  const host = el("race"),
    panel = el("racePanel"),
    action = el("raceAction");
  modal.showModal();
  const keys = new Set<string>(),
    events = new AbortController();
  const lastTrackKey = "amm.lastCircuit";
  let circuit = drawCircuit(localStorage.getItem(lastTrackKey));
  let { race, track, length, corners, hazards } = circuit;
  let ticket: ReturnType<typeof startRanked> = null;
  let game = race(),
    rivalHitUntil = -Infinity,
    raf = 0,
    last = 0,
    split = 0,
    carry = 0;
  let view: ReturnType<typeof raceScene>;
  function exit() {
    cancelAnimationFrame(raf);
    events.abort();
    view?.dispose();
    modal.close();
    modal.classList.remove("racing");
    modal.replaceChildren();
  }
  const map = (el("trackMap") as HTMLCanvasElement).getContext("2d")!;
  let path: Path2D;
  function loadTrack(change = false) {
    if (change) {
      view.dispose();
      circuit = drawCircuit(circuit.id);
      ({ race, track, length, corners, hazards } = circuit);
    }
    try {
      view = raceScene(host, circuit);
    } catch (err) {
      exit();
      throw err;
    }
    el("trackName").textContent =
      circuit.name.toUpperCase() + " / " + circuit.obstacle.toUpperCase();
    const { left, right, top, bottom } = circuit.bounds;
    const scale = Math.min(425 / (right - left), 290 / (bottom - top));
    map.setTransform(
      scale,
      0,
      0,
      scale,
      235 - (scale * (right + left)) / 2,
      170 - (scale * (bottom + top)) / 2,
    );
    path = new Path2D();
    for (let i = 0; i <= 600; i++) {
      const p = track((i / 600) * length);
      path.lineTo(p.x, p.z);
    }
    path.closePath();
  }
  loadTrack();
  function show(state: "grid" | "paused" | "result") {
    keys.clear();
    host.dataset.state = state;
    panel.hidden = false;
    const paused = state === "paused",
      result = state === "result",
      won = game.winner === "player";
    const bestKey = "amm." + circuit.id + ".ability.v4";
    const best = Number(localStorage.getItem(bestKey));
    const record = result && (!best || game.time < best);
    if (record) localStorage.setItem(bestKey, String(game.time));
    el("raceTitle").textContent = result
      ? won
        ? "You win!"
        : `Finished ${game.position} / ${gridSize}`
      : paused
        ? "Race paused"
        : "Ability Racing";
    el("raceInfo").textContent = result
      ? "Finish " +
        format(game.time) +
        " · Position " +
        game.position +
        " of " +
        gridSize
      : (paused
          ? "Clock stopped"
          : `${laps} laps · ${((length * laps) / 1000).toFixed(2)} km · 12 autos`) +
        "\nHold W to reach top speed\nA / D to steer · Space or S to brake";
    if (!result)
      el("raceInfo").textContent +=
        "\nDrive through the icons to activate them.\n? Mystery · 8 outcomes, from Ghost to reversed steering\nShield 12s · Grip 8s";
    el("raceRecord").textContent = record
      ? "New personal best   " + format(game.time)
      : best
        ? "Best finish   " + format(best)
        : "1–4 lanes · 100 km/h max · Hits slow you briefly.";
    action.textContent = paused
      ? "Resume"
      : result
        ? "Race again"
        : "Start race";
    el("raceRestart").hidden = !paused;
    action.focus();
  }
  function resume() {
    panel.hidden = true;
    keys.clear();
    last = performance.now();
    host.dataset.state = "running";
    host.focus();
  }
  function restart() {
    if (host.dataset.state !== "grid") loadTrack(true);
    localStorage.setItem(lastTrackKey, circuit.id);
    game = race();
    ticket = startRanked(circuit.id);
    rivalHitUntil = -Infinity;
    split = 0;
    carry = 0;
    resume();
    beep(330, 0.15);
  }
  const pause = () => {
    if (panel.hidden) show("paused");
    else if (host.dataset.state === "paused") resume();
    else exit();
  };
  action.onclick = () =>
    host.dataset.state === "paused" ? resume() : restart();
  el("raceRestart").onclick = restart;
  el("racePause").onclick = pause;
  el("raceExit").onclick = exit;
  host.tabIndex = -1;
  const bindings: Record<string, string> = {
    KeyW: "up",
    ArrowUp: "up",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
    Space: "brake",
    KeyS: "brake",
    ArrowDown: "brake",
  };
  function press(k: string) {
    if (!panel.hidden) return;
    keys.add(k);
  }
  function release(k: string) {
    keys.delete(k);
  }
  modal.addEventListener(
    "keydown",
    (e) => {
      e.stopPropagation();
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        if (!e.repeat) pause();
        return;
      }
      if (panel.hidden && bindings[e.code]) {
        e.preventDefault();
        if (!e.repeat) press(bindings[e.code]);
      }
    },
    { signal: events.signal },
  );
  modal.addEventListener(
    "keyup",
    (e) => {
      e.stopPropagation();
      release(bindings[e.code]);
    },
    { signal: events.signal },
  );
  const blur = () => {
    if (panel.hidden) show("paused");
  };
  window.addEventListener("blur", blur, { signal: events.signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) blur();
    },
    { signal: events.signal },
  );
  modal.querySelectorAll<HTMLElement>("[data-key]").forEach((button) => {
    const k = button.dataset.key!;
    button.onpointerdown = (e) => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      press(k);
    };
    button.onlostpointercapture = () => release(k);
  });
  function draw() {
    const { you, nearest: bot, time } = game;
    el("raceCue").title = circuit.name;
    view.draw(game.racers, time, game.hits, game.items);
    map.save();
    map.resetTransform();
    map.clearRect(0, 0, 470, 340);
    map.restore();
    map.strokeStyle = "#0f1931";
    map.lineWidth = 42;
    map.stroke(path);
    map.strokeStyle = "#b9cae0";
    map.lineWidth = 20;
    map.stroke(path);
    map.fillStyle = "#fff";
    map.fillRect(-5, 35, 10, 60);
    for (const ramp of circuit.ramps) {
      const p = track(ramp.s, ramp.side);
      map.fillStyle = "#09f2ff";
      map.fillRect(p.x - 13, p.z - 13, 26, 26);
    }
    hazards.forEach(({ s, side }, i) => {
      if (game.hits[i]) return;
      const p = track(s, side);
      map.fillStyle = "#ff761c";
      map.fillRect(p.x - 11, p.z - 11, 22, 22);
    });
    const currentLap = Math.max(0, Math.floor(you.s / length));
    for (const item of game.items) {
      if (item.collected === currentLap) continue;
      const p = track(item.s);
      map.fillStyle = powers[item.kind].color;
      map.fillRect(p.x - 11, p.z - 11, 22, 22);
    }
    for (const r of [...game.bots, you]) {
      if (r.done && r !== you) continue;
      const p = track(r.s, r.side);
      map.beginPath();
      map.arc(p.x, p.z, r === you ? 31 : 16, 0, Math.PI * 2);
      map.fillStyle = r.frozen ? "#90faff" : r === you ? "#ffce26" : "#ff4255";
      map.fill();
      map.strokeStyle = "#101b30";
      map.lineWidth = 6;
      map.stroke();
    }
    const gap = you.s - bot.s;
    el("position").textContent = String(game.position);
    el("gap").textContent = bot.done
      ? "Last on track"
      : Math.abs(gap) < 1
        ? "Side by side"
        : Math.abs(gap).toFixed(1) + " m " + (gap > 0 ? "ahead" : "behind");
    el("lap").textContent = "LAP " + (split ? 2 : 1) + " / " + laps;
    el("raceTime").textContent = format(Math.max(0, time));
    el("raceKph").textContent = String(Math.round(you.speed * 3.6));
    el("yourCap").textContent = "Max " + Math.round(raceCapKph(you)) + " km/h";
    if (bot.impact || bot.drum) rivalHitUntil = time + 1;
    el("botSpeed").textContent = bot.done
      ? "Finish the lap"
      : (time < rivalHitUntil ? "Rival hit · " : "Nearest · ") +
        Math.round(bot.speed * 3.6) +
        " km/h";
    el("raceCue").textContent =
      time < 0
        ? String(Math.ceil(-time))
        : time < 0.85
          ? "GO!"
          : you.drum
            ? circuit.obstacle + " hit"
            : you.impact
              ? "Barrier hit"
              : game.contact
                ? "Contact"
                : split && time - split < 2.4
                  ? "Lap 1   " + format(split)
                  : "";
    let cue = "";
    const pos = you.s % length;
    const next = corners.find((c) => c.start >= pos && c.start - pos <= 54);
    if (next) {
      const metres = Math.ceil(next.start - pos);
      const brake = you.speed ** 2 > 165 + 14 * Math.max(0, metres - 9);
      cue =
        (brake ? "BRAKE  ·  " : "") +
        (next.sign < 0 ? "↰ LEFT" : "RIGHT ↱") +
        " 90° · " +
        metres +
        " m";
    }
    const row = hazards.find(
      ({ s }, i) => !game.hits[i] && s > pos && s - pos <= 42,
    );
    if (row)
      cue =
        circuit.obstacle.toUpperCase() + " · " + Math.ceil(row.s - pos) + " m";
    const ramp = circuit.ramps.find((r) => r.s >= pos && r.s - pos < 85);
    if (!cue && ramp)
      cue =
        "Ramp · Lane " +
        (1 + (ramp.side + 6) / 4) +
        " · " +
        Math.ceil(ramp.s - pos) +
        " m";
    const merge = circuit.merges.find(
      (m) => m.start - pos < 90 && pos < m.start + 50,
    );
    if (!cue && merge)
      cue =
        "Merge to " + merge.count + (merge.count === 1 ? " lane" : " lanes");
    if (you.flying)
      cue = "Airborne · " + Math.round(you.s - you.flightStart) + " m";
    else if (you.landing && !cue)
      cue = "Jump · " + Math.round(you.jumpDistance) + " m";
    el("turnCall").textContent = time < 0 ? circuit.name : cue;
    const upcoming = game.items.find(
      (item) =>
        item.collected !== currentLap && item.s > pos && item.s - pos < 95,
    );
    const status = el("powerStatus");
    const active = [
      you.ghost ? "Ghost " + Math.ceil(you.ghost) + "s" : "",
      you.inverted ? "A ↔ D reversed " + you.inverted.toFixed(1) + "s" : "",
      you.cornerPro ? "Corner Pro " + Math.ceil(you.cornerPro) + "s" : "",
      you.speedTimer
        ? (you.speedDelta > 0 ? "+" : "") +
          you.speedDelta +
          " km/h · " +
          Math.ceil(you.speedTimer) +
          "s"
        : "",
      you.grip ? "Grip " + Math.ceil(you.grip) + "s" : "",
      you.shield ? "Shield " + Math.ceil(you.shield) + "s" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    status.textContent =
      (you.frozen
        ? "Frozen · " + you.frozen.toFixed(1) + "s"
        : game.pickupMessage) ||
      active ||
      (upcoming
        ? powers[upcoming.kind].label +
          " · All lanes · " +
          Math.ceil(upcoming.s - pos) +
          " m"
        : "");
    status.style.color =
      upcoming && !active && !game.pickupMessage
        ? powers[upcoming.kind].color
        : "#fff";
  }
  function frame(now: number) {
    if (panel.hidden) {
      carry += Math.min(0.12, (now - last) / 1000);
      const collected = game.collected;
      const before = game.time,
        hit = game.you.impact || game.you.drum || game.contact;
      while (carry >= 1 / 120 && !game.winner) {
        game.step(1 / 120, {
          turn: Number(keys.has("right")) - Number(keys.has("left")),
          limit: keys.has("up") ? maxSpeed : 0,
          brake: keys.has("brake"),
        });
        if (!split && game.you.s >= length) split = game.time;
        carry -= 1 / 120;
      }
      if (game.collected !== collected) beep(510, 0.2, 950);
      if (before < 0 && Math.floor(before) !== Math.floor(game.time))
        beep(game.time >= 0 ? 820 : 330, 0.15);
      if (!hit && (game.you.impact || game.you.drum || game.contact))
        beep(130, 0.13, 48);
      draw();
      if (game.winner) {
        beep(
          game.winner === "player" ? 550 : 220,
          0.45,
          game.winner === "player" ? 940 : 90,
        );
        show("result");
        const finished = game;
        const info = el("raceInfo");
        void finishRanked(ticket, game.you.done).then((status) => {
          if (game === finished && info.isConnected)
            info.textContent += "\n" + status;
        });
      }
    }
    last = now;
    raf = requestAnimationFrame(frame);
  }
  window.addEventListener(
    "resize",
    () => {
      if (!panel.hidden) draw();
    },
    { signal: events.signal },
  );
  show("grid");
  draw();
  raf = requestAnimationFrame(frame);
}
