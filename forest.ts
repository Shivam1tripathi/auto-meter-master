import * as T from "three";
import {
  links,
  cities,
  BLOCK,
  HALF_ROAD,
  RAIL_INSET,
  HIGHWAY_MEDIAN,
} from "./road";

// Static roadside vegetation is batched by geometry and shaded per instance.
export function forestRoad(scene: T.Scene, link: (typeof links)[number]) {
  const group = new T.Group();
  scene.add(group);
  const root = link.center * BLOCK;
  const worldX = link.vertical ? -BLOCK / 2 : root,
    worldZ = link.vertical ? root : BLOCK;
  group.position.set(worldX, 0, worldZ);
  if (link.vertical) group.rotation.y = -Math.PI / 2;
  let seed = 731 + link.center;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const batches = new Map<
    T.BufferGeometry,
    { matrix: T.Matrix4; color: T.Color }[]
  >();
  const cube = new T.BoxGeometry(),
    crown = new T.IcosahedronGeometry(1, 1),
    rock = new T.DodecahedronGeometry(1),
    trunk = new T.CylinderGeometry(0.68, 1, 1, 7),
    spike = new T.ConeGeometry(1, 1, 5);
  const dummy = new T.Object3D();
  function add(
    g: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    lean = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, g === cube ? 0 : random() * 6, lean);
    dummy.updateMatrix();
    if (!batches.has(g)) batches.set(g, []);
    batches
      .get(g)!
      .push({ matrix: dummy.matrix.clone(), color: new T.Color(c) });
  }
  const greens = [
    "#315a32",
    "#367449",
    "#58943e",
    "#8bad37",
    "#587b29",
    "#2a6142",
  ];
  const green = () => greens[Math.floor(random() * greens.length)];
  for (const s of [-1, 1]) {
    const edge = HALF_ROAD * s;
    add(
      cube,
      link.center < 0 ? "#bfa16b" : "#82984a",
      0,
      -0.07,
      edge + s * 32,
      BLOCK * 2,
      0.2,
      64,
    );
    add(cube, "#c5a974", 0, 0.022, edge + s * 0.35, BLOCK * 2, 0.03, 0.7);
    add(
      cube,
      "#d6dad5",
      0,
      0.32,
      edge + s * (RAIL_INSET + 0.03),
      BLOCK * 2,
      0.115,
      0.06,
    );
    add(cube, "#ffe7a4", 0, 0.01, edge - s * 0.13, BLOCK * 2, 0.01, 0.065);
    for (let x = -BLOCK; x < BLOCK; x += 2) {
      add(cube, "#f5f3df", x + 0.5, 0.01, 1.6 * s, 1, 0.012, 0.055);
      add(cube, "#758185", x, 0.22, edge + s * 0.18, 0.065, 0.44, 0.08);
      add(cube, "#ffb640", x, 0.43, edge + s * 0.18, 0.095, 0.09, 0.1);
    }
    for (let i = 0; i < BLOCK * 1.85; i++) {
      const x = random() * (2 * BLOCK - 1),
        z = edge + s * (2.35 + random() ** 1.5 * 16);
      const h = 2.8 + random() * 6,
        r = 1.15 + random() * 1.7;
      const u = x - BLOCK;
      add(
        trunk,
        "#654631",
        u,
        h / 2,
        z,
        0.15,
        h,
        0.15,
        (random() - 0.5) * 0.11,
      );
      const color = green();
      for (let k = 0; k < 4; k++) {
        const a = k * 2.09;
        add(
          crown,
          k === 3 ? green() : color,
          u + Math.cos(a) * r * 0.6,
          h + (k === 3 ? r * 0.6 : 0),
          z + Math.sin(a) * r * 0.56,
          r * 0.88,
          r * (0.56 + random() * 0.31),
          r * 0.9,
        );
      }
      add(rock, green(), u, 0.34, z, 0.85, 0.5 + random(), 1);
    }
    for (let i = 0; i < BLOCK * 5; i++) {
      const x = random() * BLOCK * 2 - BLOCK,
        z = edge + s * (0.7 + random() * 3.9);
      if (i % 6 === 0)
        add(
          rock,
          i % 12 ? "#7a715c" : "#ada277",
          x,
          0.11,
          z,
          0.48,
          0.18 + random() * 0.38,
          0.39,
        );
      else
        add(
          spike,
          green(),
          x,
          0.23,
          z,
          0.25,
          0.38 + random() * 0.84,
          0.31,
          (random() - 0.5) * 0.77,
        );
    }
    for (let i = 0; i < 24; i++)
      add(
        rock,
        "#3b7050",
        (random() * 2 - 1) * BLOCK,
        0,
        s * (27 + random() * 18),
        16,
        7 + random() * 12,
        13,
      );
  }
  add(cube, "#707571", 0, 0.07, 0, 2 * BLOCK, 0.14, 2 * HIGHWAY_MEDIAN);
  for (let i = -BLOCK; i < BLOCK; i += 4) {
    add(cube, "#ffcf46", i + 0.8, 0.15, 0, 1.6, 0.02, 0.19);
    add(cube, "#faf6e5", i, 0.24, 0, 0.07, 0.22, 0.08);
  }
  for (const [g, items] of batches) {
    const m = new T.InstancedMesh(
      g,
      new T.MeshStandardMaterial({ roughness: 1 }),
      items.length,
    );
    items.forEach(({ matrix, color }, i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, color);
    });
    m.receiveShadow = true;
    m.castShadow = g === trunk || g === crown;
    group.add(m);
  }
  function sign(
    x: number,
    dir: number,
    title: string,
    subtitle: string,
    brown = false,
  ) {
    const panel = new T.Group();
    panel.position.set(
      link.vertical ? -BLOCK / 2 : x,
      0,
      link.vertical ? x : BLOCK,
    );
    panel.rotation.y =
      (dir > 0 ? -Math.PI / 2 : Math.PI / 2) -
      (link.vertical ? Math.PI / 2 : 0);
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 224;
    const c = canvas.getContext("2d")!;
    c.fillStyle = brown ? "#613d26" : "#006452";
    c.fillRect(0, 0, 1024, 224);
    c.strokeStyle = "white";
    c.lineWidth = 6;
    c.strokeRect(9, 9, 1006, 206);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.font = "900 91px Arial";
    c.fillText(title, 512, 112, 940);
    c.font = "bold 52px Arial";
    c.fillStyle = "#ffdb76";
    c.fillText(subtitle, 512, 183, 940);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const face = new T.Mesh(
      new T.PlaneGeometry(6.6, 1.44),
      new T.MeshBasicMaterial({ map }),
    );
    face.position.y = 3.52;
    panel.add(face);
    for (const i of [-1, 1]) {
      const pole = new T.Mesh(
        new T.CylinderGeometry(0.065, 0.09, 4, 8),
        new T.MeshStandardMaterial({ color: "#697b81" }),
      );
      pole.position.set(i * 3.34, 2, 0);
      panel.add(pole);
    }
    scene.add(panel);
  }
  // Open toll gantry with roadside cabins outside the driveable lanes.
  for (const dir of [1, -1]) {
    sign(
      root - dir * 0.6,
      dir,
      "FAST TOLL   ₹25",
      "AUTO PAYMENT   •   KEEP MOVING",
    );
    const cabin = new T.Mesh(
      new T.BoxGeometry(2, 2, 1.2),
      new T.MeshStandardMaterial({ color: "#ffbd28" }),
    );
    cabin.position.set(0, 1, dir * 4.1);
    group.add(cabin);
    const glass = new T.Mesh(
      new T.BoxGeometry(2.04, 0.72, 1.24),
      new T.MeshStandardMaterial({ color: "#214556" }),
    );
    glass.position.set(0, 1.37, dir * 4.1);
    group.add(glass);
  }
  for (const dir of [1, -1]) {
    const city = cities[dir === 1 ? link.east : link.west].name.toUpperCase();
    sign(
      root - dir * 1.24 * BLOCK,
      dir,
      city + "   ↑",
      "VIA " + link.name.toUpperCase(),
    );
    sign(
      root - dir * 0.85 * BLOCK,
      dir,
      link.name.toUpperCase(),
      "HIGHWAY   •   KEEP LEFT",
      true,
    );
    sign(
      root + dir * 0.98 * BLOCK,
      dir,
      "WELCOME TO " + city,
      cities[dir === 1 ? link.east : link.west].district.toUpperCase() + "   ↑",
    );
  }
  if (link.center === 4)
    sign(-1.5 * BLOCK + 9, 1, "KANPUR   ↑", "AGRA ←     •     VARANASI →");
  if (link.center === -4)
    sign(-1.5 * BLOCK - 12, -1, "JAIPUR   ↑", "ARAVALLI ROAD");
  return (x: number, z: number, street: boolean) => {
    group.visible =
      street &&
      Math.abs(x - worldX) < (link.vertical ? 0 : BLOCK) + 65 &&
      Math.abs(z - worldZ) < (link.vertical ? BLOCK : 0) + 65;
  };
}
