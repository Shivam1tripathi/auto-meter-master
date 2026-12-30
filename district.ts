import { shopCounter } from "./bazaar";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const brands = [
  "GOMTI  ONE",
  "URBAN  CHAI",
  "NORTH BOOKS",
  "RIVER  BANK",
  "KAPOOR  &  CO",
  "METRO MITHAI",
  "SAFFRON",
  "CITY  CARE +",
  "BLOOM FLORIST",
  "NAWABI",
  "THE  ARCADE",
  "AVENUE CHAI",
];
const accents = [
  "#1e4759",
  "#913525",
  "#394150",
  "#067365",
  "#715540",
  "#253a79",
];
let bazaar: T.Texture | undefined;
export function civicBuilding(school: boolean, span: number) {
  const root = new T.Group();
  const width = span * 3,
    height = school ? 8.1 : 9.1;
  const map = new T.TextureLoader().load(
    new URL("./civic.png", import.meta.url).href,
  );
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  map.repeat.set(0.996, 0.495);
  map.offset.set(0.002, school ? 0.502 : 0.002);
  const main = new T.Mesh(
    new T.BoxGeometry(width - 0.04, height, span - 1.1),
    new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0x88817b }),
  );
  main.position.y = 0.1 + height / 2;
  main.castShadow = main.receiveShadow = true;
  root.add(main);
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) {
    const m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color: c }),
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  }
  const color = school ? "#192d4d" : "#008687",
    front = span / 2 - 0.55;
  box(0, 0.05, 0, width, 0.1, span, "#d1c4b2");
  box(
    0,
    height + 0.12,
    0,
    width,
    0.18,
    span - 0.82,
    school ? "#b15b39" : "#f3e8d9",
  );
  box(0, school ? 3.56 : 1.91, front + 0.2, 5.92, 0.1, 0.82, color);
  for (const s of [-1, 1]) {
    box(
      s * 2.76,
      school ? 1.8 : 1,
      front + 0.49,
      0.12,
      school ? 3.5 : 1.85,
      0.12,
      "#fff3d9",
    );
    box(s * width * 0.49, height / 2, front, 0.22, height, 0.12, "#f7d3a5");
  }
  // Projecting blade sign can be read from either approach.
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 768, 192);
  ctx.strokeStyle = school ? "#ffca3a" : "#adffef";
  ctx.lineWidth = 9;
  ctx.strokeRect(7, 7, 754, 178);
  ctx.fillStyle = "#fff";
  ctx.font = "900 116px Arial";
  ctx.textAlign = "center";
  ctx.fillText(school ? "SCHOOL" : "+ HOSPITAL", 384, 138, 690);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const plate = new T.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0x999999,
  });
  for (const s of [-1, 1]) {
    const face = new T.Mesh(new T.PlaneGeometry(2.24, 0.56), plate);
    face.position.set(-width * 0.36 + s * 0.032, 2.15, front + 1.1);
    face.rotation.y = (s * Math.PI) / 2;
    root.add(face);
  }
  box(-width * 0.36, 2.15, front + 1.1, 0.06, 0.58, 2.26, color);
  return root;
}
export function tower(k: number) {
  const root = new T.Group(),
    pieces: T.BufferGeometry[] = [];
  const heritage = k % 3 !== 2;
  const floors = heritage ? 2 : [5, 2, 6, 4, 3, 4, 2, 4, 5, 3, 5, 3][k],
    h = heritage ? 5.65 + (k % 3) * 0.55 : floors * 1.46 + 2.2;
  let seed = k + 36;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function glassFacade() {
    const facade = document.createElement("canvas");
    facade.width = 768;
    facade.height = floors * 192 + 288;
    const ctx = facade.getContext("2d")!;

    function rect(
      c: string | CanvasGradient,
      x: number,
      y: number,
      w: number,
      d: number,
    ) {
      ctx.fillStyle = c;
      ctx.fillRect(x, y, w, d);
    }
    const glass = ctx.createLinearGradient(0, 0, 100, facade.height);
    glass.addColorStop(
      0,
      ["#73c5c9", "#b3d5ed", "#7395c1", "#cfaa91"][Math.floor(k / 3)],
    );
    glass.addColorStop(0.72, "#415e70");
    glass.addColorStop(1, "#192a37");
    rect(glass, 0, 0, 768, facade.height);
    for (let j = 0; j <= floors; j++) {
      const y = 192 * j;
      for (let i = 0; i < 12; i++) {
        const x = 64 * i;
        rect(rand() > 0.5 ? "#0e1c2735" : "#fff9e514", x, y, 64, 192);
        rect("#111f29", x, y, 4, j === floors ? 288 : 192);
        rect("#abc0c9", x + 4, y, 1.5, 192);
        if (j < floors && rand() < 0.48)
          rect(
            rand() > 0.7 ? "#ffe0a88c" : "#f3e9d83b",
            x + 5,
            y,
            59,
            12 + rand() * 100,
          );
        if (j === floors)
          for (let n = 0; n < 8; n++)
            rect(
              rand() > 0.5 ? "#e9c99466" : "#8fadbd40",
              x + 7 + rand() * 36,
              y + 124 + rand() * 150,
              rand() * 20,
              14 + rand() * 45,
            );
      }

      // Soft overhang shadows and reflected rooflines baked into the glass.
      const shade = ctx.createLinearGradient(0, y, 0, y + 70);
      shade.addColorStop(0, "#091624d6");
      shade.addColorStop(1, "#09162400");
      rect(shade, 0, y, 768, 70);
      if (j < floors) {
        for (let pane = 0; pane < 6; pane++) {
          const x = 128 * pane;
          const height = 22 + ((pane * 43 + k * 19) % 57);
          rect("#17273832", x, y + 192 - height, 128, height);
          rect("#18253636", x + 17, y + 181 - height, 36, 11);
          for (let u = 0; u < 4; u++)
            rect("#ffebbf47", x + 8 + u * 30, y + 201 - height, 14, 5);
        }
      }
      rect("#101e30aa", 0, y, 768, 24);
      rect("#e6f9ff70", 0, y + 27, 768, 2);
      rect("#203342", 0, y + 144, 768, 5);
    }
    for (let i = 0; i < 18; i++) {
      const x = rand() * 800,
        y = rand() * facade.height;
      ctx.fillStyle = "#fff2da0d";
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 60, y);
      ctx.lineTo(x - 240, y + 520);
      ctx.lineTo(x - 300, y + 520);
      ctx.fill();
    }
    const sy = floors * 192;
    rect(accents[k % 6], 0, sy, 768, 84);
    rect("#ffe4ab", 0, sy + 80, 768, 3);
    ctx.font = "bold 43px Segoe UI,Arial";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff8e6";
    ctx.fillText(brands[k], 384, sy + 58);
    for (const x of [288, 384, 480]) rect("#e2cdaab0", x, sy + 92, 5, 196);
    const canopy = ctx.createLinearGradient(0, sy + 84, 0, sy + 152);
    canopy.addColorStop(0, "#070e1ce3");
    canopy.addColorStop(1, "#070e1c00");
    rect(canopy, 0, sy + 84, 768, 68);
    for (const x of [316, 413]) {
      rect("#141d26", x, sy + 95, 40, 4);
      rect("#ffdf9b", x, sy + 99, 40, 3);
    }
    for (const x of [369, 393]) {
      rect("#141f2e", x, sy + 180, 8, 43);
      rect("#e6d5b0", x + 1, sy + 178, 4, 41);
    }
    rect("#122131", 0, sy + 277, 768, 11);
    const map = new T.CanvasTexture(facade);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
  }
  const geo = new T.BoxGeometry(
    heritage ? 5.75 : 4.95,
    h,
    heritage ? 5.75 : 4.95,
  );
  if (heritage) {
    if (!bazaar) {
      bazaar = new T.TextureLoader().load(
        new URL("./shops.png", import.meta.url).href,
      );
      bazaar.colorSpace = T.SRGBColorSpace;
      bazaar.anisotropy = 8;
    }
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        0.005 + 0.49 * uv.getX(i) + 0.5 * (k % 2),
        0.005 + 0.49 * uv.getY(i) + (k % 4 < 2 ? 0.5 : 0),
      );
  }
  const shell = new T.Mesh(
    geo,
    heritage
      ? new T.MeshStandardMaterial({
          map: bazaar,
          roughness: 0.91,
          emissiveMap: bazaar,
          emissive: 0x77716a,
        })
      : new T.MeshStandardMaterial({
          map: glassFacade(),
          roughness: 0.32,
          metalness: 0.15,
        }),
  );
  shell.position.y = h / 2 + 0.1;
  shell.castShadow = shell.receiveShadow = true;
  root.add(shell);
  function add(
    geo: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    const col = new T.Color(c),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let j = 0; j < arr.length; j += 3) col.toArray(arr, j);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    pieces.push(g);
  }
  const box = (
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    l: number,
  ) => add(new T.BoxGeometry(w, d, l), c, x, y, z);
  const trim = ["#e0ddd5", "#b58b64", "#323f4d", "#e4d4ba"][k % 4];
  box("#b1b4b4", 0, 0.055, 0, 6, 0.11, 6);
  if (heritage) {
    const stone = ["#91ded1", "#f5b783", "#f5cf91", "#efa89c"][k % 4];
    box(stone, 0, h + 0.12, 0, 5.95, 0.16, 5.95);
    box("#ffe3bf", 0, h + 0.25, 0, 5.85, 0.09, 5.85);
    for (const y of [0.42, 0.7]) {
      box(stone, 0, h * y + 0.08, 0, 5.98, 0.1, 5.98);
      box("#f6d2ac", 0, h * y + 0.14, 0, 5.96, 0.043, 5.96);
    }
    for (let n = 0; n < 3; n++) {
      add(
        new T.CylinderGeometry(0.52, 0.52, 0.24, 12),
        "#35333a",
        1.4,
        h + 0.42 + n * 0.24,
        -0.72,
      );
      add(
        new T.CylinderGeometry(0.54, 0.54, 0.035, 12),
        "#211e25",
        1.4,
        h + 0.51 + n * 0.24,
        -0.72,
      );
    }
    // One continuous run of canvas strips, without overlapping box faces.
    for (let j = -9; j <= 9; j++) {
      const fabric = ["#d84632", "#eca12e", "#b71c2b", "#336797"][k % 4];
      const color = j % 2 ? "#fff2c6" : fabric;
      const y = h * [0.306, 0.375, 0.365, 0.4][k % 4];
      add(
        new T.PlaneGeometry(0.244, 0.68).rotateX(0.35 - Math.PI * 0.5),
        color,
        j * 0.244,
        y,
        3.15,
      );
      add(
        new T.PlaneGeometry(0.244, 0.136),
        color,
        j * 0.244,
        y - 0.183,
        3.469,
      );
      add(
        new T.PlaneGeometry(0.244, 0.68).rotateX(0.35 + Math.PI * 0.5),
        j % 2 ? "#c8ad83" : ["#9b3526", "#b37728", "#7c232c", "#264864"][k % 4],
        j * 0.244,
        y - 0.005,
        3.15,
      );
    }
    for (const s of [-1, 1]) {
      const x = s * 2.48;
      const top = h * [0.306, 0.375, 0.365, 0.4][k % 4];
      add(
        new T.BoxGeometry(0.04, 0.04, 0.68).rotateX(-0.52),
        "#51433c",
        s * 2.23,
        top - 0.32,
        3.145,
      );
      box("#413733", s * 2.23, top - 0.43, 2.89, 0.1, 0.21, 0.06);
      add(
        new T.CylinderGeometry(0.18, 0.125, 0.36, 9),
        "#c15a32",
        x,
        0.27,
        2.95,
      );
      for (let n = 0; n < 9; n++)
        add(
          new T.IcosahedronGeometry(0.143, 0),
          n % 2 ? "#539541" : "#9fb638",
          x + rand() * 0.29 - 0.145,
          0.47 + rand() * 0.4,
          2.98 + rand() * 0.2,
        );
    }
  } else {
    box("#26384a", 0, 2.28, 0, 5.54, 0.09, 5.54);
    box("#ffe1a2", 0, 2.21, 0, 5.43, 0.04, 5.43);
    for (let j = 1; j <= floors; j++)
      box(trim, 0, j * 1.46 + 2.29, 0, 5.16, k % 3 === 1 ? 0.24 : 0.094, 5.16);
    box("#65747d", 0, h + 0.33, 0, 3.6, 0.45, 3.2);
    for (const s of [-1, 1]) {
      for (const r of [-1, 1])
        box(trim, s * 2.46, h / 2, r * 2.46, 0.19, h, 0.19);
      if (k % 2)
        for (let f = -1; f <= 1; f++) {
          box(
            trim,
            f * 0.19 + 1.41,
            1.2 + h / 2,
            2.51 * s,
            0.073,
            h - 2.1,
            0.22,
          );
          box(
            trim,
            s * 2.51,
            1.2 + h / 2,
            f * 0.19 + 1.41,
            0.22,
            h - 2.1,
            0.073,
          );
        }
      const x = s * 2.71,
        z = 2.7;
      if (k % 3 !== 0) {
        box("#747a77", x, 0.22, z, 0.46, 0.23, 0.46);
        box("#684b36", x, 1.02, z, 0.092, 1.64, 0.092);
        for (let n = 0; n < 11; n++)
          add(
            new T.IcosahedronGeometry(0.26 + rand() * 0.29, 1),
            ["#426636", "#628942", "#839f4b", "#315d45"][n % 4],
            x + rand() * 0.8 - 0.4,
            1.67 + rand() * 0.92,
            z + rand() * 0.7 - 0.35,
          );
      } else {
        box("#34414c", x, 1.76, z, 0.055, 3.45, 0.055);
        box("#34414c", x, 3.46, z + 0.42, 0.075, 0.068, 0.94);
        box("#ffefbd", x, 3.418, z + 0.74, 0.12, 0.03, 0.43);
      }
    }
  }

  if (heritage) {
    const stock = (["tea", "sweets", "textiles", "spices"] as const)[k % 4];
    shopCounter(add, 2.875, k, accents[k % 6], stock);
    // Projecting carved balcony rails align with the painted upper storeys.
    for (const ratio of [0.42, 0.7]) {
      const y = h * ratio + 0.145;
      for (const side of [-1, 1]) {
        const x = side * 1.668;
        box("#ffe1ad", x, y, 3.028, 1.54, 0.102, 0.343);
        box("#724030", x, y + 0.273, 3.166, 1.52, 0.041, 0.052);
        for (let i = -3; i <= 3; i++)
          box("#ffe1ad", x + i * 0.235, y + 0.14, 3.155, 0.051, 0.25, 0.044);
      }
    }
  } else {
    const stock = (["books", "sweets", "flowers", "tea"] as const)[
      Math.floor(k / 3)
    ];
    const color = accents[k % 6];
    shopCounter(add, 2.475, k, color, stock);
    box(color, 0, 1.594, 2.756, 4.61, 0.083, 0.641);
    box("#fff1bf", 0, 1.545, 3.068, 4.61, 0.037, 0.044);
    for (const side of [-1, 1]) {
      box(trim, side * 1.965, 0.843, 2.582, 0.115, 1.46, 0.19);
      box("#233544", side * 1.965, 0.179, 2.592, 0.171, 0.166, 0.224);
    }
  }
  const detail = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  detail.castShadow = detail.receiveShadow = true;
  root.add(detail);
  return root;
}
export function sky(scene: T.Scene) {
  const dome = new T.Mesh(
    new T.SphereGeometry(88, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      uniforms: {
        sunDir: { value: new T.Vector3() },
        daylight: { value: 1 },
        twilight: { value: 0 },
      },
      fragmentShader: `varying vec3 ray;uniform vec3 sunDir;uniform float daylight,twilight;
 void main(){vec3 r=normalize(ray);float a=max(r.y,0.);
 float fade=smoothstep(0.,.52,pow(a,.72));
vec3 day=mix(vec3(.94,.88,.75),vec3(.13,.45,.84),fade);
vec3 dusk=mix(vec3(1.,.36,.11),vec3(.14,.16,.43),fade);
vec3 night=mix(vec3(.047,.078,.17),vec3(.004,.009,.044),fade);
vec2 grid=r.xz/(1.+a)*300.;
float seed=fract(sin(dot(floor(grid),vec2(41.31,17.75)))*10543.);
float star=step(.993,seed)*(1.-smoothstep(.03,.29,length(fract(grid)-.5)))*fade;
vec3 sky=mix(mix(night+star,day,daylight),dusk,twilight*.82);
float sun=max(dot(r,sunDir),0.);
float moon=max(dot(r,-sunDir),0.);
sky+=vec3(1.,.77,.43)*(.45*pow(sun,22.)+2.*pow(sun,1500.));
sky+=vec3(.62,.8,1.)*(.16*pow(moon,150.)+smoothstep(.9993,.9995,moon));
gl_FragColor=vec4(sky,1.);
#include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(dome);
  return dome;
}
