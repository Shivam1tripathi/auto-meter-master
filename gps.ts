import { cities, links, cityId, BLOCK, landmarks, zoneRadius } from "./road";
import { boundary, barricade, type Vehicle } from "./driving";
import { stations, garages, serviceOffset } from "./petrol";
import { turnCue } from "./dispatch";

export function navigation(
  canvas: HTMLCanvasElement,
  car: Vehicle,
  cars: Vehicle[],
  path: number[][],
  block: number,
  onboard: boolean,
) {
  const c = canvas.getContext("2d")!,
    accent = onboard ? "#44ebac" : "#48ceff";
  const scale = 172 / BLOCK,
    zoom = Math.min(3.2, BLOCK / 36),
    angle = -Math.PI / 2 - car.yaw;
  const trigX = Math.cos(angle),
    trigZ = Math.sin(angle);
  const cx = 260,
    cy = 203;
  const project = (x: number, z: number) => [
    cx + zoom * scale * ((x - car.x) * trigX - (z - car.z) * trigZ),
    cy + zoom * scale * ((x - car.x) * trigZ + (z - car.z) * trigX),
  ];
  function circle(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
  ) {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  function stroke(w: number, color: string) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
  c.save();
  c.fillStyle = "#111e30";
  c.fillRect(0, 0, 520, 396);
  c.translate(cx, cy);
  c.rotate(angle);
  c.scale(zoom, zoom);
  c.translate(-car.x * scale, -car.z * scale);
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const city of cities)
    for (let i = city.center - 3; i <= city.center + 3; i++)
      for (let j = city.row - 3; j < city.row + 3; j++) {
        const x = i * 172,
          y = (j + 0.5) * 172;
        if (
          Math.abs(x - car.x * scale) > 360 ||
          Math.abs(y - car.z * scale) > 360
        )
          continue;
        rect(x - 72, y - 72, 144, 144, 13, "#223346");
        for (let u = 0; u < 3; u++)
          for (let v = 0; v < 3; v++) {
            const n = (i * 7 + j * 3 + u * 11 + v * 7 + 139) % 13;
            const a = x - 65 + u * 45,
              b = y - 65 + v * 45;
            rect(a, b, 40 - (n % 3) * 3, 38, 4, n < 3 ? "#23554e" : city.color);
            if (n < 3)
              for (let t = 0; t < 4; t++)
                circle(
                  a + 9 + (t % 2) * 13,
                  b + 10 + Math.floor(t / 2) * 15,
                  6,
                  "#347462",
                );
          }
      }
  for (const link of links) {
    c.save();
    if (link.vertical) {
      c.translate(-86, link.center * 172);
      c.rotate(Math.PI / 2);
      c.translate(-688, 0);
    } else c.translate((link.center - 4) * 172, 0);
    rect(516, -520, 344, 1040, 0, "#164638");
    for (let i = 0; i < 120; i++)
      circle(
        528 + ((i * 79) % 320),
        -510 + ((i * 157) % 1020),
        10,
        i % 2 ? "#285e42" : "#367455",
      );
    c.restore();
  }
  c.beginPath();
  for (const { center, row } of cities) {
    for (let i = -2.5; i <= 2.5; i++) {
      c.moveTo((center + i) * 172, row * 172 - 430);
      c.lineTo((center + i) * 172, row * 172 + 430);
    }
    for (let j = -2; j <= 2; j++) {
      c.moveTo((center - 3) * 172, (row + j) * 172);
      c.lineTo((center + 3) * 172, (row + j) * 172);
    }
  }
  for (const link of links) {
    if (link.vertical) {
      c.moveTo(-86, (link.center - 1) * 172);
      c.lineTo(-86, (link.center + 1) * 172);
      continue;
    }
    c.moveTo((link.center - 1) * 172, 172);
    c.lineTo((link.center + 1) * 172, 172);
  }
  stroke(34 / zoom, "#73889b");
  stroke(30 / zoom, "#4e637b");
  c.setLineDash([7, 8]);
  stroke(1.6 / zoom, "#94a4b6");
  c.setLineDash([]);
  for (const b of block < 0 ? boundary : [...boundary, barricade(block)]) {
    c.save();
    c.translate(b.x * scale, b.z * scale);
    if (!b.acrossX) c.rotate(Math.PI / 2);
    rect(-17, -5, 34, 10, 3, "#ff665c");
    rect(-9, -5, 5, 10, 0, "#fff");
    rect(4, -5, 5, 10, 0, "#fff");
    c.restore();
  }
  for (const s of landmarks) {
    const x = s.x * scale,
      y = s.z * scale,
      r = zoneRadius * scale;
    c.beginPath();
    c.moveTo(x - (s.horizontal ? r : 0), y - (s.horizontal ? 0 : r));
    c.lineTo(x + (s.horizontal ? r : 0), y + (s.horizontal ? 0 : r));
    stroke(27 / zoom, s.name === "School" ? "#f7ba4788" : "#13c9b688");
  }
  let distance = 0,
    px = car.x,
    pz = car.z;
  c.beginPath();
  c.moveTo(px * scale, pz * scale);
  for (const [x, z] of path) {
    distance += Math.hypot(x - px, z - pz);
    px = x;
    pz = z;
    c.lineTo(x * scale, z * scale);
  }
  stroke(20 / zoom, "#041829");
  stroke(13 / zoom, accent);
  let prev = [car.x, car.z];
  for (const point of path) {
    const [x, y] = project(prev[0], prev[1]),
      [u, v] = project(point[0], point[1]);
    const len = Math.hypot(u - x, v - y);
    c.save();
    c.translate(prev[0] * scale, prev[1] * scale);
    c.rotate(Math.atan2(point[1] - prev[1], point[0] - prev[0]));
    c.scale(1 / zoom, 1 / zoom);
    for (let i = 53; i < len - 26; i += 64) {
      c.beginPath();
      c.moveTo(i - 5, -5);
      c.lineTo(i + 1, 0);
      c.lineTo(i - 5, 5);
      stroke(4, "#fff");
    }
    c.restore();
    prev = point;
  }
  for (const v of cars) {
    if (Math.abs(v.x - car.x) > 48 || Math.abs(v.z - car.z) > 48) continue;
    c.save();
    c.translate(v.x * scale, v.z * scale);
    c.rotate(v.yaw);
    c.scale(0.75 / zoom, 0.75 / zoom);
    rect(-6, -4, 12, 8, 3, "#0e2339");
    rect(-5, -3, 10, 6, 2, "#ffc26c");
    c.restore();
  }
  c.restore();
  // Keep the player arrow, trip pin, compass and other labels readable.
  const occupied = [
    [cx, cy, 91, 54],
    [483, 37, 83, 45],
    [89, 32, 137, 42],
  ];
  const last = path.at(-1);
  if (last) {
    const [x, y] = project(last[0], last[1]);
    const k = Math.max(
      1,
      Math.abs(x - cx) / 230,
      (cy - y) / 167,
      (y - cy) / 96,
    );
    const a = cx + (x - cx) / k,
      b = cy + (y - cy) / k;
    occupied.push([a, b, 77, 39]);
    circle(a, b, 19, "#fff");
    circle(a, b, 15, accent);
    circle(a, b, 6, "#0a2834");
  }
  for (const s of [...stations(), ...garages()]) {
    const [x, y] = project(s.x, s.z - serviceOffset);
    if (
      x < 16 ||
      x > 504 ||
      y < 18 ||
      y > 309 ||
      occupied.some(
        ([a, b, w, h]) =>
          Math.abs(a - x) < w * 0.55 && Math.abs(b - y) < h * 0.65,
      )
    )
      continue;
    rect(
      x - 20,
      y - 20,
      40,
      40,
      11,
      s.name === "Repair" ? "#52d9ff" : "#ffce50",
    );
    c.fillStyle = "#112438";
    c.font = "bold 25px Segoe UI Symbol";
    c.textAlign = "center";
    c.fillText(s.name === "Repair" ? "🔧︎" : "⛽︎", x, y + 9);
    occupied.push([x, y, 65, 42]);
  }
  for (const s of landmarks) {
    const [x, y] = project(s.x, s.z);
    if (x < 0 || x > 520 || y < 0 || y > 329) continue;
    const dx = s.horizontal ? trigZ : -trigX,
      dy = s.horizontal ? -trigX : -trigZ;
    for (const side of [1, -1]) {
      const u = x + side * dx * 94,
        v = y + side * dy * 57;
      if (
        u < 55 ||
        u > 465 ||
        v < 18 ||
        v > 310 ||
        occupied.some(
          ([a, b, w, h]) => Math.abs(a - u) < w && Math.abs(b - v) < h,
        )
      )
        continue;
      const color = s.name === "School" ? "#ffcf58" : "#5ff5dc";
      rect(u - 53, v - 16, 106, 32, 9, "#071b2df5");
      c.textAlign = "center";
      c.fillStyle = color;
      c.font = "bold 21px Arial";
      c.fillText(s.name, u, v + 7);
      occupied.push([u, v, 110, 36]);
      break;
    }
  }
  circle(cx, cy, 38, "#50bfff40");
  circle(cx, cy, 26, "#0a1a2c88");
  c.beginPath();
  c.moveTo(cx, cy - 26);
  c.lineTo(cx + 18, cy + 18);
  c.lineTo(cx, cy + 10);
  c.lineTo(cx - 18, cy + 18);
  c.closePath();
  c.fillStyle = "#218fff";
  c.fill();
  c.lineJoin = "round";
  stroke(5, "white");
  circle(483, 37, 25, "#0b182dee");
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.font = "bold 19px Arial";
  c.fillText("N", 483, 44);
  circle(483 + 20 * trigZ, 37 - 20 * trigX, 4, "#ff7962");
  rect(0, 329, 520, 67, 0, "#081729");
  c.textAlign = "left";
  c.font = "bold 25px Segoe UI, Arial";
  c.fillStyle = accent;
  const cue = turnCue(car, path);
  const first = path.find(([x, z]) => Math.hypot(x - car.x, z - car.z) > 3);
  const dir = first
    ? Math.atan2(first[1] - car.z, first[0] - car.x) - car.yaw
    : 0;
  const instruction = !last
    ? "Free Ride"
    : distance < 2.5
      ? "Stop here"
      : Math.cos(dir) < -0.68
        ? "U-turn at junction"
        : cue ||
          (Math.abs(Math.sin(dir)) > 0.8
            ? Math.sin(dir) > 0
              ? "Turn right"
              : "Turn left"
            : "Continue straight");
  c.fillText(instruction, 19, 371, 322);
  c.textAlign = "right";
  c.fillStyle = "#fff";
  if (last) c.fillText((distance * 0.05).toFixed(1) + " km", 501, 371);
  rect(12, 12, 154, 39, 10, "#0b182dee");
  c.font = "bold 19px Segoe UI, Arial";
  c.textAlign = "left";
  c.fillStyle = accent;
  c.fillText(!last ? "EXPLORE" : onboard ? "DROP-OFF" : "PICKUP", 27, 39);
  circle(145, 32, 6, accent);
}
