import * as T from "three";
import { landscape } from "./raceLandscapes";
import { rickshaw } from "./rickshaw";
import { skyline } from "./finish";
import {
  type Circuit,
  halfWidth,
  lanes,
  gridSize,
  powers,
  type DrumHit,
  type Racer,
} from "./circuit";

export function raceScene(host: HTMLElement, circuit: Circuit) {
  const {
    length,
    track,
    curve,
    hazards,
    ridgePositions,
    pickups,
    clearOfRoad,
  } = circuit;
  const {
    laneScale,
    deck,
    slope,
    bridge,
    ramps,
    rampHeight,
    rampLength,
    rise,
  } = circuit;
  const forest = circuit.id === "ghats",
    port = circuit.id === "harbour";
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  host.prepend(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(64, 1, 0.1, 360);
  scene.fog = new T.FogExp2(
    forest ? 0xb5daca : port ? 0x243959 : 0xffd8ad,
    forest ? 0.0105 : port ? 0.005 : 0.0065,
  );
  scene.background = new T.Color(0xffdeb9);
  const sun = new T.DirectionalLight(
    port ? 0xb5d6ff : forest ? 0xe4ffff : 0xffdfac,
    port ? 1.55 : forest ? 1.9 : 2.5,
  );
  sun.position.set(-50, 80, 35);
  scene.add(
    sun,
    new T.HemisphereLight(
      port ? 0xa0beff : 0xfff5e4,
      forest ? 0x668976 : port ? 0x767da8 : 0xd3adb0,
      port ? 1.45 : 1.85,
    ),
  );
  const env = skyline(),
    autos = Array.from({ length: gridSize }, () => rickshaw(env));
  const paints = [
    "#00875e",
    "#ee213c",
    "#2399f7",
    "#7723a3",
    "#e55413",
    "#fa2394",
    "#232844",
    "#15847d",
    "#3451df",
    "#6f9628",
    "#a22238",
    "#15b7c2",
  ];
  const textures = [env];
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 2048;
  skyCanvas.height = 512;
  const ctx = skyCanvas.getContext("2d")!,
    grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, port ? "#040922" : forest ? "#235877" : "#1579db");
  grad.addColorStop(0.39, port ? "#0e1b4e" : forest ? "#7bb6ba" : "#66bbff");
  grad.addColorStop(0.49, port ? "#474978" : forest ? "#dbefdf" : "#ffe1ba");
  grad.addColorStop(1, port ? "#203955" : "#ffcd87");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2048, 512);
  for (let i = 0; i < (port ? 950 : 60); i++) {
    const x = (i * 477.29) % 2048,
      y = 50 + Math.abs(Math.sin(i * 356.7)) * 194;
    ctx.fillStyle = port ? "#fffef0cc" : "#ffffff4a";
    ctx.beginPath();
    ctx.ellipse(
      x,
      y,
      port ? 1.2 : 62,
      port ? 0.55 : 5 + (i % 8),
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  if (port) {
    ctx.fillStyle = "#dbefff";
    ctx.shadowColor = "#8faaff";
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.ellipse(930, 207, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const skyTex = new T.CanvasTexture(skyCanvas);
  skyTex.colorSpace = T.SRGBColorSpace;
  textures.push(skyTex);
  const sky = new T.Mesh(
    new T.SphereGeometry(290, 32, 32),
    new T.MeshBasicMaterial({ side: T.BackSide, map: skyTex, fog: false }),
  );
  scene.add(sky);
  const dummy = new T.Object3D();
  const shapes = {
    block: new T.BoxGeometry(),
    glow: new T.BoxGeometry(),
    pine: new T.ConeGeometry(0.5, 1, 8),
    rock: new T.IcosahedronGeometry(1, 0),
    tower: new T.CylinderGeometry(0.48, 0.53, 1, 12),
    dome: new T.SphereGeometry(0.5, 12, 8),
  };
  type Shape = keyof typeof shapes;
  const groups = new Map<Shape, Array<[T.Matrix4, string]>>();
  function piece(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    yaw = 0,
    shape: Shape = "block",
    pitch = 0,
  ) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, -yaw, pitch, "YXZ");
    dummy.updateMatrix();
    if (!groups.has(shape)) groups.set(shape, []);
    groups.get(shape)!.push([dummy.matrix.clone(), color]);
  }
  const ink = "#1c2741",
    orange = "#ff512b",
    cream = "#fff2d5",
    gold = "#ffb316";
  function roadBox(
    s: number,
    side: number,
    y: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) {
    const edgeOffset = Math.abs(side) > 7 ? Math.sign(side) * halfWidth : 0;
    const p = track(s, side + edgeOffset * (laneScale(s) - 1));
    piece(
      p.x,
      y + deck(s),
      p.z,
      w,
      h,
      d,
      color,
      p.yaw + Math.atan(edgeOffset * (laneScale(s + 0.5) - laneScale(s - 0.5))),
      "block",
      Math.atan(slope(s)),
    );
  }
  piece(
    0,
    port ? -1.7 : -0.24,
    0,
    2200,
    0.4,
    2200,
    forest ? "#578e56" : port ? "#124978" : "#d8a16b",
  );
  // Continuous ribbon with offset inner and outer edges.
  const vertices: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 3600; i++) {
    for (const side of [-halfWidth, halfWidth]) {
      const p = track(
        (i / 3600) * length,
        side * laneScale((i / 3600) * length),
      );
      vertices.push(p.x, deck((i / 3600) * length), p.z);
    }
    const j = i * 2;
    if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const asphalt = document.createElement("canvas");
  asphalt.width = asphalt.height = 256;
  const ac = asphalt.getContext("2d")!;
  for (let i = 0; i < 256 * 256; i++) {
    const b = (port ? 45 : forest ? 49 : 65) + Math.random() * 17;
    ac.fillStyle = "rgb(" + b + "," + (b + 3) + "," + (b + 12) + ")";
    ac.fillRect(i % 256, i >> 8, 1, 1);
  }
  const surface = new T.CanvasTexture(asphalt);
  textures.push(surface);
  surface.wrapS = surface.wrapT = T.RepeatWrapping;
  surface.colorSpace = T.SRGBColorSpace;
  geo.setAttribute(
    "uv",
    new T.Float32BufferAttribute(
      vertices.flatMap((v, i) => (i % 3 === 1 ? [] : [v / 9])),
      2,
    ),
  );
  scene.add(new T.Mesh(geo, new T.MeshLambertMaterial({ map: surface })));
  function banner(
    s: number,
    side: number,
    y: number,
    w: number,
    h: number,
    text: string,
    color: string,
    bg: string,
  ) {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 192;
    const c = canvas.getContext("2d")!;
    c.fillStyle = bg;
    c.fillRect(0, 0, 1024, 192);
    c.font = "italic 1000 132px Arial";
    c.textAlign = "center";
    c.fillStyle = color;
    c.fillText(text, 512, 143, 955);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    textures.push(map);
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
    );
    const p = track(s, side);
    panel.position.set(p.x, y, p.z);
    panel.rotation.y = -p.yaw - Math.PI / 2;
    scene.add(panel);
  }
  const count = 2000,
    step = length / count;
  for (let i = 0; i < count; i++) {
    const s = step * i,
      k = curve(s);
    if (!port && deck(s) > 0)
      roadBox(s, 0, -0.68, step * 1.04, 1.26, 17.2, "#64687a");
    if (port) {
      roadBox(s, 0, -1.1, step * 1.65, 2.1, 18, "#425472");
      if (!k) {
        const quay = track(s, -17);
        piece(quay.x, -1, quay.z, step * 1.12, 2, 20, "#4a5673", quay.yaw);
      }
    }
    for (const sign of [-1, 1]) {
      const span = step * (1 - sign * halfWidth * k) + 0.06;
      roadBox(s, sign * 7.42, 0.012, span, 0.018, 0.12, cream);
      const trim = port ? "#23eaff" : forest ? "#ffca35" : "#fff1c0";
      roadBox(
        s,
        sign * 7.76,
        0.025,
        span,
        0.046,
        0.46,
        i % 2 ? trim : port ? ink : forest ? "#235440" : orange,
      );
      if (forest) {
        roadBox(s, sign * 8.23, 0.35, span, 0.7, 0.47, "#505e54");
        roadBox(s, sign * 8.23, 1, span, 0.32, 0.26, "#bfcfd2");
        if (i % 2 === 0)
          roadBox(s, sign * 8.25, 0.86, 0.2, 1.1, 0.2, "#65543e");
        if (i % 6 === 0) roadBox(s, sign * 8.25, 1.42, 0.23, 0.21, 0.23, gold);
      } else if (port) {
        roadBox(
          s,
          sign * 8.23,
          0.44,
          span,
          0.88,
          0.47,
          i % 4 < 2 ? "#20263e" : "#db7c17",
        );
        const p = track(s, sign * (halfWidth * laneScale(s) + 0.23));
        piece(
          p.x,
          0.94 + deck(s),
          p.z,
          span,
          0.12,
          0.48,
          sign === 1 ? trim : "#ff9053",
          p.yaw,
          "glow",
        );
        if (i % 10 === 0) {
          roadBox(s, sign * 8.8, 3.9, 0.16, 7.8, 0.16, ink);
          roadBox(s, sign * 8.2, 7.8, 0.22, 0.22, 1.5, ink);
          const lamp = track(s, sign * (halfWidth * laneScale(s) - 0.5));
          piece(
            lamp.x,
            7.64 + deck(s),
            lamp.z,
            0.6,
            0.12,
            1.3,
            "#e4faff",
            p.yaw,
            "glow",
          );
        }
      } else {
        roadBox(
          s,
          sign * 8.23,
          0.49,
          span,
          0.98,
          0.47,
          i % 8 < 4 ? "#af413a" : "#eb7960",
        );
        roadBox(s, sign * 8.23, 1, span, 0.07, 0.5, cream);
        if (i % 7 === 0) {
          roadBox(s, sign * 8.8, 2.6, 0.14, 5.2, 0.14, ink);
          roadBox(s, sign * 8.8, 5.2, 0.65, 0.78, 0.65, "#ffcf54");
          roadBox(s, sign * 8.8, 5.66, 0.84, 0.18, 0.84, ink);
        }
      }
    }
    if (i % 4 === 0) {
      const merge = circuit.mergeAt(s);
      const count = merge?.count ?? 4;
      // Leave the transition unmarked until the lanes reach full width.
      if (!merge || (s >= merge.start + 50 && s <= merge.start + 105)) {
        for (let lane = 1; lane < count; lane++)
          roadBox(s, lane * 4 - count * 2, 0.012, 2.1, 0.02, 0.105, "#c8c4bc");
      }
    }
    if (Math.abs(k) > 0.035 && i % 7 === 0) {
      const q = -Math.sign(k);
      banner(
        s,
        q * 8.38,
        1.93,
        1.72,
        1.08,
        k < 0 ? "❮❮" : "❯❯",
        "#141b2e",
        "#ffbc10",
      );
    }
  }
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 3; j++)
      roadBox(
        (j - 1) * 0.5,
        i * 0.5 - 7.75,
        0.025,
        0.5,
        0.035,
        0.5,
        (i + j) % 2 ? ink : cream,
      );
  for (const sign of [-1, 1]) {
    if (!forest && !port) {
      const gate = track(0, sign * 10);
      piece(gate.x, 4.4, gate.z, 3.8, 8.8, 3.8, "#d66743", 0, "tower");
      for (const y of [1, 5, 8.6])
        piece(gate.x, y, gate.z, 4, 0.5, 4, cream, 0, "tower");
      piece(gate.x, 9, gate.z, 3.7, 4, 3.7, gold, 0, "dome");
    }
    roadBox(
      0,
      sign * 8.45,
      3,
      0.72,
      6,
      0.75,
      forest ? "#613f29" : port ? gold : ink,
    );
    roadBox(0, sign * 8.45, 3.3, 0.79, 1.4, 0.8, gold);
  }
  for (const lane of lanes)
    for (const row of [-2, -7, -12])
      for (const sign of [-1, 1])
        roadBox(row, lane + sign * 1.2, 0.025, 3, 0.03, 0.14, cream);
  roadBox(0, 0, 5.72, 0.55, 1.75, 17.8, ink);
  banner(
    -0.3,
    0,
    5.72,
    15.5,
    1.65,
    circuit.name.toUpperCase(),
    forest ? "#fff2b8" : port ? "#58f8ff" : "#ffdc76",
    forest ? "#134338" : port ? "#141c43" : "#932b41",
  );
  // Cable-stayed highway, with pylons and supports outside the four lanes.
  const steel = port ? "#ffa627" : forest ? "#b93527" : "#fff4cb";
  for (let s = bridge.start + 22; s < bridge.end - 18; s += 22) {
    const y = deck(s);
    piece(s, y / 2 - 1, 65, 2.5, y + 1, 10, "#637284");
    piece(s, y - 1.45, 65, 3.6, 1.2, 17, "#8696ac");
  }
  for (const s of [bridge.start + 105, bridge.end - 105]) {
    for (const side of [-1, 1]) {
      const z = 65 + side * 9.55;
      piece(s, 17, z, 2.3, 38, 1.5, steel);
      piece(s, 35, z, 1.3, 0.46, 1.6, "#ff5331", 0, "glow");
      for (const sign of [-1, 1])
        for (let j = 1; j <= 6; j++) {
          const run = sign * j * 7,
            h = deck(s + run) + 1,
            top = 24 + j * 1.65;
          piece(s + run, h - 1.18, z - side * 0.5, 1.12, 2.62, 2.12, steel);
          piece(
            s + run / 2,
            (top + h) / 2,
            z,
            Math.hypot(run, top - h),
            0.14,
            0.14,
            port ? "#8deaff" : "#f1efe6",
            0,
            port ? "glow" : "block",
            Math.atan((h - top) / run),
          );
        }
    }
    piece(s, 31, 65, 2, 1.8, 20, steel);
    piece(s, 22, 65, 1.2, 0.8, 20, steel);
  }
  for (const ramp of ramps) {
    const pitch = Math.atan(rise / rampLength);
    const at = (
      d: number,
      side: number,
      y: number,
      w: number,
      h: number,
      depth: number,
      color: string,
      glow = false,
    ) => {
      const p = track(ramp.s + d, ramp.side + side);
      piece(
        p.x,
        deck(ramp.s + d) + (d * rise) / rampLength + y,
        p.z,
        w,
        h,
        depth,
        color,
        p.yaw,
        glow ? "glow" : "block",
        pitch,
      );
    };
    at(6, 0, -0.12, Math.hypot(rise, rampLength), 0.26, 3.74, "#19243a");
    for (const side of [-1, 1]) {
      at(6, side * 1.77, 0.05, 12.2, 0.1, 0.19, "#ffae14", true);
      for (let i = 0; i < 12; i++) {
        const p = track(ramp.s + i + 0.5, ramp.side + side * 1.8),
          h = ((i + 0.5) * rise) / rampLength;
        piece(
          p.x,
          deck(ramp.s) + h / 2,
          p.z,
          1,
          h,
          0.13,
          i % 2 ? ink : gold,
          p.yaw,
        );
      }
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 8; i++)
          at(
            2 + 2.8 * j - i * 0.14,
            side * (i + 0.5) * 0.17,
            0.05,
            0.56,
            0.04,
            0.19,
            "#38fff3",
            true,
          );
    }
  }
  // Sandstone ramparts, domed watchtowers and a distant ridge.
  for (const p of port ? [] : ridgePositions()) {
    const i = p.i;
    piece(
      p.x,
      0,
      p.z,
      26,
      18 + (i % 9) * 3,
      32,
      forest ? (i % 2 ? "#366751" : "#436154") : i % 2 ? "#ba7464" : "#9c6565",
      i,
      "rock",
    );
  }
  for (const { x: u, z, i } of circuit.walls) {
    const h = 8 + (i % 3);
    piece(u, h / 2, z, 12, h, 5, "#d67955");
    for (let j = 0; j < 8; j++)
      piece(u - 5 + j * 1.5, h + 0.54, z, 1, 1.14, 5, "#ea956b");
    for (let j = 0; j < 4; j++)
      for (const q of [-1, 1])
        piece(u - 4 + j * 2.7, h - 2, z + q * 2.51, 1.1, 2, 0.16, "#733849");
    if (i % 3 === 0) {
      piece(u, 7, z, 8, 14, 8, "#d66949", 0, "tower");
      piece(u, 14, z, 9, 0.7, 9, "#ffbf78", 0, "tower");
      piece(u, 15, z, 6, 2, 6, "#7f3940", 0, "tower");
      piece(u, 16, z, 7.3, 7, 7.3, "#ed8a60", 0, "dome");
      piece(u, 20, z, 0.28, 2.2, 0.28, gold);
    }
  }
  if (port) {
    const colors = ["#b73b26", "#196380", "#e38021", "#246f68"];
    for (let i = 0; i < 210; i++) {
      const p = track((i * length) / 210, -19);
      if (
        !clearOfRoad(p.x, p.z, 6.5) ||
        Math.abs(curve((i * length) / 210, 12)) > 0.001
      )
        continue;
      for (let j = 0; j < 1 + (i % 3); j++) {
        const y = 1.6 + j * 3.2;
        piece(p.x, y, p.z, 12, 3.15, 3, colors[(i + j) % 4], p.yaw);
        for (const side of [-1, 1])
          piece(
            p.x + side * 5.8 * Math.cos(p.yaw),
            y,
            p.z + side * 5.8 * Math.sin(p.yaw),
            0.16,
            3.2,
            3.12,
            ink,
            p.yaw,
          );
      }
      if (i % 5 === 0) {
        piece(p.x, 11, p.z, 1.6, 22, 1.6, gold);
        piece(p.x, 21, p.z, 20, 1.25, 1.25, gold, p.yaw);
        piece(p.x, 23, p.z, 4, 2.7, 3, ink);
        piece(
          p.x + 8 * Math.cos(p.yaw),
          18,
          p.z + 8 * Math.sin(p.yaw),
          0.15,
          6,
          0.15,
          ink,
        );
      }
    }
  }
  landscape(circuit, piece);
  for (const [shape, all] of groups) {
    // Group by location so distant stretches can be culled.
    const chunks = new Map<string, typeof all>();
    for (const item of all) {
      const e = item[0].elements,
        key = Math.floor(e[12] / 140) + ":" + Math.floor(e[14] / 140);
      if (!chunks.has(key)) chunks.set(key, []);
      chunks.get(key)!.push(item);
    }
    for (const items of chunks.values()) {
      const batch = new T.InstancedMesh(
        shapes[shape],
        shape === "glow"
          ? new T.MeshBasicMaterial()
          : new T.MeshLambertMaterial({ flatShading: true }),
        items.length,
      );
      items.forEach(([m, color], i) => {
        batch.setMatrixAt(i, m);
        batch.setColorAt(i, new T.Color(color));
      });
      scene.add(batch);
    }
  }
  const shadows = autos.map((car) => {
    scene.add(car.root);
    const shadow = new T.Mesh(
      new T.CircleGeometry(1, 24),
      new T.MeshBasicMaterial({
        color: 0x120c1b,
        transparent: true,
        opacity: 0.49,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(1.55, 0.97, 1);
    shadow.position.y = 0.058;
    scene.add(shadow);
    return shadow;
  });
  const drums = hazards.map(() =>
    [-1, 1].map((sign) => {
      const root = new T.Group();
      const ring = (y: number, r: number, h: number, color: string) => {
        const mesh = new T.Mesh(
          new T.CylinderGeometry(r, r, h, 16),
          new T.MeshLambertMaterial({ color }),
        );
        mesh.position.y = y;
        root.add(mesh);
      };
      if (port) {
        const wood = (
          y: number,
          w: number,
          h: number,
          d: number,
          c: string,
          tilt = 0,
        ) => {
          const board = new T.Mesh(
            new T.BoxGeometry(w, h, d),
            new T.MeshLambertMaterial({ color: c }),
          );
          board.position.y = y;
          board.rotation.x = tilt;
          root.add(board);
        };
        wood(-0.1, 1.1, 1.24, 1.18, "#995627");
        for (const y of [-0.64, 0.44]) wood(y, 1.16, 0.14, 1.22, "#ffcb75");
        for (const tilt of [-0.76, 0.76])
          wood(-0.1, 1.14, 0.12, 1.46, "#ffc26d", tilt);
      } else if (forest) {
        for (let j = 0; j < 4; j++) {
          ring(-0.56 + j * 0.36, 0.58, 0.34, j === 2 ? "#ffda26" : "#141823");
          ring(-0.56 + j * 0.36, 0.59, 0.065, j === 2 ? "#fa8523" : "#353944");
        }
        ring(0.7, 0.31, 0.02, "#050811");
      } else {
        ring(-0.65, 0.59, 0.18, ink);
        ring(0.02, 0.49, 1.27, "#ff4c0b");
        ring(0.67, 0.53, 0.13, orange);
        for (const y of [-0.21, 0.33]) ring(y, 0.5, 0.22, "#fffcf3");
      }
      scene.add(root);
      return { root, sign };
    }),
  );
  function token(kind: keyof typeof powers) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#09172c";
    ctx.strokeStyle = powers[kind].color;
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (let i = 0; i < 6; i++)
      ctx.lineTo(
        80 + 68 * Math.sin((i * Math.PI) / 3),
        80 - 68 * Math.cos((i * Math.PI) / 3),
      );
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    const shape =
      kind === "mystery"
        ? "M49 66 Q50 38 81 38 Q111 38 111 63 Q111 77 97 85 Q88 90 88 98 H71 Q70 82 84 74 Q94 68 94 62 Q94 53 81 53 Q67 53 66 66Z M71 105 H89 V122 H71Z"
        : kind === "grip"
          ? "M43 69 L80 42 L117 69 V87 L80 61 L43 87Z M43 101 L80 74 L117 101 V119 L80 93 L43 119Z"
          : "M80 40 L114 53 Q113 105 80 122 Q47 105 46 53Z";
    ctx.fill(new Path2D(shape));
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    textures.push(map);
    return new T.SpriteMaterial({ map, transparent: true, depthWrite: false });
  }
  const icons = new Map<keyof typeof powers, T.SpriteMaterial>();
  const tokens = pickups.flatMap(({ s, sides, kind }, row) =>
    sides.map((side) => {
      if (!icons.has(kind)) icons.set(kind, token(kind));
      const icon = new T.Sprite(icons.get(kind));
      icon.scale.setScalar(2.55);
      const ring = new T.Mesh(
        new T.RingGeometry(1.05, 1.24, 32),
        new T.MeshBasicMaterial({
          color: powers[kind].color,
          side: T.DoubleSide,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      const p = track(s, side);
      const group = new T.Group();
      group.add(icon, ring);
      group.position.set(p.x, deck(s) + 0.065, p.z);
      scene.add(group);
      return { group, icon, s, row };
    }),
  );
  const aura = new T.Mesh(
    new T.TorusGeometry(1.7, 0.055, 6, 48),
    new T.MeshBasicMaterial({
      color: 0xec84ff,
      transparent: true,
      depthWrite: false,
    }),
  );
  aura.rotation.x = Math.PI / 2;
  aura.position.y = 0.2;
  const auras = autos.map(({ root }) => {
    const ring = aura.clone();
    root.add(ring);
    return ring;
  });
  const iceGeometry = new T.BoxGeometry(2.9, 2.3, 1.86);
  const iceMaterial = new T.MeshBasicMaterial({
    color: 0x70eaff,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const ice = autos.map(({ root }) => {
    const block = new T.Mesh(iceGeometry, iceMaterial);
    block.position.y = 1.12;
    root.add(block);
    return block;
  });
  let w = 0,
    h = 0;
  function draw(
    racers: Racer[],
    t: number,
    hits: (DrumHit | undefined)[],
    items: { collected: number }[],
  ) {
    const you = racers[0];

    aura.material.opacity = 0.7 + 0.3 * Math.sin(t * 9);
    const visible = (s: number) =>
      Math.abs(s - you.s - Math.round((s - you.s) / length) * length) < 190;
    const lap = Math.max(0, Math.floor(you.s / length));
    tokens.forEach(({ group, icon, s, row: i }) => {
      group.visible = !!items[i] && items[i].collected !== lap && visible(s);
      icon.position.y = 1.7 + 0.18 * Math.sin(t * 4 + i);
    });
    drums.forEach((pair, i) => {
      const hit = hits[i],
        age = hit ? t - hit.time : 0;
      const { s, side } = hazards[i];
      for (const { root, sign } of pair) {
        root.visible = age < 1.35 && visible(s);
        if (!root.visible) continue;
        const p = track(
          s + age * (hit?.speed ?? 0) * 0.42,
          side + sign * 0.61 + age * (sign * 2.2 + (hit?.direction ?? 0) * 1.3),
        );
        const lift = Math.max(0, age * (4.6 - 4.9 * age));
        root.position.set(p.x, deck(s) + 0.76 + lift, p.z);
        root.rotation.set(age * 6 * sign, -p.yaw, age * 4);
        root.scale.setScalar(Math.min(1, (1.35 - age) * 4));
      }
    });
    if (w !== host.clientWidth || h !== host.clientHeight) {
      w = host.clientWidth;
      h = host.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    racers.forEach((r, i) => {
      autos[i].root.visible = !i || (!r.done && visible(r.s));
      auras[i].visible = r.ghost > 0;
      ice[i].visible = r.frozen > 0;
      shadows[i].visible = autos[i].root.visible;
      if (!autos[i].root.visible) return;
      const p = track(r.s, r.side);
      const surface = deck(r.s);
      const shadow = shadows[i];
      shadow.position.set(p.x, surface + rampHeight(r.s, r.side) + 0.084, p.z);
      shadow.rotation.set(-Math.PI / 2, -p.yaw, 0, "YXZ");
      shadow.material.opacity = 0.49 / (1 + r.altitude * 0.6);
      autos[i].pose(p.x, p.z, p.yaw + r.heading, paints[i], t, {
        dents: [],
        pitch: r.braking ? -0.035 : 0,
        sway: r.steer * r.speed * 0.006,
        steer: r.steer * 0.34,
        braking: r.braking,
      });
      autos[i].root.position.y = surface + r.altitude;
      autos[i].root.rotation.set(
        0,
        -p.yaw - r.heading,
        Math.atan(slope(r.s)) +
          (r.flying
            ? Math.atan2(r.vertical, Math.max(12, r.speed)) * 0.65
            : r.altitude
              ? Math.atan(rise / rampLength)
              : 0),
        "YXZ",
      );
    });
    const p = track(you.s, you.side),
      back = track(you.s - 6.6, you.side * 0.77),
      ahead = track(you.s + 7, you.side * 0.6);
    camera.position.set(
      back.x,
      deck(you.s - 6.6) + 3.32 + you.speed * 0.015 + you.altitude * 0.72,
      back.z,
    );
    camera.lookAt(
      p.x * 0.56 + ahead.x * 0.44,
      1.14 + deck(you.s + 3) + you.altitude * 0.59,
      p.z * 0.56 + ahead.z * 0.44,
    );
    if (host.dataset.state === "grid") {
      camera.position.set(-24, 9, 53);
      camera.lookAt(-6, 1.5, 59);
    }
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
  }
  function dispose() {
    scene.traverse((obj) => {
      if (obj instanceof T.Mesh) {
        obj.geometry.dispose();
        for (const mat of [obj.material].flat()) mat.dispose();
        if (obj instanceof T.InstancedMesh) obj.dispose();
      }
    });
    icons.forEach((icon) => icon.dispose());
    textures.forEach((tex) => tex.dispose());
    renderer.domElement.remove();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { draw, dispose };
}
