import { nodeRow, nodeCenter } from "./road";
export const titles = [
  "Pehli Sawari",
  "Do Sawari",
  "Teen Ka Tadka",
  "Chai Wali Gali",
  "Traffic Ka Chakkar",
  "Gaay Mata on Road",
  "School Ki Chhutti",
  "Sharma Ji Late Hain",
  "Market Madness",
  "Lucknow Ka Legend",
];
const riders = [
  ["Sharma Ji", "🚉 Station", "🏢 Office", "Meeting hai, jaldi chalo!", 80, 20],
  ["Pinky Didi", "🛍 Market", "💇 Parlour", "Bas ek aur bag hai!", 130, 15],
  ["Chintu", "📚 School", "🏠 Home", "Cartoon shuru hone wala hai!", 110, 10],
  ["Simran", "☕ Café", "🎓 College", "Attendance lagne wali hai!", 95, 15],
  ["Kabir", "🏨 Hotel", "📷 Imambara", "Lucknow dikha do bhaiya!", 140, 25],
  ["Bunty", "🌸 Florist", "💍 Shaadi", "Baraat nikal jayegi!", 105, 30],
  [
    "Meera",
    "🏡 Colony",
    "✏ Exam hall",
    "Aaj mera future depend karta hai!",
    85,
    30,
  ],
  ["Rocky", "🥟 Dhaba", "📦 Hostel", "Samose garam hi chahiye!", 100, 20],
] as const;
export const colors = ["#006bc4", "#c02c70", "#703fc2"];
import { KM_PER_BLOCK } from "./road";
export const ids = Array.from({ length: 12 }, (_, i) => i);
export const dist = (a: number, b: number) =>
  Math.abs((a % 4) + nodeCenter(a) - (b % 4) - nodeCenter(b)) +
  Math.abs(((a % 12) >> 2) + nodeRow(a) - ((b % 12) >> 2) - nodeRow(b));
export const edge = (a: number, b: number) =>
  Math.min(a, b) * 12 + Math.max(a, b);
export const roads = ids.flatMap((a) =>
  ids.filter((b) => b > a && dist(a, b) == 1).map((b) => edge(a, b)),
);
export const ends = (e: number) => [Math.floor(e / 12), e % 12];
export function scenario(level: number, day = 0) {
  const stops = [
    [5, 3],
    [9, 2, 6, 7],
    [4, 2, 5, 11, 10, 3],
    [9, 3, 1, 6, 4, 11],
    [0, 7, 6, 9, 2, 11],
    [5, 3, 10, 1, 4, 7],
    [9, 7, 2, 11, 6, 0],
    [4, 3, 5, 10, 1, 7],
    [10, 0, 6, 3, 9, 7],
    [4, 7, 9, 2, 5, 11],
  ][level - 1];
  const types = [
    [0],
    [1, 2],
    [0, 1, 2],
    [3, 7, 4],
    [0, 6, 3],
    [1, 5, 4],
    [2, 3, 6],
    [0, 7, 5],
    [7, 1, 4],
    [0, 5, 2],
  ][level - 1];
  return types.map((t, i) => {
    const [name, from, to, line, limit, extra] = riders[(t + day) % 8];
    const rotate = (n: number) =>
      day
        ? (n + (day % 11)) % 11 >= 8
          ? ((n + (day % 11)) % 11) + 1
          : (n + (day % 11)) % 11
        : n;
    const a = rotate(stops[2 * i] - (day && stops[2 * i] > 8 ? 1 : 0)),
      b = rotate(stops[2 * i + 1] - (day && stops[2 * i + 1] > 8 ? 1 : 0));
    return {
      name,
      from: from as string,
      to: to as string,
      line,
      limit: level == 8 && i == 0 ? 44 : limit,
      extra,
      a,
      b,
      state: 0,
      mood: 100,
      impacts: 0,
      scale: 1,
      approachNode: a,
      setback: 0,
      precision: 0,
      fare: 30 + dist(a, b) * KM_PER_BLOCK * 15,
    };
  });
}
export type Party = ReturnType<typeof scenario>;
export const duration = (l: number) =>
  [90, 90, 120, 110, 105, 100, 100, 95, 90, 90][l - 1];
export function traffic(l: number, day: number, time: number) {
  const slow = new Map<number, number>();
  if (l > 1 && l != 3) {
    const offset = Math.floor(time / 15) + day;
    if (l == 4) slow.set(edge(5, 6), 0.4);
    if (l == 7) slow.set(edge(9, 10), 0.4);
    if (l == 5) slow.set(roads[(7 + offset) % roads.length], 0.15);
    for (let i = 0; i < (l >= 9 ? 4 : 2); i++)
      slow.set(roads[(offset + l + i * 5) % roads.length], i > 1 ? 0.4 : 0.75);
  }
  return slow;
}
// Breadth-first search over position and ternary passenger states.
export function shortest(p: Party) {
  const q = [{ at: 8, s: p.map(() => 0), n: 0 }],
    seen = new Set<string>();
  for (const { at, s, n } of q) {
    if (s.every((x) => x == 2)) return n;
    for (const v of ids)
      if (dist(at, v) == 1) {
        const next = s.map((x, i) =>
          x == 0 && p[i].a == v ? 1 : x == 1 && p[i].b == v ? 2 : x,
        );
        const key = v + ":" + next.join("");
        if (!seen.has(key)) {
          seen.add(key);
          q.push({ at: v, s: next, n: n + 1 });
        }
      }
  }
  throw Error("Unreachable");
}
export function path(
  start: number,
  end: number,
  blocked: number,
  slow: Map<number, number>,
) {
  const open = new Set(ids),
    cost = ids.map(() => Infinity),
    routes: number[][] = ids.map(() => []);
  cost[start] = 0;
  while (open.size) {
    const u = [...open].sort((a, b) => cost[a] - cost[b])[0];
    if (u == end) return routes[u];
    open.delete(u);
    for (const v of open) {
      const e = edge(u, v),
        c = cost[u] + 1 / (slow.get(e) || 1);
      if (dist(u, v) == 1 && e != blocked && c < cost[v]) {
        cost[v] = c;
        routes[v] = routes[u].concat(v);
      }
    }
  }
  return [];
}
export function rating(e: number, m: number, t: number) {
  return e >= 90 && m >= 80 && t >= 0.15 ? 3 : e >= 75 && m >= 60 ? 2 : 1;
}
