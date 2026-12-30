import * as T from "three";
import { price } from "./petrol";
import { AUTO_SCALE } from "./road";

const { smoothstep, lerp } = T.MathUtils;

export function serviceLift(progress: number | null) {
  if (progress === null) return 0;
  return 0.32 * smoothstep(Math.min(progress, 1 - progress), 0.04, 0.24);
}

function dispenserDisplay() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const screen = new T.Mesh(
    new T.PlaneGeometry(0.94, 0.45),
    new T.MeshBasicMaterial({ map }),
  );
  screen.position.set(0, 1.34, 4.287);
  let previous = "";
  function set(amount: number, litres: number) {
    const key = amount + ":" + litres.toFixed(2);
    if (key === previous) return;
    previous = key;
    ctx.fillStyle = "#182732";
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = "#c1ffda";
    ctx.fillRect(8, 8, 240, 54);
    ctx.fillRect(8, 66, 240, 54);
    ctx.fillStyle = "#162521";
    ctx.textAlign = "left";
    ctx.font = "bold 29px Arial";
    ctx.fillText("₹", 20, 46);
    ctx.fillText("L", 20, 104);
    ctx.textAlign = "right";
    ctx.font = "bold 48px monospace";
    ctx.fillText(String(amount).padStart(3, "0"), 230, 51);
    ctx.fillText(litres.toFixed(2), 230, 109);
    map.needsUpdate = true;
  }
  return { screen, set };
}

// One reusable set for the nearest service site. Use local coordinates (+Z
// faces the street) so the hose and lift can follow the precise stopping pose.
export function serviceCrew() {
  const root = new T.Group();
  const meter = dispenserDisplay();
  const pieces = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.78 }),
    128,
  );
  pieces.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pieces.frustumCulled = false;
  pieces.castShadow = true;
  root.add(meter.screen, pieces);
  const frame = new T.Object3D(),
    part = new T.Object3D(),
    color = new T.Color(),
    up = new T.Vector3(0, 1, 0),
    delta = new T.Vector3();
  let count = 0;
  function place(c: string) {
    part.updateMatrix();
    part.matrix.premultiply(frame.matrix);
    pieces.setMatrixAt(count, part.matrix);
    pieces.setColorAt(count++, color.set(c));
  }
  function box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rot = 0,
  ) {
    part.position.set(x, y, z);
    part.rotation.set(0, 0, rot);
    part.scale.set(w, h, d);
    place(c);
  }
  function rod(
    c: string,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    r: number,
  ) {
    part.position.set((x + a) / 2, (y + b) / 2, (z + d) / 2);
    delta.set(a - x, b - y, d - z);
    part.scale.set(r, delta.length() + 0.002, r);
    part.quaternion.setFromUnitVectors(up, delta.normalize());
    place(c);
  }
  const dark = "#162433",
    rubber = "#171c25",
    metal = "#ccd3d7",
    skin = "#a65c32",
    amber = "#ffc137",
    red = "#cf3528";
  function platform(x: number, z: number, yaw: number, height: number) {
    frame.position.set(x, 0, z);
    frame.rotation.set(0, yaw, 0);
    frame.updateMatrix();
    box(dark, 0, 0.023, 0, 1.34, 0.026, 0.8);
    if (height > 0.08) {
      const spread = Math.sqrt(0.58 ** 2 - (height - 0.08) ** 2) * 0.5;
      for (const side of [-1, 1]) {
        rod(
          red,
          -spread,
          0.044,
          side * 0.27,
          spread,
          height - 0.04,
          side * 0.27,
          0.05,
        );
        rod(
          red,
          spread,
          0.044,
          side * 0.32,
          -spread,
          height - 0.04,
          side * 0.32,
          0.05,
        );
        box(metal, 0, height * 0.5, side * 0.35, 0.045, 0.045, 0.04);
      }
    }
    const top = Math.max(0.05, height);
    box(red, 0, top - 0.02, 0, 1.37, 0.04, 0.83);
    box(rubber, 0, top, 0, 1.35, 0.006, 0.77);
    for (const side of [-1, 1])
      for (let i = -4; i <= 4; i++)
        box(
          amber,
          i * 0.145,
          top - 0.019,
          side * 0.416,
          0.073,
          0.036,
          0.004,
          0.35,
        );
  }
  function update(
    garage: boolean,
    time: number,
    x: number,
    z: number,
    yaw: number,
    progress: number | null,
    cost: number,
    litres = cost / price,
  ) {
    count = 0;
    const p = progress ?? 0,
      active = progress !== null,
      edge = Math.min(p, 1 - p),
      reach = smoothstep(edge, 0, 0.25),
      working = smoothstep(edge, 0.2, 0.27),
      lift = garage ? serviceLift(progress) : 0;
    meter.screen.visible = !garage;
    if (!garage) {
      const flow = T.MathUtils.clamp((p - 0.25) * 2, 0, 1);
      meter.set(Math.round(flow * cost), flow * litres);
    } else if (active) platform(x, z, yaw, lift);
    const uniform = garage ? "#2365a1" : "#d33726";
    // Aim at the side facing the pump. For nose-in parking, step around
    // the nose first and approach the same side port along the vehicle.
    const cos = Math.cos(yaw),
      sin = Math.sin(yaw),
      side = cos < 0 ? -1 : 1;
    const facing = Math.atan2(side * sin, side * cos);
    const back = 0.7 * AUTO_SCALE;
    const clearance = 0.67 * AUTO_SCALE + 0.39;
    const targetX =
      x - back * cos - clearance * side * sin - 0.145 * side * cos;
    const targetZ =
      z + back * sin - clearance * side * cos + 0.145 * side * sin;
    const startX = garage ? 0.26 : 0.74,
      startZ = 4.43;
    const dx = targetX - startX,
      dz = targetZ - startZ;
    const travel = Math.hypot(dx, dz);
    const walk = Math.sin(Math.PI * reach);
    const stride = Math.sin(reach * travel * 9) * walk;
    const workerX = startX + dx * smoothstep(reach, 0, 0.74);
    const workerZ = startZ + dz * smoothstep(reach, 0.32, 1);
    const face = active
      ? lerp(Math.atan2(dx, dz) * walk, facing, smoothstep(reach, 0.52, 1))
      : 0.32 * Math.sin(time * 1.3);
    frame.position.set(workerX, 0.016 + Math.abs(stride) * 0.026, workerZ);
    frame.rotation.set(0, face, 0);
    frame.updateMatrix();

    // Walking legs, boots, reflective shirt, utility belt and peaked cap.
    const hip = 0.42 - working * (garage ? 0.045 : 0.11);
    for (const s of [-1, 1]) {
      const step = stride * s,
        foot = Math.max(step, 0) * 0.075,
        kneeZ = 0.055 + step * 0.09 + (0.42 - hip);
      rod(dark, s * 0.077, hip, 0, s * 0.089, 0.23, kneeZ, 0.116);
      rod(
        dark,
        s * 0.089,
        0.23,
        kneeZ,
        s * 0.089,
        0.064 + foot,
        step * 0.205,
        0.104,
      );
      box(
        rubber,
        s * 0.089,
        0.046 + foot,
        0.029 + step * 0.205,
        0.122,
        0.092,
        0.187,
      );
      box(
        "#3c4858",
        s * 0.089,
        0.016 + foot,
        0.029 + step * 0.205,
        0.126,
        0.029,
        0.193,
      );
    }
    box(uniform, 0, hip + 0.159, 0, 0.293, 0.337, 0.19);
    box(dark, 0, hip, 0.002, 0.3, 0.057, 0.207);
    box(metal, 0, hip, 0.109, 0.057, 0.041, 0.014);
    box(amber, 0, hip + 0.16, 0, 0.298, 0.035, 0.195);
    box("#fff2cd", -0.075, hip + 0.225, 0.099, 0.081, 0.04, 0.011);
    box(skin, 0, hip + 0.421, 0.014, 0.196, 0.207, 0.19);
    box(rubber, 0, hip + 0.458, -0.051, 0.204, 0.154, 0.084);
    for (const s of [-1, 1]) {
      box(rubber, s * 0.048, hip + 0.433, 0.111, 0.02, 0.021, 0.01);
      box(skin, s * 0.105, hip + 0.409, 0, 0.028, 0.049, 0.035);
    }
    box(skin, 0, hip + 0.404, 0.121, 0.038, 0.034, 0.038);
    box(rubber, 0, hip + 0.376, 0.114, 0.095, 0.021, 0.016);
    box(uniform, 0, hip + 0.544, 0.012, 0.222, 0.082, 0.22);
    box(uniform, 0, hip + 0.513, 0.125, 0.216, 0.024, 0.106);
    box(amber, 0, hip + 0.55, 0.125, 0.052, 0.034, 0.012);
    // A beckoning gesture while waiting; carry the nozzle or spanner in the
    // other hand, then extend it to the auto while the job is in progress.
    const wave = active ? 0 : smoothstep(Math.sin(time * 2.4), -0.45, 0.25);
    const handX = -0.19 - wave * (0.19 + 0.07 * Math.sin(time * 9)),
      handY = hip - 0.064 + 0.493 * wave;
    rod(
      uniform,
      -0.16,
      hip + 0.27,
      0,
      -0.21 - 0.11 * wave,
      hip + 0.1 + 0.11 * wave,
      0.05,
      0.103,
    );
    rod(
      skin,
      -0.21 - 0.11 * wave,
      hip + 0.1 + 0.11 * wave,
      0.05,
      handX,
      handY,
      0.09 + 0.14 * stride,
      0.072,
    );
    box(skin, handX, handY, 0.09 + 0.14 * stride, 0.076, 0.1, 0.071);
    const turn = garage ? 0.065 * working * Math.sin(36 * p) : 0;
    const handZ = active ? 0.125 + working * 0.135 : 0.064;
    const toolY = garage ? 0.17 + lift : 0.29;
    const handle = active
      ? lerp(hip + 0.04, toolY, working) + turn
      : hip - 0.084;
    rod(uniform, 0.155, hip + 0.264, 0, 0.192, hip + 0.086, 0.071, 0.105);
    rod(skin, 0.192, hip + 0.086, 0.071, 0.145, handle, handZ, 0.078);
    box(skin, 0.145, handle, handZ, 0.089, 0.09, 0.087);
    if (garage) {
      rod(metal, 0.145, handle - 0.074, handZ, 0.145, toolY, 0.395, 0.026);
      box(metal, 0.145, toolY, 0.395, 0.036, 0.074, 0.063);
    } else if (active) {
      box("#068453", 0.145, handle, handZ + 0.052, 0.063, 0.126, 0.094);
      rod(
        metal,
        0.145,
        handle + 0.034,
        handZ + 0.066,
        0.145,
        handle + 0.034,
        handZ + 0.17,
        0.025,
      );
      const tipX =
          workerX + 0.145 * Math.cos(face) + (handZ + 0.052) * Math.sin(face),
        tipZ =
          workerZ - 0.145 * Math.sin(face) + (handZ + 0.052) * Math.cos(face);
      frame.matrix.identity();
      // A weighted hose sags towards the paving as the attendant walks.
      let a = 0.56,
        b = 0.85,
        c = 4.16;
      for (let i = 1; i <= 16; i++) {
        const u = i / 16,
          curve = 4 * u * (1 - u);
        const xx = lerp(0.56, tipX, u) + 0.23 * curve,
          yy = Math.max(0.049, lerp(0.85, handle - 0.047, u) - curve * 0.46),
          zz = lerp(4.16, tipZ, u) + 0.12 * curve;
        rod(rubber, a, b, c, xx, yy, zz, 0.026);
        a = xx;
        b = yy;
        c = zz;
      }
    }
    pieces.count = count;
    pieces.instanceMatrix.needsUpdate = true;
    if (pieces.instanceColor) pieces.instanceColor.needsUpdate = true;
  }
  return { root, update };
}
