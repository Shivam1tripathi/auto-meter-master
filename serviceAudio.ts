type Effect = "flow" | "ratchet" | "lift" | "lower" | "click";

// One second of mono sound per tool. Generated only when that tool is first used.
const samples = new Map<Effect, AudioBuffer>();
function sample(ctx: AudioContext, effect: Effect) {
  const cached = samples.get(effect);
  if (cached) return cached;
  const rate = 22050;
  const buffer = ctx.createBuffer(
    1,
    effect === "click" ? rate / 10 : rate,
    rate,
  );
  const data = buffer.getChannelData(0);
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate,
      angle = t * Math.PI * 2;
    const noise = Math.random() * 2 - 1;
    low += 0.16 * (noise - low);
    if (effect === "flow") {
      data[i] =
        low *
        (0.11 + 0.02 * Math.sin(5 * angle) + 0.015 * Math.sin(13 * angle));
    } else if (effect === "ratchet" || effect === "click") {
      const hit = effect === "click" ? t : (t % 0.5) % 0.0625;
      const strike =
        effect === "ratchet" && t % 0.5 > 0.31 ? 0 : Math.exp(-112 * hit);
      data[i] = strike * (0.18 * noise + 0.1 * Math.sin(5200 * hit));
    } else {
      const motor =
        (effect === "lift" ? 109 : 81) * angle + 0.3 * Math.sin(angle * 6);
      data[i] =
        0.045 * Math.sin(motor) + 0.02 * Math.sin(motor * 3) + 0.04 * low;
    }
  }
  samples.set(effect, buffer);
  return buffer;
}

let active:
  | {
      effect: Effect;
      source: AudioBufferSourceNode;
      gain: GainNode;
      stereo: StereoPannerNode;
    }
  | undefined;

// Follow the animation clock, including pauses, muted frames and skipped frames.
export function serviceAudio(
  ctx: AudioContext | undefined,
  kind: "fuel" | "repair" | null,
  progress: number,
  pan = 0,
) {
  let effect: Effect | undefined;
  if (ctx && kind && progress >= 0.04 && progress < 0.96) {
    if (progress >= 0.25 && progress < 0.75)
      effect = kind === "fuel" ? "flow" : "ratchet";
    else if (kind === "repair") effect = progress < 0.25 ? "lift" : "lower";
    else if (progress >= 0.18 && progress < 0.84) effect = "click";
  }
  if (active && (active.effect !== effect || active.source.context !== ctx)) {
    const { source, gain } = active;
    const now = source.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.012);
    source.stop(now + 0.013);
    active = undefined;
  }
  if (!effect || !ctx) return;
  if (!active) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    source.buffer = sample(ctx, effect);
    source.loop = effect !== "click";
    gain.gain.value = 0;
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.005);
    source.connect(gain).connect(stereo).connect(ctx.destination);
    source.start();
    active = { effect, source, gain, stereo };
  }
  active.stereo.pan.value = Math.max(-1, Math.min(1, pan));
}
