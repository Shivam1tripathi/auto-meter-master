// Spoken reaction excerpts. IDs correspond to volume 1, pack and sticker number.
import type { Bot } from "./driving";
export const takes = {
  counter: 117, // Raju: Ab aaya na line pe
  tilt: 909, // Passenger: Chakkar aane laga
  pass: 509, // Driver passed too closely: Bade khatarnak log hain
  damage: 621, // Raju: Main toh toot gaya
  fine: 603, // Pols aa gayi
  smooth: 324, // Passenger: Maza aaya
  bonus: 102, // Raju: Paisa hi paisa
} as const;
export type Cue = keyof typeof takes;

export function dialogue(random = Math.random) {
  let quietUntil = 0;
  const recent = new Map<Cue, number>();
  return function choose(cue: Cue, time: number) {
    if (time < quietUntil || time < (recent.get(cue) ?? 0)) return;
    quietUntil = time + 10 + random() * 5;
    recent.set(cue, time + 60);
    return "memes/" + takes[cue] + ".wav";
  };
}

// A close pass must cross from ahead to behind in the same direction.
export function closePass(
  car: { x: number; z: number; yaw: number; speed: number },
  bot: Pick<Bot, "x" | "z" | "yaw" | "velocity">,
  dt: number,
) {
  const gain = car.speed - bot.velocity;
  if (car.speed < 8 || gain < 3 || Math.cos(bot.yaw - car.yaw) < 0.97)
    return false;
  const dx = bot.x - car.x,
    dz = bot.z - car.z,
    c = Math.cos(car.yaw),
    s = Math.sin(car.yaw);
  const along = dx * c + dz * s,
    side = Math.abs(dz * c - dx * s);
  return along <= 0 && along > -gain * dt && side > 0.75 && side < 1.15;
}
let speaker: AudioBufferSourceNode | undefined;
let version = 0;
export function hush() {
  version++;
  speaker?.stop();
  speaker = undefined;
}
// Decode only the selected line. A late fetch cannot restart a muted or replaced clip.
export async function speak(ctx: AudioContext | undefined, file: string) {
  hush();
  if (!ctx) return;
  const id = version;
  try {
    if (ctx.state === "suspended") await ctx.resume();
    const res = await fetch(file);
    if (!res.ok) throw Error(String(res.status));
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    if (id !== version) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = 0.84;
    src.connect(gain).connect(ctx.destination);
    speaker = src;
    src.onended = () => {
      if (speaker === src) speaker = undefined;
    };
    src.start();
  } catch (e) {
    console.warn("Passenger audio unavailable", file, e);
  }
}
