import "@fontsource/baloo-2/latin-600.css";
import "@fontsource/baloo-2/latin-800.css";
import "./style.css";
import "./dashboard.css";
import { serviceAudio } from "./serviceAudio";
import { mapView } from "./mapView";
import { streets, poi, pin, drawRoute } from "./midnight";
import {
  type ServiceJob,
  atServiceBay,
  serviceOffset,
  garages,
  repairRate,
  stations,
  tank,
  capacity,
  price,
  delivery,
} from "./petrol";
import "./fuel.css";
import "./profile.css";
import "./pit.css";
import {
  driverName,
  openProfile,
  openBoard,
  startRanked,
  finishFare,
} from "./leaderboard";
import { racing } from "./racing";
import {
  ticket as offerCard,
  quoteRide,
  crossing,
  toll,
  type Offer,
} from "./intercity";
import {
  newProfile,
  record,
  advanceDay,
  targetFor,
  hourAt,
  timeText,
  food,
  rent,
} from "./profile";
import { navigation } from "./gps";
import {
  BLOCK,
  tripScale,
  SCALE,
  START_APPROACH,
  landmarks,
  zoneAt,
} from "./road";
import { bargain, payment } from "./fares";
import {
  approach,
  signal,
  pedestrians,
  violations,
  wrongSide,
  coaching,
  crossingAhead,
  speedLimit,
} from "./rules";
import { dispatch, assignedDistance, guidance, turnCue } from "./dispatch";
import { hush, closePass, dialogue, type Cue, speak } from "./chatter";
import {
  type Transfer,
  transferAt,
  pickup,
  stopBay,
  bayError,
  directions,
} from "./curb";
import { atStop } from "./road";
import {
  resizeFleet,
  configureCity,
  boundary,
  driver,
  fleet,
  trafficStep,
} from "./driving";
import { city, x, z, project } from "./market";
import {
  ids,
  dist,
  roads,
  edge,
  ends,
  traffic,
  duration,
  rating,
  titles,
  colors,
} from "./game";

import { replacement } from "./reassign";
import {
  cities,
  cityId,
  highway,
  links,
  blockSize,
  locationName,
  forest,
} from "./road";
import { speedometer } from "./gauge";
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const app = $("#app"),
  modal = $("dialog") as HTMLDialogElement;
const btn = (id: string, label: string, c = "") =>
  '<button id="' + id + '" class="' + c + '">' + label + "</button>";
const on = (id: string, fn: () => void) => ($("#" + id).onclick = fn);
const clock = (n: number) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");
const save = {
  ...newProfile(),
  autoDamage: 0,
  autoDents: [] as import("./bodywork").Bodywork,
  fuelDue: 0,
  stars: Array(10).fill(0),
  color: "#008b50",
  sound: true,
  ...JSON.parse(localStorage.getItem("amm1") || "{}"),
};
const rupees = (n: number) =>
  (n < 0 ? "−₹" : "₹") +
  Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const rideCount = (n: number) => n + (n === 1 ? " ride" : " rides");
window.addEventListener("pagehide", () => {
  if (document.getElementById("ride")) persist();
});
function persist() {
  localStorage.setItem("amm1", JSON.stringify(save));
}
let audio: AudioContext | undefined;
function beep(f = 580, d = 0.12, end = f) {
  if (
    !save.sound ||
    !window.AudioContext ||
    !navigator.userActivation.hasBeenActive
  )
    return;
  audio ??= new AudioContext();
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.frequency.value = f;
  o.frequency.exponentialRampToValueAtTime(end, t + d);
  o.type = "triangle";
  g.gain.value = 0.22;
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(t + d);
}
function sound() {
  save.sound = !save.sound;
  if (!save.sound) {
    serviceAudio(undefined, null, 0);
    hush();
    const tag = document.getElementById("customerLine");
    if (tag) tag.hidden = true;
  }
  persist();
  $("#sound").textContent = save.sound ? "🔊" : "🔇";
  beep();
}
function popup(title: string, body: string) {
  modal.innerHTML = "<h2>" + title + "</h2>" + body;
  if (!modal.open) modal.showModal();
}
modal.oncancel = (e) => e.preventDefault();
let frame = 0,
  world: ReturnType<typeof city> | undefined;
function home() {
  serviceAudio(undefined, null, 0);
  hush();
  cancelAnimationFrame(frame);
  modal.close();
  window.onkeydown = window.onkeyup = window.onblur = null;
  document.onvisibilitychange = null;
  history.replaceState(null, "", location.pathname);
  app.innerHTML =
    '<section id="home"><div class="brand"><h1>AUTO<span>METER</span><small>MASTER</small></h1><div class="tag">Teen Sawari, Ek Auto, Full Jugaad!</div>' +
    '<div id="modes">' +
    btn("play", "▶ PLAY", "gold") +
    btn("racingMode", '<span aria-hidden="true"></span>Racing Mode') +
    "</div>" +
    '<div id="profileStats" aria-label="Driver profile"><span>Cash<b>' +
    rupees(save.cash) +
    "</b></span><span>Rides completed<b>" +
    save.rides +
    "</b></span><span>Rules broken<b>" +
    save.violations +
    "</b></span></div>" +
    "</div>" +
    btn("driverProfile", "Driver profile") +
    btn("leaderboard", "🏆 Leaderboard") +
    "</section>";
  const profileButton = $("#driverProfile");
  profileButton.textContent = driverName();
  profileButton.title = "Edit driver name";
  profileButton.setAttribute("aria-label", "Edit driver name");
  on("driverProfile", () => openProfile(save, persist, home));
  on("leaderboard", openBoard);
  on("racingMode", () => racing(modal, beep));
  on("play", () => {
    const seed = Math.floor(Math.random() * 4294967296);
    // Paint the transition before Three.js builds the city on the main thread.
    app.innerHTML = '<div id="startingRide" role="status">Loading city…</div>';
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => start(3, 0, 0, true, seed));
    });
  });
}
function start(
  l: number,
  day = 0,
  target = 0,
  free = false,
  seed = day || Math.floor(Math.random() * 4294967296),
) {
  hush();
  cancelAnimationFrame(frame);
  modal.close();
  beep(260, 0.23, 600);
  const scale = tripScale(seed);
  if (BLOCK !== blockSize(scale)) {
    world?.dispose();
    world = undefined;
    configureCity(scale);
  }
  const assign = dispatch(seed);
  const party = free ? [] : assign(l, 8, false),
    best = assignedDistance(party),
    bestKm = party.reduce(
      (sum, p, i) =>
        sum +
        (dist(i ? party[i - 1].b : 8, p.a) + dist(p.a, p.b)) *
          blockSize(p.scale) *
          0.05,
      START_APPROACH * 0.05,
    ),
    limit = duration(l) + Math.ceil(bestKm * 5);
  let intercity = false,
    choosing = false;
  const active = () => party.find((p) => p.state !== 2);
  const destination = () => {
    const p = active();
    return p ? (p.state ? p.b : p.a) : -1;
  };

  const title = free ? "Free Ride" : day ? "Daily Jugaad" : titles[l - 1];
  app.innerHTML =
    '<section id="ride"><header><div class="row">' +
    btn("home", "⌂") +
    '<div><small><span id="region">LUCKNOW</span> • ' +
    (free ? "OPEN CITY" : day ? "DAILY" : "LEVEL " + l) +
    "</small><h2>" +
    title +
    '</h2></div></div><b id="timer"></b><div class="row">' +
    btn("regionMap", "Map · M") +
    btn("cameraMode", "FPP · C") +
    btn("help", "?") +
    btn("sound", save.sound ? "🔊" : "🔇") +
    btn("pause", "Ⅱ") +
    '<div id="dayClock"><span></span><time></time></div>' +
    '</div></header><div id="middle"><aside>' +
    (free
      ? '<div id="request">' +
        btn("findRide", "Find ride", "gold") +
        '<section id="rideChoice" hidden><b>Which ride do you want?</b><button id="local">Local<small>Stay in the city</small></button><button id="intercity">Intercity<small>Random destination</small></button><button id="cancelChoice">Back to driving</button></section></div><div class="card" id="p0" hidden></div>'
      : party
          .map((_, i) => '<div class="card" id="p' + i + '"></div>')
          .join("")) +
    '<div id="note"></div><div id="customerLine" hidden></div></aside><div id="board"><div id="cab"><span>FARE<b id="cabFare">₹0</b></span></div><div id="law"></div><div id="alerts" role="status" hidden></div><section id="workPanel" hidden><label id="repairQuote" hidden>Kitna repair karna hai? · ₹' +
    repairRate +
    ' / 1%<input type="range" name="health" aria-label="Health to restore" min="1" step="1"></label><button id="repair"></button></section><div id="serviceStatus" hidden role="status"><b></b><progress max="1"></progress></div><section id="pumpPanel" hidden><fieldset id="amounts"><legend></legend><input name="litres" type="range" aria-label="Petrol to add in litres" min="0.1" step="0.1" max="4.2" value="0.5"><div><span>0.1 L</span><span>Full</span></div></fieldset><button id="refuel"></button></section><canvas id="overlay" width="1512" height="972"></canvas><canvas id="radar" width="520" height="396"></canvas>' +
    speedometer() +
    '</div></div><footer><div id="autoHealth"><span>Auto health</span><b>100%</b><div role="meter" aria-label="Auto health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div></div><div id="fuel"><span>Petrol</span><b></b><progress aria-label="Petrol" max="4.2"></progress></div><div class="row">' +
    '<div id="pad">' +
    ["left", "right", "down", "up", "brake"]
      .map((k, i) => btn(k, ["◀", "▶", "▼", "▲", "■"][i]))
      .join("") +
    "</div>" +
    "</div></footer></section>";
  const board = $("#board"),
    canvas = $("#overlay") as HTMLCanvasElement,
    c = canvas.getContext("2d")!;
  if (!world)
    try {
      world = city();
    } catch {
      console.warn("Using canvas map");
    }
  if (world) board.prepend(world.canvas);

  const { car, move, animateHits, fall, shiftUp } = driver(),
    bots = fleet(l, day),
    keys = new Set<string>();
  // Keep local vehicle condition separate from challenge and racing sessions.
  const recovered = free && save.autoDamage >= 100;
  if (free) {
    car.damage = Math.min(99, save.autoDamage);
    car.dents = save.autoDents.map(
      (d: import("./bodywork").Dent | null) => d ?? undefined,
    );
  }
  function saveCondition() {
    if (!free) return;
    save.autoDamage = car.damage;
    save.autoDents = car.dents;
    persist();
  }
  const rules = violations();
  if (free) {
    $("#timer").classList.add("daily");
    $("#timer").innerHTML =
      '<span class="balances"><span>Total cash <strong id="cashBalance"></strong></span><span>Today <strong id="earnedToday"></strong><span id="targetText"></span></span></span><span class="track"><i id="targetFill"></i></span>';
  }
  const fuel = tank(save.litres),
    emptyKeys = new Set<string>();
  let pumps = stations(),
    workshops = garages(),
    repairFees = 0;
  const atPump = (sites = pumps) =>
    sites.some((site) => atServiceBay(car, site));
  const refill = $("#refuel") as HTMLButtonElement;
  const panel = $("#pumpPanel"),
    amounts = $("#amounts");
  $("#amounts legend").textContent = "Kitna daalun? · Petrol ₹" + price + "/L";
  const slider = amounts.querySelector("input")!;
  const selected = () =>
    slider.value === slider.max ? capacity : slider.valueAsNumber;
  function resetAmount() {
    slider.value = "0.5";
  }
  slider.oninput = () => refresh();
  slider.addEventListener(
    "wheel",
    (event) => {
      if (!event.deltaY) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.deltaY < 0) slider.stepUp();
      else slider.stepDown();
      refresh();
    },
    { passive: false },
  );
  let warning = "",
    warningEnd = 0,
    lowFuelUntil = 0,
    fuelWasLow = false;
  function warn(msg: string, seconds: number) {
    warning = msg;
    warningEnd = elapsed + seconds;
  }
  const stopped = () =>
    Math.abs(car.speed) < 0.03 && !keys.has("up") && !keys.has("down");
  const repair = $("#repair") as HTMLButtonElement;
  const workPanel = $("#workPanel"),
    quote = $("#repairQuote"),
    healthSlider = quote.querySelector("input")!;
  const serviceStatus = $("#serviceStatus");
  let job: ServiceJob | undefined;
  healthSlider.oninput = () => refresh();
  function beginJob(kind: ServiceJob["kind"], amount: number, cost: number) {
    if (job || cost > save.cash || cost <= 0) return;
    keys.clear();
    car.speed = 0;
    job = { kind, progress: 0, amount, cost };
    if (save.sound && typeof AudioContext !== "undefined")
      audio ??= new AudioContext();
    refresh();
  }
  function canRepair() {
    return (
      !job &&
      car.damage > 0 &&
      car.damage < 100 &&
      stopped() &&
      atPump(workshops) &&
      view === "follow" &&
      !over &&
      !modal.open &&
      !fareOpen &&
      !choosing &&
      !transfer &&
      !wait
    );
  }
  repair.onclick = () => {
    if (!canRepair()) return;
    if (quote.hidden) {
      quote.hidden = false;
      healthSlider.max = String(car.damage);
      healthSlider.value = String(
        Math.min(car.damage, Math.max(1, Math.floor(save.cash / repairRate))),
      );
      refresh();
      return;
    }
    const points = healthSlider.valueAsNumber;
    beginJob("repair", points, points * repairRate);
  };
  function completeRepair({ cost, amount }: ServiceJob) {
    const retained = (car.damage - amount) / car.damage;
    car.damage -= amount;
    if (!car.damage) car.dents.length = 0;
    else for (const dent of car.dents) if (dent) dent.depth *= retained;
    repairFees += cost;
    record(save, "repairs", cost);
    if (free) saveCondition();
    else persist();
    message =
      "Auto repaired · " + (100 - car.damage) + "% health · Paid ₹" + cost;
    alertUntil = elapsed + 3;
    beep(660, 0.18, 880);
    refresh();
  }
  function buyFuel() {
    if (
      job ||
      wait ||
      over ||
      choosing ||
      modal.open ||
      fareOpen ||
      transfer ||
      view !== "follow" ||
      !stopped() ||
      car.damage >= 100
    )
      return;
    const station = atPump();
    const cost = fuel.quote(station, selected());
    if (!cost || cost > save.cash) return;
    if (station)
      beginJob("fuel", Math.min(selected(), capacity - fuel.litres), cost);
    else completeFuel(false, 1);
  }
  function completeFuel(station: boolean, amount: number, deferred = false) {
    const before = fuel.litres;
    const cost = fuel.fill(station, amount);
    if (!cost) return;
    save.litres = fuel.litres;
    if (deferred) save.fuelDue += cost;
    else record(save, "petrol", cost);
    persist();
    resetAmount();
    message =
      (fuel.litres === capacity
        ? "Tank full"
        : "Petrol +" + Number((fuel.litres - before).toFixed(2)) + " L") +
      (deferred ? " · From future fares ₹" : " · Paid ₹") +
      cost;
    alertUntil = elapsed + 3;
    refresh();
  }
  refill.onclick = buyFuel;
  const rescue = document.createElement("button");
  rescue.id = "fuelAdvance";
  rescue.hidden = true;
  rescue.textContent = "Emergency 1 L · ₹" + delivery + " from future fares";
  panel.append(rescue);
  rescue.onclick = () => {
    if (
      !free ||
      rescue.hidden ||
      panel.hidden ||
      job ||
      fuel.litres ||
      !stopped() ||
      modal.open ||
      over ||
      view !== "follow" ||
      choosing ||
      fareOpen ||
      transfer ||
      wait
    )
      return;
    completeFuel(false, 1, true);
  };
  let transfer: Transfer | undefined;
  let fareOpen = false,
    remaining = 30,
    turn = seed % 8;
  const fare = document.createElement("section");
  fare.id = "quickFare";
  fare.hidden = true;
  $("#note").before(fare);
  const caption = $("#customerLine");
  const lines = dialogue();
  let hideVoice = 0;
  function say(cue: Cue, speaker: string) {
    if (!save.sound || !audio) return;
    const file = lines(cue, elapsed);
    if (!file) return;
    caption.textContent = "🔊  " + speaker;
    caption.hidden = false;
    clearTimeout(hideVoice);
    hideVoice = window.setTimeout(() => (caption.hidden = true), 3400);
    void speak(audio, file);
  }

  let people = pedestrians(0),
    ticket = "",
    ticketUntil = 0;
  const trace = [[car.x, car.z]];
  let alertUntil = 0,
    wreckTime = 0;
  let view = world ? (free ? "follow" : "street") : "map",
    orbit = 0.85,
    lastFinger = 0,
    displayAngle = 0;
  let cockpit = false;
  const atlas = mapView(canvas, () => project(car.x, car.z), paint);
  const mapButton = $("#regionMap");
  mapButton.hidden = !world;
  on("regionMap", () => {
    if (job || !world || over || modal.open || transfer || fareOpen || wait)
      return;
    keys.clear();
    switchView(view === "map" ? (free || begun ? "follow" : "street") : "map");
  });
  const cameraButton = $("#cameraMode");
  cameraButton.hidden = !world;
  cameraButton.title = "Switch first-person and chase views (C)";
  on("cameraMode", () => {
    if (over || modal.open || !world) return;
    cockpit = !cockpit;
    cameraButton.textContent = cockpit ? "Chase · C" : "FPP · C";
    switchView("follow");
  });
  function switchView(next: string) {
    view = world ? next : "map";
    atlas.open(view === "map" && !!world && !over);

    mapButton.textContent = view === "map" ? "Back · M" : "Map · M";
    $("#ride").dataset.view = view;
    $("#ride").classList.toggle("firstPerson", cockpit && view === "follow");
    refresh();
    paint();
  }
  let trafficTime = 0;
  let elapsed = 0,
    at = 8,
    history = [8],
    begun = false,
    over = false,
    dwell = 0,
    completedAt = -1;
  let block = -1,
    until = 0,
    eventIndex = 0,
    wait = false,
    earned = 0,
    points = 0,
    slow = traffic(l, day, 0),
    lastChange = 0;
  let message = target
    ? "Beat " + target + " points! "
    : day
      ? "Today’s challenge • "
      : "";
  message += "Follow the blue line to your customer.";
  if (l == 4) message += " Chai stalls slow the middle lane.";
  if (l == 7) message += " Avoid the school crowd.";
  const events =
    l == 10
      ? ["💃 🥁 🕺", "🚧"]
      : l == 9
        ? ["🚧"]
        : l == 6
          ? ["🐄"]
          : l == 7
            ? ["🎒"]
            : l == 5
              ? ["🚦"]
              : [];
  let destinationCity = -1;
  let booking: Offer | undefined,
    preview: (typeof party)[number] | undefined,
    expires = 0,
    roadFees = 0;
  const boardOffer = document.createElement("dialog");
  boardOffer.id = "booking";
  boardOffer.setAttribute("aria-label", "Intercity request");
  app.append(boardOffer);
  const weather = () =>
    ["Clear", "Rain", "Clear", "Fog"][
      (Math.floor(save.seconds / 120) + save.dayNumber - 1) % 4
    ];
  function nextOffer() {
    const here = cityId(car.x, car.z);
    const choices = cities
      .map((_, i) => i)
      .filter((i) => i !== here && i !== destinationCity);
    destinationCity = choices[Math.floor(Math.random() * choices.length)];
    intercity = true;
    const passenger = newRequest();
    preview = passenger;
    const bay = pickup(passenger);
    const pickupKm = routeKm(car, directions(car, passenger, block, slow));
    const departure = { ...bay, yaw: Math.atan2(bay.dz, bay.dx) };
    const rideKm = routeKm(
      departure,
      directions(departure, { ...passenger, state: 1 }, block, slow),
    );
    booking = quoteRide(
      passenger,
      pickupKm,
      rideKm,
      hourAt(save.seconds),
      Math.random() < 0.25,
    );
    expires = performance.now() + 30000;
    boardOffer.innerHTML = offerCard(
      passenger,
      booking,
      fuel.litres,
      weather(),
      save.mastery[booking.to],
    );
    if (!boardOffer.open) boardOffer.showModal();
    on("acceptTrip", () => {
      if (!booking || !preview) return;
      if (performance.now() >= expires) {
        nextOffer();
        return;
      }
      preview.fare = booking.fare;
      assignRequest(preview);
      preview = undefined;
      boardOffer.close();
      $("#cancelChoice").click();
    });
    on("rejectTrip", () => nextOffer());
    on("dismissTrip", () => dismissOffer(false));
    on("switchLocal", () => dismissOffer(true));
  }
  function dismissOffer(local: boolean) {
    preview = booking = undefined;
    intercity = false;
    boardOffer.close();
    $(local ? "#local" : "#cancelChoice").click();
  }
  boardOffer.oncancel = (e) => {
    e.preventDefault();
    dismissOffer(false);
  };
  function localize(p: (typeof party)[number]) {
    const here = Math.floor(p.a / 12);
    if (intercity) {
      p.from = cities[here].name;
      p.to = cities[Math.floor(p.b / 12)].name;
    } else if (here >= 2) {
      const places =
        here === 4
          ? ["Marble Market", "Fort Road", "Petha Lane", "Yamuna Bazaar"]
          : here === 2
            ? ["Johari Bazaar", "Kite Market", "Pottery Lane", "Pink Arcade"]
            : ["Kashi Bazaar", "Silk Market", "Music Lane", "Chai Gali"];
      p.from = places[p.a % 4];
      p.to = places[(p.b + 1) % 4];
      if (p.from === p.to) p.to = places[(p.a + 2) % 4];
    }
  }
  function newRequest() {
    const here = cityId(car.x, car.z),
      offset = here * 12;
    const distance = (i: number) =>
      Math.hypot(car.x - x(i + offset), car.z - z(i + offset));
    const nearest = ids.reduce((best, n) =>
      distance(n) < distance(best) ? n : best,
    );
    const p = assign(l, nearest, true)[0];
    p.scale = scale;
    p.a += offset;
    p.approachNode += offset;
    p.b = intercity
      ? destinationCity * 12 +
        (cities[destinationCity].center > cities[here].center ? 10 : 9)
      : p.b + offset;
    const next = replacement(p, car, block, ++turn, p);
    localize(next);
    return next;
  }
  function assignRequest(next: (typeof party)[number]) {
    party.splice(0, party.length, next);
    remaining = 30;
    dwell = 0;
    message = "Pick up " + next.name + " · " + next.from;
    alertUntil = elapsed + 2;
  }
  if (free) {
    function showChoices(open: boolean) {
      choosing = open;
      keys.clear();
      car.gear = 0;
      $("#findRide").hidden = open;
      $("#rideChoice").hidden = !open;
      $("#note").hidden = open;
      if (open) {
        const here = cities[cityId(car.x, car.z)].name;
        $("#local small").textContent = "Within " + here;
      }
      refresh();
      paint();
    }
    on("findRide", () => {
      if (!job && !active() && !over && !modal.open && !transfer)
        showChoices(true);
    });
    on("cancelChoice", () => showChoices(false));
    for (const id of ["local", "intercity"])
      on(id, () => {
        if (!choosing || active() || over || modal.open) return;
        intercity = id === "intercity";
        if (intercity) {
          nextOffer();
          return;
        }
        assignRequest(newRequest());
        showChoices(false);
      });
  }
  function press(k: string) {
    if (job || over || modal.open || choosing) return;
    if (fareOpen) return;
    if (k === "boost") {
      if (keys.has("up") && !keys.has("down") && !keys.has("brake")) shiftUp();
      return;
    }
    if (k === "down" || k === "brake") car.gear = 0;
    keys.add(k);
    if (view !== "follow" && world) switchView("follow");
    if (!begun && (k === "up" || k === "down")) {
      begun = true;
      beep(130, 0.35, 315);
    }
  }
  const controls: Record<string, string> = {
    KeyW: "up",
    ArrowUp: "up",
    KeyS: "down",
    ArrowDown: "down",
    KeyA: "left",
    ArrowLeft: "left",
    KeyD: "right",
    ArrowRight: "right",
    Space: "brake",
  };
  for (const k of new Set(Object.values(controls))) {
    const el = $("#" + k);
    el.onpointerdown = (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      press(k);
    };
    el.onlostpointercapture = () => release(k);
    el.oncontextmenu = (e) => e.preventDefault();
  }
  controls.KeyE = "boost";
  window.onkeyup = (e) => {
    release(controls[e.code]);
  };
  function release(k: string) {
    if (k === "up") car.gear = 0;
    keys.delete(k);
  }
  window.onblur = () => {
    keys.clear();
    car.gear = 0;
    if (begun) pause();
  };
  function pause(help = false) {
    if (over || modal.open || boardOffer.open) return;
    persist();
    keys.clear();
    car.gear = 0;
    serviceAudio(undefined, null, 0);
    hush();
    const goal = targetFor(save.dayNumber);
    const guide = (title: string, body: string) =>
      "<details><summary>" + title + "</summary>" + body + "</details>";
    const keysList = [
      ["W / ↑", "Accelerate"],
      ["S / ↓", "Brake, then reverse"],
      ["A D / ← →", "Steer"],
      ["Space", "Brake"],
      ["E", "Boost by 5 km/h"],
      ["M", "Map"],
      ["C", "Switch camera"],
      ["F", "Pay for petrol"],
      ["R", "Estimate / confirm repair"],
      ["H", "Horn"],
      ["L", "Toggle headlights"],
      ["P / Esc", "Pause or resume"],
    ];
    popup(
      "Pit stop",
      `
    <div id="pit">
    <div class="pitTop"><span>${locationName(car.x, car.z)} · DAY ${save.dayNumber}</span><time>${timeText(save.seconds)}</time></div>
    <section id="pitOverview">
      <div class="pitCash"><span>Cash balance</span><b>${rupees(save.cash)}</b></div>${save.fuelDue ? '<div class="pitGoal">Emergency fuel due ' + rupees(save.fuelDue) + "</div>" : ""}
      <div class="pitGoal"><span>Daily target</span><b>${rupees(save.fares)} / ${rupees(goal)}</b></div>
      <progress aria-label="Daily earnings" value="${save.fares}" max="${goal}"></progress>
    </section>
    <section id="pitGuide" hidden>
      ${guide("Driving controls", '<div class="keyList">' + keysList.map(([key, action]) => "<kbd>" + key + "</kbd><span>" + action + "</span>").join("") + "</div><p>Hold W for 25 km/h. Tap E to reach 70 km/h. Braking or releasing W resets your boost.</p>")}
      ${guide("Pickups and fares", "<p>Choose Find ride. Follow blue to pick up and green to drop off. Stop in the centre of the pickup bay for a ₹15 tip.</p><p>Local pickups and open intercity offers refresh every 30 seconds. Reject to see another offer. Accept locks in your intercity fare.</p><p>Night fares rise 25% from 10 PM to 6 AM. Avoid crashes and fines to keep the 30% VIP premium and earn the ₹100 intercity bonus.</p>")}
      ${guide("Auto repairs", "<p>Find a blue wrench on the map. Pull off the road and stop in the marked workshop bay. Press R for an estimate, choose how much health to restore, then press R to confirm. Repairs cost ₹" + repairRate + " per missing health point and remove dents.</p>")}
      ${guide("Petrol and daily costs", "<p>Pull off the road and stop in the marked petrol bay. Choose an amount and press F. Petrol costs ₹" + price + "/L. Emergency delivery costs ₹" + delivery + " for 1 L.</p><p>Highway tolls cost ₹" + toll + ". Each day lasts 12 minutes. At 6 AM you pay ₹" + food + " for food and ₹" + rent + " for auto rent.</p>")}
      ${guide("Road rules", "<p>Keep left. Slow for amber, stop on red and yield to pedestrians. Stay under 40 km/h near schools and hospitals.</p><p>Speeding or driving on the wrong side costs ₹10. Running a red light or hitting a pedestrian costs ₹20. Hitting a vehicle or pedestrian also costs 2% of your fare.</p><p>Brake earlier in rain and fog. Slow before turns to avoid tipping. Zero health ends your run.</p>")}
      ${guide("Driver profile and city mastery", "<p>" + rideCount(save.rides) + " completed · " + save.violations + " violations</p><p>Complete 3 drop-offs per city.</p>" + cities.map((c, i) => '<div class="pitGoal">' + c.name + "<b>" + (save.mastery[i] >= 3 ? "★ Mastered" : save.mastery[i] + " / 3") + "</b></div>").join(""))}
    </section>
    <button id="resume"><span aria-hidden="true">▶</span> Resume</button>
    <div class="pitLinks"><button id="retry">Restart</button><button id="exit">Main menu</button><button id="pitHelp">Help</button></div>
    </div>`,
    );
    const toggleGuide = (visible: boolean) => {
      $("#pitOverview").hidden = visible;
      $("#pitGuide").hidden = !visible;
      $("#pitHelp").textContent = visible ? "Back" : "Help";
      modal.querySelector("h2")!.textContent = visible
        ? "How to play"
        : "Pit stop";
      modal.scrollTop = 0;
    };
    toggleGuide(help);
    on("pitHelp", () => toggleGuide($("#pitGuide").hidden));
    on("resume", () => modal.close());
    on("retry", () => start(l, day, target, free, target ? seed : undefined));
    on("exit", home);
  }
  $("#home").title = "End ride and return to main menu";
  $("#home").setAttribute("aria-label", "Home");
  $("#pause").title = "Pause (P / Esc)";
  $("#pause").setAttribute("aria-label", "Pause");
  on("home", () => {
    persist();
    home();
  });
  on("help", () => pause(true));
  on("pause", () => pause());
  on("sound", sound);
  let manualLights: boolean | undefined;
  function lightsOn() {
    const hour = hourAt(save.seconds);
    return manualLights ?? (hour < 7 || hour >= 17 || weather() !== "Clear");
  }
  window.onkeydown = (e) => {
    if (
      modal.open &&
      modal.querySelector("#pit") &&
      (e.code === "Escape" || e.code === "KeyP")
    ) {
      e.preventDefault();
      if (!e.repeat) modal.close();
      return;
    }
    if (over || modal.open || boardOffer.open) return;
    if (choosing) {
      if (!e.repeat) {
        if (e.key === "1") $("#local").click();
        if (e.key === "2") $("#intercity").click();
        if (e.key === "Escape") $("#cancelChoice").click();
      }
      return;
    }
    if (fareOpen && ["1", "2"].includes(e.key)) {
      if (!e.repeat)
        document
          .getElementById(e.key === "1" ? "acceptFare" : "counterFare")
          ?.click();
      return;
    }
    if (
      e.target instanceof HTMLInputElement &&
      (e.target.name === "litres" || e.target.name === "health") &&
      (e.code.startsWith("Arrow") || e.code === "Space")
    )
      return;
    if (e.code === "KeyR" && !e.repeat) {
      repair.click();
      return;
    }
    if (e.code === "KeyF" && !e.repeat) {
      buyFuel();
      return;
    }
    if (controls[e.code]) {
      e.preventDefault();
      if (!e.repeat) press(controls[e.code]);
      return;
    }
    if (e.repeat) return;
    if (e.code === "KeyP" || e.code === "Escape") pause();
    if (e.code === "KeyM") mapButton.click();
    if (e.code === "KeyC") cameraButton.click();
    if (view !== "map" || !world) {
      if (e.code === "KeyH") {
        if (dancing) tapDrum();
        else {
          beep(405, 0.39, 384);
          beep(508, 0.34, 485);
        }
      }
      if (e.code === "KeyL") {
        manualLights = !lightsOn();
        paint();
      }
    }
  };
  document.onvisibilitychange = () => {
    if (document.hidden && begun) pause();
  };
  const X = (i: number) => project(x(i), z(i))[0],
    Y = (i: number) => project(x(i), z(i))[1];
  board.onpointerdown = (e) => {
    if (view !== "street" || e.button !== 0) return;
    const radarBox = $("#radar").getBoundingClientRect();
    if (e.clientX <= radarBox.right && e.clientY <= radarBox.bottom) return;
    board.setPointerCapture(e.pointerId);
    lastFinger = e.clientX;
  };
  board.onpointermove = (e) => {
    if (view !== "street" || !board.hasPointerCapture(e.pointerId)) return;
    orbit += (lastFinger - e.clientX) * 0.009;
    lastFinger = e.clientX;
    paint();
  };
  function routeKm(start: { x: number; z: number }, points: number[][]) {
    let { x, z } = start,
      total = 0;
    for (const [a, b] of points) {
      total += Math.hypot(x - a, z - b);
      x = a;
      z = b;
    }
    return total * 0.05;
  }
  function refresh() {
    $("#ride").dataset.weather = weather();
    $("#region").textContent =
      locationName(car.x, car.z) +
      (weather() === "Clear" ? "" : " · " + weather().toUpperCase());
    if (free) {
      $("#ride h2").textContent = active()
        ? intercity
          ? "Intercity"
          : "Local ride"
        : "Free Ride";
      $("#request").hidden =
        !!job || !!active() || fareOpen || !!transfer || over;
      $("#p0").hidden = !active() || choosing;
      if (choosing) return;
    }
    $("#dayClock span").textContent = "DAY " + save.dayNumber;
    $("#dayClock time").textContent = timeText(save.seconds);
    const goal = targetFor(save.dayNumber);
    if (free) {
      $("#cashBalance").textContent = rupees(save.cash);
      $("#earnedToday").textContent = rupees(save.fares);
      $("#targetText").textContent =
        " / " + rupees(goal) + (save.fares >= goal ? " ✓" : "");
      $("#targetFill").style.width =
        Math.min(100, (save.fares / goal) * 100) + "%";
    } else
      $("#timer").textContent = clock(Math.max(0, Math.ceil(limit - elapsed)));
    $("#note").textContent =
      block >= 0
        ? events[eventIndex - 1] +
          " Lane closed • " +
          Math.ceil(until - elapsed) +
          "s · " +
          message
        : message;
    party.forEach((p, i) => {
      const box = $("#p" + i);
      box.hidden = free ? !active() : p !== (active() ?? party.at(-1));
      if (box.hidden) return;
      box.style.borderLeft = "6px solid " + colors[i];
      box.innerHTML =
        '<b style="color:' +
        colors[i] +
        '">' +
        (free ? "" : i + 1 + "/" + party.length + " · ") +
        p.name +
        "</b> <span>" +
        (p.state == 2 ? "✅" : p.mood > 75 ? "😊" : p.mood > 40 ? "😐" : "😠") +
        "</span><div>" +
        (p.state == 2
          ? "Delivered · ₹" + payment(p).total
          : p.state
            ? (transfer
                ? transfer.exit
                  ? "Getting out"
                  : "Boarding"
                : "On board") +
              " · ₹" +
              (p.fare - payment(p).deduction).toFixed(2) +
              " → " +
              p.to
            : fareOpen
              ? "Agree fare"
              : "Pick up · " +
                p.from +
                (booking
                  ? " → " + p.to + " · ₹" + p.fare
                  : " · " + Math.ceil(remaining) + "s")) +
        (p.state === 1 ? "<br>Remaining · " : "<br>Est. trip · ") +
        (p.state === 1
          ? routeKm(car, directions(car, p, block, slow))
          : (booking?.trip ??
            (dist(p.a, p.b) + p.setback - 0.27) * blockSize(p.scale) * 0.05)
        ).toFixed(1) +
        " km" +
        (booking
          ? "<br>" +
            (booking.premium ? "VIP · " : "") +
            (booking.clean
              ? "₹100 safe ride bonus available"
              : booking.vip
                ? "VIP premium and bonus lost"
                : "Safe ride bonus lost")
          : "") +
        (p.impacts ? " · −" + payment(p).cut + "% fare" : "") +
        '</div><meter min="0" max="100" value="' +
        p.mood +
        '"></meter>';
    });
    const customer = active();
    $("#cabFare").textContent =
      "₹" +
      (customer?.state === 1
        ? Math.round(customer.fare - payment(customer).deduction)
        : 0);
    const ahead = approach(car),
      light = ahead ? signal(ahead, trafficTime) : null;
    const crossing = crossingAhead(car, people, Math.max(6, car.speed * 1.2));
    const warnings = coaching(car, crossing, ahead, trafficTime);
    const headingX = Math.cos(car.yaw),
      headingZ = Math.sin(car.yaw);
    const limitKph = speedLimit(car),
      zone = zoneAt(car.x, car.z);
    $("#speedGauge").classList.toggle(
      "speeding",
      car.speed * 6 > limitKph + 0.5,
    );
    $("#law").innerHTML =
      (zone
        ? '<span class="limit">' +
          limitKph +
          '</span><div><b class="area">' +
          zone.name +
          " zone</b>"
        : "<div>") +
      (light
        ? '<b class="' +
          light.color +
          '">' +
          { red: "STOP", amber: "SLOW", green: "GO" }[light.color] +
          " · " +
          light.seconds +
          "s</b>"
        : "") +
      "</div>";
    const approaching = active();
    if (approaching && !transfer && !fareOpen) {
      const bay = stopBay(approaching),
        ahead = (bay.x - car.x) * headingX + (bay.z - car.z) * headingZ;
      if (
        car.speed > 0.35 &&
        ahead >= 0 &&
        ahead < car.speed ** 2 / 30 + 2.2 &&
        Math.hypot(bay.x - car.x, bay.z - car.z) < 6
      )
        warnings.push(
          approaching.state
            ? "Brake now · Drop-off bay"
            : "Brake now · Pickup bay",
        );
    }
    serviceStatus.hidden = !job || view !== "follow";
    if (job) {
      const flow = Math.min(1, Math.max(0, (job.progress - 0.25) * 2));
      const desc =
        job.kind === "repair"
          ? "Repairing · +" + Math.round(job.amount * flow) + "%"
          : "Refuelling · " + (job.amount * flow).toFixed(2) + " L";
      $("#serviceStatus b").textContent =
        desc +
        " · ₹" +
        (job.kind === "repair"
          ? Math.round(job.amount * flow) * repairRate
          : Math.round(job.cost * flow));
      serviceStatus.querySelector("progress")!.value = job.progress;
    }
    workPanel.hidden = !canRepair();
    if (workPanel.hidden) {
      quote.hidden = true;
      repair.disabled = false;
    } else {
      const points = healthSlider.valueAsNumber;
      repair.textContent = quote.hidden
        ? "R · Repair estimate"
        : "R · Restore " + points + "% · ₹" + points * repairRate;
      repair.disabled = !quote.hidden && points * repairRate > save.cash;
      if (repair.disabled)
        repair.textContent =
          "Need ₹" + points * repairRate + " · Insufficient cash";
    }
    const atStation = atPump();
    panel.hidden =
      !!job ||
      wait ||
      !stopped() ||
      !fuel.quote(atStation) ||
      view !== "follow" ||
      !!transfer ||
      fareOpen ||
      choosing ||
      over ||
      car.damage >= 100;
    amounts.hidden = !atStation;
    if (panel.hidden || amounts.hidden) resetAmount();
    if (!panel.hidden && !amounts.hidden) {
      const room = capacity - fuel.litres;
      const max = String(Math.max(1, Math.ceil((room - 0.009999) * 10)) / 10);
      if (slider.max !== max) slider.max = max;
      slider.disabled = slider.max === slider.min;
      const full = Number(room.toFixed(2)) + " L";
      $("#amounts span:first-child").textContent = slider.disabled
        ? ""
        : "0.1 L";
      $("#amounts span:last-child").textContent = "Full · " + full;
      slider.setAttribute(
        "aria-valuetext",
        slider.value === slider.max ? "Full · " + full : slider.value + " L",
      );
    }
    const cost = fuel.quote(atStation, selected());
    const offer = atStation
      ? "F · Fill " +
        Number(Math.min(selected(), capacity - fuel.litres).toFixed(2)) +
        " L · ₹" +
        cost
      : "F · Emergency 1 L · ₹" + delivery;
    refill.disabled = cost > save.cash;
    const label = refill.disabled
      ? "Need ₹" + cost + " · Insufficient cash"
      : offer;
    if (refill.textContent !== label) refill.textContent = label;
    rescue.hidden =
      !free ||
      !!fuel.litres ||
      save.cash >= (atStation ? price * 0.1 : delivery);
    refill.hidden = !rescue.hidden;
    const pct = Math.ceil((fuel.litres / capacity) * 100);
    const gauge = $("#fuel progress") as HTMLProgressElement;
    if (gauge.value !== fuel.litres) {
      gauge.max = capacity;
      gauge.value = fuel.litres;
      $("#fuel b").textContent = pct + "%";
      $("#fuel").classList.toggle("low", pct <= 20);
    }
    // Keep the gauge highlighted, but announce low fuel once per tank threshold.
    const low = pct <= 20 && fuel.litres > 0;
    if (low && !fuelWasLow) lowFuelUntil = elapsed + 3;
    fuelWasLow = low;
    const alerts = $("#alerts");
    const fine = ticketUntil > elapsed;
    const messageText = fine
      ? ticket
      : (warningEnd > elapsed ? warning : "") ||
        warnings[0] ||
        (!fuel.litres
          ? "Out of petrol"
          : low && !atStation && lowFuelUntil > elapsed
            ? "Low petrol · M for stations"
            : "");
    if (
      alerts.textContent !== messageText ||
      !!alerts.querySelector(".fine") !== fine
    ) {
      alerts.replaceChildren();
      if (messageText) {
        const item = document.createElement("strong");
        if (fine) item.className = "fine";
        item.textContent = messageText;
        alerts.append(item);
      }
      alerts.hidden = !messageText;
    }
    const speed = Math.min(70, Math.abs(car.speed) * 6);
    $("#speedGauge").textContent = String(Math.round(speed));
    $(".dial").classList.toggle("fast", car.speed * 6 > limitKph + 0.5);
    $("#velocityArc").setAttribute("stroke-dasharray", speed + " 70");
    $("#needle").setAttribute(
      "transform",
      "rotate(" + ((speed * 240) / 70 - 120) + " 100 100)",
    );
    $("#limitMark").style.display = zone ? "" : "none";
    if (zone)
      $("#limitMark").setAttribute(
        "transform",
        "rotate(" + ((limitKph * 240) / 70 - 120) + " 100 100)",
      );
    $("#gear").textContent =
      car.speed < -0.05 ? "R" : speed < 0.3 ? "N" : "D" + (car.gear + 1);
    const health = 100 - car.damage;
    const meter = $("#autoHealth [role=meter]");
    if (meter.getAttribute("aria-valuenow") !== String(health)) {
      meter.setAttribute("aria-valuenow", String(health));
      $("#autoHealth b").textContent = health + "%";
      $("#autoHealth i").style.width = health + "%";
      $("#autoHealth").dataset.level =
        health <= 25 ? "critical" : health <= 50 ? "low" : "healthy";
    }
    if (!wait && elapsed >= alertUntil)
      $("#note").textContent =
        (target ? "Beat " + target + " points! " : "") +
        (matchMedia("(pointer:coarse)").matches
          ? "Hold ▲ to drive, ▼ to reverse, ◀ ▶ to steer, ■ to brake."
          : "WASD to drive · Tap E to shift up · Space to brake.") +
        (active()?.state
          ? " Follow green to the drop-off."
          : active()
            ? " Follow blue to your pickup."
            : "");
    if (begun && !wait && elapsed >= alertUntil) {
      const cue = turnCue(car, directions(car, active(), block, slow));
      if (cue)
        $("#note").textContent =
          cue + " · " + (active()?.state ? "Drop-off" : "Pickup");
    }
    const passenger = active();
    if (passenger && !passenger.state && !wait && elapsed >= alertUntil) {
      const bay = pickup(passenger);
      const ahead = (bay.x - car.x) * headingX + (bay.z - car.z) * headingZ,
        distance = Math.hypot(car.x - bay.x, car.z - bay.z);
      if (distance < 22 && ahead > 0)
        $("#note").textContent =
          distance < car.speed ** 2 / 30 + 2.2
            ? "Brake now · Pickup bay"
            : "Pull left into the blue bay · ₹15 for a centered stop";
    }
    const near = nearby();
    if (near && !wait && !over)
      $("#note").textContent =
        (Math.abs(car.speed) > 0.35 || keys.has("up") || keys.has("down")
          ? "Brake to "
          : "Stopping to ") +
        (near.state ? "drop off " : "pick up ") +
        near.name +
        " · " +
        (near.state ? near.to : near.from);
    if (forest(car.x, car.z) && elapsed >= alertUntil)
      $("#note").textContent =
        highway(car.x, car.z)!.name +
        " · " +
        cities[
          (highway(car.x, car.z)!.vertical
            ? Math.sin(car.yaw)
            : Math.cos(car.yaw)) > 0
            ? highway(car.x, car.z)!.east
            : highway(car.x, car.z)!.west
        ].name +
        " ahead";
    if (transfer)
      $("#note").textContent =
        transfer.rider.name +
        (transfer.exit ? " is getting out." : " is taking a seat.");
  }
  function arrive(node: number) {
    at = node;
    history.push(node);
    if (free && history.length > 200) history.shift();
  }
  function nearby() {
    const p = active();
    return p && bayError(p, car) <= 1 ? p : undefined;
  }
  let fareTicket: ReturnType<typeof startRanked> = null;
  function negotiate(p: (typeof party)[number]) {
    keys.clear();
    car.gear = 0;
    car.speed = 0;
    const deal = bargain(p);
    fareOpen = true;
    $("#note").hidden = true;
    fare.hidden = false;
    function agree(price: number) {
      fareOpen = false;
      fare.hidden = true;
      fare.replaceChildren();
      $("#note").hidden = false;
      p.fare = price;
      p.state = 1;
      if (free) fareTicket = startRanked();
      transfer = transferAt(p, car, false);
      if (price > deal.offer) say("counter", "Raju");
      message = "Raju · ₹" + price + " pakka! Baithiye, chalte hain.";
      alertUntil = elapsed + 3;
      beep(480, 0.28, 880);
      refresh();
    }
    if (booking) {
      agree(p.fare);
      return;
    }
    function show(counter: boolean) {
      const price = counter ? deal.counter : deal.offer;

      fare.innerHTML =
        '<div class="fareDest">' +
        p.to +
        " · Meter ₹" +
        deal.quote +
        '</div><div class="quickBid">' +
        (counter ? deal.reply : deal.bid) +
        "</div>" +
        (p.precision ? "<small>Perfect stop · +₹15</small>" : "") +
        '<div class="quickActions">' +
        btn(
          "acceptFare",
          (counter ? "1  Chalo ₹" : "1  Accept ₹") + price,
          "gold",
        ) +
        (counter ? "" : btn("counterFare", "2  Counter ₹" + deal.counter)) +
        "</div>";
      on("acceptFare", () => agree(price));
      if (!counter) on("counterFare", () => show(true));
    }
    show(false);
  }
  // Resize only between assignments, preserving the lane offset and map trace.
  function nextStreets(origin: number) {
    const rider = active();
    if (!rider || blockSize(rider.scale) === BLOCK) return;
    const dx = car.x - x(origin),
      dz = car.z - z(origin),
      ratio = blockSize(rider.scale) / BLOCK;
    configureCity(rider.scale);
    pumps = stations();
    workshops = garages();
    car.x = x(origin) + dx;
    car.z = z(origin) + dz;
    for (const point of trace) {
      point[0] *= ratio;
      point[1] *= ratio;
    }
    resizeFleet(bots, l, day);
    people = pedestrians(trafficTime);
    if (world) {
      world.canvas.remove();
      world.dispose();
      world = city();
      board.prepend(world.canvas);
    }
  }
  function service(p: (typeof party)[number]) {
    if (p.state === 0) {
      p.precision = bayError(p, car) < 0.43 ? 15 : 0;
      negotiate(p);
      return;
    }
    p.state = 2;
    remaining = 30;
    caption.hidden = true;
    const { bonus, tip, deduction, total } = payment(p);
    const safe = booking?.clean ? 100 : 0;
    const fare = Math.round((total + safe) * 100) / 100;
    const destination = Math.floor(p.b / 12);
    const mastered = ++save.mastery[destination] === 3;
    earned = Math.round((earned + fare) * 100) / 100;
    points += 500 + (bonus ? 350 : 0) + (p.mood >= 95 ? 100 : 0);
    message =
      p.name +
      " · “" +
      bargain(p).bye +
      "” ₹" +
      p.fare +
      " fare" +
      (deduction ? " − ₹" + deduction.toFixed(2) + " crash deduction" : "") +
      " + ₹" +
      bonus +
      " bonus + ₹" +
      tip +
      " tip = ₹" +
      fare;
    if (booking)
      message =
        p.to +
        " · " +
        rupees(fare) +
        " earned" +
        (safe ? " incl. ₹100 safe ride bonus" : "");
    if (mastered) message += " · ★ " + cities[destination].name + " mastered!";
    booking = undefined;
    record(save, "fares", fare);
    if (free && save.fuelDue > 0) {
      const payment = Math.min(save.fuelDue, fare);
      record(save, "petrol", payment);
      save.fuelDue = Math.round((save.fuelDue - payment) * 100) / 100;
      message += " · Emergency fuel −" + rupees(payment);
    }
    if (free) {
      finishFare(fareTicket, fare);
      fareTicket = null;
    }
    persist();
    nextStreets(p.b);
    beep(890, 0.35, 1550);
    alertUntil = elapsed + 4;
    if (free) {
      party.length = 0;
      intercity = false;
    } else if (party.every((r) => r.state === 2)) {
      completedAt = elapsed;
    }
    refresh();
  }
  function roadblock(next: number) {
    hush();
    block = edge(at, next);
    keys.clear();
    car.gear = 0;
    car.speed = 0;
    const kind = events[eventIndex++],
      wedding = kind.includes("🥁");
    until = elapsed + (wedding ? 10 : 7);
    beep(250, 0.45, 80);
    message = "Choose a different road.";
    paint();
    popup(
      wedding ? "Arey bhai! Baraat aa gayi!" : kind + " Road blocked!",
      "<p>" +
        (wedding
          ? "Shaadi unki hai, late hum ho rahe hain!"
          : "Aage rasta band hai!") +
        "</p><p>Wait " +
        (wedding ? 10 : 7) +
        ' seconds or follow the detour on your mini-map.</p><div class="row">' +
        btn("wait", "Wait") +
        btn("detour", "Take detour", "gold") +
        (wedding ? btn("dance", "🥁 Dance") : "") +
        "</div>",
    );
    on("wait", () => {
      modal.close();
      wait = true;
      message = "Waiting for the lane to clear.";
      switchView("follow");
    });
    on("detour", () => {
      modal.close();
      switchView("follow");
      message = "Detour marked on the mini-map.";
      alertUntil = elapsed + 2;
    });
    if (wedding)
      on("dance", () => {
        modal.close();
        wait = true;
        dancing = true;
        switchView("follow");
        message = "Tap the drum on each beat!";
        $("#pad").after(drum);
      });
    refresh();
  }
  let dancing = false,
    beat = -1,
    hits = 0,
    lastHit = -1;
  const drum = document.createElement("button");
  drum.textContent = "🥁";
  drum.title = "Tap drum (H)";
  drum.onclick = tapDrum;
  function tapDrum() {
    if (beat != lastHit && elapsed % 1 < 0.45) {
      hits++;
      lastHit = beat;
      message = hits + " / 4 beats!";
      beep(300);
    }
  }
  function updateShift(dt: number) {
    const previous = save.seconds;
    const report = advanceDay(save, dt);
    if (!report) {
      if (Math.floor(previous / 5) !== Math.floor(save.seconds / 5)) persist();
      return false;
    }
    persist();
    keys.clear();
    car.gear = 0;
    hush();
    const line = (name: string, value: number) =>
      "<div><span>" + name + "</span><b>" + rupees(value) + "</b></div>";
    popup(
      "Day " +
        report.dayNumber +
        " · " +
        (report.met ? "Target reached!" : "Target missed"),
      "<p>" +
        rideCount(report.ridesToday) +
        " · " +
        rupees(report.fares) +
        " of " +
        rupees(report.target) +
        " earned</p>" +
        '<section class="ledger">' +
        line("Fares and tips", report.fares) +
        line("Petrol", -report.petrol) +
        line("Auto repairs", -report.repairs) +
        line("Highway tolls", -report.tolls) +
        line("Traffic fines", -report.fines) +
        line("Food", -food) +
        line("Auto rent", -rent) +
        line("Net earnings", report.net) +
        line("Cash balance", report.cash) +
        "</section>" +
        "<p>Next target " +
        rupees(targetFor(save.dayNumber)) +
        "</p>" +
        btn("nextDay", "Start day " + save.dayNumber, "gold"),
    );
    on("nextDay", () => {
      modal.close();
      refresh();
    });
    return true;
  }
  function stepTraffic(step: number) {
    trafficTime += step;
    people = pedestrians(trafficTime);
    animateHits(people, step);
    trafficStep(bots, step, block, car, trafficTime, people);
  }
  function tick(dt: number) {
    if (modal.open || over || choosing || fareOpen || (world && view === "map"))
      return;
    // Pause the trip clock during service, while the street keeps moving.
    if (job || transfer || (!begun && free && world)) {
      for (let left = dt; left > 1e-9; left -= 1 / 60)
        stepTraffic(Math.min(left, 1 / 60));
    }
    if (job) {
      job.progress = Math.min(
        1,
        job.progress + dt / (job.kind === "repair" ? 3.6 : 3.2),
      );
      serviceAudio(save.sound ? audio : undefined, job.kind, job.progress);
      if (job.progress >= 1) {
        const completed = job;
        job = undefined;
        serviceAudio(undefined, null, 0);
        if (completed.kind === "repair") completeRepair(completed);
        else completeFuel(true, completed.amount);
      }
      return;
    }
    if (!begun) {
      // Animate traffic while parked without starting the shift or spending fuel.
      if (free && world) elapsed += dt;
      if (keys.has("left") || keys.has("right"))
        move(dt, keys, bots, block, slow);
      return;
    }
    // Hold the vehicle and trip clock until the passenger clears the door.
    if (transfer) {
      transfer.age += dt;
      if (transfer.age >= transfer.duration) {
        const { rider, exit } = transfer;
        transfer = undefined;
        if (exit) service(rider);
        refresh();
      }
      return;
    }
    if (updateShift(dt)) return;
    elapsed += dt;
    let waiting = active();
    if (
      free &&
      !intercity &&
      waiting?.state === 0 &&
      !forest(car.x, car.z) &&
      cityId(car.x, car.z) !== Math.floor(waiting.a / 12)
    ) {
      assignRequest(newRequest());
      waiting = active();
    }
    if (
      !intercity &&
      waiting?.state === 0 &&
      !forest(car.x, car.z) &&
      !wait &&
      car.damage < 100 &&
      !(nearby() && Math.abs(car.speed) < 0.35)
    ) {
      remaining -= dt;
      if (remaining <= 0) {
        let next;
        next = replacement(waiting, car, block, ++turn);
        if (next.name === waiting.name)
          next = replacement(waiting, car, block, ++turn);
        localize(next);
        party[party.indexOf(waiting)] = next;
        remaining = 30;
        caption.hidden = true;
        hush();
        message = "New pickup · " + next.name + " at " + next.from;
        alertUntil = elapsed + 3;
      }
    }

    if (car.damage >= 100) {
      fall(dt);
      wreckTime += dt;
      if (wreckTime >= 1.8) finish(false);
      return;
    }
    if (completedAt >= 0 && elapsed - completedAt > 0.85) {
      finish(true);
      return;
    }
    if (!free && completedAt < 0 && elapsed >= limit) {
      finish(false);
      return;
    }
    if (Math.floor(elapsed / 15) != lastChange) {
      lastChange++;
      slow = traffic(l, day, elapsed);
      if (elapsed >= alertUntil)
        message = "Traffic changed! Check the coloured lanes.";
    }
    if (block >= 0 && elapsed >= until) {
      drum.style.background = "";
      if (hits >= 4)
        party.forEach((p) => {
          if (p === active()) p.mood = Math.min(100, p.mood + 20);
        });
      block = -1;
      if (wait) switchView("follow");
      wait = dancing = false;
      drum.remove();
      message = hits >= 4 ? "Wah! +20 patience" : "Road clear!";
    }
    if (dancing && beat != Math.floor(elapsed)) {
      beat = Math.floor(elapsed);
      beep(170, 0.22, 45);
      drum.style.background = "#ffcc00";
    }
    if (dancing && elapsed % 1 > 0.45) drum.style.background = "";
    for (const p of party)
      if (!free && p === active()) {
        p.mood -= ((dt * 100) / p.limit) * (wait ? 1.5 : p.state ? 0.82 : 1);
        if (p.mood <= 0) {
          message = p.name + " cancelled the ride.";
          finish(false);
          return;
        }
      }
    for (let left = dt; left > 0; left -= 1 / 60) {
      const step = Math.min(left, 1 / 60);
      stepTraffic(step);
      const t = trafficTime;
      if (wait) continue;
      const before = { ...car };
      if (!fuel.litres) car.speed = 0;
      const hit = move(
        step,
        fuel.litres ? keys : emptyKeys,
        bots,
        block,
        slow,
        people,
        weather() === "Rain",
      );
      const plaza = crossing(before, car);
      if (plaza) {
        roadFees += toll;
        record(save, "tolls", toll);
        persist();
        message = plaza.name + " · Toll paid ₹" + toll;
        alertUntil = elapsed + 3;
      }
      fuel.consume(car.distance - before.distance);
      save.litres = fuel.litres;
      if (car.damage !== before.damage) saveCondition();
      const aboard = active();
      if (!wait && car.damage < 100 && !car.tipped) {
        if (
          (hit === "crash" ||
            hit === "divider" ||
            hit === "barrier" ||
            hit === "wall") &&
          car.damage - before.damage >= 12
        )
          say("damage", "Raju");
        else if (
          !hit &&
          aboard?.state === 1 &&
          Math.abs(before.roll) < 0.21 &&
          Math.abs(car.roll) >= 0.21
        )
          say("tilt", aboard.name);
        else if (
          !hit &&
          car.speed >= 8 &&
          bots.some((bot) => closePass(car, bot, step))
        )
          say("pass", "Nearby driver");
      }
      const previousFines = rules.fines;
      const charge = rules.check(before, car, t, step, hit === "pedestrian");
      if (
        booking?.clean &&
        (charge ||
          hit === "crash" ||
          hit === "pedestrian" ||
          hit === "wall" ||
          hit === "barrier" ||
          hit === "divider")
      ) {
        booking.clean = false;
        if (booking.vip) {
          const passenger = active()!;
          passenger.fare = booking.standard;
          booking.premium = false;
        }
      }
      if (charge) {
        record(save, "fines", rules.fines - previousFines);
        persist();
        if (hit !== "pedestrian" && car.damage < 100) say("fine", "Raju");
        ticket = charge;
        ticketUntil = elapsed + 1.8;
        beep(215, 0.18, 115);
      }
      if (hit === "yield" && elapsed >= warningEnd)
        warn("Pedestrian ahead · Brake and yield", 0.7);
      if (hit === "crash" || hit === "pedestrian") {
        const rider = active();
        const deduct = rider && rider.impacts < 50;
        if (deduct) rider.impacts++;
        beep(118, 0.26, 45);
        warn(
          (hit === "crash"
            ? `Your auto −${car.damage - before.damage}% · Other vehicle −${car.otherLoss}%`
            : "Pedestrian hit") + (deduct ? " · −2% fare" : ""),
          2,
        );
      } else if (
        (hit === "barrier" || hit === "wall" || hit === "divider") &&
        elapsed >= warningEnd
      ) {
        warn(
          hit === "barrier"
            ? "Barricade ahead! Take another turn."
            : hit === "divider"
              ? "Center divider! Turn at a junction."
              : "Curb ahead. Reverse or turn away.",
          1.4,
        );
      }
      if (car.damage >= 100) {
        keys.clear();
        car.gear = 0;
        message = car.tipped
          ? "Rollover! Slow down before turning."
          : "Auto destroyed! 100% damage.";
        alertUntil = Infinity;
        ticket = car.tipped
          ? "Rollover · 100% damage"
          : "Auto destroyed · 100% damage";
        ticketUntil = Infinity;
        hush();
        beep(86, 0.65, 30);
        refresh();
        return;
      }
      const passenger = nearby();
      if (
        passenger &&
        Math.abs(car.speed) < 0.35 &&
        !keys.has("up") &&
        !keys.has("down")
      ) {
        dwell += step;
        if (dwell >= 0.28) {
          dwell = 0;
          if (passenger.state === 0) service(passenger);
          else {
            keys.clear();
            car.gear = 0;
            car.speed = 0;
            transfer = transferAt(passenger, car, true);
            if (!passenger.impacts && passenger.mood >= 90) {
              if (passenger.precision && payment(passenger).bonus)
                say("bonus", "Raju");
              else say("smooth", passenger.name);
            }
            refresh();
          }
          return;
        }
      } else dwell = 0;
      const [u, v] = trace.at(-1)!;
      if (free && trace.length > 600) trace.splice(0, 100);
      if (Math.hypot(car.x - u, car.z - v) > 0.36) trace.push([car.x, car.z]);
      const node = ids.find(
        (i) => i !== at && atStop(x(i) - car.x, z(i) - car.z),
      );
      if (node !== undefined) {
        arrive(node);
        if (over) return;
        if (
          eventIndex < events.length &&
          history.length - 1 >=
            Math.min(4, Math.floor(best / 2)) + eventIndex * 3
        ) {
          const next = ids
            .filter((i) => roads.includes(edge(at, i)))
            .sort(
              (i, j) =>
                (x(j) - x(i)) * Math.cos(car.yaw) +
                (z(j) - z(i)) * Math.sin(car.yaw),
            )[0];
          roadblock(next);
          return;
        }
      }
    }
  }
  function line(a: number, b: number, color: string, w: number) {
    c.beginPath();
    c.moveTo(X(a), Y(a));
    c.lineTo(X(b), Y(b));
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  let symbolScale = 1;
  function label(
    s: string,
    u: number,
    v: number,
    size: number,
    color = "white",
  ) {
    c.fillStyle = color;
    c.font = "800 " + size * symbolScale + 'px "Baloo 2",sans-serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = 6 * symbolScale;
    c.strokeStyle = "#030c25dd";
    c.strokeText(s, u, v + 3 * symbolScale);
    c.fillText(s, u, v + 3 * symbolScale);
  }
  let routePoints: number[][] = [];
  function radar() {
    routePoints = directions(car, active(), block, slow);
    navigation(
      $("#radar") as HTMLCanvasElement,
      car,
      bots,
      routePoints,
      block,
      !!active()?.state,
    );
  }
  let lastRender = "",
    lastGps = -Infinity;
  function paint() {
    const a = car.x,
      b = car.z;
    const goal = destination();
    const key = [
      a,
      b,
      displayAngle,
      cockpit,
      car.steer,
      lightsOn(),
      save.color,
      view,
      orbit,
      trafficTime,
      transfer?.age,
      job?.progress,
      goal,
      board.clientWidth,
      board.clientHeight,
    ].join();
    if (view !== "map" && key != lastRender) {
      world?.render(
        a,
        b,
        displayAngle,
        save.color,
        cockpit && view === "follow" ? "cockpit" : view,
        trafficTime,
        orbit,
        goal,
        board.clientWidth / board.clientHeight,
        bots,
        party,
        block,
        people,
        car.damage,
        car.roll,
        view === "follow" ? routePoints : [],
        car,
        transfer,
        hourAt(save.seconds),
        weather(),
        lightsOn(),
        job,
      );
      lastRender = key;
    }
    c.clearRect(0, 0, 1512, 972);
    if (view !== "map") {
      if (performance.now() - lastGps > 55 || !begun) {
        radar();
        lastGps = performance.now();
      }
      return;
    }
    c.lineCap = "round";
    c.lineJoin = "round";
    c.fillStyle = "#102537";
    c.fillRect(0, 0, 1512, 972);
    c.save();
    const zoom = atlas.transform(c);
    symbolScale = zoom ** -0.73;
    streets(c, zoom);
    for (const city of cities) {
      const [u, v] = project(city.center * BLOCK, city.row * BLOCK);
      if (zoom < 1.8) {
        const tx = city.row ? u - 355 : city.center === 0 ? u - 182 : u;
        label(city.name.toUpperCase(), tx, city.row ? v : v - 158, 36);
      } else {
        label(city.district, u - 62, v - 69, 23);
        label("City Park", u + 62, v + 69, 19);
      }
    }
    for (const link of links) {
      const [u, v] = project(
        (link.vertical ? -0.5 : link.center) * BLOCK,
        (link.vertical ? link.center : 1) * BLOCK,
      );
      label(
        link.name,
        u + (link.vertical ? 104 : 0),
        v - (link.vertical ? 0 : 24),
        20,
        "#ffdf92",
      );
    }
    if (zoom >= 1.8) label("Gomti River", 600, 300, 21, "#cbeeff");
    for (const bar of boundary) {
      const [u, v] = project(bar.x, bar.z);
      c.fillStyle = "#e48385";
      c.fillRect(
        u - (bar.acrossX ? 4 : 1),
        v - (bar.acrossX ? 1 : 4),
        bar.acrossX ? 8 : 2,
        bar.acrossX ? 2 : 8,
      );
    }
    for (const [e, s] of slow) {
      const [u, v] = ends(e);
      c.setLineDash([16, 30]);
      line(u, v, s == 0.75 ? "#ffde36" : "#ff7922", 9 * symbolScale);
      c.setLineDash([]);
      label(
        s == 0.75 ? "🚙" : "🚗🚕",
        (X(u) + X(v)) / 2,
        (Y(u) + Y(v)) / 2 - 31,
        38,
      );
    }
    if (zoom >= 1.6) {
      const occupied = [project(a, b)];
      const trip = active();
      if (trip) {
        const stop = stopBay(trip);
        const [x, y] = project(stop.x, stop.z);
        occupied.push([x, y - 30 * symbolScale], [x, y - 78 * symbolScale]);
      }
      function place(
        site: { x: number; z: number },
        kind: Parameters<typeof poi>[4],
        horizontal = true,
      ) {
        const [u, v] = project(site.x, site.z);
        for (const offset of [-15, 15, -23, 23, -30, 30]) {
          const x = u + (horizontal ? 0 : offset),
            y = v + (horizontal ? offset : 0);
          if (
            occupied.some(
              ([a, b]) => Math.hypot(a - x, b - y) < 42 * symbolScale,
            )
          )
            continue;
          occupied.push([x, y]);
          poi(c, x, y, 18 * symbolScale, kind);
          break;
        }
      }
      for (const s of pumps) place({ x: s.x, z: s.z - serviceOffset }, "fuel");
      for (const s of workshops)
        place({ x: s.x, z: s.z - serviceOffset }, "repair");
      for (const s of landmarks)
        place(s, s.name === "School" ? "school" : "hospital", s.horizontal);
    }
    c.beginPath();
    for (const [u, v] of trace) {
      const [sx, sy] = project(u, v);
      c.lineTo(sx, sy);
    }
    c.strokeStyle = "#64ffd2";
    c.lineWidth = 7;
    if (over) c.stroke();
    if (block >= 0) {
      const [u, v] = ends(block);
      line(u, v, "#f34242", 14 * symbolScale);
      label(
        events[eventIndex - 1],
        (X(u) + X(v)) / 2,
        (Y(u) + Y(v)) / 2 + Math.sin(elapsed * 10) * 6,
        60,
      );
    }
    const rider = active();
    const area = locationName(a, b);
    if (!over && rider) {
      const points = directions(car, rider, block, slow);
      const bay = stopBay(rider);
      const [u, v] = project(bay.x, bay.z);
      const name = (rider.state ? rider.to : rider.from).replace(
        /^[^\p{L}\p{N}]+/u,
        "",
      );
      drawRoute(
        c,
        [project(a, b), ...points.map(([px, pz]) => project(px, pz))],
        symbolScale,
      );
      pin(c, u, v, symbolScale);
      if (zoom >= 1.6) label(name, u, v - 80 * symbolScale, 23);
      atlas.info(
        area,
        name,
        (rider.state ? "Drop-off" : "Pickup") +
          "  •  " +
          routeKm(car, points).toFixed(1) +
          " km",
        true,
      );
    } else
      atlas.info(
        area,
        "Free ride",
        "Petrol ₹" + price + "/L  •  " + fuel.litres.toFixed(1) + " L left",
        false,
      );
    c.restore();
    symbolScale = 1;
    if (over || !world) label("🛺", ...project(a, b), 38);
    else atlas.marker(c, car.yaw);
  }
  function finish(win: boolean) {
    hush();
    over = true;
    const wrecked = car.damage >= 100;
    if (!wrecked) switchView("map");
    const km = Number((car.distance * 0.05).toFixed(2)),
      eff = Math.min(100, (100 * bestKm) / Math.max(0.01, km)),
      mood =
        party.reduce((a, p) => a + Math.max(0, p.mood), 0) /
        Math.max(1, party.length);
    const left = Math.max(0, Math.floor(limit - elapsed)),
      stars = win ? rating(eff, mood, left / limit) : 0;
    const score = Math.max(
      0,
      Math.round(
        points -
          rules.total +
          (win
            ? 750 +
              left * 10 +
              100 * [60, 70, 80, 90, 95].filter((s) => eff >= s).length
            : -300) -
          Math.max(0, km - bestKm) * 20,
      ),
    );
    const net =
      Math.round(
        (earned - repairFees - roadFees - fuel.paid - rules.fines) * 100,
      ) / 100;
    if (win) {
      if (!day && !target)
        save.stars[l - 1] = Math.max(stars, save.stars[l - 1]);
    }
    persist();
    beep(win ? 520 : 340, 0.65, win ? 1200 : 70);
    popup(
      wrecked
        ? car.tipped
          ? "Auto rolled over"
          : "Auto destroyed"
        : win
          ? "Wah Bhaiya! Meter Tod Diya!"
          : "Bhaiya, Aaj Ka Dhandha Khatam!",
      win
        ? '<canvas id="card" width="1512" height="1340"></canvas><p>' +
            (target
              ? (score > target
                  ? "You won! "
                  : score == target
                    ? "Tie! "
                    : "Try again! ") +
                "Friend scored " +
                target
              : eff == 100
                ? "Google Maps bhi aapse coaching lega!"
                : "Dum hai toh beat kar!") +
            '</p><div class="row">' +
            btn("download", "Save map") +
            btn("copy", "Copy link") +
            btn("share", "WhatsApp", "green") +
            '</div><p id="feedback"></p>'
        : "<p>" + (elapsed >= limit ? "Time’s up!" : message) + "</p>",
    );
    modal.insertAdjacentHTML(
      "beforeend",
      "<p>Damage " +
        car.damage +
        "% · Police fines ₹" +
        rules.fines +
        " · Petrol ₹" +
        fuel.paid +
        " · Tolls ₹" +
        roadFees +
        " · Repairs ₹" +
        repairFees +
        " · Net ₹" +
        net.toFixed(2) +
        "</p>",
    );
    modal.insertAdjacentHTML(
      "beforeend",
      '<div class="row">' +
        btn("exit", "Menu") +
        btn("retry", "Ek Baar Aur!") +
        (win && !day && l < 10 ? btn("next", "Next level", "gold") : "") +
        "</div>",
    );
    on("exit", home);
    on("retry", () => start(l, day, target, free, target ? seed : undefined));
    if (!win) return;
    if (!day && l < 10) on("next", () => start(l + 1));
    const card = $("#card") as HTMLCanvasElement,
      g = card.getContext("2d")!;
    g.fillStyle = "#14213d";
    g.fillRect(0, 0, 1512, 1340);
    if (world) g.drawImage(world.canvas, 0, 140);
    g.drawImage(canvas, 0, 140);
    party.forEach((p, i) =>
      [p.a, p.b].forEach((v) => {
        g.fillStyle = colors[i];
        g.beginPath();
        g.arc(X(v), Y(v) + 140, 48, 0, 7);
        g.fill();
        g.fillStyle = "white";
        g.font = "bold 40px Arial";
        g.textAlign = "center";
        g.fillText((v == p.b ? "⚑" : "") + (i + 1), X(v), Y(v) + 155);
      }),
    );
    g.fillStyle = "#ffcf24";
    g.textAlign = "center";
    g.font = '800 66px "Baloo 2",sans-serif';
    g.fillText(
      "AUTO METER MASTER  •  " + title + "  " + "★".repeat(stars),
      756,
      94,
    );
    g.fillText(
      score +
        " pts   •   " +
        km +
        " km   •   " +
        Math.ceil(elapsed) +
        "s   •   ₹" +
        net +
        " net",
      756,
      1205,
    );
    g.fillStyle = "white";
    g.font = '600 52px "Baloo 2",sans-serif';
    g.fillText(
      Math.floor(eff) +
        "% efficient   •   " +
        Math.floor(mood) +
        "% happy   •   " +
        party.length +
        "/" +
        party.length +
        " delivered",
      756,
      1290,
    );
    const url =
      location.origin +
      location.pathname +
      "?ride=" +
      [l, day, score, seed].join("-");
    on("download", () => {
      const a = document.createElement("a");
      a.download = "auto-meter-master.png";
      a.href = card.toDataURL();
      a.click();
    });
    on("copy", async () => {
      try {
        await navigator.clipboard.writeText(url);
        $("#feedback").textContent = "Link copied!";
      } catch {
        $("#feedback").textContent = url;
      }
    });
    on("share", () =>
      window.open(
        "https://wa.me/?text=" +
          encodeURIComponent(
            "Auto Meter Master • " +
              title +
              " • " +
              score +
              " points in " +
              km +
              " km. Dum hai toh beat kar! " +
              url,
          ),
        "_blank",
        "noopener",
      ),
    );
  }
  let last = performance.now(),
    pending = 0,
    ui = 0;
  function loop(now: number) {
    const dt = Math.min(0.25, (now - last) / 1000);
    if (boardOffer.open) {
      const seconds = Math.ceil((expires - now) / 1000);
      if (seconds <= 0) nextOffer();
      else if ($("#tripLeft").textContent !== String(seconds)) {
        $("#tripLeft").textContent = String(seconds);
        $("#expiry").textContent = seconds + "s";
        $("#expiry").style.setProperty("--left", (seconds / 30) * 100 + "%");
      }
      last = now;
      frame = requestAnimationFrame(loop);
      return;
    }
    last = now;
    pending += dt;
    // Keep simulation steps identical at 30, 60 and 120 Hz.
    if (pending >= 1 / 60) {
      while (pending >= 1 / 60 && !over) {
        pending -= 1 / 60;
        tick(1 / 60);
      }
      displayAngle = car.yaw;
      if (!modal.open && (view !== "map" || (!world && begun))) paint();
      if (now - ui > 100) {
        if ((begun || free) && !modal.open) refresh();
        ui = now;
      }
    }
    if (!over) frame = requestAnimationFrame(loop);
  }
  if (recovered) {
    saveCondition();
    warn("Auto recovered at 1% health · Visit a workshop", 5);
  }
  switchView(view);
  frame = requestAnimationFrame(loop);
}

const challenge = new URLSearchParams(location.search).get("ride");
if (challenge && /^(10|[1-9])-\d{1,6}-\d{1,6}(?:-\d{1,10})?$/.test(challenge)) {
  const [l, d, s, seed] = challenge.split("-").map(Number);
  start(l, d, s, false, seed ?? d);
} else home();
