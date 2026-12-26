import { cities, links } from "./road";
type Ctx = CanvasRenderingContext2D;
type Point = [number, number];

function disk(c: Ctx, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function path(c: Ctx, d: string, color: string) {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}
export function autoIcon(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  heading?: number,
) {
  c.save();
  c.translate(x, y);
  c.scale(r / 32, r / 32);
  if (heading !== undefined) {
    c.save();
    c.rotate(heading);
    path(c, "M27 -13 L48 0 27 13Z", "#ffdb29");
    c.restore();
    disk(c, 0, 0, 32, "#fff");
    disk(c, 0, 0, 28, "#091635");
  }
  path(
    c,
    "M-26 6L-24 -11 Q-24 -19 -15 -19 H9 Q17 -19 20 -10 L25 4 H-26",
    "#ffcf00",
  );
  path(c, "M-25 3H24L28 13H-26Z", "#08b95b");
  path(c, "M-5 13V-12Q-5 -15 0 -15H7V13ZM11 -15Q17 -15 21 0H11Z", "#09132c");
  path(c, "M-23 -9V-13H-11V-9Z", "#fff2a4");
  for (const a of [-16, 17]) {
    disk(c, a, 14, 7, "#030a1b");
    disk(c, a, 14, 3, "#c7d5ee");
  }
  c.restore();
}
const icons = {
  fuel: [
    "#071339",
    "#ffcf12",
    "M-10 9V-10Q-10 -12 -8 -12H1Q3 -12 3 -10V-2Q8 -2 8 3V6Q8 9 10 7V-4L6 -8L8 -10L13 -5V7Q12 13 7 10Q5 9 5 6V3Q5 1 3 1V9H5V12H-12V9ZM-7 -9V-4H0V-9Z",
  ],
  repair: [
    "#1541a0",
    "white",
    "M-11 7L-2 -2Q-5 -13 8 -12L3 -7L7 -3L12 -8Q14 4 2 2L-7 12Q-14 14 -11 7Z",
  ],
  school: [
    "#5126a1",
    "white",
    "M-14 11V-3H-7L-1 -8V-14H6L4 -12L6 -10H1V-8L7 -3H14V11H3V4H-3V11ZM-11 1V6H-8V1ZM8 1V6H11V1ZM-2 -3V1H2V-3Z",
  ],
  hospital: ["#d73244", "white", "M-4 -12H4V-4H12V4H4V12H-4V4H-12V-4H-4Z"],
};
export function poi(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  type: keyof typeof icons,
) {
  c.save();
  c.translate(x, y);
  c.scale(r / 20, r / 20);
  const [bg, fg, d] = icons[type];
  disk(c, 0, 2, 22, "#010a22aa");
  disk(c, 0, 0, 20, "white");
  disk(c, 0, 0, 18, bg);
  c.fillStyle = fg;
  c.fill(new Path2D(d), "evenodd");
  c.restore();
}
export function pin(c: Ctx, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  disk(c, 0, 0, 10, "white");
  disk(c, 0, 0, 7, "#00c9ca");
  const p = new Path2D("M0 0Q-22 -29 -22 -39A22 22 0 1 1 22 -39Q22 -29 0 0Z");
  c.lineWidth = 4;
  c.strokeStyle = "white";
  c.stroke(p);
  c.fillStyle = "#ff504d";
  c.fill(p);
  disk(c, 0, -39, 9, "white");
  c.restore();
}
function tree(c: Ctx, x: number, y: number, r: number) {
  disk(c, x + 0.6, y + 1, r * 1.1, "#030e22aa");
  disk(c, x, y, r, "#0a432f");
  disk(c, x - r * 0.4, y, r * 0.62, "#146039");
  disk(c, x + r * 0.35, y - r * 0.1, r * 0.58, "#15743b");
  disk(c, x - r * 0.12, y - r * 0.48, r * 0.55, "#309346");
}
function texture(urban: boolean) {
  const tile = document.createElement("canvas");
  tile.width = 1240;
  tile.height = 920;
  const c = tile.getContext("2d")!;
  c.scale(5, 5);
  let seed = 97;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  c.fillStyle = urban ? "#0c163b" : "#091f2c";
  c.fillRect(0, 0, 248, 184);
  if (urban) {
    for (let y = 0; y < 184; y += 9) {
      for (let x = 0; x < 248;) {
        const w = 4 + rand() * 9,
          h = 4 + rand() * 4;
        if (rand() > 0.17) {
          c.fillStyle = "#040e28";
          c.fillRect(x, y + 1, w, h);
          c.fillStyle = ["#1d2b5a", "#243369", "#202f61", "#192851"][
            Math.floor(rand() * 4)
          ];
          c.fillRect(x, y, w, h);
          c.fillStyle = "#8493d522";
          c.fillRect(x, y, w, 0.5);
        }
        x += w + 1.6;
      }
    }
  }
  for (let i = 0; i < (urban ? 48 : 280); i++) {
    const x = rand() * 248,
      y = rand() * 184;
    for (let j = 0; j < 3; j++)
      tree(c, x + rand() * 8, y + rand() * 6, 1.7 + rand() * 2);
  }
  return tile;
}
let town: HTMLCanvasElement, forest: HTMLCanvasElement;
export function streets(c: Ctx, zoom: number) {
  town ??= texture(true);
  forest ??= texture(false);
  const pattern = (img: HTMLCanvasElement) => {
    const p = c.createPattern(img, "repeat")!;
    p.setTransform(new DOMMatrix().scale(0.2));
    return p;
  };
  c.save();
  c.fillStyle = pattern(forest);
  c.fillRect(-1600, -1200, 4800, 3400);
  const blocks = pattern(town);
  const roads = new Path2D();
  for (const city of cities) {
    const x = 756 + city.center * 62,
      y = 486 + city.row * 46;
    c.fillStyle = blocks;
    c.beginPath();
    c.roundRect(x - 195, y - 124, 390, 248, 24);
    c.fill();
    for (let i = -2; i <= 2; i++) {
      roads.moveTo(x - 186, y + i * 46);
      roads.lineTo(x + 186, y + i * 46);
    }
    for (let i = -2.5; i <= 2.5; i++) {
      roads.moveTo(x + i * 62, y - 115);
      roads.lineTo(x + i * 62, y + 115);
    }
    for (const [a, b] of [
      [-2, -0.5],
      [1, 1.5],
    ]) {
      c.save();
      c.translate(x + a * 62, y + b * 46);
      c.fillStyle = "#074332";
      c.beginPath();
      c.roundRect(-26, -18, 52, 36, 4);
      c.fill();
      c.strokeStyle = "#6f997a";
      c.lineWidth = 0.85;
      c.stroke(
        new Path2D(
          "M-26 10Q-8 9 2 0T26 -8M-13 -18Q-10 -5 2 0T15 18M-18 0A18 11 0 1 0 18 0A18 11 0 1 0 -18 0",
        ),
      );
      disk(c, -11, 6, 5, "#08689a");
      for (let i = 0; i < 21; i++)
        tree(c, Math.sin(i * 12) * 22, Math.cos(i * 3) * 14, 2.6);
      c.restore();
    }
  }
  for (const link of links) {
    if (link.vertical) {
      const y = 486 + link.center * 46;
      roads.moveTo(725, y - 46);
      roads.lineTo(725, y + 46);
    } else {
      const x = 756 + link.center * 62;
      roads.moveTo(x - 62, 532);
      roads.lineTo(x + 62, 532);
    }
  }
  const river = new Path2D(
    "M-500 318Q150 375 423 318T844 324T1150 316T2250 280",
  );
  for (const [w, t] of [
    [36, "#216781"],
    [32, "#033976"],
    [23, "#064888"],
  ] as const) {
    c.strokeStyle = t;
    c.lineWidth = w;
    c.stroke(river);
  }
  for (const [w, t] of [
    [10, "#071335"],
    [7.8, "#7892cf"],
    [6.2, "#354e87"],
  ] as const) {
    c.strokeStyle = t;
    c.lineWidth = w;
    c.stroke(roads);
  }
  if (zoom > 1.5) {
    c.setLineDash([3, 4]);
    c.lineWidth = 0.38;
    c.strokeStyle = "#a7c0fa88";
    c.stroke(roads);
    c.setLineDash([]);
  }
  c.restore();
}
export function drawRoute(c: Ctx, points: Point[], scale: number) {
  if (points.length < 2) return;
  const route = new Path2D();
  route.moveTo(...points[0]);
  for (const p of points.slice(1)) route.lineTo(...p);
  for (const [w, color] of [
    [18, "#031333"],
    [12, "#00f2fa"],
  ] as const) {
    c.lineWidth = w * scale;
    c.strokeStyle = color;
    c.stroke(route);
  }
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      dx = points[i][0] - x,
      dy = points[i][1] - y;
    if (Math.hypot(dx, dy) < 72 * scale) continue;
    c.save();
    c.translate(x + dx / 2, y + dy / 2);
    c.rotate(Math.atan2(dy, dx));
    c.scale(scale, scale);
    const arrows = new Path2D("M-9 -7L-2 0L-9 7M1 -7L8 0L1 7");
    c.lineWidth = 8;
    c.strokeStyle = "#061639";
    c.stroke(arrows);
    c.lineWidth = 4;
    c.strokeStyle = "white";
    c.stroke(arrows);
    c.restore();
  }
}
