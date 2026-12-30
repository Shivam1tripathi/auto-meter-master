import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// One painted frontage and one batched architectural mesh per shop prototype.
export function bazaar(k: number) {
  const marble = k >= 8,
    pink = k < 4 || marble,
    variant = k % 4;
  const root = new T.Group(),
    parts: T.BufferGeometry[] = [];
  const wall = marble
    ? ["#fff4d8", "#a94837", "#ebd9bc", "#ce7455"][variant]
    : (pink
        ? ["#d47467", "#ef9880", "#c76456", "#e88370"]
        : ["#cd993f", "#b96a35", "#f0bb62", "#944738"])[variant];
  const accent = (
    pink
      ? ["#167678", "#964041", "#67335a", "#315384"]
      : ["#682866", "#ae383c", "#176756", "#4a366a"]
  )[variant];
  const trim = marble ? "#fffdf2" : pink ? "#ffe3ae" : "#ffe49e",
    dark = pink ? "#823638" : "#63382b";
  const name = [
    "Johari Jewels",
    "Blue Pottery",
    "Bandhani House",
    "Jaipur Kites",
    "Banarasi Silk",
    "Kashi Paan",
    "Ghat Chai",
    "Sitar House",
    "Agra Petha",
    "Marble Inlay",
    "Fort Sweets",
    "Yamuna Crafts",
  ][k];
  const floors = pink ? 2 + (variant % 2) : 2 + ((variant + 1) % 3);
  const h = 2.25 + 1.65 * floors;
  function add(
    geo: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    const rgb = new T.Color(color),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) rgb.toArray(arr, i);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    parts.push(g);
  }
  function box(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    height: number,
    d: number,
  ) {
    add(new T.BoxGeometry(w, height, d), color, x, y, z);
  }
  function cone(
    c: string,
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    height: number,
    n = 12,
  ) {
    add(new T.CylinderGeometry(top, bottom, height, n), c, x, y, z);
  }
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 288 + floors * 212;
  const ctx = canvas.getContext("2d")!;
  const rect = (c: string, x: number, y: number, w: number, d: number) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, d);
  };
  rect(wall, 0, 0, 768, canvas.height);
  for (let f = 0; f < floors; f++) {
    const y = f * 212;
    const count = pink ? 5 : 3;
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.translate(((i + 0.5) * 768) / count, y + 15);
      const w = pink ? 48 : 64;
      ctx.beginPath();
      ctx.moveTo(-w, 164);
      ctx.lineTo(-w, 60);
      if (pink) {
        ctx.quadraticCurveTo(-w, 34, -30, 33);
        ctx.quadraticCurveTo(-32, 20, -16, 19);
        ctx.lineTo(0, 3);
        ctx.lineTo(16, 19);
        ctx.quadraticCurveTo(32, 20, 30, 33);
        ctx.quadraticCurveTo(w, 34, w, 60);
      } else ctx.arc(0, 60, w, Math.PI, 2 * Math.PI);
      ctx.lineTo(w, 164);
      ctx.closePath();
      ctx.fillStyle = "#39232b";
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = trim;
      ctx.stroke();
      for (let n = -1; n <= 1; n++) {
        rect((i + f + k) % 3 ? "#593433" : "#e99d55", n * 26 - 11, 68, 22, 89);
        for (let b = 0; b < 8; b++) rect(dark, n * 26 - 11, 71 + b * 11, 22, 3);
      }
      if (pink)
        for (let j = 0; j < 5; j++)
          for (let t = 0; t < 4; t++) {
            ctx.fillStyle = trim;
            ctx.beginPath();
            ctx.arc((j - 2) * 11, 30 + t * 8, 2.7, 0, Math.PI * 2);
            ctx.fill();
          }
      rect(trim, -w - 9, 169, w * 2 + 18, 6);
      ctx.restore();
    }
  }
  const sy = floors * 212;
  rect("#301f25", 0, sy, 768, 288);
  rect(accent, 0, sy, 768, 74);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff1bb";
  ctx.font = "bold 49px Georgia";
  ctx.fillText(name, 384, sy + 54);
  const colors = [
    "#e56a38",
    "#efbd36",
    "#358988",
    "#bd3f5b",
    "#635397",
    "#a6c373",
  ];
  for (let i = 0; i < 10; i++) {
    const x = 8 + i * 76;
    if (i === 4 || i === 5) continue;
    for (let j = 0; j < 6; j++) {
      const color = colors[(i + j + k) % 6];
      rect(color, x + 3, sy + 91 + j * 28, 65, 24);
      rect("#ffd289", x + 10, sy + 93 + j * 28, 4, 20);
      rect("#ffffff49", x + 7, sy + 93 + j * 28, 56, 3);
    }
  }
  if (k !== 2 && k !== 4) {
    rect("#35202a", 0, sy + 74, 768, 214);
    for (const left of [0, 460]) {
      rect("#643c32", left, sy + 236, 308, 52);
      for (let row = 0; row < 2; row++) {
        const y = sy + 124 + row * 77;
        rect("#bb8451", left, y + 32, 308, 7);
        for (let j = 0; j < 4; j++) {
          ctx.save();
          ctx.translate(left + 39 + j * 76, y);
          ctx.fillStyle = colors[(k + j + row) % 6];
          if (k === 8 || k === 10) {
            rect("#d7a849", -34, 19, 68, 8);
            for (let layer = 0; layer < 3; layer++)
              for (let t = 0; t < 4 - layer; t++) {
                const u = (t - (3 - layer) / 2) * 15,
                  v = 6 - 13 * layer;
                rect(k === 8 ? "#fff0d0" : "#ffb342", u - 6, v, 13, 12);
                rect("#b48642", u - 2, v + 2, 5, 2);
              }
          } else if (k === 9) {
            ctx.fillStyle = "#fff5da";
            ctx.beginPath();
            ctx.arc(0, 0, 30, 0, Math.PI * 2);
            ctx.fill();
            for (let n = 0; n < 8; n++) {
              ctx.rotate(Math.PI / 4);
              ctx.fillStyle = n % 2 ? "#16645a" : "#b34539";
              ctx.beginPath();
              ctx.ellipse(0, 15, 4, 10, 0, 0, 2 * Math.PI);
              ctx.fill();
            }
          } else if (k === 3) {
            ctx.rotate(0.77);
            ctx.fillRect(-22, -22, 44, 44);
            rect("#ffd17b", -1, -22, 2, 44);
            rect("#ffd17b", -22, -1, 44, 2);
          } else if (k === 0) {
            ctx.strokeStyle = "#ffd17b";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, -13, 21, 0, Math.PI);
            ctx.stroke();
            rect("#ffc531", -4, 8, 8, 9);
          } else if (k === 5) {
            ctx.fillStyle = j % 2 ? "#63a957" : "#92bf5e";
            ctx.beginPath();
            ctx.ellipse(0, 0, 14, 28, 0.55, 0, Math.PI * 2);
            ctx.fill();
          } else if (k === 7) {
            rect("#cb8643", -4, -34, 8, 48);
            ctx.fillStyle = "#d48332";
            ctx.beginPath();
            ctx.arc(0, 13, 16, 0, Math.PI * 2);
            ctx.fill();
            rect("#ffe2a4", -1, -30, 2, 52);
          } else {
            const c = k === 1 ? (j % 2 ? "#2e9cbf" : "#c9e4f8") : "#d9b488";
            ctx.fillStyle = c;
            ctx.beginPath();
            ctx.ellipse(0, 8, 23, 21, 0, 0, Math.PI * 2);
            ctx.fill();
            rect(c, -11, -19, 22, 20);
            rect("#e8d8bc", -14, -23, 28, 6);
            rect(k === 1 ? "#27508f" : "#bc7843", -22, 5, 44, 5);
          }
          ctx.restore();
        }
      }
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const shell = new T.Mesh(
    new T.BoxGeometry(5.8, h, 5.1),
    new T.MeshStandardMaterial({ map: texture, roughness: 0.95 }),
  );
  shell.position.set(0, h / 2 + 0.08, -0.3);
  shell.castShadow = true;
  shell.receiveShadow = true;
  root.add(shell);
  box("#ae8972", 0, 0.07, 0, 6, 0.14, 6);
  for (let f = 0; f <= floors; f++) {
    const y = 2.33 + 1.65 * f;
    box(trim, 0, y, 0, 5.99, 0.12, 5.94);
    box(dark, 0, y - 0.11, 2.52, 5.92, 0.09, 0.62);
    if (f === floors) continue;
    if (pink) {
      for (let i = -2; i <= 2; i++) {
        box(wall, i * 1.16, y + 0.23, 2.57, 1, 0.34, 0.47);
        box(trim, i * 1.16, y + 0.42, 2.57, 1.08, 0.055, 0.55);
        for (let j = -2; j <= 2; j++)
          box(trim, i * 1.16 + j * 0.18, y + 0.23, 2.815, 0.055, 0.31, 0.03);
      }
    } else {
      box(dark, 0, y + 0.49, 2.83, 5.87, 0.07, 0.09);
      for (let i = -12; i <= 12; i++)
        box(dark, i * 0.23, y + 0.24, 2.83, 0.035, 0.48, 0.035);
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * 1.91 + 0.17 * (f % 2);
        box(
          colors[(j + f + variant) % 6],
          x,
          y + 0.18,
          2.91,
          0.84,
          0.69,
          0.035,
        );
        box("#ffd581", x, y - 0.08, 2.94, 0.84, 0.045, 0.04);
      }
    }
  }
  for (const i of pink ? [-2, -1, 1, 2] : [-2, 2]) {
    const x = i * 1.41;
    box(pink ? trim : dark, x, 0.81, 2.64, 0.13, 1.62, 0.16);
    box(dark, x, 0.26, 2.64, 0.24, 0.31, 0.27);
    box(trim, x, 1.59, 2.64, 0.34, 0.16, 0.32);
  }
  for (let i = 0; i < 16; i++) {
    const x = (i - 7.5) * 0.37;
    const stripe = i % 2 ? accent : trim;
    add(
      new T.BoxGeometry(0.37, 0.048, 0.78).rotateX(0.19),
      stripe,
      x,
      1.716,
      2.58,
    );
    box(stripe, x, 1.597, 2.963, 0.37, 0.13, 0.035);
  }
  for (const side of [-1, 1]) {
    box(dark, side * 2.71, 1.326, 2.514, 0.065, 0.54, 0.42);
    box(trim, side * 2.71, 1.576, 2.522, 0.109, 0.064, 0.5);
  }

  if (!pink) {
    for (let n = 0; n < 3; n++)
      box(
        n === 1 ? "#bb6b38" : "#d98c54",
        0,
        0.12 + n * 0.08,
        2.91 - n * 0.19,
        5.7,
        0.16,
        0.18,
      );
    for (const x of [-1.9, 1.9]) {
      cone("#b34b25", x, 0.55, 2.7, 0.31, 0.19, 0.5);
      for (let j = -2; j <= 2; j++)
        add(
          new T.SphereGeometry(0.12, 6, 4),
          j % 2 ? "#ffad28" : "#f76417",
          x + j * 0.11,
          0.83 + 0.07 * (j % 2),
          2.7,
        );
    }
  }

  const stock = (
    [
      "jewels",
      "crafts",
      "textiles",
      "kites",
      "textiles",
      "paan",
      "tea",
      "sitar",
      "sweets",
      "crafts",
      "sweets",
      "crafts",
    ] as const
  )[k];
  shopCounter(add, 2.25, k, accent, stock, pink ? 0.14 : 0.35);
  if (marble) {
    box(trim, 0, h + 0.3, 0, 5.8, 0.45, 5.4);
    cone(trim, 0, h + 0.88, 0, 1.24, 1.3, 0.8);
    add(
      new T.SphereGeometry(1.36, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      trim,
      0,
      h + 1.24,
      0,
    );
    cone("#d0a341", 0, h + 2.81, 0, 0.025, 0.13, 0.65);
    for (const x of [-2.5, 2.5]) {
      cone(trim, x, h + 0.93, 2.3, 0.2, 0.32, 1.85);
      cone(accent, x, h + 1.99, 2.3, 0.065, 0.36, 0.48);
    }
  } else if (pink) {
    for (let i = -7; i <= 7; i++)
      box(wall, i * 0.38, h + 0.31, 2.47, 0.28, 0.4, 0.33);
    for (const x of [-2, 2]) {
      for (const s of [-1, 1])
        for (const t of [-1, 1])
          cone(trim, x + s * 0.43, h + 0.56, 1.5 + t * 0.43, 0.06, 0.075, 1);
      box(trim, x, h + 1.11, 1.5, 1.46, 0.13, 1.46);
      add(
        new T.SphereGeometry(0.63, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        wall,
        x,
        h + 1.16,
        1.5,
      );
      cone("#ffbf39", x, h + 1.88, 1.5, 0.02, 0.11, 0.39);
    }
  } else if (variant === 0 || variant === 3) {
    const x = variant === 0 ? -1 : 1;
    for (let i = 0; i < 7; i++)
      cone(
        i % 2 ? trim : wall,
        x,
        h + 0.28 + i * 0.37,
        0,
        1.02 - i * 0.14,
        1.25 - i * 0.14,
        0.45,
        8,
      );
    cone("#ffbf39", x, h + 2.92, 0, 0.03, 0.18, 0.65);
    box("#ff8822", x + 0.35, h + 3.08, 0, 0.69, 0.32, 0.04);
  } else {
    box(wall, 0, h + 0.31, 0, 5.7, 0.49, 5.6);
    for (const x of [-1.6, 1.6])
      cone(accent, x, h + 1.06, 1.5, 0.08, 0.86, 0.59);
  }
  const geometry = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  const details = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  );
  details.castShadow = true;
  details.receiveShadow = true;
  root.add(details);
  return root;
}

// Coordinates are relative to the shop wall, with +Z towards the street.
// Feed every element to the existing prototype batch, including the vendor.
export function shopCounter(
  add: (
    geo: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
  ) => void,
  front: number,
  k: number,
  accent: string,
  stock:
    | "tea"
    | "sweets"
    | "textiles"
    | "spices"
    | "crafts"
    | "flowers"
    | "books"
    | "jewels"
    | "kites"
    | "paan"
    | "sitar",
  floor = 0.14,
) {
  const wood = ["#78412c", "#56302b", "#763f30", "#543023"][k % 4],
    gold = "#eab970",
    dark = "#291e24";
  const box = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => add(new T.BoxGeometry(w, h, d), c, x, floor + y, front + z);
  const pot = (
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    top = r,
  ) => add(new T.CylinderGeometry(top, r, h, 8), c, x, floor + y, front + z);
  const sphere = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) =>
    add(
      new T.IcosahedronGeometry(1, 0).scale(w, h, d),
      c,
      x,
      floor + y,
      front + z,
    );
  const fabric = [
    "#c03a38",
    "#3a928b",
    "#eaad39",
    "#5c4a8e",
    "#da7644",
    "#596f33",
  ];
  const x = k % 2 ? -0.23 : 0.23;
  // Fascia, shadow line and inset painted panels.
  box(wood, 0, 0.198, 0.44, 2.27, 0.54, 0.26);
  box(dark, 0, 0.048, 0.56, 2.31, 0.09, 0.048);
  for (const side of [-1, 0, 1]) {
    box(accent, side * 0.74, 0.26, 0.576, 0.684, 0.285, 0.017);
    box(gold, side * 0.74, 0.381, 0.586, 0.634, 0.012, 0.01);
  }
  box(dark, 0, 0.476, 0.434, 2.38, 0.064, 0.372);
  box(gold, 0, 0.505, 0.434, 2.39, 0.024, 0.38);
  // A vendor facing outwards, one hand extended and the other on the counter.
  const skin = ["#bc7547", "#995532", "#db9664", "#ac643a", "#86472d"][k % 5];
  const shirt = fabric[(k + 2) % 6];
  const cap = k % 3 === 1;
  pot(shirt, x, 0.613, 0.17, 0.123, 0.325, 0.157);
  box("#f9dfb0", x, 0.61, 0.301, 0.192, 0.22, 0.024);
  pot(skin, x, 0.795, 0.176, 0.06, 0.109);
  add(
    new T.SphereGeometry(1, 8, 6).scale(0.116, 0.143, 0.11),
    skin,
    x,
    floor + 0.92,
    front + 0.175,
  );
  add(
    new T.SphereGeometry(1, 8, 3, 0, Math.PI * 2, 0, 1.37).scale(
      0.128,
      0.125,
      0.121,
    ),
    dark,
    x,
    floor + 0.962,
    front + 0.166,
  );
  if (cap) {
    pot("#fff3ce", x, 1.066, 0.174, 0.135, 0.081, 0.101);
    pot(shirt, x, 1.044, 0.175, 0.139, 0.018);
  } else if (k % 3 === 0)
    sphere(dark, x + 0.016, 0.875, 0.097, 0.113, 0.137, 0.084);
  else box(dark, x, 0.862, 0.276, 0.092, 0.021, 0.017);
  for (const side of [-1, 1]) {
    box(dark, x + side * 0.041, 0.927, 0.279, 0.022, 0.023, 0.013);
    box(dark, x + side * 0.043, 0.954, 0.277, 0.049, 0.009, 0.013);
    const end = side === 1 ? 0.437 : 0.376;
    const sx = x + side * 0.164;
    add(
      new T.CylinderGeometry(0.065, 0.049, 0.204, 7).rotateX(-0.53),
      shirt,
      sx,
      floor + 0.657,
      front + 0.224,
    );
    add(
      new T.CylinderGeometry(0.04, 0.044, end - 0.257, 7).rotateX(Math.PI / 2),
      skin,
      sx,
      floor + 0.564,
      front + (0.257 + end) / 2,
    );
    sphere(skin, sx, 0.556, end, 0.051, 0.04, 0.069);
  }
  box(skin, x, 0.899, 0.288, 0.026, 0.031, 0.022);
  // Wares vary by neighbourhood and storefront, leaving space for the hands.
  for (const s of [-1, 1]) {
    const cx = s * 0.788;
    if (stock === "jewels") {
      box("#492039", cx, 0.649, 0.41, 0.25, 0.264, 0.114);
      add(
        new T.TorusGeometry(0.089, 0.011, 4, 8, Math.PI).rotateZ(Math.PI),
        gold,
        cx,
        floor + 0.75,
        front + 0.483,
      );
      sphere("#ffe725", cx, 0.639, 0.485, 0.028, 0.036, 0.016);
    } else if (stock === "kites") {
      box(wood, cx, 0.639, 0.394, 0.024, 0.242, 0.032);
      add(
        new T.BoxGeometry(0.284, 0.284, 0.036).rotateZ(Math.PI * 0.25),
        s < 0 ? "#3894ae" : "#cf472b",
        cx,
        floor + 0.764,
        front + 0.42,
      );
      box(gold, cx, 0.764, 0.445, 0.015, 0.39, 0.013);
      box(gold, cx, 0.764, 0.446, 0.39, 0.016, 0.013);
    } else if (stock === "paan") {
      pot(gold, cx, 0.538, 0.435, 0.183, 0.043);
      for (let i = -1; i <= 1; i++)
        sphere(
          i ? "#549635" : "#99c852",
          cx + i * 0.066,
          0.62,
          0.43,
          0.061,
          0.093,
          0.127,
        );
    } else if (stock === "sitar") {
      box(wood, cx, 0.78, 0.425, 0.05, 0.492, 0.06);
      sphere("#d78840", cx, 0.635, 0.461, 0.126, 0.14, 0.107);
      box(gold, cx, 0.854, 0.469, 0.014, 0.296, 0.012);
      box(dark, cx, 0.984, 0.42, 0.103, 0.063, 0.081);
    } else if (stock === "tea") {
      if (s === 1) {
        pot("#b7782e", cx, 0.641, 0.405, 0.132, 0.244, 0.118);
        pot(gold, cx, 0.784, 0.405, 0.139, 0.043, 0.057);
        pot(dark, cx, 0.827, 0.405, 0.033, 0.06);
        box(wood, cx, 0.542, 0.555, 0.16, 0.055, 0.069);
        box("#e9e2be", cx, 0.676, 0.53, 0.124, 0.095, 0.019);
      } else
        for (const i of [-1, 0, 1])
          pot("#d98751", cx + i * 0.131, 0.581, 0.462, 0.039, 0.128, 0.059);
    } else if (stock === "sweets" || stock === "spices") {
      pot("#b9844e", cx, 0.575, 0.447, 0.156, 0.117, 0.172);
      const food =
        stock === "spices"
          ? s < 0
            ? "#e34d34"
            : "#efb831"
          : s < 0
            ? "#fff0b9"
            : "#f5a328";
      if (stock === "spices") pot(food, cx, 0.716, 0.447, 0.169, 0.165, 0.024);
      else
        for (let i = -1; i <= 1; i++) {
          sphere(food, cx + i * 0.101, 0.692, 0.461, 0.066, 0.066, 0.066);
          if (i < 1)
            sphere(
              food,
              cx + (i + 0.5) * 0.101,
              0.781,
              0.461,
              0.065,
              0.065,
              0.065,
            );
        }
    } else if (stock === "textiles" || stock === "books") {
      for (let i = 0; i < 4; i++) {
        box(
          fabric[(k + i + s + 7) % 6],
          cx + i * 0.008,
          0.556 + i * 0.078,
          0.428,
          0.42,
          0.076,
          0.283,
        );
        box(
          stock === "books" ? "#ffebc6" : gold,
          cx + i * 0.008,
          0.556 + i * 0.078,
          0.571,
          stock === "books" ? 0.38 : 0.047,
          0.052,
          0.011,
        );
      }
    } else if (stock === "flowers") {
      pot("#d99046", cx, 0.641, 0.403, 0.08, 0.247, 0.152);
      for (let n = -1; n <= 1; n++)
        sphere(
          n === 0 ? "#fff3c6" : "#e45565",
          cx + n * 0.092,
          0.845 - 0.054 * Math.abs(n),
          0.414,
          0.083,
          0.103,
          0.101,
        );
    } else {
      pot(s < 0 ? "#3c8198" : "#db9552", cx, 0.622, 0.437, 0.087, 0.21, 0.146);
      pot(gold, cx, 0.756, 0.437, 0.146, 0.059, 0.068);
      pot("#e8cba1", cx, 0.822, 0.437, 0.06, 0.081, 0.084);
    }
  }
}
