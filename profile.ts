export const daySeconds = 720,
  food = 100,
  rent = 250;
export const targetFor = (day: number) =>
  Math.min(2400, 1200 + 100 * (day - 1));
export const money = (value: number) => Math.round(value * 100) / 100;
export const hourAt = (seconds: number) =>
  (6 + (seconds * 24) / daySeconds) % 24;
export function timeText(seconds: number) {
  const minutes = (360 + Math.floor((seconds * 1440) / daySeconds)) % 1440;
  const hour = Math.floor(minutes / 60);
  return (
    (hour % 12 || 12) +
    ":" +
    String(minutes % 60).padStart(2, "0") +
    (hour < 12 ? " AM" : " PM")
  );
}
const freshDay = () => ({
  seconds: 0,
  fares: 0,
  petrol: 0,
  tolls: 0,
  repairs: 0,
  fines: 0,
  ridesToday: 0,
});
export const newProfile = () => ({
  cash: 0,
  rides: 0,
  mastery: [0, 0, 0, 0, 0],
  violations: 0,
  dayNumber: 1,
  litres: 2.8,
  ...freshDay(),
});
type Profile = ReturnType<typeof newProfile>;
export function record(
  p: Profile,
  kind: "fares" | "petrol" | "fines" | "tolls" | "repairs",
  amount: number,
) {
  if (kind === "fares") {
    p.rides++;
    p.ridesToday++;
  }
  if (kind === "fines") p.violations++;
  p[kind] = money(p[kind] + amount);
  p.cash = money(p.cash + (kind === "fares" ? amount : -amount));
}
export function advanceDay(p: Profile, dt: number) {
  p.seconds += dt;
  if (p.seconds < daySeconds) return;
  const target = targetFor(p.dayNumber);
  p.cash = money(p.cash - food - rent);
  const report = {
    ...p,
    target,
    met: p.fares >= target,
    net: money(
      p.fares - p.repairs - p.tolls - p.fines - p.petrol - food - rent,
    ),
  };
  Object.assign(p, freshDay(), {
    dayNumber: p.dayNumber + 1,
    seconds: p.seconds - daySeconds,
  });
  return report;
}
