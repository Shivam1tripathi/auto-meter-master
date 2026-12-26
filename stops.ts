import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { X, Z, barricade, boundary, type Barrier } from "./driving";
import { colors, type Party } from "./game";
import { type Transfer, stopBay, bayLength, bayWidth } from "./curb";
import { HALF_ROAD } from "./road";

function buildBarrier() {
  const parts: T.BufferGeometry[] = [];
  function beam(
    c: string,
    x: number,
    y: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    const g = new T.BoxGeometry(w, h, d).toNonIndexed();
    g.rotateZ(tilt);
    g.translate(x, y, 0);
    const rgb = new T.Color(c),
      arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) rgb.toArray(arr, i);
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    parts.push(g);
  }
  for (let i = -2; i <= 2; i++) {
    beam("#172234", (i * (HALF_ROAD - 0.14)) / 2, 0.23, 0.064, 0.45, 0.075);
    beam("#202632", (i * (HALF_ROAD - 0.14)) / 2, 0.05, 0.32, 0.095, 0.43);
    beam("#ff9d08", (i * (HALF_ROAD - 0.14)) / 2, 0.57, 0.105, 0.13, 0.11);
  }
  beam("#fff7de", 0, 0.345, HALF_ROAD * 2, 0.27, 0.11);
  for (let i = -9; i <= 9; i++)
    beam("#ec261c", i * 0.32, 0.345, 0.148, 0.24, 0.123, -0.5);
  const m = new T.Mesh(
    mergeGeometries(parts),
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  m.castShadow = m.receiveShadow = true;
  return m;
}
function sign() {
  const el = document.createElement("canvas");
  el.width = 512;
  el.height = 136;
  const tex = new T.CanvasTexture(el);
  tex.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
  );
  sprite.scale.set(2.58, 0.69, 1);
  let last = "";
  function update(text: string, color: string) {
    if (last === text) return;
    last = text;
    const ctx = el.getContext("2d")!;
    ctx.clearRect(0, 0, 512, 136);
    ctx.beginPath();
    ctx.roundRect(6, 6, 500, 100, 30);
    ctx.moveTo(228, 105);
    ctx.lineTo(256, 131);
    ctx.lineTo(284, 105);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.font = "bold 45px Arial";
    ctx.textAlign = "center";
    ctx.fillText(text, 256, 72, 460);
    tex.needsUpdate = true;
  }
  return { sprite, update };
}
export function passenger(color: string, index: number) {
  const root = new T.Group(),
    skin = ["#b46944", "#dc8e5c", "#9d5035"][index],
    ink = "#242036";
  function part(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    round = false,
  ) {
    const m = new T.Mesh(
      round ? new T.SphereGeometry(1, 12, 10) : new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ color: c }),
    );
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    root.add(m);
    m.castShadow = true;
    return m;
  }
  const legs: T.Group[] = [],
    knees: T.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new T.Group(),
      knee = new T.Group();
    hip.position.set(s * 0.071, 0.335, 0);
    knee.position.y = -0.16;
    root.add(hip);
    hip.add(knee, part(ink, 0, -0.08, 0, 0.09, 0.18, 0.113));
    knee.add(
      part(ink, 0, -0.076, 0, 0.088, 0.164, 0.105),
      part("#19182a", 0, -0.143, 0.026, 0.11, 0.064, 0.15),
    );
    legs.push(hip);
    knees.push(knee);
    part(ink, s * 0.05, 0.733, 0.119, 0.012, 0.017, 0.01, true);
  }
  part(color, 0, 0.467, 0, 0.28, 0.316, 0.2);
  part("#ffd458", 0, 0.6, 0.11, 0.06, 0.035, 0.02);
  part(skin, 0, 0.737, 0, 0.148, 0.148, 0.132, true);
  part(ink, 0, 0.817, -0.013, 0.154, 0.091, 0.139, true);
  if (index === 1) part(ink, 0, 0.77, -0.126, 0.112, 0.14, 0.09, true);
  part(skin, -0.18, 0.444, 0, 0.073, 0.274, 0.083);
  const bag = part("#a65d27", -0.21, 0.255, 0, 0.128, 0.187, 0.24);
  const arm = part(skin, 0.212, 0.695, 0, 0.08, 0.305, 0.088);
  function pose(sit: number, stride: number, wave: number) {
    legs.forEach((leg, i) => {
      leg.rotation.x = (-sit * Math.PI) / 2 + (i ? stride : -stride);
      knees[i].rotation.x =
        (sit * Math.PI) / 2 + Math.max(0, i ? -stride : stride) * 0.65;
    });
    arm.position.y = 0.446 + 0.249 * wave;
    arm.rotation.z = wave ? -0.55 + 0.35 * wave : 0.08;
    arm.rotation.x = -0.58 * sit - stride;
    bag.position.set(-0.21 + 0.21 * sit, 0.255 + 0.22 * sit, 0.195 * sit);
  }
  return { root, arm, legs, pose };
}
export function stops(scene: T.Scene, auto: T.Group) {
  const bar = buildBarrier();
  function place(m: T.Mesh, b: Barrier) {
    m.position.set(b.x, 0, b.z);
    m.rotation.y = b.acrossX ? 0 : Math.PI / 2;
  }
  for (const b of boundary) {
    const m = bar.clone();
    place(m, b);
    scene.add(m);
  }
  scene.add(bar);
  const riders = colors.map((color, i) => {
    const figure = passenger(color, i),
      label = sign();
    const zone = new T.Mesh(
      new T.RingGeometry(2.32, 2.46, 64),
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.92,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    zone.rotation.x = -Math.PI / 2;
    const seat = passenger(color, i);
    seat.root.position.set(-0.51, 0.54, 0);
    seat.root.rotation.y = Math.PI / 2;
    seat.pose(1, 0, 0);
    auto.add(seat.root);
    scene.add(figure.root, label.sprite, zone);
    return { figure, label, zone, seat };
  });
  return (
    party: Party,
    block: number,
    t: number,
    street: boolean,
    a: number,
    b: number,
    transfer?: Transfer,
  ) => {
    bar.visible = block >= 0;
    if (bar.visible) place(bar, barricade(block));
    riders.forEach((r, i) => {
      const p = party[i],
        { figure, label, zone, seat } = r;
      if (!p || p !== party.find((rider) => rider.state !== 2)) {
        figure.root.visible =
          zone.visible =
          label.sprite.visible =
          seat.root.visible =
            false;
        return;
      }
      const moving = transfer?.rider === p ? transfer : undefined;
      const bay = stopBay(p),
        waiting = p.state === 0;
      const { x, z, u, v } = bay;
      zone.scale.set(
        (bay.dx ? bayLength : bayWidth) / 2.46,
        (bay.dx ? bayWidth : bayLength) / 2.46,
        1,
      );
      const body = figure.root;
      body.visible = street && (waiting || !!moving);
      seat.root.visible = street && !waiting && !moving;
      zone.visible = street && !moving;
      if (body.visible && moving) {
        const { side, exit, duration, age } = moving;
        const progress = exit ? 1 - age / duration : age / duration;
        const walk = T.MathUtils.smoothstep(progress, 0, 0.66);
        const sit = T.MathUtils.smoothstep(progress, 0.64, 1);
        const door = auto.localToWorld(new T.Vector3(-0.15, 0.02, side * 1.19));
        const bench = auto.localToWorld(seat.root.position.clone());
        const stride = Math.sin(age * 14) * 0.53 * Math.sin(walk * Math.PI);
        body.position
          .set(moving.x, 0.06, moving.z)
          .lerp(door, walk)
          .lerp(bench, sit);
        body.position.y +=
          Math.abs(stride) * 0.043 + 0.072 * Math.sin(sit * Math.PI);
        const direction =
          Math.atan2(door.x - moving.x, door.z - moving.z) +
          (exit ? Math.PI : 0);
        const turn = auto.rotation.y + Math.PI / 2 - direction;
        body.rotation.y =
          direction + Math.atan2(Math.sin(turn), Math.cos(turn)) * sit;
        body.scale.setScalar(T.MathUtils.lerp(0.77, auto.scale.y, sit));
        figure.pose(sit, stride, 0);
      } else if (body.visible) {
        body.scale.setScalar(0.77);
        body.position.set(u, 0.06, v);
        body.rotation.y = Math.atan2(a - u, b - v);
        figure.pose(0, 0, 0.82 + 0.18 * Math.sin(t * 6));
      }
      zone.position.set(x, 0.025, z);
      zone.material.color.set(p.state === 0 ? "#2bc7ff" : "#14ce79");
      const range = Math.hypot(x - a, z - b);
      label.sprite.visible = zone.visible && range > 3.2 && range < 38;
      const size = Math.min(1, range / 8);
      label.sprite.scale.set(2.58 * size, 0.69 * size, 1);
      label.sprite.position.set(u, 1.42 + Math.sin(t * 3) * 0.046, v);
      label.update(
        i +
          1 +
          (p.state === 0
            ? "  PICK UP · " + p.name
            : "  DROP · " + p.to.replace(/^\S+ /, "")),
        p.state === 0 ? colors[i] : "#007955",
      );
    });
  };
}
