/// <reference types="vite/client" />
import { createClient } from "@supabase/supabase-js";
import { circuits } from "./circuit";
import { newProfile } from "./profile";
import "./leaderboard.css";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const db =
  url?.startsWith("https://") && key?.startsWith("sb_publishable_")
    ? createClient(url, key, {
        auth: {
          detectSessionInUrl: false,
          persistSession: false,
          autoRefreshToken: false,
        },
      })
    : null;
type Progress = ReturnType<typeof newProfile>;
function snapshot(input: Progress) {
  const data = newProfile();
  for (const field of Object.keys(data) as (keyof Progress)[]) {
    if (field === "mastery") {
      if (
        !Array.isArray(input.mastery) ||
        input.mastery.length !== 5 ||
        !input.mastery.every((n) => Number.isSafeInteger(n) && n >= 0)
      )
        throw Error("Invalid city progress");
      data.mastery = [...input.mastery];
    } else {
      if (!Number.isFinite(input[field]))
        throw Error("Invalid driver progress");
      data[field] = input[field];
    }
  }
  return data;
}
async function rpc<T>(fn: string, args = {}) {
  if (!db) throw Error("Online rankings unavailable");
  const { data, error } = await db.rpc(fn, args);
  if (error)
    throw Error(
      error.code === "23505"
        ? "Driver name already taken."
        : "Could not sync. Check your connection and try again.",
    );
  return data as T;
}
function format(ms: number) {
  return (
    Math.floor(ms / 60000) +
    ":" +
    String(Math.floor(ms / 1000) % 60).padStart(2, "0") +
    "." +
    String(ms % 1000).padStart(3, "0")
  );
}
type Mode = "race" | "normal";
type BrowserProfile = {
  name: string | null;
  backup: Progress | null;
  saved_at: string | null;
  earnings: number;
  best: number | null;
};
type Score = {
  handle: string;
  score: number;
  course: string | null;
  mine: boolean;
};
function stored(key: string, create: () => string) {
  const value = localStorage.getItem(key) || create();
  localStorage.setItem(key, value);
  return value;
}
const driver_id = stored("amm.driverId", () => crypto.randomUUID());
const proof = stored("amm.driverKey", () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join(""),
);
const nameKey = "amm.driverName";
const earningsKey = "amm.earnedPaise";
const driver = <T>(action_name: string, payload = {}) =>
  rpc<T>("amm_driver", { driver_id, proof, action_name, payload });
export function startRanked(course?: string) {
  const mode: Mode = course ? "race" : "normal";
  return db
    ? driver<string>("start", { mode, course }).catch(() => null)
    : null;
}
type Ticket = ReturnType<typeof startRanked>;
async function submit(run: Ticket, mode: Mode, amount: number) {
  const ticket = await run;
  if (!ticket) return "Local result";
  try {
    await ensureName();
    const named = await driver<boolean>("finish", { ticket, mode, amount });
    return named
      ? "Ranked finish saved"
      : "Open Driver profile to sync your name";
  } catch {
    return "Saved locally only";
  }
}
export function finishRanked(run: Ticket, time: number) {
  return submit(run, "race", Math.round(time * 1000));
}
export function finishFare(run: Ticket, fare: number) {
  const amount = Math.round(fare * 100);
  if (amount <= 0) return;
  localStorage.setItem(
    earningsKey,
    String(Number(localStorage.getItem(earningsKey)) + amount),
  );
  void submit(run, "normal", amount);
}
const money = (amount: number) =>
  "₹" + (amount / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
// Derive the initial nickname from the browser's random ID so reloads and tabs agree.
export function driverName() {
  return stored(nameKey, () => {
    const tags = [
      "Rocket",
      "Chai",
      "Dilli",
      "Desi",
      "Mango",
      "Toofan",
      "Gully",
      "Jugaad",
    ];
    const drivers = [
      "Pilot",
      "Rider",
      "Racer",
      "King",
      "Star",
      "Ace",
      "Ninja",
      "Hero",
    ];
    const seed = parseInt(driver_id.slice(0, 8), 16);
    return (
      tags[seed % 8] + drivers[(seed >>> 3) % 8] + (100 + ((seed >>> 6) % 900))
    );
  });
}
function rememberName(value: string) {
  localStorage.setItem(nameKey, value);
  const button = document.getElementById("driverProfile");
  if (button) button.textContent = value;
}
// Reuse any existing cloud name before registering the generated one.
let registration: Promise<void> | undefined;
function ensureName() {
  if (!db) return Promise.resolve();
  return (registration ??= driver<BrowserProfile | null>("profile")
    .then(async (data) => {
      if (data?.name) rememberName(data.name);
      else await driver("name", { name: driverName() });
    })
    .catch(() => {
      registration = undefined;
    }));
}
function dialog(title: string, body: string) {
  const panel = document.createElement("dialog");
  panel.id = "standings";
  panel.innerHTML = `<header><div><small>AUTO METER MASTER</small><h2>${title}</h2></div><button aria-label="Close" id="closeBoard">×</button></header>${body}`;
  document.body.append(panel);
  const get = <T extends HTMLElement = HTMLElement>(selector: string) =>
    panel.querySelector<T>(selector)!;
  get("#closeBoard").onclick = () => panel.close();
  panel.onclose = () => panel.remove();
  panel.showModal();
  return { panel, get };
}
export function openBoard() {
  const { get } = dialog(
    "Leaderboard",
    `<div class="boardTabs"><button id="rankTab">Racing Mode</button><button id="normalTab">Normal Mode</button></div>
 <small id="rankLabel"></small><div id="entries"></div>
 <footer role="status"></footer>
`,
  );
  const entries = get("#entries"),
    note = get("footer");
  function row(...values: string[]) {
    const line = document.createElement("div");
    line.className = "scoreRow";
    for (const value of values) {
      const span = document.createElement("span");
      span.textContent = value;
      line.append(span);
    }
    entries.append(line);
    return line;
  }
  let sequence = 0;
  async function show(mode: Mode) {
    const request = ++sequence;
    const race = mode === "race";
    get("#rankTab").setAttribute("aria-pressed", String(race));
    get("#normalTab").setAttribute("aria-pressed", String(!race));
    get("#rankLabel").textContent = race
      ? "TOP 10 · FASTEST FINISHES"
      : "TOP 10 · TOTAL FARES";
    entries.replaceChildren();
    note.textContent = "Loading…";
    try {
      await ensureName();
      const scores = await rpc<Score[]>("amm_top_ten", {
        category: mode,
        viewer: driver_id,
      });
      if (request !== sequence) return;
      row("#", "Driver", race ? "Best time" : "Earned");
      scores.forEach((r, i) => {
        const line = row(
          String(i + 1),
          r.handle + (r.mine ? " · You" : ""),
          race ? format(r.score) : money(r.score),
        );
        if (r.mine) line.classList.add("mine");
        const track = circuits.find((c) => c.id === r.course);
        if (track) {
          const label = document.createElement("div");
          label.className = "courseName";
          label.textContent = track.name;
          line.children[1].append(label);
        }
      });
      note.textContent = scores.length
        ? race
          ? "All tracks · One best finish per driver"
          : "Completed rides including tips and bonuses, before expenses."
        : race
          ? "No ranked finishes yet. Complete a race to set a time."
          : "No ranked fares yet. Drop off a passenger to earn your first fare.";
    } catch {
      if (request !== sequence) return;
      if (race)
        for (const c of circuits) {
          const t = Number(localStorage.getItem("amm." + c.id + ".ability.v4"));
          row("", c.name, t ? format(Math.round(t * 1000)) : "—");
        }
      else
        row(
          "",
          "Local fares",
          money(Number(localStorage.getItem(earningsKey))),
        );
      note.textContent =
        "Online rankings unavailable · Showing this device only";
    }
  }
  get("#rankTab").onclick = () => void show("race");
  get("#normalTab").onclick = () => void show("normal");
  void show("race");
}
export function openProfile(
  save: Progress,
  persist: () => void,
  home: () => void,
) {
  const { panel, get } = dialog(
    "Driver profile",
    `<form id="driverForm"><label for="driverName">Public driver name</label><div class="nameLine"><input id="driverName" maxlength="24" required placeholder="Enter your name" autocomplete="off"><button id="saveDriver">Save</button></div><div id="driverStatus" role="status"></div></form>
<details><summary>Driver ID &amp; Free Ride backup</summary><p id="device"></p><p id="personal"></p><div id="cloudActions"><button id="backup">Back up</button> <button id="restore">Restore</button></div><p id="cloudNote" role="status"></p></details>`,
  );
  const name = get<HTMLInputElement>("#driverName"),
    status = get("#driverStatus"),
    cloud = get("#cloudNote");
  name.value = driverName();
  get("#device").textContent =
    driver_id +
    " · Clearing this browser’s site data removes access to this driver.";
  get("#personal").textContent =
    save.rides +
    " rides · " +
    money(Number(localStorage.getItem(earningsKey))) +
    " earned on this device since rankings began";
  get("#cloudActions").hidden = !db;
  let version = 0;
  function profile(data: BrowserProfile | null) {
    if (data?.name) {
      rememberName(data.name);
      if (document.activeElement !== name) name.value = data.name;
    }
    get("#restore").hidden = !data?.backup;
    cloud.textContent = data?.saved_at
      ? "Last backup " + new Date(data.saved_at).toLocaleString()
      : "No cloud backup yet.";
  }
  get("#restore").hidden = true;
  if (db)
    void ensureName()
      .then(() => driver<BrowserProfile | null>("profile"))
      .then((data) => {
        if (!version) profile(data);
      })
      .catch(() => {
        cloud.textContent = "Cannot load backup.";
      });
  get<HTMLFormElement>("form").onsubmit = (e) => {
    e.preventDefault();
    const value = name.value.trim();
    if (!value) {
      status.textContent = "Enter a driver name.";
      return;
    }
    version++;
    const button = get<HTMLButtonElement>("#saveDriver");
    button.disabled = true;
    status.textContent = "Saving…";
    const done = () => {
      rememberName(value);
      name.value = value;
      button.disabled = false;
    };
    if (!db) {
      done();
      status.textContent = "Saved on this device only.";
      return;
    }
    void ensureName()
      .then(() => driver<BrowserProfile>("name", { name: value }))
      .then((data) => {
        profile(data);
        done();
        status.textContent = "Name saved";
      })
      .catch(() => {
        button.disabled = false;
        status.textContent = "Could not save name. Please retry.";
      });
  };
  get("#backup").onclick = async () => {
    if (!confirm("Save current Free Ride progress over any existing backup?"))
      return;
    version++;
    try {
      profile(
        await driver<BrowserProfile>("backup", { progress: snapshot(save) }),
      );
    } catch {
      cloud.textContent = "Backup failed. Please retry.";
    }
  };
  get("#restore").onclick = async () => {
    if (!confirm("Replace this device’s Free Ride progress with the backup?"))
      return;
    try {
      const data = await driver<BrowserProfile>("profile");
      if (!data?.backup || !panel.open) return;
      Object.assign(save, snapshot(data.backup));
      persist();
      panel.close();
      home();
    } catch {
      cloud.textContent = "Restore failed. Please retry.";
    }
  };
}
