export const blockSize = (scale: number) =>
  scale === 1 ? 24 : Math.round(24 * 0.7 * scale);
// Stable city IDs keep the original two grids and challenge nodes intact.
export const cities = [
  {
    name: "Lucknow",
    center: 0,
    row: 0,
    color: "#513f4b",
    district: "Nawabi Bazaar",
  },
  {
    name: "Kanpur",
    center: 8,
    row: 0,
    color: "#233f56",
    district: "Metro Quarter",
  },
  {
    name: "Jaipur",
    center: -8,
    row: 0,
    color: "#784454",
    district: "Pink City",
  },
  {
    name: "Varanasi",
    center: 0,
    row: 7,
    color: "#694736",
    district: "Kashi Bazaar",
  },
  {
    name: "Agra",
    center: 0,
    row: -7,
    color: "#58606e",
    district: "Marble Quarter",
  },
];
export const links = [
  { center: -4, vertical: false, west: 2, east: 0, name: "Aravalli Road" },
  { center: 4, vertical: false, west: 0, east: 1, name: "Sarju Forest" },
  { center: 3.5, vertical: true, west: 0, east: 3, name: "Kashi Road" },
  { center: -3.5, vertical: true, west: 4, east: 0, name: "Yamuna Road" },
];
export const cityId = (x: number, z: number) =>
  z < -3.5 * BLOCK
    ? 4
    : z > 3.5 * BLOCK
      ? 3
      : x < -4 * BLOCK
        ? 2
        : x > 4 * BLOCK
          ? 1
          : 0;
export const nodeCenter = (id: number) => cities[Math.floor(id / 12)].center;
export const nodeRow = (id: number) => cities[Math.floor(id / 12)].row;
export const highway = (x: number, z: number) =>
  links.find(
    (r) =>
      Math.abs((r.vertical ? z : x) - r.center * BLOCK) < 1.5 * BLOCK &&
      Math.abs(r.vertical ? x + BLOCK / 2 : z - BLOCK) < BLOCK * 0.45,
  );
export const forest = (x: number, z: number) => {
  const link = highway(x, z);
  return (
    !!link && Math.abs((link.vertical ? z : x) - link.center * BLOCK) < BLOCK
  );
};
export const locationName = (x: number, z: number) =>
  (forest(x, z)
    ? highway(x, z)!.name
    : cities[cityId(x, z)].name
  ).toUpperCase();
export let BLOCK = 24,
  SCALE = BLOCK / 10,
  KM_PER_BLOCK = BLOCK * 0.05;
export const junctionX = (x: number) =>
  Math.round(x / BLOCK + 0.5) * BLOCK - BLOCK / 2;
export const junctionZ = (z: number) => Math.round(z / BLOCK) * BLOCK;
export const BUMP_DISTANCE = 14,
  BUMP_RADIUS = 0.58,
  BUMP_HEIGHT = 0.068;
export function roadHeight(x: number, z: number) {
  if (forest(x, z)) return 0;
  const dx = Math.abs(x - junctionX(x)),
    dz = Math.abs(z - junctionZ(z));
  const d = Math.abs(Math.max(dx, dz) - BUMP_DISTANCE);
  return d < BUMP_RADIUS
    ? BUMP_HEIGHT * 0.5 * (1 + Math.cos((Math.PI * d) / BUMP_RADIUS))
    : 0;
}
export const LANE = 1.6;
export const HALF_ROAD = 2 * LANE;
export let LOT = BLOCK - 2 * HALF_ROAD;
export const AUTO_SCALE = 0.44;
// Match the rickshaw's painted body (0.68 half-width, 0.94 lateral scale).
export const AUTO_RADIUS = 0.68 * 0.94 * AUTO_SCALE;
export const AUTO_REACH = 1.19 * 1.06 * AUTO_SCALE - AUTO_RADIUS;
export const RAIL_INSET = 0.12;
export const HIGHWAY_MEDIAN = 0.095;
// Begin on the approach to junction 8, between two median openings.
export const START_APPROACH = 36;
export let START_Z = BLOCK - LANE / 2;
export const zoneRadius = 18,
  zoneLimit = 40;
function places() {
  // Each entrance sits at the centre of three facade tiles.
  const offset = HALF_ROAD + 5.5 * (LOT / Math.round(LOT / 6));
  const d = BLOCK < 84 ? BLOCK * 0.3 : offset;
  const sites = [
    { name: "School", x: -1.5 * BLOCK + d, z: BLOCK, horizontal: true },
    { name: "Hospital", x: -1.5 * BLOCK, z: BLOCK - d, horizontal: false },
    { name: "School", x: 0.5 * BLOCK, z: -d, horizontal: false },
    { name: "Hospital", x: 0.5 * BLOCK - d, z: 0, horizontal: true },
  ];
  return BLOCK < 84
    ? sites
    : cities.flatMap((c) =>
        sites.map((s) => ({
          ...s,
          x: s.x + c.center * BLOCK,
          z: s.z + c.row * BLOCK,
        })),
      );
}
export let landmarks = places();
export function zoneAt(x: number, z: number) {
  return landmarks.find(
    (p) =>
      Math.abs(x - p.x) <= (p.horizontal ? zoneRadius : HALF_ROAD) &&
      Math.abs(z - p.z) <= (p.horizontal ? HALF_ROAD : zoneRadius),
  );
}
export const tripScale = (seed: number) =>
  5 + ((Math.imul(seed, 2654435761) >>> 0) % 5);
export function resizeRoads(scale: number) {
  BLOCK = blockSize(scale);
  SCALE = BLOCK / 10;
  KM_PER_BLOCK = BLOCK * 0.05;
  LOT = BLOCK - 2 * HALF_ROAD;
  START_Z = BLOCK - LANE / 2;
  landmarks = places();
}
export const MEDIAN_HALF = 0.105,
  JUNCTION_GAP = 4.85,
  CROSSING_GAP = 1.1;
// Solid intervals from the midpoint to one junction. Both halves mirror these.
const dividers = new Map<number, [number, number][]>();
export function dividerRuns(crossingGap: number) {
  const key = BLOCK * 10 + crossingGap;
  const cached = dividers.get(key);
  if (cached) return cached;
  const runs: [number, number][] = [];
  const half = BLOCK / 2,
    spacing = half / Math.max(1, Math.round(half / 24)),
    opening = 3.4;
  let start = crossingGap;
  for (let center = spacing; center < half - 0.01; center += spacing) {
    if (center - opening > start) runs.push([start, center - opening]);
    start = center + opening;
  }
  if (start < half - JUNCTION_GAP) runs.push([start, half - JUNCTION_GAP]);
  dividers.set(key, runs);
  return runs;
}
export const laneOffset = (outer: boolean) => (outer ? 1.5 : 0.5) * LANE;
export const atStop = (dx: number, dz: number) =>
  Math.hypot(dx, dz) <= HALF_ROAD - 0.22;
