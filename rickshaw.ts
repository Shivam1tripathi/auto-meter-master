import * as T from "three";
import { bodyFinish, type Bodywork } from "./bodywork";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export function rickshaw(env: T.Texture) {
  const root = new T.Group(),
    chassis = new T.Group();
  root.add(chassis);
  const paint = new T.MeshStandardMaterial({
    color: "#008949",
    envMap: env,
    roughness: 0.22,
    metalness: 0.22,
  });
  const dark = "#192337",
    gold = "#ffb514",
    chrome = "#ced7db",
    skin = "#b56738";
  const parts: T.BufferGeometry[] = [],
    painted: T.BufferGeometry[] = [];
  function piece(
    c: string,
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.translate(x, y, z);
    if (!c) {
      painted.push(geo);
      return;
    }
    const colors = new Float32Array(geo.attributes.position.count * 3),
      rgb = new T.Color(c);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geo.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  function box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.02,
    slope = 0,
  ) {
    piece(c, new RoundedBoxGeometry(w, h, d, 2, r).rotateZ(slope), x, y, z);
  }
  function round(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
  ) {
    piece(c, new T.SphereGeometry(1, 14, 10).scale(w, h, d), x, y, z);
  }
  function pipe(c: string, a: number[], b: number[], r: number) {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      p = u.clone().lerp(v, 0.5);
    const geo = new T.CylinderGeometry(r, r, u.distanceTo(v), 9);
    geo.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        v.sub(u).normalize(),
      ),
    );
    piece(c, geo, p.x, p.y, p.z);
  }
  // Open cabin, front cowl and wraparound canopy
  box(dark, 0, 0.36, 0, 2.12, 0.16, 1.24, 0.07);
  box("", -0.69, 0.59, 0, 0.94, 0.56, 1.39, 0.15);
  box("", 0.89, 0.71, 0, 0.46, 0.58, 1.22, 0.18);
  box(gold, 0.86, 0.993, 0, 0.4, 0.09, 1.23, 0.04);
  // Crown the hood across both axes, with a rolled lip around the edge.
  const hood = new RoundedBoxGeometry(2.18, 0.37, 1.52, 9, 0.18);
  const pos = hood.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    pos.setY(
      i,
      pos.getY(i) +
        (0.185 + pos.getY(i)) * (0.36 - 0.12 * x * x - 0.48 * z * z),
    );
  }
  hood.computeVertexNormals();
  piece(gold, hood, -0.14, 1.712, 0);
  box(chrome, -1.2, 0.31, 0, 0.09, 0.075, 1.32, 0.035);
  for (const side of [-1, 1]) {
    pipe(
      chrome,
      [-1.202, 0.864, side * 0.62],
      [-1.202, 0.864, side * 0.08],
      0.017,
    );
    box(dark, -0.68, 0.49, 0.688 * side, 0.8, 0.084, 0.024);
    box("#ffce40", -0.68, 0.57, 0.688 * side, 0.8, 0.028, 0.022);
    round("#ffce40", -1.214, 0.847, side * 0.55, 0.018, 0.03, 0.075);
  }
  box("#f7aa12", -0.14, 1.56, 0, 2.14, 0.08, 1.48, 0.038);
  // Curved rear canopy with a small rounded rubber window surround.
  box(gold, -1.091, 1.22, 0, 0.239, 0.843, 1.45, 0.114);
  box(dark, -1.189, 1.246, 0, 0.139, 0.386, 0.726, 0.068);
  box("#e29a18", -1.09, 0.871, 0, 0.267, 0.045, 1.46, 0.022);
  box("#ffd452", -1.09, 0.896, 0, 0.258, 0.023, 1.454, 0.011);
  box(dark, -0.8, 1, 0, 0.19, 0.51, 1.22, 0.06);
  box("#5c3529", -0.55, 0.82, 0, 0.53, 0.13, 1.21, 0.055);
  box(dark, 0.18, 0.69, 0, 0.44, 0.16, 0.62, 0.06);
  const glass = new T.Mesh(
    new T.BoxGeometry(0.025, 0.61, 1.17),
    new T.MeshStandardMaterial({
      envMap: env,
      color: "#94e0fa",
      transparent: true,
      opacity: 0.31,
      roughness: 0.1,
      depthWrite: false,
    }),
  );
  glass.rotation.z = 0.29;
  glass.position.set(0.91, 1.29, 0);
  chassis.add(glass);
  const rear = new T.Mesh(
    new RoundedBoxGeometry(0.119, 0.334, 0.67, 5, 0.059),
    new T.MeshStandardMaterial({
      color: "#58616c",
      roughness: 0.08,
      envMap: env,
      envMapIntensity: 2.6,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  );
  rear.position.set(-1.206, 1.246, 0);
  chassis.add(rear);
  box(dark, 0.83, 1.56, 0, 0.062, 0.07, 1.21);
  round("#26232d", 0.459, 1.334, 0, 0.018, 0.027, 0.095);
  pipe(dark, [1.01, 1.07, -0.33], [0.92, 1.34, 0.15], 0.016);
  // Driver and controls
  box("#cb9656", 0.21, 1, 0, 0.35, 0.51, 0.42, 0.1);
  round(skin, 0.28, 1.395, 0, 0.19, 0.2, 0.185);
  round("#272032", 0.241, 1.49, 0, 0.2, 0.14, 0.195);
  box(dark, 0.391, 1.43, 0, 0.14, 0.07, 0.35);
  pipe(dark, [0.65, 0.48, 0], [0.58, 1.05, 0], 0.04);
  pipe(chrome, [0.58, 1.05, -0.29], [0.58, 1.05, 0.29], 0.028);
  for (const s of [-1, 1]) {
    pipe(skin, [0.24, 1.12, s * 0.205], [0.56, 1.05, s * 0.234], 0.052);
    box(gold, -0.92, 1.21, s * 0.672, 0.42, 0.83, 0.08);
    pipe(dark, [-0.13, 0.41, s * 0.633], [-0.13, 1.65, s * 0.633], 0.034);
    pipe(gold, [0.99, 0.93, s * 0.59], [0.8, 1.63, s * 0.62], 0.049);
    pipe(chrome, [0.94, 1.03, s * 0.58], [0.91, 1.29, s * 0.86], 0.02);
    round(dark, 0.91, 1.31, s * 0.87, 0.054, 0.104, 0.084);
    round(chrome, 0.873, 1.31, s * 0.87, 0.021, 0.08, 0.062);
    box(chrome, 0.29, 0.35, s * 0.675, 0.85, 0.05, 0.13);
    box(dark, -1.16, 0.64, s * 0.507, 0.09, 0.29, 0.16);
    box("#fa3737", -1.214, 0.62, s * 0.507, 0.05, 0.165, 0.134);
    box("#ff9f00", -1.214, 0.748, s * 0.507, 0.05, 0.079, 0.134);
    round("#ff8300", 1.074, 0.8, s * 0.45, 0.05, 0.053, 0.081);
  }
  const fork = new T.Group();
  fork.position.set(1.13, 0.255, 0);
  root.add(fork);
  const fender = new T.Mesh(new T.SphereGeometry(1, 18, 12), paint);
  fender.scale.set(0.33, 0.105, 0.162);
  fender.position.y = 0.215;
  fork.add(fender);
  const strut = new T.CylinderGeometry(0.037, 0.037, 0.287, 10);
  const steel = new T.MeshStandardMaterial({
    color: chrome,
    metalness: 0.6,
    roughness: 0.26,
    envMap: env,
  });
  for (const side of [-1, 1]) {
    const leg = new T.Mesh(strut, steel);
    leg.position.set(-0.07, 0.12, side * 0.115);
    leg.rotation.z = 0.51;
    fork.add(leg);
  }
  round(chrome, 1.117, 0.739, 0, 0.1, 0.156, 0.156);
  const lens = new T.MeshBasicMaterial({ color: 0x9da5ad });
  const headlight = new T.Mesh(new T.SphereGeometry(1, 14, 10), lens);
  headlight.scale.set(0.065, 0.13, 0.13);
  headlight.position.set(1.178, 0.739, 0);
  chassis.add(headlight);
  for (let i = -10; i <= 10; i++)
    round(
      i % 3 ? "#ff8a00" : "#ffe135",
      1.061,
      0.92 + 0.0014 * i * i,
      i * 0.056,
      0.042,
    );
  for (const s of [-1, 1]) {
    box(dark, -0.7, 0.17, 0.661 * s, 0.59, 0.255, 0.135, 0.044);
    box(dark, -1.109, 0.21, s * 0.489, 0.075, 0.207, 0.299, 0.025);
    box("#e44a29", -1.151, 0.244, s * 0.489, 0.019, 0.036, 0.16);
    box("#ffd86a", -1.164, 1.181, s * 0.625, 0.035, 0.629, 0.026);
    for (let n = 0; n < 6; n++)
      box(chrome, -1.228, 0.556 + 0.022 * n, 0.507 * s, 0.018, 0.006, 0.118);
    round("#e0ebeb", -1.236, 1.509, s * 0.5, 0.014, 0.014, 0.014);
  }
  box("#104332", -1.159, 0.581, 0, 0.042, 0.475, 0.798, 0.021);
  box("", -1.171, 0.582, 0, 0.055, 0.449, 0.77, 0.027);
  box("#fab446", -1.215, 0.34, 0, 0.082, 0.066, 1.414, 0.028);
  const brakes = new T.MeshBasicMaterial({ color: 0xbe2021 });
  for (const s of [-1, 1]) {
    const lamp = new T.Mesh(
      new RoundedBoxGeometry(0.032, 0.122, 0.105, 2, 0.014),
      brakes,
    );
    lamp.position.set(-1.246, 0.615, s * 0.507);
    chassis.add(lamp);
  }
  const high = new T.Mesh(
    new RoundedBoxGeometry(0.032, 0.041, 0.38, 2, 0.012),
    brakes,
  );
  high.position.set(-1.224, 1.538, 0);
  chassis.add(high);
  const trim = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({
      vertexColors: true,
      envMap: env,
      roughness: 0.43,
      metalness: 0.14,
    }),
  );
  const shell = new T.Mesh(mergeGeometries(painted), paint);
  chassis.add(trim, shell);
  const updatePanels = bodyFinish(shell, trim);
  const wheels = [
    [1.13, 0],
    [-0.7, 0.65],
    [-0.7, -0.65],
  ].map(([a, b]) => {
    const g = new T.Group();
    g.position.set(a, 0.255, b);
    for (const [radius, width, color] of [
      [0.255, 0.16, dark],
      [0.145, 0.171, chrome],
      [0.086, 0.18, dark],
      [0.035, 0.194, chrome],
    ] as const) {
      const m = new T.Mesh(
        new T.CylinderGeometry(radius, radius, width, 24).rotateX(Math.PI / 2),
        new T.MeshStandardMaterial({ color }),
      );
      g.add(m);
    }
    const spoke = new T.Mesh(
      new T.BoxGeometry(0.025, 0.23, 0.185),
      new T.MeshStandardMaterial({ color: chrome }),
    );
    g.add(spoke);
    if (a > 0) {
      g.position.set(0, 0, 0);
      fork.add(g);
    } else root.add(g);
    return g;
  });
  const heart = new T.Shape();
  heart.moveTo(0, -0.09);
  heart.bezierCurveTo(-0.2, 0.065, -0.063, 0.145, 0, 0.064);
  heart.bezierCurveTo(0.063, 0.145, 0.2, 0.065, 0, -0.09);
  const emblem = new T.Mesh(
    new T.ShapeGeometry(heart),
    new T.MeshBasicMaterial({ color: "#ff3e64", side: T.DoubleSide }),
  );
  emblem.position.set(-1.204, 0.644, 0.183);
  emblem.rotation.y = -Math.PI / 2;
  chassis.add(emblem);
  root.traverse((obj) => {
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
  let spin = 0;
  return {
    root,
    pose(
      a: number,
      b: number,
      yaw: number,
      color: string,
      t: number,
      motion: {
        dents: Bodywork;
        pitch: number;
        sway: number;
        steer: number;
        braking: boolean;
      },
      lightsOn = false,
    ) {
      spin -=
        ((a - root.position.x) * Math.cos(yaw) +
          (b - root.position.z) * Math.sin(yaw)) /
        (0.255 * root.scale.x);
      wheels.forEach((w) => (w.rotation.z = spin));
      fork.rotation.y = -motion.steer;
      chassis.rotation.z = motion.pitch;
      chassis.rotation.x = motion.sway;
      lens.color.set(lightsOn ? 0xfff6cc : 0x9da5ad);
      brakes.color.set(
        motion.braking ? 0xff644d : lightsOn ? 0xe72a2d : 0xa9151d,
      );
      paint.color.set(color);
      updatePanels(motion.dents);
      shell.material.color.copy(paint.color);
      root.position.set(a, 0, b);
      root.rotation.y = -yaw;
      chassis.position.y = Math.sin(t * 14) * 0.007;
    },
  };
}
