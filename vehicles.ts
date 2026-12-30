import * as T from "three";
import { bodyFinish } from "./bodywork";
import {
  mergeGeometries,
  mergeVertices,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { roadHeight } from "./road";
import type { Bot } from "./driving";
function model(i: number, env: T.Texture, distant = false) {
  const parts: T.BufferGeometry[] = [];
  const color = [
    "#e34130",
    "#127599",
    "#08745b",
    "#faefda",
    "#77243f",
    "#162d48",
    "#2086cb",
    "#ff7628",
    "#147052",
  ][i % 9];
  const ink = "#192238",
    white = "#fff5c7";
  function part(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    kind = "box",
    slope = 0,
  ) {
    // Omit sub-pixel trim on the distant silhouette, but retain lamps and windows.
    if (
      distant &&
      kind === "box" &&
      Math.min(w, h, d) < 0.04 &&
      Math.max(w, h, d) < 0.65 &&
      c !== white &&
      c !== "#e9fdff"
    )
      return;
    const raw = (
      kind == "wheel"
        ? new T.CylinderGeometry(
            w || 0.22,
            w || 0.22,
            d,
            distant ? 8 : 18,
          ).rotateX(Math.PI / 2)
        : kind == "head"
          ? new T.SphereGeometry(w, distant ? 6 : 10, distant ? 4 : 7)
          : !distant && Math.min(w, h, d) > 0.065
            ? new RoundedBoxGeometry(
                w,
                h,
                d,
                1,
                Math.min(0.16, w * 0.42, d * 0.42, h * 0.42),
              )
            : new T.BoxGeometry(w, h, d)
    ).rotateZ(slope);
    // Taper the passenger car body at the hood and roof.
    if (i % 3 === 0 && kind === "box" && w > 1 && d > 1) {
      const p = raw.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const u = p.getX(j),
          v = p.getY(j),
          a = Math.max(0, Math.abs(u) - w * 0.31);
        p.setXYZ(
          j,
          u,
          v - a * (y < 0.6 ? 0.13 : 0.04),
          p.getZ(j) * (1 - a * 0.36 - (y > 0.7 ? 0.08 : 0)),
        );
      }
      raw.computeVertexNormals();
    }
    // Slope front and rear screens continuously into the roofline.
    if (kind === "cabin") {
      const p = raw.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const f = p.getY(j) / h + 0.5,
          u = p.getX(j);
        p.setXYZ(
          j,
          u * (1 - f * (u > 0 ? 0.48 : i === 3 ? 0.12 : 0.36)) - 0.05 * f,
          p.getY(j),
          p.getZ(j) * (1 - 0.135 * f),
        );
      }
      raw.computeVertexNormals();
    }
    const g = raw.index ? raw.toNonIndexed() : raw;
    const positions = g.attributes.position;
    const arr = new Float32Array(positions.count * 3);
    const rgb = new T.Color(c);
    // Bake the glazing gradient and lower-body occlusion into shared geometry.
    const glass = kind === "cabin" || c === "#294358" || c === "#284352";
    const sky = new T.Color("#658599");
    const shade = new T.Color();
    for (let j = 0; j < positions.count; j++) {
      const localY = positions.getY(j);
      shade.copy(rgb);
      if (glass) shade.lerp(sky, T.MathUtils.clamp(0.35 + localY / h, 0, 0.88));
      else if (c === color || c === "#ffb615")
        shade.multiplyScalar(
          T.MathUtils.clamp(0.54 + (localY + y) * 0.69, 0.58, 1.04),
        );
      shade.toArray(arr, j * 3);
    }
    // No UV maps are sampled by the traffic material.
    g.deleteAttribute("uv");
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    g.translate(x, y, z);
    parts.push(g);
  }
  function tire(x: number, z: number) {
    part("#17202a", x, 0.22, z, 0, 0, 0.17, "wheel");
    part("#a5b3bd", x, 0.22, z, 0.146, 0, 0.176, "wheel");
    if (distant) return;
    part("#344452", x, 0.22, z, 0.114, 0, 0.18, "wheel");
    for (let j = 0; j < 5; j++)
      part(
        "#d9dfe1",
        x,
        0.22,
        z,
        0.238,
        0.021,
        0.184,
        "box",
        (j * Math.PI) / 5,
      );
    part("#364552", x, 0.22, z, 0.044, 0, 0.19, "wheel");
  }
  function rider() {
    part("#975634", 0.04, 1.16, 0, 0.17, 0, 0, "head");
    part(ink, 0.03, 1.24, 0, 0.18, 0, 0, "head");
    // Helmet visor and chin trim, plus raised handlebar grips.
    if (i % 3 === 1 && !distant) {
      part("#59758b", 0.177, 1.2, 0, 0.113, 0.108, 0.321);
      part("#292c32", 0.108, 1.084, 0, 0.117, 0.044, 0.25);
      for (const side of [-1, 1])
        part("#30343a", 0.446, 0.89, side * 0.297, 0.07, 0, 0.14, "wheel");
    }
    part(color, -0.06, 0.83, 0, 0.35, 0.46, 0.43);
    for (const s of [-1, 1]) {
      part("#975634", 0.18, 0.95, s * 0.21, 0.47, 0.105, 0.12);
      part(ink, 0.05, 0.51, s * 0.18, 0.21, 0.43, 0.15, "box", -0.29);
    }
  }
  if (i % 3 == 1) {
    for (const s of [-1, 1]) tire(s * 0.55, 0);
    part(color, 0, 0.37, 0, 1.2, 0.22, 0.31);
    part(ink, -0.23, 0.55, 0, 0.73, 0.15, 0.41);
    part(color, 0.511, 0.605, 0, 0.205, 0.53, 0.405, "box", 0.237);
    part(color, 0.444, 0.881, 0, 0.22, 0.169, 0.48);
    part(color, 0.568, 0.441, 0, 0.413, 0.108, 0.269);
    part(ink, 0.448, 0.884, 0, 0.065, 0.056, 0.717);
    part(ink, 0.578, 0.886, 0, 0.099, 0.154, 0.323);
    part("#e6e6df", -0.662, 0.349, 0, 0.022, 0.089, 0.27, "box", 0.25);
    part(ink, -0.666, 0.26, 0, 0.032, 0.129, 0.179);
    part("#98a3a8", -0.39, 0.244, 0.196, 0.423, 0.056, 0.042, "box", -0.11);
    part("#33566c", 0.181, 1.215, 0, 0.083, 0.117, 0.316);
    for (const s of [-1, 1]) {
      part(ink, 0.466, 0.967, s * 0.245, 0.027, 0.18, 0.025, "box", 0.15);
      part("#232934", 0.174, 0.393, s * 0.184, 0.262, 0.112, 0.126);
      part("#dfecf3", 0.049, 0.65, s * 0.225, 0.028, 0.36, 0.029, "box", 0.52);
      part("#ff9c12", -0.605, 0.491, s * 0.143, 0.075, 0.062, 0.081);
    }
    part(white, 0.64, 0.88, 0, 0.07, 0.13, 0.29);
    part("#fb2825", -0.61, 0.45, 0, 0.1, 0.11, 0.23);
    rider();
    part("#394756", 0.175, 1.2, 0, 0.1, 0.105, 0.3);
    part("#d6e3e9", 0.51, 0.46, 0, 0.05, 0.58, 0.06, "box", 0.18);
    part("#384858", -0.38, 0.21, 0.17, 0.46, 0.097, 0.07);
    for (const s of [-1, 1])
      part(ink, 0.48, 1.06, 0.235 * s, 0.08, 0.12, 0.075);
  } else {
    const auto = i % 3 == 2;
    if (auto) {
      part(color, -0.698, 0.46, 0, 0.738, 0.48, 1.18);
      part(color, 0.848, 0.576, 0, 0.454, 0.496, 1.139);
      part(color, 0, 0.309, 0, 1.76, 0.162, 1.148);
      part(color, 1.008, 0.42, 0, 0.521, 0.106, 0.262);
      part("#c8ced1", 1.068, 0.64, 0, 0.149, 0, 0, "head");
      part(white, 1.115, 0.64, 0, 0.125, 0, 0, "head");
      for (const s of [-1, 1]) {
        part("#d7dadd", 0.136, 0.223, s * 0.579, 1.037, 0.047, 0.109);
        part(
          "#a4b3b8",
          0.99,
          0.344,
          s * 0.119,
          0.043,
          0.336,
          0.041,
          "box",
          0.27,
        );
        part(
          i === 5 ? "#242329" : "#ffb615",
          0.852,
          1.175,
          s * 0.549,
          0.071,
          0.57,
          0.057,
          "box",
          0.25,
        );
        part(ink, 0.794, 1.153, s * 0.591, 0.038, 0.333, 0.041, "box", 0.25);
        part(ink, 0.826, 1.311, s * 0.677, 0.075, 0.135, 0.101);
      }
    } else {
      part(color, 0, 0.46, 0, 2.13, 0.48, 1.18);
      part(ink, 0, 0.257, 0, 2.05, 0.115, 1.19);
      part(ink, 1.065, 0.409, 0, 0.032, 0.165, 0.71);
      for (let n = 0; n < 3; n++)
        part("#81919f", 1.088, 0.36 + 0.048 * n, 0, 0.022, 0.015, 0.65);
      part("#fff7da", 1.11, 0.326, 0, 0.027, 0.073, 0.3);
    }
    if (auto) {
      const canopy = i === 5 ? "#242329" : "#ffb615";
      part(canopy, -0.88, 1.08, 0, 0.36, 0.91, 1.21);
      part("#172333", -0.07, 1.441, 0, 2.032, 0.049, 1.338);
      part(canopy, -0.088, 1.581, 0, 1.814, 0.145, 1.256);
      part("#f9b718", -0.01, 0.675, 0, 2.12, 0.046, 1.196);
      part("#b9c9d1", -1.085, 0.272, 0, 0.06, 0.048, 1.161);
      part("#193032", -1.076, 0.544, 0, 0.037, 0.221, 0.484);
      for (let n = 0; n < 4; n++)
        part("#687879", -1.099, 0.472 + n * 0.046, 0, 0.011, 0.013, 0.418);
      for (const s of [-1, 1]) {
        part("#a6bbc6", 0.789, 1.316, 0.677 * s, 0.019, 0.106, 0.077);
        part(ink, 0.81, 1.251, s * 0.637, 0.041, 0.041, 0.13);
        part("#e4c252", -0.816, 1.073, 0.609 * s, 0.044, 0.745, 0.017);
        part("#343637", -0.415, 0.78, 0.55 * s, 0.51, 0.045, 0.049);
        part("#fcbb22", 1.058, 0.672, 0.465 * s, 0.064, 0.09, 0.125);
      }
      part(ink, 0.918, 0.904, 0, 0.11, 0.316, 1.111, "box", 0.25);
      part("#ffc52b", 1, 0.856, 0, 0.094, 0.191, 1.127, "box", 0.25);
      part(ink, 0.928, 1.174, 0, 0.069, 0.407, 0.027, "box", 0.25);
      part("#d2e4e7", 0.95, 1.157, 0, 0.023, 0.284, 0.025, "box", 0.25);
      if (!distant) {
        // Raised piping along the canopy and rear bench upholstery.
        for (const sign of [-1, 1]) {
          part("#5b4326", -0.13, 1.48, sign * 0.664, 1.87, 0.024, 0.016);
          part("#c1b294", -0.29, 0.775, sign * 0.54, 0.044, 0.556, 0.042);
        }
        part("#49342b", -0.595, 0.99, 0, 0.115, 0.254, 1.015);
        part("#664a37", -0.456, 0.719, 0, 0.469, 0.092, 1.012);
        part("#151e29", 0.948, 1.066, 0.245, 0.023, 0.022, 0.462);
      }
      part(ink, -0.55, 0.81, 0, 0.34, 0.37, 1.05);
      part(canopy, -0.1, 1.52, 0, 1.99, 0.18, 1.33);
      part("#294358", 0.857, 1.186, 0, 0.083, 0.504, 1.097, "box", 0.25);
      part(ink, 0.99, 0.22, 0, 0, 0, 0.23, "wheel");
      rider();
      part(ink, -1.055, 1.16, 0, 0.04, 0.37, 0.84);
      part("#284352", -1.089, 1.16, 0, 0.018, 0.29, 0.76);
      part("#ffe48f", -1.07, 0.859, 0, 0.031, 0.044, 1.065);
      part("#a91622", -1.068, 1.38, 0, 0.034, 0.039, 0.288);
      part(ink, -0.1, 1.437, 0, 1.97, 0.044, 1.31);
      for (const s of [-1, 1])
        part("#d4e3df", -0.29, 0.97, s * 0.6, 0.042, 0.94, 0.042);
    } else {
      const glass = "#193243";
      const roof = i === 3 ? 1.17 : i === 6 ? 1.031 : 1.09;
      const rear = i === 3 ? -0.875 : -0.68;
      part(
        glass,
        -0.09,
        (roof + 0.65) / 2,
        0,
        1.72,
        roof - 0.65,
        1.125,
        "cabin",
      );
      part(color, (rear + 0.34) / 2, roof - 0.01, 0, 0.34 - rear, 0.08, 1.005);
      part(ink, -1.071, 0.335, 0, 0.045, 0.12, 0.985);
      part("#c5c8c7", -1.1, 0.302, 0, 0.015, 0.022, 0.883);
      part("#d5dce1", -1.075, 0.589, 0, 0.021, 0.058, 0.094);
      part("#b31e25", rear, roof - 0.054, 0, 0.061, 0.031, 0.32);
      part(ink, rear + 0.12, roof + 0.049, 0, 0.13, 0.075, 0.036, "box", 0.41);
      part(color, 0.764, 0.661, 0, 0.543, 0.075, 0.989, "box", -0.145);
      part(ink, 1.076, 0.532, 0, 0.028, 0.119, 0.467);
      part("#e7e4db", 1.099, 0.534, 0, 0.019, 0.052, 0.073);
      for (const s of [-1, 1]) {
        const pillar = (x: number, end: number, width: number) => {
          const rise = roof - 0.68;
          part(
            color,
            (x + end) / 2,
            (roof + 0.68) / 2,
            s * 0.497,
            width,
            Math.hypot(x - end, rise),
            0.066,
            "box",
            Math.atan2(x - end, rise),
          );
        };
        pillar(0.72, 0.304, 0.047);
        pillar(-0.92, rear, 0.087);
        part(
          ink,
          -0.179,
          (roof + 0.68) / 2,
          s * 0.533,
          0.082,
          roof - 0.68,
          0.052,
        );
        part(ink, 0.428, 0.734, s * 0.568, 0.111, 0.052, 0.133);
        part("#cee4ec", 0.384, 0.794, s * 0.621, 0.021, 0.054, 0.112);
        part(ink, 0, 0.295, s * 0.593, 1.02, 0.038, 0.029);
        part("#afc3d2", -0.086, 0.69, s * 0.553, 1.57, 0.026, 0.03);
        part(color, 0.47, 0.795, s * 0.62, 0.17, 0.076, 0.15);
        part("#253748", -0.139, 0.464, s * 0.59, 0.012, 0.396, 0.01);
        for (const x of [-0.58, -0.033])
          part("#c7d2d8", x, 0.594, s * 0.598, 0.136, 0.021, 0.02);
      }
      if (!distant) {
        // Lower valance, reflectors and a recessed tailpipe.
        part("#282e36", -1.087, 0.247, 0, 0.067, 0.058, 0.828);
        for (const side of [-1, 1])
          part("#b72726", -1.102, 0.35, side * 0.389, 0.015, 0.026, 0.13);
        part("#a3aeb7", -1.106, 0.219, -0.292, 0.098, 0.055, 0.118);
        part("#222933", -1.16, 0.219, -0.292, 0.014, 0.038, 0.093);
      }
      part("#a51c33", -1.077, 0.55, 0, 0.022, 0.041, 0.91);
    }
    for (const s of [-1, 1]) {
      part(
        color,
        auto ? 0.71 : -0.1,
        auto ? 1.04 : 0.88,
        s * 0.53,
        0.06,
        auto ? 0.63 : 0.37,
        0.045,
      );
      part(ink, -1.062, 0.551, s * 0.427, 0.059, 0.184, 0.274);
      part("#b30919", -1.083, 0.55, s * 0.426, 0.035, 0.146, 0.244);
      part("#ffe8b1", -1.104, 0.55, s * 0.43, 0.009, 0.023, 0.211);
      part("#ff5338", -1.101, 0.593, s * 0.43, 0.014, 0.022, 0.208);
      if (auto) part(white, 1.07, 0.54, s * 0.43, 0.05, 0.17, 0.21);
      else {
        part(ink, 1.046, 0.53, s * 0.374, 0.081, 0.133, 0.325);
        part("#e9fdff", 1.092, 0.555, s * 0.368, 0.018, 0.041, 0.298);
        part("#ffc655", 1.09, 0.508, s * 0.475, 0.024, 0.047, 0.061);
        part(ink, 1.032, 0.347, s * 0.456, 0.067, 0.09, 0.14);
        part("#d3e6ed", 1.074, 0.35, s * 0.456, 0.012, 0.041, 0.097);
        part("#a7bac4", 1.055, 0.266, s * 0.29, 0.04, 0.025, 0.465);
      }
      tire(-0.68, s * 0.555);
      if (!auto) tire(0.68, s * 0.555);
    }
    part(auto ? "#ffd12a" : "#fbf6e2", -1.111, 0.383, 0, 0.019, 0.09, 0.354);
    for (let n = -4; n <= 4; n++)
      part(ink, -1.123, 0.383, n * 0.033, 0.007, 0.044, n % 2 ? 0.02 : 0.011);
  }
  const m = new T.Mesh(
    mergeVertices(mergeGeometries(parts)),
    new T.MeshStandardMaterial({
      vertexColors: true,
      envMap: env,
      roughness: 0.29,
      metalness: 0.23,
    }),
  );
  m.scale.set(
    ...((i % 3 === 0
      ? [0.82, 0.67, 0.69]
      : i % 3 === 1
        ? [0.7, 0.62, 0.7]
        : [0.55, 0.52, 0.49]) as [number, number, number]),
  );
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function damageEffect(root: T.Object3D) {
  const geo = new T.IcosahedronGeometry(1, 1);
  const smoke = Array.from({ length: 4 }, () => {
    const puff = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        color: 0x47444a,
        transparent: true,
        depthWrite: false,
      }),
    );
    root.add(puff);
    return puff;
  });
  return (damage: number, t: number) => {
    root.rotation.order = "YXZ";
    root.rotation.z = damage >= 100 ? -0.21 : -0.001 * damage;
    root.rotation.x = damage >= 100 ? 0.34 : 0;
    smoke.forEach((m, i) => {
      m.visible = damage >= 50;
      if (!m.visible) return;
      const f = (t * 1.1 + i / 4) % 1;
      m.position.set(
        (damage >= 100 ? -0.7 : 0.86) - 0.6 * f,
        1.08 + f * (damage >= 100 ? 4 : 2),
        0.26 + 0.12 * Math.sin(i + t * 5),
      );
      m.scale.setScalar((0.08 + 0.3 * f) * (0.65 + damage / 100));
      m.material.opacity = (1 - f) * (0.4 + damage * 0.005);
    });
  };
}
export function vehicles(scene: T.Scene, env: T.Texture, visitors?: T.Mesh[]) {
  const group = new T.Group(),
    base = Array.from({ length: 9 }, (_, i) => model(i, env));
  scene.add(group);
  visitors?.push(base[1], base[2], base[4], base[6]);
  const distant = base.map((_, i) => model(i, env, true).geometry);
  const reverse = new T.Color(0xeaffff),
    amber = new T.Color(0xffad14),
    red = new T.Color(0xff291c),
    tail = new T.Color(0xaa1712),
    head = new T.Color(0xfff6dc);
  // Two front lamps, two tail lamps and one indicator per visible vehicle.
  const capacity = 768;
  const lamps = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial(),
    capacity * 5,
  );
  lamps.frustumCulled = false;
  lamps.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(lamps);
  const lens = new T.Matrix4();
  function lamp(
    world: T.Matrix4,
    color: T.Color,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const index = lamps.count++;
    lens.makeScale(w, h, d).setPosition(x, y, z).premultiply(world);
    lamps.setMatrixAt(index, lens);
    lamps.setColorAt(index, color);
  }
  function create(i: number) {
    const model = base[i].clone();
    model.matrixAutoUpdate = false;
    group.add(model);
    return { m: model, panels: bodyFinish(model), effect: damageEffect(model) };
  }
  // Soft ground contact for the fleet in one draw call.
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const ctx = tile.getContext("2d")!,
    fade = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
  fade.addColorStop(0, "rgba(0,0,0,.67)");
  fade.addColorStop(0.55, "rgba(0,0,0,.49)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const footprints = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(tile),
      transparent: true,
      depthWrite: false,
    }),
    capacity,
  );
  footprints.instanceMatrix.setUsage(T.DynamicDrawUsage);
  footprints.frustumCulled = false;
  group.add(footprints);
  const transform = new T.Object3D();
  const pool = base.map(() => [] as ReturnType<typeof create>[]);
  const used = base.map(() => 0);
  return (cars: Bot[], t: number, a: number, b: number, hour = 12) => {
    const dark = hour < 6.5 || hour >= 17.5;
    lamps.count = 0;
    used.fill(0);
    footprints.count = 0;
    for (const bot of cars) {
      if (Math.abs(bot.x - a) > 60 || Math.abs(bot.z - b) > 60) continue;
      const k = bot.id % 9,
        n = used[k]++;
      const { m, panels, effect } = pool[k][n] ?? (pool[k][n] = create(k));
      const far = (bot.x - a) ** 2 + (bot.z - b) ** 2 > 28 * 28;
      m.geometry = far ? distant[k] : base[k].geometry;
      m.castShadow = !far;
      m.visible = true;
      m.position.set(bot.x, roadHeight(bot.x, bot.z), bot.z);
      m.rotation.y = -bot.yaw;
      transform.position.set(bot.x, m.position.y + 0.016, bot.z);
      transform.rotation.y = -bot.yaw;
      transform.scale.set(
        k % 3 === 0 ? 2.6 : 1.78,
        1,
        k % 3 === 1 ? 0.61 : k % 3 === 0 ? 1.42 : 1.05,
      );
      transform.updateMatrix();
      footprints.setMatrixAt(footprints.count++, transform.matrix);
      panels(bot.dents);
      effect(bot.damage, t);
      m.updateMatrix();
      const bike = k % 3 === 1,
        auto = k % 3 === 2,
        rear = bike ? -0.69 : -1.11;
      if (bot.indicator && (t * 2.2) % 1 < 0.5)
        lamp(
          m.matrix,
          amber,
          rear,
          bike ? 0.52 : 0.61,
          bot.indicator * (bike ? 0.14 : 0.47),
          0.04,
          0.083,
          0.115,
        );
      const braking = bot.braking || bot.stun > 0;
      if (dark || bot.velocity < 0 || braking) {
        const bulb = bot.velocity < 0 ? reverse : braking ? red : tail;
        for (let side = -1; side <= 1; side += 2) {
          lamp(
            m.matrix,
            bulb,
            rear,
            bike ? 0.44 : 0.515,
            side * (bike ? 0.07 : 0.4),
            0.04,
            0.066,
            0.115,
          );
          if (dark && !bike)
            lamp(
              m.matrix,
              head,
              auto ? 1.089 : 1.096,
              auto ? 0.54 : 0.555,
              side * (auto ? 0.43 : 0.368),
              0.025,
              auto ? 0.094 : 0.045,
              auto ? 0.14 : 0.285,
            );
        }
        if (dark && bike)
          lamp(m.matrix, head, 0.668, 0.88, 0, 0.028, 0.104, 0.26);
      }
    }
    lamps.visible = lamps.count > 0;
    if (lamps.visible) {
      lamps.instanceMatrix.needsUpdate = true;
      if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
    }
    footprints.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < pool.length; k++)
      for (let n = used[k]; n < pool[k].length; n++)
        pool[k][n].m.visible = false;
  };
}
