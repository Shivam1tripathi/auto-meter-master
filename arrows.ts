import * as T from "three";
import { LANE, roadHeight, junctionX, junctionZ } from "./road";

// Lay a short trail of road markings on the assigned carriageway.
export function routeArrows(scene: T.Scene) {
  const chevron = new T.Shape();
  chevron.moveTo(0.23, 0);
  chevron.lineTo(-0.08, 0.34);
  chevron.lineTo(-0.24, 0.34);
  chevron.lineTo(0.045, 0);
  chevron.lineTo(-0.24, -0.34);
  chevron.lineTo(-0.08, -0.34);
  chevron.closePath();
  const arrows = new T.InstancedMesh(
    new T.ShapeGeometry(chevron).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x22fafa,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
    16,
  );
  arrows.frustumCulled = false;
  scene.add(arrows);
  const obj = new T.Object3D();
  return (
    x: number,
    z: number,
    yaw: number,
    route: number[][],
    onboard: boolean,
  ) => {
    arrows.count = 0;
    arrows.material.color.set(onboard ? 0x55ffac : 0x22fafa);
    let distance = 0;
    for (
      let i = 0;
      i < route.length && distance < 25 && arrows.count < 16;
      i++
    ) {
      const [a, b] = route[i];
      const horizontal = Math.abs(a - x) > Math.abs(b - z);
      const dx = horizontal ? Math.sign(a - x) : 0,
        dz = horizontal ? 0 : Math.sign(b - z);
      const length = Math.abs(dx * (a - x) + dz * (b - z));
      if (length < 0.01) continue;
      const road = horizontal ? junctionZ(b) : junctionX(a);
      const side = i === route.length - 1 ? 1.31 * LANE : LANE / 2;
      const start = length - Math.floor((length - 0.8) / 1.68) * 1.68;
      for (
        let d = start;
        d < length && distance + d < 25 && arrows.count < 16;
        d += 1.68
      ) {
        if (distance + d < 1.2) continue;
        const u = horizontal ? x + dx * d : road + dz * side;
        const v = horizontal ? road - dx * side : z + dz * d;
        if (i === 0 && (u - x) * Math.cos(yaw) + (v - z) * Math.sin(yaw) < 0)
          continue;
        obj.position.set(u, roadHeight(u, v) + 0.027, v);
        obj.rotation.y = -Math.atan2(dz, dx);
        obj.updateMatrix();
        arrows.setMatrixAt(arrows.count++, obj.matrix);
      }
      distance += length;
      x = a;
      z = b;
    }
    arrows.instanceMatrix.needsUpdate = true;
  };
}
