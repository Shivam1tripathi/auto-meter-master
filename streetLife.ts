import type { Bot } from "./driving";
import {
  BLOCK,
  START_APPROACH,
  cities,
  junctionX,
  junctionZ,
  HALF_ROAD,
} from "./road";
import * as T from "three";
import { lights, signal, crossings, pedestrians, type Walker } from "./rules";
import { forecourtHalfWidth, garages, stations } from "./petrol";
import { passenger } from "./stops";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export function streetLife(scene: T.Scene) {
  const shoppers = sidewalkCrowd(scene);
  const fixtures: T.BufferGeometry[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    parts = fixtures,
  ) {
    const g = new T.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    const rgb = new T.Color(c),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let k = 0; k < arr.length; k += 3) rgb.toArray(arr, k);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    parts.push(g);
  }
  for (const c of crossings)
    for (let i = -7; i <= 7; i++)
      box(
        c.x + i * 0.397 * c.dx,
        0.014,
        c.z + i * 0.397 * c.dz,
        c.dx ? 0.175 : 0.86,
        0.006,
        c.dz ? 0.175 : 0.86,
        "#faf3df",
      );
  // A traffic constable faces each approach and signals with a baton.
  function officerModel() {
    const body: T.BufferGeometry[] = [],
      sleeve: T.BufferGeometry[] = [];
    const root = new T.Group(),
      arm = new T.Group();
    const uniform = "#cfad75",
      white = "#fff7e6",
      dark = "#182332",
      skin = "#975332";
    function part(
      parent: T.Group,
      c: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
    ) {
      box(x, y, z, w, h, d, c, parent === arm ? sleeve : body);
    }
    for (const side of [-1, 1]) {
      part(root, uniform, side * 0.078, 0.21, 0, 0.124, 0.4, 0.15);
      part(root, dark, side * 0.078, 0.055, 0.03, 0.128, 0.1, 0.21);
      part(root, "#dcff37", side * 0.092, 0.57, 0.12, 0.04, 0.29, 0.025);
      part(root, dark, side * 0.05, 0.823, 0.119, 0.035, 0.026, 0.019);
    }
    part(root, white, 0, 0.554, 0, 0.314, 0.34, 0.225);
    part(root, dark, 0, 0.415, 0, 0.34, 0.06, 0.25);
    part(root, skin, 0, 0.816, 0, 0.231, 0.232, 0.221);
    part(root, dark, 0, 0.765, 0.125, 0.112, 0.028, 0.018);
    part(root, dark, 0, 0.918, 0.045, 0.32, 0.052, 0.337);
    part(root, white, 0, 0.984, 0, 0.336, 0.108, 0.29);
    part(root, "#ffb21a", 0, 0.965, 0.15, 0.053, 0.06, 0.015);
    part(root, white, -0.2, 0.55, 0, 0.092, 0.29, 0.1);
    part(root, skin, -0.2, 0.393, 0, 0.085, 0.099, 0.086);
    root.add(arm);
    arm.position.set(0.17, 0.67, 0);
    part(arm, white, 0.109, 0, 0, 0.217, 0.096, 0.1);
    part(arm, skin, 0.26, 0, 0, 0.11, 0.08, 0.085);
    part(arm, dark, 0.3, 0, 0, 0.06, 0.13, 0.06);
    part(arm, "#ff371d", 0.3, 0.182, 0, 0.063, 0.254, 0.063);

    // Silver trim and gold insignia stay in the same two draw calls.
    for (const side of [-1, 1]) {
      part(root, "#244237", side * 0.093, 0.53, 0.12, 0.12, 0.04, 0.02);
      part(root, "#ffe5af", side * 0.093, 0.53, 0.134, 0.115, 0.018, 0.01);
      part(root, dark, side * 0.096, 0.724, 0.03, 0.086, 0.014, 0.16);
    }
    part(root, "#e7bc6a", 0, 0.42, 0.13, 0.073, 0.046, 0.016);
    part(root, "#ffedb7", 0, 0.927, 0.153, 0.31, 0.012, 0.021);
    const material = new T.MeshStandardMaterial({ vertexColors: true });
    arm.add(new T.Mesh(mergeGeometries(sleeve), material));
    root.add(new T.Mesh(mergeGeometries(body), material));
    return root;
  }
  const model = officerModel();
  const officers = lights.map((l) => {
    const root = model.clone(),
      arm = root.children[0];
    root.rotation.y = Math.atan2(-l.dx, -l.dz);
    root.position.set(
      l.x + l.dx * 0.98 + l.dz * (HALF_ROAD - 0.19),
      0.014,
      l.z + l.dz * 0.98 - l.dx * (HALF_ROAD - 0.19),
    );
    scene.add(root);
    return { root, arm };
  });
  const patrol = model.clone(),
    baton = patrol.children[0];
  scene.add(patrol);
  const timers: {
    display: T.Mesh;
    farDisplay: T.Mesh;
    ctx: CanvasRenderingContext2D;
    tex: T.CanvasTexture;
    last: string;
  }[] = [];
  const lens = document.createElement("canvas");
  lens.width = lens.height = 64;
  const glass = lens.getContext("2d")!;
  const gradient = glass.createRadialGradient(28, 23, 2, 32, 32, 32);
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(0.68, "#eeeeee");
  gradient.addColorStop(0.89, "#bcbcbc");
  gradient.addColorStop(1, "#545454");
  glass.fillStyle = gradient;
  glass.fillRect(0, 0, 64, 64);
  const lensMap = new T.CanvasTexture(lens);
  lensMap.colorSpace = T.SRGBColorSpace;
  const lensGeo = new T.CircleGeometry(0.118, 16);
  const lensPaint = ["#ff281a", "#ffbf15", "#19ff80", "#343c46"].map(
    (color) => new T.MeshBasicMaterial({ color, map: lensMap }),
  );
  const poles = lights.map((l) => {
    const x = l.x + l.dz * (HALF_ROAD + 0.11),
      z = l.z - l.dx * (HALF_ROAD + 0.11);
    box(x, 0.96, z, 0.067, 1.92, 0.067, "#2c3240");
    for (let j = 0; j < 3; j++)
      box(x, 0.18 + j * 0.23, z, 0.084, 0.107, 0.084, "#ffbd19");
    const hx = x - l.dz * 1.63,
      hz = z + l.dx * 1.63;
    box(
      (x + hx) / 2,
      2.11,
      (z + hz) / 2,
      l.dx ? 0.064 : 1.72,
      0.065,
      l.dx ? 1.72 : 0.064,
      "#293746",
    );
    box(x, 1.96, z, 0.068, 0.36, 0.068, "#293746");
    box(hx, 1.76, hz, l.dx ? 0.19 : 0.33, 0.938, l.dx ? 0.33 : 0.19, "#152337");
    box(
      l.x + l.dz * (HALF_ROAD / 2),
      0.014,
      l.z - l.dx * (HALF_ROAD / 2),
      l.dx ? 0.095 : HALF_ROAD - 0.2,
      0.006,
      l.dx ? HALF_ROAD - 0.2 : 0.095,
      "#fffbe8",
    );
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 120;
    const ctx = canvas.getContext("2d")!,
      tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    const display = new T.Mesh(
      new T.PlaneGeometry(0.73, 0.54),
      new T.MeshBasicMaterial({ map: tex }),
    );
    display.position.set(
      hx - l.dz * 0.58 - l.dx * 0.11,
      1.83,
      hz + l.dx * 0.58 - l.dz * 0.11,
    );
    display.rotation.y = Math.atan2(-l.dx, -l.dz);
    scene.add(display);
    // Opposing approaches share a phase. Repeat each signal on the back
    // of its housing so drivers at the opposite stop line can still see it.
    // Rotate a second face to keep the countdown readable from either side.
    const farDisplay = display.clone();
    farDisplay.rotation.y += Math.PI;
    farDisplay.position.x += l.dx * 0.22;
    farDisplay.position.z += l.dz * 0.22;
    scene.add(farDisplay);
    timers.push({ display, farDisplay, tex, ctx, last: "" });
    return ["red", "amber", "green"].map((color, i) => {
      const bulb = new T.Mesh(lensGeo, lensPaint[3]);
      bulb.position.set(hx - l.dx * 0.099, 2.04 - i * 0.29, hz - l.dz * 0.099);
      bulb.rotation.y = Math.atan2(-l.dx, -l.dz);
      const farBulb = bulb.clone();
      farBulb.rotation.y += Math.PI;
      farBulb.position.x += l.dx * 0.198;
      farBulb.position.z += l.dz * 0.198;
      scene.add(bulb, farBulb);
      return { bulb, farBulb, color };
    });
  });
  const fixed = new T.Mesh(
    mergeGeometries(fixtures),
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  fixed.receiveShadow = true;
  fixed.castShadow = true;
  scene.add(fixed);
  const figures = pedestrians(0).map((_, i) => {
    const p = passenger(
      ["#e12d5c", "#e78b1a", "#008f79", "#4a49ae", "#f2d240"][i % 5],
      i % 3,
    );
    p.root.scale.setScalar(0.88);
    const pivot = new T.Group();
    pivot.add(p.root);
    scene.add(pivot);
    return { p, pivot };
  });
  return (
    time: number,
    crowd: Walker[],
    a: number,
    b: number,
    street: boolean,
    cars: Bot[],
  ) => {
    shoppers(time, a, b, street);
    const order = cars.find(
      (o) => o.guidance && Math.hypot(o.guidance.x - a, o.guidance.z - b) < 28,
    )?.guidance;
    patrol.visible = street && !!order;
    if (order && street) {
      const { x, z, yaw } = order;
      const dx = Math.round(Math.cos(yaw)),
        dz = dx ? 0 : Math.sign(Math.sin(yaw));
      const u = junctionX(x),
        v = junctionZ(z);
      const side = HALF_ROAD - 0.13;
      patrol.position.set(
        dx
          ? Math.abs(x - u) < 4
            ? u + dx * side
            : x + dx * 1.4
          : u + dz * side,
        0.014,
        dz
          ? Math.abs(z - v) < 4
            ? v + dz * side
            : z + dz * 1.4
          : v - dx * side,
      );
      patrol.rotation.y = Math.atan2(
        x - patrol.position.x,
        z - patrol.position.z,
      );
      baton.rotation.z =
        (order.back > 0 ? 0.58 : -0.16) + Math.sin(7 * time) * 0.68;
    }
    poles.forEach((group, i) => {
      const timer = timers[i];
      timer.display.visible =
        street &&
        Math.abs(lights[i].x - a) < 42 &&
        Math.abs(lights[i].z - b) < 42;
      timer.farDisplay.visible = timer.display.visible;
      const { root, arm } = officers[i];
      if (!timer.display.visible) {
        root.visible = false;
        for (const { bulb, farBulb } of group)
          bulb.visible = farBulb.visible = false;
        return;
      }
      const phase = signal(lights[i], time),
        key = phase.color + phase.seconds;
      if (key !== timer.last) {
        group.forEach(({ bulb, farBulb, color }, j) => {
          bulb.material = farBulb.material =
            lensPaint[phase.color === color ? j : 3];
        });
        const { ctx } = timer;
        timer.last = key;
        ctx.fillStyle = "#0a111b";
        ctx.fillRect(0, 0, 160, 120);
        ctx.fillStyle =
          phase.color === "green"
            ? "#44ff94"
            : phase.color === "amber"
              ? "#ffd24a"
              : "#ff564b";
        ctx.font = "bold 104px monospace";
        ctx.textAlign = "center";
        ctx.fillText(String(phase.seconds).padStart(2, "0"), 80, 96);
        timer.tex.needsUpdate = true;
      }

      root.visible =
        street && Math.hypot(root.position.x - a, root.position.z - b) < 22;
      arm.rotation.z =
        phase.color === "green" ? -0.42 + Math.sin(time * 5) * 0.45 : 0.76;

      for (const { bulb, farBulb } of group)
        bulb.visible = farBulb.visible = true;
    });
    crowd.forEach((w, i) => {
      const { p, pivot } = figures[i];
      pivot.visible = street && Math.hypot(w.x - a, w.z - b) < 19;
      if (!pivot.visible) return;
      const stride = w.moving ? Math.sin(time * 11 + i) : 0;
      pivot.position.set(
        w.x,
        w.lift + (w.moving ? 0.012 : 0.083) + Math.abs(stride) * 0.029,
        w.z,
      );
      pivot.rotation.set(0, Math.PI / 2 - w.yaw, w.tilt, "YXZ");
      p.legs[0].rotation.x = stride * 0.52;
      p.legs[1].rotation.x = -stride * 0.52;
      p.arm.position.y = 0.445;
      p.arm.rotation.x = stride * 0.51;
      p.arm.rotation.z = 0.12;
    });
  };
}

// Pavement-only paths stay behind the kerb. Crosswalks remain part of the
// traffic simulation; these shoppers never stop vehicles or trigger penalties.
function sidewalkCrowd(scene: T.Scene) {
  const sites = [...stations(), ...garages()].map(({ x, z }) => ({
    x,
    z,
    radius: forecourtHalfWidth() + 0.7,
    driveway: true,
  }));
  // Sandstone gate piers project onto both footpaths.
  for (const [x, z] of [
    [-1.5 * BLOCK - START_APPROACH + 23, BLOCK],
    [0.5 * BLOCK + 34, 0],
    [-0.5 * BLOCK - 34, -BLOCK],
  ]) {
    sites.push({ x, z, radius: 0.92, driveway: false });
  }
  const lanes: {
    horizontal: boolean;
    axis: number;
    from: number;
    length: number;
    walkers: number;
    seed: number;
  }[] = [];
  function path(
    horizontal: boolean,
    across: number,
    center: number,
    side: number,
  ) {
    // Keep both walking lines between the yellow edge strip and shop counters.
    const axis = across + side * (HALF_ROAD + 0.59);
    const reach = BLOCK / 2 - HALF_ROAD - 1.95;
    let start = center - reach;
    function add(end: number) {
      const length = end - start;
      if (length >= 5)
        lanes.push({
          horizontal,
          axis,
          from: start,
          length,
          walkers: Math.max(1, Math.round(length / 11)),
          seed: lanes.length * 37 + 11,
        });
    }
    // Keep the entire driveway and both service-station signs free.
    if (horizontal) {
      for (const site of sites
        .filter(
          (s) =>
            (!s.driveway || side < 0) &&
            s.z === across &&
            Math.abs(s.x - center) < BLOCK / 2,
        )
        .sort((a, b) => a.x - b.x)) {
        add(Math.min(site.x - site.radius, center + reach));
        start = Math.max(start, site.x + site.radius);
      }
    }
    add(center + reach);
  }
  for (const city of BLOCK >= 84 ? cities : [cities[0]]) {
    for (const side of [-1, 1]) {
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++)
          path(true, (city.row + j) * BLOCK, (city.center + i) * BLOCK, side);
      for (let i = -2.5; i <= 2.5; i++)
        for (let j = -1.5; j <= 1.5; j++)
          path(false, (city.center + i) * BLOCK, (city.row + j) * BLOCK, side);
    }
  }
  const dark = "#232a3b",
    skin = "#ba7550";
  function piece(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    round = false,
  ) {
    const g = round ? new T.SphereGeometry(0.5, 8, 6) : new T.BoxGeometry();
    g.scale(w, h, d).translate(x, y, z);
    const rgb = new T.Color(c),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) rgb.toArray(arr, i);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    return g;
  }
  const material = new T.MeshStandardMaterial({ vertexColors: true });
  const limit = 48;
  function batch(capacity: number, ...parts: T.BufferGeometry[]) {
    const mesh = new T.InstancedMesh(
      mergeGeometries(parts),
      material,
      capacity,
    );
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const torso = batch(
    limit,
    piece("#fff", 0, 0.48, 0, 0.275, 0.324, 0.193),
    piece("#fff", 0, 0.58, 0, 0.436, 0.137, 0.146, true),
  );
  const head = batch(
    limit,
    piece(skin, 0, 0.735, 0, 0.27, 0.277, 0.26, true),
    piece("#28232b", 0, 0.805, -0.022, 0.29, 0.175, 0.273, true),
    piece(dark, -0.052, 0.747, 0.121, 0.019, 0.021, 0.014),
    piece(dark, 0.052, 0.747, 0.121, 0.019, 0.021, 0.014),
    piece("#c69261", 0.05, 0.47, -0.124, 0.2, 0.22, 0.08),
    piece("#684025", 0.056, 0.52, -0.165, 0.198, 0.03, 0.012),
  );
  const legs = batch(
    limit * 2,
    piece(dark, 0, -0.15, 0, 0.1, 0.305, 0.126),
    piece("#191b25", 0, -0.294, 0.024, 0.11, 0.075, 0.18),
  );
  const arms = batch(
    limit * 2,
    piece(skin, 0, -0.153, 0, 0.066, 0.258, 0.076),
    piece(skin, 0, -0.272, 0.01, 0.076, 0.09, 0.083, true),
  );
  const batches = [torso, head, legs, arms],
    root = new T.Object3D(),
    joint = new T.Object3D();
  const palette = [
    "#e05a36",
    "#25a497",
    "#efb62e",
    "#cf3760",
    "#d7e6eb",
    "#466dbf",
    "#a054b0",
  ].map((c) => new T.Color(c));
  return (time: number, x: number, z: number, street: boolean) => {
    let n = 0;
    if (street)
      for (const lane of lanes) {
        const { horizontal, axis, from, length, walkers, seed } = lane;
        if (Math.abs(axis - (horizontal ? z : x)) > 26) continue;
        const along = horizontal ? x : z;
        if (along < from - 26 || along > from + length + 26) continue;
        const speed = 0.62 + (seed % 7) * 0.036;
        for (let j = 0; j < walkers && n < limit; j++) {
          const phase =
            (time * speed + ((seed % 29) / 29 + j / walkers) * 2 * length) %
            (2 * length);
          const dir = phase < length ? 1 : -1;
          const u = from + Math.min(phase, 2 * length - phase);
          if (Math.abs(u - along) > 26) continue;
          const v = axis + dir * 0.18;
          const stride = Math.sin(time * speed * 12 + j + seed);
          const size = 0.9 + ((seed + j) % 5) * 0.037;
          root.position.set(
            horizontal ? u : v,
            0.101 + Math.abs(stride) * 0.024,
            horizontal ? v : u,
          );
          root.rotation.y = horizontal
            ? (dir * Math.PI) / 2
            : dir > 0
              ? 0
              : Math.PI;
          root.scale.set(size * 0.83, size, size);
          root.updateMatrix();
          torso.setMatrixAt(n, root.matrix);
          head.setMatrixAt(n, root.matrix);
          torso.setColorAt(n, palette[(seed + j) % palette.length]);
          for (let k = 0; k < 2; k++) {
            const side = 2 * k - 1;
            joint.position.set(0.071 * side, 0.333, 0);
            joint.rotation.x = stride * side * 0.43;
            joint.updateMatrix();
            legs.setMatrixAt(2 * n + k, joint.matrix.premultiply(root.matrix));
            joint.position.set(0.173 * side, 0.575, 0);
            joint.rotation.x = -stride * side * 0.41;
            joint.updateMatrix();
            arms.setMatrixAt(2 * n + k, joint.matrix.premultiply(root.matrix));
          }
          n++;
        }
      }
    for (const m of batches) {
      m.visible = n > 0;
      m.count = m === arms || m === legs ? 2 * n : n;
      if (n) m.instanceMatrix.needsUpdate = true;
    }
    if (n && torso.instanceColor) torso.instanceColor.needsUpdate = true;
  };
}
