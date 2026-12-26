import * as T from "three";
import { landmarks, zoneRadius, zoneLimit } from "./road";

export function signs() {
  const signs = new Map<number, T.Group>();
  function sign(limit: number) {
    const cached = signs.get(limit);
    if (cached) return cached.clone();
    const group = new T.Group();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ce1f22";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(64, 64, 53, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#171821";
    ctx.font = "900 69px Arial";
    ctx.fillText(String(limit), 64, 88);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    const face = new T.Mesh(
      new T.CircleGeometry(0.32, 32),
      new T.MeshBasicMaterial({ map }),
    );
    face.position.set(-0.026, 1.48, 0);
    face.rotation.y = -Math.PI / 2;
    const steel = new T.MeshStandardMaterial({ color: "#76838c" });
    const back = new T.Mesh(
      new T.CylinderGeometry(0.322, 0.322, 0.048, 32),
      steel,
    );
    back.rotation.z = Math.PI / 2;
    back.position.y = 1.48;
    const post = new T.Mesh(
      new T.CylinderGeometry(0.023, 0.03, 1.45, 8),
      steel,
    );
    post.position.y = 0.725;
    group.add(face, back, post);
    signs.set(limit, group);
    return group.clone();
  }
  return (scene: T.Scene) => {
    for (const site of landmarks) {
      for (const dir of [-1, 1]) {
        const board = sign(zoneLimit);
        board.position.set(
          site.x - (site.horizontal ? dir * zoneRadius : 0),
          0,
          site.z - (site.horizontal ? 0 : dir * zoneRadius),
        );
        board.rotation.y = site.horizontal
          ? dir > 0
            ? 0
            : Math.PI
          : (-dir * Math.PI) / 2;
        scene.add(board);
      }
    }
  };
}

// A shared skyline reflection for polished paint, glass and chrome.
export function skyline() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [t, color] of [
    [0, "#659ecc"],
    [0.49, "#fff7e3"],
    [0.5, "#56545a"],
    [1, "#24272d"],
  ] as const)
    g.addColorStop(t, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 32; i++) {
    if (i % 8 === 0) continue;
    const h = 12 + ((i * 23) % 49);
    ctx.fillStyle = i % 3 ? "#415365" : "#8e8781";
    ctx.fillRect(i * 16, 128 - h, 16, h);
    ctx.fillStyle = "#c2d5dc";
    for (let y = 132 - h; y < 128; y += 7) ctx.fillRect(i * 16 + 1, y, 13, 2);
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}
