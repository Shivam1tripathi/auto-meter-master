import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ids, roads, ends } from "./game";
export const x = (i: number) => (i % 4) * 10 - 15,
  z = (i: number) => (i >> 2) * 10 - 10;
export function city() {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-21, 21, 13.5, -13.5, 0.1, 200);
  cam.position.set(0, 60, 32);
  cam.lookAt(0, 0, 0);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(1512, 972, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sun = new T.DirectionalLight(0xfff3db, 2.15);
  sun.position.set(-22, 40, 18);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -34,
    right: 34,
    top: 30,
    bottom: -30,
    near: 1,
    far: 100,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.035;
  scene.add(sun, new T.HemisphereLight(0xfff9ea, 0xffcfad, 1.85));
  const parts: T.BufferGeometry[] = [];
  function shape(
    g: T.BufferGeometry,
    c: string,
    a: number,
    h: number,
    b: number,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    const rgb = new T.Color(c),
      arr = [];
    for (let i = 0; i < geo.attributes.position.count; i++)
      arr.push(rgb.r, rgb.g, rgb.b);
    geo.setAttribute("color", new T.Float32BufferAttribute(arr, 3));
    geo.translate(a, h, b);
    parts.push(geo);
  }
  function box(
    c: string,
    a: number,
    h: number,
    b: number,
    w: number,
    y: number,
    d: number,
  ) {
    shape(new T.BoxGeometry(w, y, d), c, a, h, b);
  }
  function ball(c: string, a: number, h: number, b: number, r: number) {
    shape(new T.DodecahedronGeometry(r, 0), c, a, h, b);
  }
  function bake() {
    const obj = new T.Mesh(
      mergeGeometries(parts.splice(0)),
      new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
    );
    obj.receiveShadow = obj.castShadow = true;
    scene.add(obj);
    return obj;
  }
  box("#575965", 0, -0.18, 0, 70, 0.35, 50);
  for (const e of roads) {
    const [a, b] = ends(e),
      horizontal = z(a) == z(b);
    for (let j = -2; j <= 2; j++)
      box(
        "#f8e7bb",
        (x(a) + x(b)) / 2 + (horizontal ? j * 1.2 : 0),
        0.01,
        (z(a) + z(b)) / 2 + (horizontal ? 0 : j * 1.2),
        horizontal ? 0.65 : 0.09,
        0.02,
        horizontal ? 0.09 : 0.65,
      );
  }
  const walls = [
      "#ed865c",
      "#44b4ae",
      "#e8bd64",
      "#ed9d89",
      "#92b6d8",
      "#df6965",
    ],
    ivory = "#ffedc4",
    ink = "#26384d";
  let k = 0;
  for (let i = -2; i <= 2; i++)
    for (let j = -3; j <= 1; j++) {
      const a = i * 10,
        b = j * 10 + 5;
      box("#eac69a", a, 0.12, b, 6.6, 0.26, 6.6);
      for (let s of [-1, 1]) {
        const u = a + s * 1.37,
          h = 1.6 + (k % 4) * 0.37,
          c = walls[(k * 5 + Math.floor(k / 4)) % 6];
        box(c, u, h / 2 + 0.25, b, 2.68, h, 4.4);
        box(ivory, u, h + 0.3, b, 2.84, 0.19, 4.58);
        box(c, u, h + 0.41, b, 2.49, 0.05, 4.2);
        for (let t of [-1, 0, 1]) {
          box(ink, u + t * 0.76, h - 0.35, b + 2.22, 0.48, 0.88, 0.09);
          box(ivory, u + t * 0.76, h - 0.8, b + 2.28, 0.63, 0.11, 0.22);
        }
        for (let l = -3; l <= 3; l++)
          box(
            l % 2 ? ivory : k % 2 ? "#da3249" : "#168775",
            u + l * 0.37,
            1.35,
            b + 2.57,
            0.37,
            0.16,
            0.85,
          );
        if (k % 3 == 0) {
          shape(
            new T.CylinderGeometry(0.55, 0.55, 0.83, 10),
            ink,
            u,
            h + 0.85,
            b - 0.88,
          );
          box(ivory, u, h + 0.62, b + 0.95, 1.6, 0.4, 1.2);
        } else if (k % 5 == 0) {
          ball(ivory, u, h + 0.5, b, 0.99);
          box("#ffa520", u, h + 1.5, b, 0.12, 0.6, 0.12);
        } else
          for (let t = -1; t < 2; t++)
            ball("#519841", u + t * 0.57, h + 0.54, b - 1.6, 0.34);
        k++;
      }
      for (const s of [-1, 1]) {
        const u = a + s * 2.67,
          v = b - 2.43;
        box("#734327", u, 1, v, 0.28, 1.8, 0.28);
        ball("#42883c", u, 1.9, v, 1.15);
        ball("#81b43e", u + 0.35, 2.38, v + 0.16, 0.87);
        ball("#608f2f", u - 0.51, 2, v + 0.44, 0.67);
      }
      for (let t = 0; t < 4; t++) {
        const u = a - 2.6 + t * 1.53;
        box(walls[(k + t) % 6], u, 0.59, b - 2.84, 0.37, 0.64, 0.37);
        ball("#995731", u, 1.04, b - 2.84, 0.25);
        ball(ink, u, 1.17, b - 2.84, 0.23);
      }
    }
  bake();
  const body = new T.Mesh(
    new T.BoxGeometry(2.55, 0.86, 1.68),
    new T.MeshStandardMaterial({ color: "#09834f" }),
  );
  box("#ffc400", -0.27, 1.83, 0, 2.15, 0.4, 1.89);
  box("#183649", 1.03, 1.77, 0, 0.48, 0.15, 1.72);
  box("#77bfd4", 1.03, 1.87, 0, 0.36, 0.06, 1.53);
  box("#114333", -0.57, 2.05, 0, 0.59, 0.04, 0.94);
  box("#ffdc38", -0.57, 2.08, 0, 0.38, 0.04, 0.72);
  for (const d of [-1, 1]) ball("#171b28", 0.85, 1.48, d * 1.04, 0.15);
  box("#153549", -0.1, 1.3, 0, 2.43, 0.75, 1.65);
  box("#84cce0", 1.14, 1.32, 0, 0.1, 0.63, 1.44);
  box("#24805d", 1.32, 0.8, 0, 0.4, 0.6, 1.51);
  for (const d of [-1, 1]) {
    box("#ffc400", 0.9, 1.28, d * 0.84, 0.15, 0.74, 0.11);
    ball(ivory, 1.55, 0.87, d * 0.48, 0.19);
    box("#f53932", -1.3, 0.7, d * 0.59, 0.1, 0.32, 0.24);
  }
  for (const [a, b] of [
    [-0.8, -0.84],
    [-0.8, 0.84],
    [1.22, 0],
  ])
    shape(
      new T.CylinderGeometry(0.4, 0.4, 0.28, 12).rotateX(Math.PI / 2),
      ink,
      a,
      0.41,
      b,
    );
  const auto = bake();
  auto.add(body);
  body.position.y = 0.73;
  auto.scale.setScalar(1.17);
  const canvas = renderer.domElement;
  function render(a: number, b: number, heading: number, color: string) {
    body.material.color.set(color);
    auto.position.set(a, 0, b);
    auto.rotation.y = -heading;
    renderer.render(scene, cam);
  }
  return { canvas, render };
}
