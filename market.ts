import { bazaar } from "./bazaar";
import { cities, highway, links, cityId } from "./road";
import { forestRoad } from "./forest";
import { signs, skyline } from "./finish";
import { stations, garages, forecourtHalfWidth } from "./petrol";
import { serviceCrew, serviceLift } from "./serviceCrew";
import { serviceSetback, type ServiceJob } from "./petrol";
import { serviceStation } from "./pump";
import { routeArrows } from "./arrows";
import { tower, sky, civicBuilding } from "./district";
import { BUMP_DISTANCE, BUMP_HEIGHT, BUMP_RADIUS } from "./road";
import { streetLife } from "./streetLife";
import type { Walker } from "./rules";
import { stops } from "./stops";
import type { Party } from "./game";
import {
  MEDIAN_HALF,
  START_APPROACH,
  landmarks,
  dividerRuns,
  CROSSING_GAP,
  BLOCK,
  SCALE,
  LANE,
  HALF_ROAD,
  LOT,
  AUTO_SCALE,
} from "./road";
import { vehicles, damageEffect } from "./vehicles";
import type { Bot } from "./driving";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rickshaw } from "./rickshaw";
import { medianGap, X as x, Z as z } from "./driving";
export { x, z };
const yaw = 0.15,
  pitch = 0.57;
export function project(a: number, b: number): [number, number] {
  return [756 + (a / BLOCK) * 62, 486 + (b / BLOCK) * 46];
}
export function city() {
  const width = 72 * SCALE;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(49, 14 / 9, 0.045, 105);
  const map = new T.OrthographicCamera(
    -width / 2,
    width / 2,
    (width * 9) / 28,
    (-width * 9) / 28,
    0.1,
    width * 2,
  );
  map.position
    .set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    )
    .multiplyScalar(width);
  map.lookAt(0, 0, 0);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(1280, 820, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sun = new T.DirectionalLight(0xffedcf, 2.58);
  sun.position.set(22, 34, -14);
  scene.add(sun.target);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -45,
    right: 45,
    top: 45,
    bottom: -45,
    near: 0.5,
    far: 230,
  });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.014;
  sun.shadow.bias = -0.00022;
  const ambient = new T.HemisphereLight(0xe8f4ff, 0xe5ddce, 2.17);
  const headlamp = new T.SpotLight(0xfff2cd, 0, 28, 0.55, 0.6, 1.35);
  scene.add(sun, ambient, headlamp, headlamp.target);
  const nightFog = new T.Color("#283751"),
    duskFog = new T.Color("#ffb27e"),
    moonlight = new T.Color("#91baff"),
    golden = new T.Color("#ff9950");
  scene.background = new T.Color("#8cdbff");
  const dome = sky(scene);
  const fog = new T.FogExp2("#e0e6e4", 0.031);
  const ink = "#21364c",
    yellow = "#ffb210",
    coral = "#e24435",
    teal = "#00786f";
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
      arr = new Float32Array(3 * geo.attributes.position.count);
    for (let i = 0; i < arr.length; i += 3) rgb.toArray(arr, i);
    geo.setAttribute("color", new T.BufferAttribute(arr, 3));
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
    slope = 0,
  ) {
    shape(new T.BoxGeometry(w, y, d).rotateX(slope), c, a, h, b);
  }
  function ball(c: string, a: number, h: number, b: number, r: number) {
    shape(new T.DodecahedronGeometry(r), c, a, h, b);
  }
  function cyl(
    c: string,
    a: number,
    h: number,
    b: number,
    r: number,
    len: number,
  ) {
    shape(new T.CylinderGeometry(r, r, len, 12), c, a, h, b);
  }
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
  });
  function bake() {
    const m = new T.Mesh(mergeGeometries(parts.splice(0)), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  // Tile aggregate at a constant physical scale across all five cities.
  const surface = document.createElement("canvas");
  surface.width = surface.height = 512;
  const brush = surface.getContext("2d")!,
    pixels = brush.createImageData(512, 512);
  let seed = 31;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const gray = 64 + (seed % 42);
    pixels.data[i] = gray;
    pixels.data[i + 1] = gray + 1;
    pixels.data[i + 2] = gray + 4;
    pixels.data[i + 3] = 255;
  }
  brush.putImageData(pixels, 0, 0);
  // Layer larger patches to break up the uniform grain without a second map.
  brush.globalAlpha = 0.18;
  for (const tile of [32, 128]) {
    const patch = document.createElement("canvas");
    patch.width = patch.height = tile;
    patch.getContext("2d")!.putImageData(pixels, 0, 0);
    brush.drawImage(patch, 0, 0, 512, 512);
  }
  const asphalt = new T.CanvasTexture(surface);
  asphalt.wrapS = asphalt.wrapT = T.RepeatWrapping;
  asphalt.repeat.set((26 * BLOCK) / 6, (24 * BLOCK) / 6);
  asphalt.colorSpace = T.SRGBColorSpace;
  asphalt.anisotropy = 4;
  const pavement = new T.MeshStandardMaterial({
    map: asphalt,
    roughness: 0.94,
  });
  // Darken the wheel paths and curb seams in the existing ground pass.
  pavement.onBeforeCompile = (shader) => {
    shader.uniforms.blockSize = { value: BLOCK };
    shader.fragmentShader =
      "uniform float blockSize;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
      vec2 grid=abs(fract(vMapUv*6.0/blockSize+vec2(0.,.5))-.5)*blockSize;
      float offset=min(grid.x,grid.y);
      float wheel=abs(abs(mod(offset,1.6)-.8)-.29);
      float wear=(1.-smoothstep(.025,.20,wheel))*smoothstep(3.2,4.8,max(grid.x,grid.y));
      float edge=1.-smoothstep(0.,.32,abs(offset-3.2));
      diffuseColor.rgb*=1.-.105*wear-.24*edge-.18*(1.-smoothstep(.1,.37,offset));`,
      );
  };
  const ground = new T.Mesh(
    new T.PlaneGeometry(26 * BLOCK, 24 * BLOCK),
    pavement,
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.position.x = 0;
  scene.add(ground);
  const forests = links.map((link) => forestRoad(scene, link));
  const walkway = 1.25;
  const services = [...stations(), ...garages()];
  // Bake each curb layout once. Entry gaps match the driveable forecourt.
  function sidewalk(
    side: number,
    start: number,
    end: number,
    vertical: boolean,
  ) {
    if (end <= start) return;
    const curbCount = Math.ceil((end - start) / 1.1);
    const step = (end - start) / curbCount;
    box(
      "#ede5c9",
      (start + end) / 2,
      0.008,
      side * (HALF_ROAD - 0.095),
      end - start,
      0.005,
      0.045,
    );
    for (let j = 0; j < curbCount; j++)
      box(
        j % 2 ? "#38393b" : "#e4ae39",
        start + step * (j + 0.5),
        0.05,
        side * HALF_ROAD,
        step,
        0.1,
        0.06,
      );
    // Horizontal paving includes the corners shared with the cross streets.
    const left = start + (vertical ? walkway : 0),
      right = end - (vertical ? walkway : 0);
    const center = side * (HALF_ROAD + walkway / 2);
    box(
      "#938774",
      (left + right) / 2,
      0.046,
      center,
      right - left,
      0.092,
      walkway,
    );
    const tiles = Math.ceil((right - left) / 0.85),
      width = (right - left) / tiles;
    for (let i = 0; i < tiles; i++) {
      const slab = new T.PlaneGeometry(width - 0.012, walkway - 0.035).rotateX(
        -Math.PI / 2,
      );
      shape(
        slab,
        ["#d9c4a8", "#cfbca5", "#dbc9b0", "#d5c1aa"][i % 4],
        left + (i + 0.5) * width,
        0.1,
        center,
      );
    }
    box(
      "#e5b958",
      (left + right) / 2,
      0.104,
      side * (HALF_ROAD + 0.24),
      right - left,
      0.005,
      0.115,
    );
  }
  function streetSegment(gap: number, vertical = false, entry?: number) {
    for (const side of [-1, 1]) {
      if (side === -1 && entry !== undefined) {
        sidewalk(side, -LOT / 2, entry - forecourtHalfWidth(), false);
        sidewalk(side, entry + forecourtHalfWidth(), LOT / 2, false);
      } else sidewalk(side, -LOT / 2, LOT / 2, vertical);
      for (const edge of [-1, 1]) {
        const x = edge * (BLOCK / 2 - BUMP_DISTANCE);
        for (let i = -6; i <= 6; i++) {
          const y = BUMP_HEIGHT * (1 + Math.cos((i * Math.PI) / 7)) * 0.5;
          box(
            "#222731",
            x + (i * BUMP_RADIUS) / 7,
            y / 2,
            side * LANE,
            BUMP_RADIUS / 7,
            y,
            HALF_ROAD - 0.25,
          );
          if (Math.abs(i) <= 3)
            for (let stripe = 0; stripe < 4; stripe++)
              box(
                "#e7ac32",
                x + (i * BUMP_RADIUS) / 7,
                y + 0.002,
                side * (0.45 + stripe * 0.75),
                BUMP_RADIUS / 7,
                0.006,
                0.29,
              );
        }
        box(
          "#ede8d5",
          x + edge * 1.15,
          0.007,
          side * LANE,
          0.062,
          0.006,
          HALF_ROAD - 0.25,
        );
      }
      const n = Math.floor(LOT / 1.1);
      for (let j = 0; j < n; j++) {
        const u = ((j + 0.5) / n - 0.5) * LOT;
        box("#fffdf2", u, 0.008, side * LANE, 0.53, 0.005, 0.052);
      }
      for (const [start, end] of dividerRuns(gap)) {
        const count = Math.ceil((end - start) / 1.15);
        const length = (end - start) / count;
        box(
          "#fff5cb",
          (side * (start + end)) / 2,
          0.008,
          side * 0.16,
          end - start,
          0.005,
          0.032,
        );
        box(
          "#fff5cb",
          (side * (start + end)) / 2,
          0.008,
          -side * 0.16,
          end - start,
          0.005,
          0.032,
        );
        for (let j = 0; j < count; j++) {
          const u = side * (start + (j + 0.5) * length);
          box(
            j % 2 ? "#33383c" : "#efb528",
            u,
            0.093,
            0,
            length,
            0.186,
            2 * MEDIAN_HALF,
          );
          box("#d9ccb1", u, 0.201, 0, length, 0.032, 0.176);
          if (j % 5 === 0 || j === count - 1) {
            box("#282f39", u, 0.29, 0, 0.052, 0.18, 0.085);
            box("#ff6c18", u, 0.365, 0, 0.067, 0.077, 0.107);
          }
        }
      }
    }
    return bake();
  }
  signs()(scene);
  const segments = new Map<string, ReturnType<typeof streetSegment>>();
  function segment(gap: number, vertical: boolean, entry?: number) {
    const key = [gap, vertical, entry?.toFixed(3)].join("/");
    let m = segments.get(key);
    if (!m) {
      m = streetSegment(gap, vertical, entry);
      segments.set(key, m);
    }
    return m;
  }
  // End the two approach meshes at the forest guardrails.
  const approach = segment(0, false).clone();
  approach.geometry = approach.geometry.clone();
  const positions = approach.geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++)
    positions.setX(i, Math.min(0, positions.getX(i)));
  for (const { center, row } of cities)
    for (const horizontal of [true, false]) {
      for (let i = horizontal ? -3 : -2.5; i <= (horizontal ? 3 : 2.5); i++)
        for (let j = horizontal ? -2 : -2.5; j <= (horizontal ? 2 : 2.5); j++) {
          const a = (center + i) * BLOCK,
            b = (row + j) * BLOCK;
          const link = highway(a, b);
          const service = horizontal
            ? services.find((s) => s.z === b && Math.abs(s.x - a) < BLOCK / 2)
            : undefined;
          const m = (
            link
              ? approach
              : segment(
                  medianGap(a, b, horizontal),
                  !horizontal,
                  service ? service.x - a : undefined,
                )
          ).clone();
          m.rotation.y = horizontal ? 0 : -Math.PI / 2;
          if (link && (horizontal ? a : b) > link.center * BLOCK)
            m.rotation.y += Math.PI;
          m.position.set(a, 0, b);
          scene.add(m);
        }
    }
  // Batch each festive street decoration once, then reuse along the bazaars.
  for (const { center, row } of [cities[2], cities[3]]) {
    for (let j = -8; j <= 8; j++) {
      const z = j * 0.4,
        y = 3.64 + 0.011 * j * j;
      box("#654735", 0, y, z, 0.021, 0.021, 0.42, -0.055 * j);
      if (j % 2) continue;
      if (center === -8) {
        const color = ["#ee4436", "#19aeaf", "#ffc32e", "#d53878"][
          ((j + 8) / 2) % 4
        ];
        box(color, 0, y - 0.22, z, 0.024, 0.34, 0.34, Math.PI / 4);
        box("#ffdf87", 0, y - 0.56, z, 0.02, 0.21, 0.035, 0.3);
      } else {
        cyl("#ad5e22", 0, y - 0.15, z, 0.018, 0.32);
        ball(j % 4 ? "#ff8d18" : "#ffcc4c", 0, y - 0.33, z, 0.155);
        cyl("#b24919", 0, y - 0.49, z, 0.075, 0.064);
      }
    }
    const festoon = bake();
    if (row === 7)
      festoon.material = new T.MeshStandardMaterial({
        vertexColors: true,
        emissive: "#873703",
      });
    for (let i = -2; i <= 2; i++)
      for (let j = -1; j <= 1; j++)
        for (const shift of [-0.29, 0, 0.29]) {
          const copy = festoon.clone();
          copy.position.set((center + i + shift) * BLOCK, 0, (row + j) * BLOCK);
          scene.add(copy);
        }
  }
  const blocks = Array.from({ length: 24 }, (_, k) =>
    k < 12 ? tower(k) : bazaar(k - 12),
  );
  // Recycle shop fronts around the driver instead of duplicating the full city.
  const tiles = Math.round(LOT / 6),
    span = LOT / tiles;
  const school = civicBuilding(true, span),
    hospital = civicBuilding(false, span);
  const crew = serviceCrew();
  const lamp = new T.PointLight(0xffdb9d, 0, 8, 1.6);
  scene.add(crew.root, lamp);
  const forecourts = cities.map((_, i) => [
    serviceStation(span, false, i),
    serviceStation(span, true, i),
  ]);
  // Shared concrete pavers, drainage grate and worn tyre trails, in one draw per site.
  const apron = document.createElement("canvas");
  apron.width = 1024;
  apron.height = 768;
  const pen = apron.getContext("2d")!;
  pen.fillStyle = "#8a837d";
  pen.fillRect(0, 0, 1024, 768);
  for (let row = 0; row < 32; row++)
    for (let j = -1; j < 22; j++) {
      pen.fillStyle = ["#b6aea3", "#bfb8ae", "#b3ada6", "#bcb4ab"][
        (row * 7 + j * j + row * j + 100) % 4
      ];
      pen.fillRect(j * 48 + (row % 2) * 24, 24 * row, 47, 23);
    }
  for (const y of [580, 635]) {
    const trail = pen.createLinearGradient(0, y - 10, 0, y + 10);
    trail.addColorStop(0, "#322a2600");
    trail.addColorStop(0.5, "#322a2624");
    trail.addColorStop(1, "#322a2600");
    pen.fillStyle = trail;
    pen.fillRect(0, y - 10, 1024, 20);
  }
  pen.fillStyle = "#514e4b";
  pen.fillRect(0, 746, 1024, 12);
  pen.fillStyle = "#948f86";
  for (let j = 0; j < 1024; j += 6) pen.fillRect(j, 747, 3, 10);
  const paving = new T.CanvasTexture(apron);
  paving.colorSpace = T.SRGBColorSpace;
  paving.anisotropy = 4;
  const pad = new T.Mesh(
    new T.PlaneGeometry(18, 13).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({ map: paving }),
  );
  pad.position.set(0, 0.009, 3);
  pad.receiveShadow = true;
  for (const pair of forecourts)
    for (const model of pair) model.add(pad.clone());
  const campuses = [...landmarks, ...services].map((site) => {
    const service = site.name === "Repair" || site.name === "Petrol";
    const setback = HALF_ROAD + (service ? serviceSetback : span / 2 + walkway);
    const x = site.x - (site.horizontal ? 0 : setback);
    const z = site.z - (site.horizontal ? setback : 0);
    const building = (
      site.name === "Repair"
        ? forecourts[cityId(x, z)][1]
        : site.name === "Petrol"
          ? forecourts[cityId(x, z)][0]
          : site.name === "School"
            ? school
            : hospital
    ).clone();
    building.position.set(x, 0, z);
    building.rotation.y = site.horizontal ? 0 : Math.PI / 2;
    scene.add(building);
    // Keep the original footprint when excluding shop tiles. The setback
    // moves only the visible front of the campus or service station.
    const tileX = site.x - (site.horizontal ? 0 : HALF_ROAD + span / 2);
    const tileZ = site.z - (site.horizontal ? HALF_ROAD + span / 2 : 0);
    return { x, z, tileX, tileZ, site, building };
  });
  const shops = Array.from({ length: blocks.length }, () => [] as T.Group[]);
  const overview = new T.Group();
  const lotGeo = new T.BoxGeometry(LOT, 2, LOT);
  const lotPaint = new T.MeshStandardMaterial({ color: "#cf9672" });
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j < 3; j++) {
      const m = new T.Mesh(lotGeo, lotPaint);
      m.position.set(i * BLOCK, 1, (j + 0.5) * BLOCK);
      overview.add(m);
    }
  scene.add(overview);
  // Sweep the camera arm through the actual nearby building footprints. The
  // bounds follow the recycled facades, including the gaps at service sites.
  const cameraWalls: T.Box3[] = [];
  let wallCount = 0;
  function wall(x: number, z: number, w: number, d: number) {
    const bounds = (cameraWalls[wallCount] ??= new T.Box3());
    bounds.min.set(x - w, 0, z - d);
    bounds.max.set(x + w, 6, z + d);
    wallCount++;
  }
  const arm = new T.Ray(),
    wallHit = new T.Vector3();
  function cameraReach(x: number, z: number, angle: number, d: number) {
    arm.origin.set(x, 1, z);
    arm.direction.set(Math.cos(angle), 0, Math.sin(angle));
    for (let i = 0; i < wallCount; i++) {
      const bounds = cameraWalls[i];
      if (arm.intersectBox(bounds, wallHit)) {
        const hit = arm.origin.distanceTo(wallHit);
        d = Math.min(d, Math.max(0.1, hit - 0.1));
      }
    }
    return d;
  }
  const gates = [
    [-1.5 * BLOCK - START_APPROACH + 23, BLOCK],
    [0.5 * BLOCK + 34, 0],
    [-0.5 * BLOCK - 34, -BLOCK],
  ];
  let lastA = Infinity,
    lastB = Infinity;
  function facades(a: number, b: number, street: boolean) {
    if (
      street &&
      !overview.visible &&
      Math.abs(a - lastA) < 1.7 &&
      Math.abs(b - lastB) < 1.7
    )
      return;
    lastA = a;
    lastB = b;
    overview.visible = !street;
    wallCount = 0;
    for (const c of campuses) {
      if (Math.abs(c.x - a) > 18 || Math.abs(c.z - b) > 18) continue;
      if (c.site.name === "Petrol" || c.site.name === "Repair")
        wall(c.x, c.z, forecourtHalfWidth(), 4.5);
      else if (c.site.horizontal) wall(c.x, c.z, span * 1.5, span / 2 + 0.54);
      else wall(c.x, c.z, span / 2 + 0.54, span * 1.5);
    }
    for (const [x, z] of gates)
      for (const side of [-1, 1]) wall(x, z + side * 3.39, 0.39, 0.34);
    const used = blocks.map(() => 0);
    if (street)
      for (
        let i = Math.round(a / BLOCK) - 1;
        i <= Math.round(a / BLOCK) + 1;
        i++
      )
        for (
          let j = Math.floor(b / BLOCK) - 1;
          j <= Math.floor(b / BLOCK) + 1;
          j++
        ) {
          const x0 = i * BLOCK - LOT / 2 + span / 2,
            z0 = j * BLOCK + HALF_ROAD + span / 2;
          for (let u = 0; u < tiles; u++) {
            const x = x0 + u * span;
            if (Math.abs(x - a) > 45) continue;
            for (let v = 0; v < tiles; v++) {
              if (u && v && u < tiles - 1 && v < tiles - 1) continue;
              const z = z0 + v * span;
              if (Math.hypot(x - a, z - b) > 45) continue;
              if (
                campuses.some(
                  (c) =>
                    Math.abs(c.tileX - x) <
                      span * (c.site.horizontal ? 1.45 : 0.45) &&
                    Math.abs(c.tileZ - z) <
                      span * (c.site.horizontal ? 0.45 : 1.45),
                )
              )
                continue;
              const region = cityId(x, z),
                origin = cities[region];
              if (
                Math.abs(x - origin.center * BLOCK) > 3 * BLOCK ||
                Math.abs(z - origin.row * BLOCK) > 2.5 * BLOCK
              )
                continue;
              const style =
                120 +
                5 * i +
                3 * j +
                u * 7 +
                v * 5 +
                Math.floor(u / 4) +
                Math.floor(v / 4);
              const k =
                region === 4
                  ? 20 + (style % 4)
                  : region === 2
                    ? 12 + (style % 4)
                    : region === 3
                      ? 16 + (style % 4)
                      : region === 1
                        ? [2, 5, 8, 11][style % 4]
                        : [0, 1, 3, 4, 6, 7, 9, 10][style % 8];
              const index = used[k]++;
              let m = shops[k][index];
              if (!m) {
                m = blocks[k].clone();
                m.scale.set(span / 6, 0.8, span / 6);
                m.userData.shop = true;
                scene.add(m);
                shops[k].push(m);
              }
              // Trim street-facing edges, leaving the facade grid and doorways aligned.
              const edgeX = u === 0 ? 1 : u === tiles - 1 ? -1 : 0;
              const edgeZ = v === 0 ? 1 : v === tiles - 1 ? -1 : 0;
              m.position.set(
                x + (edgeX * walkway) / 2,
                0,
                z + (edgeZ * walkway) / 2,
              );
              m.scale.z = (span - walkway) / 6;
              m.scale.x = (span - (edgeX && edgeZ ? walkway : 0)) / 6;
              m.rotation.y =
                v === 0
                  ? Math.PI
                  : v === tiles - 1
                    ? 0
                    : u === 0
                      ? -Math.PI / 2
                      : Math.PI / 2;
              if (Math.abs(x - a) < 10 && Math.abs(z - b) < 10)
                wall(
                  m.position.x,
                  m.position.z,
                  (span - (edgeX ? walkway : 0)) / 2 + 0.57,
                  (span - (edgeZ ? walkway : 0)) / 2 + 0.57,
                );
              m.visible = true;
            }
          }
        }
    shops.forEach((list, k) =>
      list.slice(used[k]).forEach((m) => (m.visible = false)),
    );
  }
  // Sandstone gateways span the carriageway, with piers beyond the kerb.
  const gateway = new T.Shape();
  gateway.moveTo(-3.6, 0);
  gateway.lineTo(-3.6, 5.78);
  gateway.lineTo(3.6, 5.78);
  gateway.lineTo(3.6, 0);
  gateway.lineTo(3.23, 0);
  gateway.lineTo(3.23, 2.44);
  gateway.bezierCurveTo(3.23, 3.82, 1.28, 4.34, 0, 5.1);
  gateway.bezierCurveTo(-1.28, 4.34, -3.23, 3.82, -3.23, 2.44);
  gateway.lineTo(-3.23, 0);
  gateway.closePath();
  for (const [x, z] of gates) {
    const rose = "#c47759",
      sand = "#ffc598",
      shade = "#a95142";
    shape(
      new T.ExtrudeGeometry(gateway, {
        depth: 0.62,
        bevelThickness: 0.04,
        bevelSize: 0.03,
        bevelSegments: 2,
      })
        .translate(0, 0, -0.31)
        .rotateY(Math.PI / 2),
      rose,
      x,
      0,
      z,
    );
    for (const y of [5.64, 5.84]) box(sand, x, y, z, 0.89, 0.091, 7.28);
    for (let i = -11; i <= 11; i++) {
      box(i % 2 ? rose : sand, x, 6, z + i * 0.29, 0.5, 0.32, 0.17);
      box(shade, x, 5.39, z + i * 0.274, 0.717, 0.23, 0.145);
    }
    for (const side of [-1, 1]) {
      for (const offset of [1.96, 3.39]) {
        const tall = offset > 3;
        const base = tall ? 6.52 : 6.12;
        const u = z + side * offset;
        if (tall) cyl(rose, x, 3.26, u, 0.31, 6.52);
        cyl(sand, x, base, u, 0.355, 0.141);
        for (const a of [-1, 1])
          for (const b of [-1, 1])
            cyl(rose, x + a * 0.161, base + 0.24, u + b * 0.161, 0.048, 0.48);
        cyl(sand, x, base + 0.48, u, 0.345, 0.095);
        shape(
          new T.SphereGeometry(0.315, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          rose,
          x,
          base + 0.519,
          u,
        );
        cyl("#edab48", x, base + 0.86, u, 0.026, 0.28);
        ball(sand, x, base + 0.98, u, 0.065);
      }
      for (let i = 0; i < 34; i++) {
        const a = i / 33,
          r = 1 - a;
        const edge =
          3.23 * r * r * r + 3 * 3.23 * a * r * r + 3 * 1.28 * a * a * r;
        const y =
          2.44 * r * r * r +
          3 * 3.82 * r * r * a +
          3 * 4.34 * r * a * a +
          5.1 * a * a * a;
        box(sand, x, y + 0.035, z + side * edge, 0.75, 0.136, 0.151);
      }
    }
    for (const dist of [-16, -6, 8]) {
      for (let i = -32; i <= 32; i++) {
        const side = i * 0.1;
        const y = 2.79 + 0.062 * side * side;
        ball(
          Math.floor((i + 32) / 4) % 2 ? "#ffac13" : "#fa5920",
          x + dist,
          y,
          z + side,
          0.079,
        );
        if (i % 8 === 0)
          for (let j = 1; j < 4; j++)
            ball(
              j === 3 ? "#fa4821" : "#ffcc22",
              x + dist,
              y - 0.09 * j,
              z + side,
              0.061,
            );
      }
    }
    // A single mesh spanning all gates defeats frustum and shadow culling.
    scene.add(bake());
  }
  // Festival bunting across the streets
  for (let i = -2; i <= 1; i++)
    for (let j = -2; j <= 1; j++) {
      const a = i * BLOCK + BLOCK / 2,
        b = j * BLOCK + BLOCK / 2;
      for (let r = 0; r < 2; r++)
        for (let n = -7; n <= 7; n++) {
          const d = n * 0.44,
            y = 2.92 + d * d * 0.045;
          const u = r ? a - BLOCK / 2 : a + d,
            v = r ? b + d : b;
          box(ink, u, y, v, r ? 0.024 : 0.46, 0.022, r ? 0.46 : 0.024);
          const flag = new T.CylinderGeometry(0.218, 0, 0.36, 3).rotateY(
            r ? 0 : Math.PI / 2,
          );
          shape(
            flag,
            [yellow, coral, teal, "#f55593"][(n + 8) % 4],
            u,
            y - 0.18,
            v,
          );
        }
      scene.add(bake());
    }
  const markRoute = routeArrows(scene);
  const animateStreet = streetLife(scene);
  const env = skyline();
  const visitors: T.Mesh[] = [];
  const updateCars = vehicles(scene, env, visitors);
  // Park visitors on the outer island only, never in the player's exit.
  let pumpIndex = 0;
  for (const campus of campuses) {
    if (campus.site.name !== "Petrol") continue;
    const guest = visitors[pumpIndex++ % visitors.length].clone();
    guest.position.set(6.38, 0.125, 2.96);
    guest.rotation.y = -1.32;
    campus.building.add(guest);
  }
  const auto = rickshaw(env, true);
  scene.add(auto.root);
  const playerDamage = damageEffect(auto.root);
  const updateStops = stops(scene, auto.root);
  const contact = document.createElement("canvas");
  contact.width = contact.height = 96;
  const ctx = contact.getContext("2d")!;
  const shade = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  shade.addColorStop(0, "#fff");
  shade.addColorStop(0.54, "#ffffffdc");
  shade.addColorStop(1, "#ffffff00");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 96, 96);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.MeshBasicMaterial({
      color: 0x101420,
      map: new T.CanvasTexture(contact),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.46, 0.82, 1);
  scene.add(shadow);
  shadow.position.y = 0.019;
  const marker = new T.Mesh(
    new T.TorusGeometry(0.45, 0.075, 8, 24),
    new T.MeshBasicMaterial({ color: 0xffcf12 }),
  );
  const arrow = new T.Mesh(new T.ConeGeometry(0.24, 0.4, 5), marker.material);
  arrow.rotation.x = Math.PI;
  arrow.position.y = -0.77;
  marker.add(arrow);
  scene.add(marker);
  const canvas = renderer.domElement;
  let lastStreet = true;
  let resolution = 1,
    frames = 0,
    previous = 0,
    avg = 16;
  function render(
    a: number,
    b: number,
    heading: number,
    color: string,
    view: string,
    t: number,
    orbit: number,
    next: number,
    ratio: number,
    bots: Bot[],
    party: Party,
    block: number,
    people: Walker[],
    damage: number,
    roll: number,
    route: number[][],
    motion: {
      dents: import("./bodywork").Bodywork;
      lift: number;
      pitch: number;
      sway: number;
      speed: number;
      braking: boolean;
      steer: number;
    },
    transfer?: import("./curb").Transfer,
    hour = 12,
    weather = "Clear",
    lightsOn = false,
    job?: ServiceJob,
  ) {
    const now = performance.now(),
      delta = now - previous;
    previous = now;
    if (delta < 120) avg += 0.07 * (delta - avg);
    if (++frames % 90 === 0)
      resolution = Math.min(
        1,
        Math.max(0.72, resolution + (avg > 26 ? -0.1 : avg < 18 ? 0.06 : 0)),
      );
    if (view !== "map" && renderer.domElement.clientWidth > 0) {
      const w = Math.round(
        Math.min(
          1700,
          Math.max(720, renderer.domElement.clientWidth * devicePixelRatio),
        ) * resolution,
      );
      const h = Math.round(w / ratio);
      if (renderer.domElement.width !== w || renderer.domElement.height !== h)
        renderer.setSize(w, h, false);
    } else if (view === "map" && renderer.domElement.width !== 1512)
      renderer.setSize(1512, 972, false);
    updateCars(bots, t, a, b, hour);
    // Preview the work as it happens. Payment and permanent health changes
    // are applied only after the mechanic has lowered the platform.
    if (job?.kind === "repair" && damage > 0) {
      const restored =
        job.amount * T.MathUtils.smoothstep(job.progress, 0.25, 0.75);
      const retained = 1 - restored / damage;
      motion = {
        ...motion,
        dents: motion.dents.map(
          (d) => d && { ...d, depth: d.depth * retained },
        ),
      };
      damage -= restored;
    }
    playerDamage(damage, t);
    auto.pose(a, b, heading, color, t, motion, lightsOn);
    const street = view != "map",
      inside = view === "cockpit";
    markRoute(a, b, heading, route, !!party.find((p) => p.state !== 2)?.state);
    auto.root.visible = !inside;
    shadow.visible = !inside;
    scene.fog = street ? fog : null;
    if (street !== lastStreet)
      for (const item of scene.children)
        if (
          item !== auto.root &&
          (item instanceof T.Group || item instanceof T.Mesh)
        )
          item.scale.y = (item.userData.shop ? 0.8 : 1) * (street ? 1 : 0.6);
    lastStreet = street;
    animateStreet(t, people, a, b, street, bots);

    marker.visible =
      (view == "follow" || inside) &&
      next >= 0 &&
      !party.some((p) => p.state < 2 && (p.state ? p.b : p.a) === next);
    if (marker.visible) {
      marker.position.set(x(next), 1.65 + Math.sin(t * 4) * 0.1, z(next));
      marker.scale.setScalar(0.67);
      marker.rotation.y = -heading + Math.PI / 2;
    }
    const size = street ? AUTO_SCALE : 0.87;
    auto.root.scale.set(size * 1.06, size, size * 0.94);
    shadow.position.set(a, 0.019, b);
    shadow.rotation.set(-Math.PI / 2, -heading, 0, "YXZ");
    shadow.scale.set(1.95 * size, 1.18 * size, 1);
    if (Math.abs(roll) > 0.001) {
      // Pivot along the front tire and outside rear tire until the body hits the road.
      const side = Math.sign(roll),
        angle = Math.abs(roll);
      const falling = T.MathUtils.smoothstep(angle, 0.55, Math.PI / 2);
      const axis = new T.Vector3(
        1.83 * 1.06,
        0,
        side * 0.65 * 0.94 * (1 - falling),
      ).normalize();
      const tilt = new T.Quaternion().setFromAxisAngle(axis, -roll);
      const front = new T.Vector3(1.13 * 1.06, 0, 0).applyQuaternion(tilt);
      auto.root.rotation.set(0, -heading, 0, "YXZ");
      auto.root.quaternion.multiply(tilt);
      auto.root.position.y = size * T.MathUtils.lerp(-front.y, 0.79, falling);
    }
    const raised = job?.kind === "repair" ? serviceLift(job.progress) : 0;
    auto.root.position.y += motion.lift + raised;
    updateStops(party, block, t, street, a, b, transfer);
    shadow.material.opacity = 0.68 / (1 + motion.lift * 5);
    facades(a, b, street);
    if (inside) {
      const eye = 0.715 + motion.lift + raised;
      camera.near = 0.035;
      camera.aspect = ratio;
      camera.fov =
        Math.max(57, Math.min(78, 85 - ratio * 14)) +
        Math.abs(motion.speed) * 0.32;
      camera.updateProjectionMatrix();
      const dx = Math.cos(heading),
        dz = Math.sin(heading);
      camera.position.set(a + 0.135 * dx, eye, b + 0.135 * dz);
      camera.lookAt(a + 4 * dx, eye - 0.18 + motion.pitch * 1.6, b + 4 * dz);
      camera.rotateZ(-roll - motion.sway * 0.52);
    } else if (street) {
      const chase = view == "follow",
        progress = transfer ? transfer.age / transfer.duration : 0,
        focus =
          transfer && chase
            ? T.MathUtils.smoothstep(Math.min(progress, 1 - progress), 0, 0.28)
            : 0,
        theta = chase
          ? heading + Math.PI - (transfer?.side ?? 0) * focus * 1.16
          : orbit;
      const d = chase ? 2.65 + Math.abs(motion.speed) * 0.026 : 2.74;
      const serviceFocus = job
        ? T.MathUtils.smoothstep(
            Math.min(job.progress, 1 - job.progress),
            0,
            0.22,
          )
        : 0;
      const bayAngle = Math.cos(heading) >= 0 ? 2.58 : 0.56;
      const angle =
        theta +
        serviceFocus *
          Math.atan2(Math.sin(bayAngle - theta), Math.cos(bayAngle - theta));
      let approach = 0;
      if (chase && Math.sin(heading) < -0.35) {
        for (const site of services) {
          const dx = Math.abs(a - site.x),
            dz = Math.abs(b - site.z);
          if (dx > 11 || dz > 8) continue;
          approach =
            (1 - serviceFocus) *
            T.MathUtils.smoothstep(-Math.sin(heading), 0.35, 1) *
            (1 - T.MathUtils.smoothstep(dx, 4, 11)) *
            (1 - T.MathUtils.smoothstep(dz, 3, 8));
        }
      }
      camera.near = chase ? 0.46 : 0.52;
      camera.aspect = ratio;
      camera.fov = chase
        ? Math.max(55, 67 - 15 * ratio) +
          approach * 13 +
          Math.abs(motion.speed) * 0.45
        : Math.max(46, (2 * Math.atan(0.48 / ratio) * 180) / Math.PI);
      camera.updateProjectionMatrix();
      const reach = cameraReach(a, b, angle, d);
      // Rise over the auto as the boom retracts. Reduce forward bias too,
      // so the roof remains in frame even when reversing against a wall.
      const compression = 1 - reach / d;
      const lookAhead = chase
        ? 1.72 * (1 - focus - serviceFocus) * (1 - compression) ** 2
        : 0;
      camera.position.set(
        a + reach * Math.cos(angle),
        (chase
          ? 1.18 + 0.32 * focus + 0.55 * serviceFocus + approach * 0.24
          : Math.max(0.93, 1.04 / ratio)) +
          1.42 * compression,
        b + reach * Math.sin(angle),
      );
      camera.lookAt(
        a + lookAhead * Math.cos(heading),
        chase
          ? 0.71 +
              0.46 * approach -
              0.28 * focus +
              raised * 0.6 +
              motion.lift * 0.26
          : 0.48,
        b + lookAhead * Math.sin(heading),
      );
    }
    dome.visible = street;
    dome.position.copy(camera.position);

    for (const forest of forests) forest(a, b, street);
    for (const c of campuses)
      c.building.visible = street && Math.hypot(a - c.x, b - c.z) < 65;
    let nearest = 20;
    crew.root.visible = false;
    for (const site of services) {
      const x = a - site.x,
        z = b - site.z + HALF_ROAD + serviceSetback;
      const dist = Math.hypot(x, z - 6.8);
      if (!street || dist >= nearest) continue;
      nearest = dist;
      crew.root.visible = true;
      crew.root.position.set(site.x, 0, site.z - HALF_ROAD - serviceSetback);
      crew.update(
        site.name === "Repair",
        t,
        x,
        z,
        -heading,
        job?.progress ?? null,
        job?.cost ?? 0,
        job?.amount ?? 0,
      );
      lamp.position.set(site.x, 2.8, crew.root.position.z + 5);
    }
    sun.target.position.set(a, 0, b);
    const phase = ((hour - 6) * Math.PI) / 12,
      height = Math.sin(phase);
    const light = T.MathUtils.smoothstep(height, -0.19, 0.32);
    lamp.intensity =
      (1 - T.MathUtils.smoothstep(nearest, 12, 20)) * (1.6 + 10 * (1 - light));
    const warmth = 1 - T.MathUtils.smoothstep(Math.abs(height), 0, 0.39);
    const uniforms = dome.material.uniforms;
    uniforms.sunDir.value.set(Math.cos(phase), height, -0.23).normalize();
    uniforms.daylight.value = light;
    uniforms.twilight.value = warmth;
    fog.density =
      weather === "Rain" ? 0.048 : weather === "Fog" ? 0.078 : 0.031;
    fog.color
      .set("#e0e6e4")
      .lerp(nightFog, 1 - light)
      .lerp(duskFog, warmth * 0.82);
    ambient.intensity = (0.94 + 1.23 * light) * (weather === "Rain" ? 0.74 : 1);
    ambient.color.set("#e8f4ff").lerp(moonlight, 1 - light);
    ambient.groundColor.set("#c7b8a7").lerp(nightFog, 1 - light);
    sun.color
      .set("#ffedcf")
      .lerp(moonlight, 1 - light)
      .lerp(golden, warmth);
    const raining = weather === "Rain";
    pavement.roughness = raining ? 0.48 : 0.94;
    pavement.color.setScalar(raining ? 0.68 : 1);
    sun.intensity =
      (0.5 + 2.08 * light) * (raining ? 0.46 : weather === "Fog" ? 0.7 : 1);
    sun.position.set(
      a + Math.cos(phase) * 32,
      12 + Math.abs(height) * 24,
      b - 12,
    );
    headlamp.intensity = lightsOn ? 55 + 25 * light : 0;
    headlamp.position.set(
      a + Math.cos(heading) * 0.9,
      0.72,
      b + Math.sin(heading) * 0.9,
    );
    headlamp.target.position.set(
      a + Math.cos(heading) * 8,
      0,
      b + Math.sin(heading) * 8,
    );
    renderer.render(scene, street ? camera : map);
  }
  function dispose() {
    scene.traverse((o) => {
      if (o instanceof T.InstancedMesh) o.dispose();
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        o.geometry.dispose();
        for (const m of [o.material].flat()) {
          m.map?.dispose();
          m.dispose();
        }
      }
    });
    env.dispose();
    sun.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { canvas, render, dispose };
}
