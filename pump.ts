import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { price, repairRate, islandEdge } from "./petrol";
import { cities } from "./road";

// Geometry is shared across the whole map. Only the sign atlas and roof trim
// vary per city. Keep all static details in a single indexed draw per layer.
const facilities = new Map<boolean, T.Group>();
const variants = new Map<number, T.Group>();
const gold = "#ffbb2b",
  navy = "#132842",
  white = "#fff4df",
  rubber = "#21252d",
  steel = "#9daab1",
  red = "#db4533",
  teal = "#125166";
const palettes = [
  [navy, gold, teal],
  ["#17344d", "#62daff", "#245679"],
  ["#933d38", "#ffd592", "#89333b"],
  ["#642a21", "#ff9d30", "#603527"],
  ["#23534e", "#fff3de", "#217269"],
];

export function serviceStation(span: number, garage = false, city = 0) {
  const key = city * 2 + Number(garage);
  if (!variants.has(key)) {
    if (!facilities.has(garage)) facilities.set(garage, structure(garage));
    const group = facilities.get(garage)!.clone();
    const roof = group.getObjectByName("canopy")!;
    const [base, accent, workshop] = palettes[city];
    const color = garage ? workshop : base;
    const trim = new T.MeshStandardMaterial({ color, roughness: 0.43 });
    const panel = roof.getObjectByName("trim") as T.Mesh;
    panel.material = trim;
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 640;
    const c = canvas.getContext("2d")!;
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 640);
    c.fillStyle = accent;
    c.fillRect(0, 0, 1024, 9);
    c.fillRect(0, 186, 1024, 6);
    c.textAlign = "center";
    c.textBaseline = "middle";
    function label(
      text: string,
      x: number,
      y: number,
      width: number,
      size: number,
      ink = white,
    ) {
      c.font = "900 " + size + "px Arial";
      c.fillStyle = ink;
      c.fillText(text, x, y, width);
    }
    c.save();
    c.translate(95, 96);
    c.fillStyle = accent;
    if (garage) {
      for (const a of [-0.78, 0.78]) {
        c.save();
        c.rotate(a);
        c.fillRect(-9, -37, 18, 97);
        c.beginPath();
        c.arc(0, -33, 25, -0.9, Math.PI + 0.9);
        c.lineTo(-12, -31);
        c.lineTo(12, -31);
        c.fill();
        c.restore();
      }
    } else {
      c.beginPath();
      c.moveTo(0, -65);
      c.bezierCurveTo(0, -54, -44, -13, -44, 12);
      c.arc(0, 12, 44, Math.PI, 0, true);
      c.bezierCurveTo(44, -13, 0, -54, 0, -65);
      c.fill();
      c.fillStyle = white;
      c.beginPath();
      c.arc(0, 10, 33, 0.2, 1.6);
      c.fill();
    }
    c.restore();
    label(
      garage ? "USTAAD AUTO WORKS" : "TEZ PETROL",
      580,
      99,
      816,
      garage ? 96 : 125,
      accent,
    );
    label(cities[city].name.toUpperCase(), 256, 267, 467, 72, accent);
    c.fillStyle = "#111b25";
    c.fillRect(14, 326, 484, 153);
    label(
      garage ? "₹" + repairRate + " / 1%" : "₹" + price + " / L",
      256,
      406,
      428,
      105,
    );
    label(garage ? "REPAIRS" : "PETROL", 256, 558, 460, 85, accent);
    label(garage ? "SPARE PARTS" : "CASH  •  UPI", 768, 257, 465, 71);
    label(garage ? "SERVICE" : "AIR", 768, 388, 455, 91, accent);
    c.fillStyle = "#061e23";
    c.fillRect(512, 460, 512, 180);
    label("₹   150.00", 768, 510, 460, 76, "#9ff3c6");
    label("L    3.00", 768, 593, 460, 76, "#9ff3c6");
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map });
    for (const name of ["signs", "brand"])
      (group.getObjectByName(name) as T.Mesh).material = mat;
    variants.set(key, group);
  }
  const result = variants.get(key)!.clone();
  result.scale.x = span / 6;
  return result;
}

function structure(garage: boolean) {
  const root = new T.Group(),
    roof = new T.Group();
  roof.name = "canopy";
  root.add(roof);
  const signs: T.BufferGeometry[] = [];
  function sign(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    top: number,
    bottom: number,
    left = 512,
    right = 1024,
    rotation = 0,
  ) {
    const g = new T.PlaneGeometry(w, h).rotateY(rotation).translate(x, y, z);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        (left + uv.getX(i) * (right - left)) / 1024,
        1 - (bottom - uv.getY(i) * (bottom - top)) / 640,
      );
    return g;
  }
  const parts: T.BufferGeometry[] = [];
  function paint(g: T.BufferGeometry, color: string) {
    const tint = new T.Color(color),
      rgb = new T.BufferAttribute(
        new Float32Array(g.attributes.position.count * 3),
        3,
      );
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, tint.r, tint.g, tint.b);
    g.setAttribute("color", rgb);
    parts.push(g);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    angle = 0,
  ) {
    paint(new T.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), color);
  }
  function barrel(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: string,
  ) {
    paint(new T.CylinderGeometry(r, r, h, 12).translate(x, y, z), color);
  }
  function rim(
    x: number,
    y: number,
    z: number,
    r: number,
    t: number,
    color: string,
    flat = false,
  ) {
    paint(
      new T.TorusGeometry(r, t, 6, 16)
        .rotateX(flat ? Math.PI / 2 : 0)
        .translate(x, y, z),
      color,
    );
  }
  function batch(parent: T.Group) {
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    );
    parts.forEach((g) => g.dispose());
    parts.length = 0;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
  const edge = garage ? 7.6 : 8,
    depth = edge + 3.2,
    mid = edge - depth / 2;
  const trim = new T.Mesh(
    new T.BoxGeometry(16.5, 0.8, depth).translate(0, 3.92, mid),
  );
  trim.name = "trim";
  roof.add(trim);
  const brand = new T.Mesh(
    sign(0, 3.92, edge + 0.012, garage ? 6 : 4.66, 0.79, 0, 192, 0, 1024),
  );
  brand.name = "brand";
  roof.add(brand);
  box(0, 3.49, mid, 16.58, 0.078, depth + 0.06, garage ? steel : white);
  box(0, 4.36, mid, 16.63, 0.09, depth + 0.11, gold);
  if (garage) {
    // Corrugated pitched roof and exposed triangular steel trusses.
    for (const s of [-1, 1]) {
      box(s * 4.12, 4.89, mid, 8.44, 0.14, depth + 0.14, teal, -s * 0.12);
      for (let i = 0; i < 26; i++) {
        const x = (i + 0.5) * 0.31,
          h = 0.96 - 0.12 * x;
        box(s * x, 4.37 + h / 2, edge - 0.18, 0.318, h, 0.26, teal);
        box(s * x, 4.37 + h / 2, edge - 0.03, 0.041, h, 0.06, "#368095");
      }
    }
    for (const z of [-2, 1, 4, 7]) {
      box(0, 3.32, z, 16.3, 0.15, 0.15, rubber);
      for (let i = -7; i <= 7; i++)
        box(i, 3.115, z, 1.115, 0.066, 0.09, rubber, i % 2 ? 0.42 : -0.42);
      box(0, 2.918, z, 16.3, 0.07, 0.09, rubber);
    }
  } else {
    for (let i = -7; i <= 7; i++)
      box(i, 3.445, mid, 0.016, 0.015, depth - 0.1, steel);
    for (const x of [-6.9, -4.7, 4.7, 6.9])
      box(x, 4.47, mid, 2, 0.07, depth - 0.32, "#234865");
  }
  const lights: T.BufferGeometry[] = [];
  for (const x of [-6, -3, 0, 3, 6])
    for (const z of [-0.6, 2.9, 6.3]) {
      if (garage) {
        barrel(x, 3.154, z, 0.022, 0.6, rubber);
        paint(
          new T.CylinderGeometry(0.055, 0.27, 0.16, 12).translate(x, 2.818, z),
          rubber,
        );
        barrel(x, 2.731, z, 0.235, 0.036, "#ffdc83");
      } else {
        box(x, 3.407, z, 0.66, 0.06, 0.52, steel);
        box(x, 3.37, z, 0.56, 0.034, 0.42, white);
      }
      lights.push(parts.pop()!);
    }
  const glow = new T.Mesh(
    mergeGeometries(lights),
    new T.MeshBasicMaterial({ color: garage ? "#ffdf95" : "#fff7e3" }),
  );
  roof.add(glow);
  lights.forEach((g) => g.dispose());
  batch(roof);
  // Pavement and arrows guide drivers from either end of the through lane.
  box(0, 0.06, 0.6, 16.75, 0.12, 7.7, "#b3afa6");
  for (let i = 0; i < 32; i++)
    box(
      (i - 15.5) * 0.52,
      0.085,
      islandEdge - 0.115 / 2,
      0.52,
      0.17,
      0.115,
      i % 2 ? rubber : gold,
    );
  for (const s of [-1, 1]) {
    // Mark the side and rear limits of the paved pull-in, including the
    // narrow strip beyond the outer pillars.
    box(s * 8.66, 0.085, islandEdge - 0.058, 0.68, 0.17, 0.116, gold);
    for (let i = 0; i < 10; i++) {
      const length = (9.5 - islandEdge) / 10;
      box(
        s * 9.045,
        0.075,
        islandEdge + (i + 0.5) * length,
        0.09,
        0.15,
        length,
        i % 2 ? rubber : gold,
      );
    }
    box(0, 0.014, 6.8 + s * 1.14, 5, 0.009, 0.086, gold);
    for (let i = 0; i < 4; i++)
      box(s * 2.5, 0.014, 5.99 + i * 0.54, 0.083, 0.009, 0.34, white);
    for (let k = 0; k < 2; k++)
      paint(
        new T.BoxGeometry(0.78, 0.009, 0.12)
          .rotateY((k ? 1 : -1) * s * 0.64)
          .translate(4.5 * s, 0.014, 6.8 + (k ? 0.2 : -0.2)),
        white,
      );
    box(5.37 * s, 0.014, 6.8, 1.46, 0.009, 0.122, white);
  }
  box(0, 1.77, -3.19, 16.69, 3.4, 0.19, garage ? "#68574c" : "#d3c9ac");
  for (const s of [-1, 1]) {
    box(s * 8.23, 1.79, 0.53, 0.19, 3.38, 7.45, garage ? "#6a777c" : "#dcd4be");
    box(s * 7.87, 1.8, 3.85, 0.26, 3.38, 0.27, garage ? navy : white);
    box(s * 7.87, 0.55, 3.85, 0.32, 0.86, 0.33, garage ? gold : navy);
    barrel(s * 7.38, 0.49, 3.79, 0.111, 0.59, red);
    barrel(s * 7.38, 0.53, 3.79, 0.115, 0.113, white);
    box(s * 7.38, 0.829, 3.79, 0.175, 0.072, 0.075, rubber);
  }
  const accent = garage ? "#269ccc" : gold;
  function attendant(x: number, z: number, side: number) {
    const skin = "#a76742",
      uniform = garage ? "#3375aa" : "#e64833";
    for (const s of [-1, 1]) {
      box(x + 0.075 * s, 0.185, z + 0.025, 0.119, 0.13, 0.215, rubber);
      box(x + 0.075 * s, 0.4, z, 0.113, 0.36, 0.138, navy);
      box(x + 0.176 * s, 0.737, z, 0.099, 0.213, 0.147, uniform, 0.18 * s);
      box(x + 0.194 * s, 0.59, z + 0.026, 0.081, 0.153, 0.092, skin, 0.13 * s);
      box(x + 0.044 * s, 0.955, z + 0.108, 0.026, 0.022, 0.014, rubber);
    }
    box(x, 0.689, z, 0.29, 0.38, 0.181, uniform);
    box(x, 0.54, z, 0.294, 0.051, 0.187, navy);
    box(x, 0.742, z, 0.295, 0.036, 0.185, white);
    barrel(x, 0.874, z, 0.061, 0.108, skin);
    paint(
      new T.SphereGeometry(0.119, 10, 7)
        .scale(0.93, 1.09, 0.99)
        .translate(x, 0.948, z),
      skin,
    );
    barrel(x, 1.046, z, 0.122, 0.106, navy);
    box(x, 1.005, z + 0.102, 0.241, 0.023, 0.132, accent);
    // Nozzle handle or wrench carried at the attendant's side.
    const u = x + side * 0.2;
    box(u, 0.517, z + 0.086, 0.047, 0.222, 0.051, garage ? steel : "#169462");
    box(u, 0.642, z + 0.086, 0.099, 0.044, 0.058, steel);
  }

  // A price totem is readable head-on and from both directions of travel.
  const px = -6.73;
  box(px, 1.43, 3.93, 1.21, 2.64, 0.5, navy);
  box(px, 2.79, 3.93, 1.25, 0.08, 0.54, gold);
  signs.push(sign(px, 1.98, 4.19, 1.19, 1.37, 192, 640, 0, 512));
  for (const s of [-1, 1])
    signs.push(
      sign(
        px + s * 0.613,
        2.12,
        3.93,
        0.482,
        0.64,
        192,
        640,
        0,
        512,
        (s * Math.PI) / 2,
      ),
    );
  box(px, 1.23, 3.93, 1.24, 0.06, 0.52, gold);

  // Staffed glass-fronted shop, stocked shelves and POS terminal.
  function rack(x: number, z: number) {
    box(x, 1.22, z, 2.55, 2.2, 0.1, navy);
    for (let row = 0; row < 4; row++) {
      const y = 0.38 + row * 0.462;
      box(x, y, z + 0.15, 2.5, 0.052, 0.32, steel);
      for (let i = 0; i < 8; i++) {
        const u = x - 1.05 + 0.3 * i;
        box(
          u,
          y + 0.175,
          z + 0.18,
          0.23,
          0.3,
          0.19,
          [gold, "#df4831", "#0b8c72", white][(i + row) % 4],
        );
        box(u, y + 0.19, z + 0.28, 0.183, 0.09, 0.027, white);
      }
    }
  }
  const shop = garage ? 6.23 : 4.78;
  rack(shop, -2.99);
  for (const s of [-1, 1]) {
    box(shop + s * 1.58, 1.4, -1.31, 0.092, 2.55, 3.5, steel);
    box(shop + s * 1.54, 1.48, 0.45, 0.12, 2.71, 0.135, navy);
    box(shop + s * 1.18, 1.365, 0.44, 0.585, 2.39, 0.12, "#517084");
    for (let i = 0; i < 2; i++)
      box(
        shop + s * 1.18,
        1.6 + i * 0.25,
        0.513,
        0.526,
        0.056,
        0.01,
        "#9cc0c8",
        0.3,
      );
  }
  box(shop, 2.55, 0.38, 3.28, 0.67, 0.28, navy);
  signs.push(sign(shop, 2.54, 0.53, 2.89, 0.57, 192, 320));
  box(shop, 0.445, 0.41, 3.01, 0.644, 0.395, garage ? "#875037" : teal);
  box(shop, 0.785, 0.41, 3.16, 0.07, 0.55, white);
  box(shop + 0.49, 0.946, 0.4, 0.409, 0.26, 0.08, rubber);
  attendant(shop - 0.27, -0.12, 1);
  // Decorative planter with broad leaves near the cashier kiosk.
  function planter(x: number, z: number) {
    paint(
      new T.CylinderGeometry(0.28, 0.18, 0.39, 10).translate(x, 0.318, z),
      "#ba613b",
    );
    barrel(x, 0.515, z, 0.29, 0.09, "#f7b96c");
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      paint(
        new T.SphereGeometry(1, 6, 4)
          .scale(0.12, 0.38, 0.075)
          .rotateZ(0.79)
          .rotateY(a)
          .translate(x - 0.192 * Math.cos(a), 0.747, z + 0.192 * Math.sin(a)),
        ["#488443", "#759442", "#87ac4a"][i % 3],
      );
    }
  }
  planter(shop + 1.13, 1.07);
  planter(-7.35, 2.1);
  if (garage) {
    // Rolled shutters, service counters and tools.
    for (const x of [-4.7, 1.55, 6.2]) {
      const width = x === 6.2 ? 3 : 5.75;
      paint(
        new T.CylinderGeometry(0.185, 0.185, width, 12)
          .rotateZ(Math.PI / 2)
          .translate(x, 2.937, 2.66),
        steel,
      );
      for (let j = 0; j < 3; j++)
        box(x, 2.785 - j * 0.073, 2.67, width, 0.064, 0.112, "#73868b");
    }
    for (const x of [-1.64, 4.49]) {
      box(x, 1.77, 2.64, 0.189, 3.3, 0.229, navy);
      box(x, 0.548, 2.64, 0.227, 0.854, 0.259, gold);
      for (let i = 0; i < 4; i++)
        box(x, 0.275 + 0.174 * i, 2.781, 0.229, 0.071, 0.026, rubber, 0.3);
    }
    rack(-5.72, -2.98);
    box(0.35, 1.76, -2.968, 4.37, 1.285, 0.12, rubber);
    for (let i = 0; i < 11; i++) {
      const x = -1.5 + i * 0.36,
        h = 0.4 + 0.048 * (i % 7);
      box(x, 1.82, -2.827, 0.055, h, 0.07, steel);
      rim(x, 1.82 + h / 2, -2.827, 0.082, 0.025, steel);
      box(x, 1.82 - h / 2, -2.827, 0.145, 0.07, 0.06, i % 2 ? gold : red);
    }
    for (const [x, z] of [
      [-5.64, 2.67],
      [0.013, -2.18],
      [3.41, 1.75],
    ]) {
      box(x, 0.605, z, 1.127, 0.777, 0.54, red);
      box(x, 1.012, z, 1.19, 0.066, 0.591, steel);
      for (let i = 0; i < 4; i++)
        box(x, 0.355 + i * 0.17, z + 0.285, 0.975, 0.032, 0.038, white);
      for (const s of [-1, 1])
        barrel(x + s * 0.446, 0.186, z, 0.078, 0.135, rubber);
    }
    for (const x of [-2.55, 3.35]) {
      for (let i = 0; i < 5; i++)
        rim(x, 0.225 + 0.195 * i, -1.05, 0.355, 0.101, rubber, true);
      for (let i = 0; i < 3; i++)
        rim(x, 1.75, -2.7 + 0.061 * i, 0.426 + i * 0.063, 0.031, gold);
    }
    // Raised three-wheeler. The rear panel is open to show the engine.
    const ax = -3.94;
    box(ax, 0.19, 1.83, 2, 0.14, 2.28, rubber);
    for (const z of [1.25, 2.52]) {
      for (const s of [-1, 1])
        box(ax, 0.61, z, 1.67, 0.118, 0.155, red, s * 0.472);
      paint(
        new T.CylinderGeometry(0.115, 0.115, 0.19, 10)
          .rotateX(Math.PI / 2)
          .translate(ax, 0.61, z),
        steel,
      );
    }
    box(ax, 1.01, 1.83, 2, 0.134, 2.28, red);
    box(ax, 1.093, 1.83, 1.924, 0.044, 2.149, rubber);
    for (const [x, z] of [
      [ax - 0.439, 2.44],
      [ax + 0.439, 2.44],
      [ax, 1.173],
    ]) {
      paint(
        new T.CylinderGeometry(0.18, 0.18, 0.135, 12)
          .rotateZ(Math.PI / 2)
          .translate(x, 1.294, z),
        rubber,
      );
    }
    const green = "#0c8954";
    box(ax, 1.556, 1.831, 1.124, 0.416, 1.875, green);
    box(ax, 1.979, 1.83, 1.106, 0.542, 1.853, gold);
    box(ax, 2.279, 1.83, 1.06, 0.108, 1.77, gold);
    for (const s of [-1, 1]) {
      box(ax + s * 0.554, 1.882, 1.794, 0.019, 0.506, 1.224, navy);
      box(ax + s * 0.447, 1.505, 2.79, 0.116, 0.202, 0.041, red);
      box(ax + s * 0.447, 1.533, 2.813, 0.102, 0.038, 0.015, white);
    }
    box(ax, 1.945, 2.76, 0.608, 0.301, 0.037, rubber);
    box(ax, 1.945, 2.785, 0.548, 0.241, 0.027, "#497184");
    box(ax, 1.553, 2.781, 0.707, 0.375, 0.031, rubber);
    for (let i = 0; i < 4; i++)
      box(ax - 0.15, 1.435 + i * 0.057, 2.831, 0.25, 0.029, 0.08, steel);
    rim(ax + 0.148, 1.526, 2.861, 0.112, 0.031, steel);
    box(ax, 1.758, 2.917, 0.716, 0.039, 0.331, green);
    box(ax, 1.341, 2.793, 1.124, 0.068, 0.076, steel);
    attendant(-3.15, 3.17, -1);
  } else {
    // Raised islands, bollards, hanging twin hoses and keyed fuel nozzles.
    for (const x of [-4.07, 0, 4.07]) {
      box(x, 1.8, 2.315, 0.431, 3.34, 0.509, white);
      box(x, 0.65, 2.315, 0.468, 1.067, 0.546, navy);
      box(x, 0.178, 3.279, 2.45, 0.115, 2.196, gold);
      box(x, 0.96, 3.893, 1.116, 1.446, 0.686, white);
      box(x, 0.557, 3.893, 1.134, 0.653, 0.71, navy);
      box(x, 0.85, 3.893, 1.15, 0.087, 0.713, gold);
      box(x, 1.339, 4.25, 1.018, 0.531, 0.059, rubber);
      if (x !== 0) signs.push(sign(x, 1.34, 4.287, 0.94, 0.45, 461, 640));
      box(x, 1.736, 3.893, 1.236, 0.136, 0.797, gold);
      for (const s of [-1, 1]) {
        const u = x + s * 1.085;
        barrel(u, 0.494, 4.068, 0.073, 0.532, gold);
        barrel(u, 0.631, 4.068, 0.077, 0.075, rubber);
        if (x === 0 && s === 1) continue;
        const path = new T.CatmullRomCurve3(
          [
            [0.56, 0.842],
            [0.755, 0.372],
            [0.903, 0.44],
            [0.904, 0.914],
            [0.673, 1.299],
          ].map(([dx, y]) => new T.Vector3(x + s * dx, y, 4.073)),
        );
        paint(new T.TubeGeometry(path, 15, 0.031, 5, false), rubber);
        box(
          x + s * 0.655,
          1.307,
          4.085,
          0.122,
          0.3,
          0.152,
          s === 1 ? "#169957" : red,
          -s * 0.34,
        );
        box(x + s * 0.598, 1.472, 4.085, 0.208, 0.048, 0.067, steel);
      }
    }
    attendant(5.646, 3.713, -1);
    // Compressor, analog gauge and hose reel.
    box(-3.215, 0.87, -1.22, 1.107, 1.47, 0.56, navy);
    box(-3.215, 1.655, -1.22, 1.178, 0.106, 0.601, gold);
    signs.push(sign(-3.215, 1.374, -0.919, 0.984, 0.367, 320, 459));
    rim(-3.215, 0.934, -0.933, 0.17, 0.031, steel);
    paint(
      new T.CylinderGeometry(0.153, 0.153, 0.029, 16)
        .rotateX(Math.PI / 2)
        .translate(-3.215, 0.934, -0.928),
      white,
    );
    box(-3.197, 0.965, -0.9, 0.018, 0.146, 0.022, rubber, -0.4);
    for (let j = 0; j < 3; j++)
      rim(-2.601, 0.707, -0.833 + j * 0.064, 0.254, 0.032, gold);
    rack(-5.783, -2.979);
    planter(1.63, -1.48);
  }
  batch(root);
  const boards = new T.Mesh(mergeGeometries(signs));
  boards.name = "signs";
  root.add(boards);
  signs.forEach((g) => g.dispose());
  return root;
}
