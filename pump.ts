import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { price, repairRate } from "./petrol";

export function serviceStation(span: number, garage = false) {
  const root = new T.Group(),
    parts: T.BufferGeometry[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) {
    const g = new T.BoxGeometry(w, h, d).translate(x, y, z),
      tint = new T.Color(color);
    const rgb = new T.BufferAttribute(
      new Float32Array(g.attributes.position.count * 3),
      3,
    );
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, tint.r, tint.g, tint.b);
    g.setAttribute("color", rgb);
    parts.push(g);
  }
  const gold = garage ? "#52d9ff" : "#ffc727",
    navy = "#11314c",
    white = "#fff6df";
  box(0, 0.06, 0, 17.8, 0.12, 6, "#939a9d");
  box(0, 1, -2, 16, 2, 1.7, white);
  box(0, 1.25, -1.13, 15, 1, 0.1, navy);
  box(0, 3.25, 0.35, 16, 0.45, 5.4, navy);
  box(0, 3.55, 0.35, 16, 0.26, 5.4, gold);
  box(0, 3, 0.35, 15.95, 0.08, 5.35, white);
  if (garage) {
    box(0, 1.55, -0.6, 16, 3, 0.94, navy);
    for (const x of [-5, 0, 5]) {
      box(x, 1.5, -0.08, 4.5, 2.7, 0.12, "#071521");
      for (let i = 0; i < 6; i++)
        box(x, 2.78 - i * 0.12, 0.03, 4.45, 0.1, 0.15, "#46586c");
      box(x, 1.97, 0.12, 3.6, 0.07, 0.12, "#cbf7ff");
      for (const side of [-1, 1]) {
        box(x + side * 2.25, 1.55, 1.3, 0.23, 3, 0.26, gold);
        box(x + side * 2.25, 0.6, 1.3, 0.27, 0.46, 0.3, "#ffbf41");
        box(x + side * 0.8, 0.17, 1.4, 0.48, 0.12, 2.75, "#536373");
      }
      box(x, 0.5, 0.4, 1.44, 0.8, 0.55, "#d74635");
      for (let j = 0; j < 4; j++)
        box(x, 0.76 - j * 0.16, 0.69, 1.14, 0.03, 0.05, "#e2dfd5");
    }
    for (let i = -4; i <= 4; i++) box(i, 0.051, 3.2, 0.5, 0.02, 0.1, white);
  } else
    for (const x of [-5, 0, 5]) {
      box(x, 1.55, 0, 0.45, 3, 0.45, white);
      box(x, 0.17, 1.45, 2.8, 0.22, 1.8, gold);
      box(x, 0.94, 1.5, 1.05, 1.5, 0.62, white);
      box(x, 0.59, 1.5, 1.1, 0.65, 0.65, navy);
      box(x, 1.35, 1.83, 0.79, 0.44, 0.04, "#163754");
      box(x, 1.36, 1.86, 0.53, 0.11, 0.03, "#72ffd5");
      for (const s of [-1, 1]) {
        box(x + s * 0.69, 1, 1.55, 0.07, 1, 0.08, "#172334");
        box(x + s * 0.56, 0.51, 1.55, 0.31, 0.08, 0.08, "#172334");
        box(x + s * 0.59, 1.39, 1.55, 0.24, 0.31, 0.12, "#20bd86");
      }
    }
  box(0, 0.022, 3.88, 10, 0.04, 1.62, garage ? "#157cc4" : "#159379");
  for (const s of [-1, 1]) box(s * 5, 0.051, 3.88, 0.13, 0.03, 1.62, white);
  for (const s of [-1, 1]) box(s * 6.8, 1.2, 2.5, 0.16, 2.4, 0.16, navy);
  const geometry = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  root.add(
    new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true })),
  );
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 144;
  const c = canvas.getContext("2d")!;
  c.fillStyle = gold;
  c.fillRect(0, 0, 512, 144);
  c.fillStyle = navy;
  c.textAlign = "center";
  c.font = "900 59px Arial";
  c.fillText(garage ? "AUTO REPAIR" : "PETROL", 256, 66);
  c.font = "bold 46px Arial";
  c.fillText(
    garage ? "₹" + repairRate + " / 1% health" : "₹" + price + " / L",
    256,
    121,
  );
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(
    new T.PlaneGeometry(4.2, 1.18),
    new T.MeshBasicMaterial({ map }),
  );
  sign.position.set(0, 3.68, 3.1);
  root.add(sign);
  for (const s of [-1, 1]) {
    const side = sign.clone();
    side.scale.set(0.65, 0.75, 1);
    side.position.set(s * 6.8, 2.27, 2.39);
    side.rotation.y = (s * Math.PI) / 2;
    root.add(side);
  }
  root.scale.set(span / 6, 1, span / 6);
  return root;
}
