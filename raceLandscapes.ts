import type { Circuit } from "./circuit";

export type Shape = "tower" | "rock" | "block" | "dome" | "pine" | "glow";
type Piece = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  yaw?: number,
  shape?: Shape,
) => void;

// Local X follows the road. Positive Z points away from the carriageway.
export function landscape(circuit: Circuit, piece: Piece) {
  const { track, length, clearOfRoad, curve } = circuit;
  function site(
    s: number,
    offset: number,
    radius: number,
    build: (put: Piece) => void,
  ) {
    const p = track(s, offset);
    if (!clearOfRoad(p.x, p.z, radius)) return;
    const c = Math.cos(p.yaw),
      sn = Math.sin(p.yaw),
      side = Math.sign(offset);
    build((x, y, z, w, h, d, color, yaw = 0, shape = "block") => {
      piece(
        p.x + x * c - z * side * sn,
        y,
        p.z + x * sn + z * side * c,
        w,
        h,
        d,
        color,
        p.yaw + side * yaw,
        shape,
      );
    });
  }
  const ink = "#15283e",
    cream = "#ffdfa5",
    amber = "#ffb627";
  const noise = (i: number) => Math.abs(Math.sin(i * 83.81 + 3.2));
  if (circuit.id === "pink-city") {
    // Small street fronts with recessed arches, awnings and rooftop chhatris.
    const plaster = ["#e48069", "#ffa56a", "#db624f", "#f8ad88", "#39aaa8"];
    for (let i = 0; i < Math.floor(length / 13); i++) {
      const s = i * 13;
      if (Math.abs(curve(s, 12)) > 0.002) continue;
      for (const side of [-1, 1]) {
        const k = i + (side + 1) * 3;
        if (k % 12 >= 8) continue;
        site(s, side * 21, 8, (put) => {
          const h = 8 + (k % 3) * 2.2,
            color = plaster[k % 5];
          put(0, h / 2, 0, 12.5, h, 7, color);
          put(0, h, 0, 12.9, 0.48, 7.6, cream);
          put(0, 3.7, -3.66, 12.6, 0.28, 0.75, cream);
          put(0, 1.55, -3.55, 10.8, 3.1, 0.2, "#5c2d37");
          for (let j = -1; j <= 1; j++) {
            const x = j * 3.7;
            put(x, 5.45, -3.56, 1.85, 2.25, 0.2, "#513449");
            put(x, 6.55, -3.57, 1.85, 1.85, 0.24, "#513449", 0, "dome");
            put(x, 4.55, -3.94, 2.48, 0.5, 1.1, cream);
            put(x, 5.9, -3.72, 0.12, 2.45, 0.16, cream);
            put(x - 1.7, 1.68, -3.9, 0.3, 3.36, 0.6, cream);
          }
          for (let j = 0; j < 10; j++)
            put(
              j * 1.2 - 5.4,
              3.24,
              -4.54,
              1.2,
              0.42,
              2.2,
              j % 2 ? cream : k % 2 ? "#db264b" : "#008f8b",
            );
          if (k % 4 === 0) {
            put(0, h + 1.45, 0, 3.8, 2.8, 3.8, "#a7473e", 0, "tower");
            put(0, h + 2.8, 0, 5, 0.42, 5, cream, 0, "tower");
            put(0, h + 3.25, 0, 4.3, 4.2, 4.3, "#f9af54", 0, "dome");
            put(0, h + 5.6, 0, 0.21, 1.6, 0.21, amber);
          }
        });
      }
    }
    // Festive flower strings are high enough to clear both the autos and camera.
    for (let s = 26; s < length; s += 95) {
      if (circuit.deck(s) > 0 || Math.abs(curve(s, 12)) > 0.001) continue;
      for (const side of [-1, 1]) {
        const p = track(s, side * 9.65);
        piece(p.x, 4.5, p.z, 0.18, 9, 0.18, ink);
      }
      for (let j = -16; j <= 16; j++) {
        const p = track(s, j * 0.6);
        piece(
          p.x,
          7.3 + j * j * 0.006,
          p.z,
          0.58,
          0.54,
          0.75,
          j % 4 ? "#ff8215" : "#ed1264",
          p.yaw,
          "dome",
        );
        if (j % 4 === 0)
          piece(
            p.x,
            6.76 + j * j * 0.006,
            p.z,
            0.36,
            0.68,
            0.36,
            amber,
            0,
            "glow",
          );
      }
    }
  } else if (circuit.id === "ghats") {
    // Evergreen clusters, stone cuttings and high cable crossings.
    for (let i = 0; i < 2050; i++) {
      const h = 6 + noise(i) * 12;
      site(
        (i * length) / 2050,
        (i % 2 ? 1 : -1) * (17 + noise(i * 3 + 1) * 48),
        4,
        (put) => {
          put(0, h * 0.24, 0, 0.52, h * 0.48, 0.52, "#574338");
          for (let j = 0; j < 3; j++) {
            const w = h * (0.44 - j * 0.068);
            put(
              0,
              h * (0.43 + j * 0.2),
              0,
              w,
              h * 0.45,
              w,
              ["#0b403e", "#10614e", "#388456"][j],
              i,
              "pine",
            );
          }
        },
      );
    }
    for (let i = 0; i < 390; i++) {
      const side = Math.floor(i / 13) % 2 ? 1 : -1;
      site((i * length) / 390, side * 27, 12, (put) => {
        const h = 6 + noise(i) * 16;
        put(0, 0, 0, 10, h, 11, "#52645c", i, "rock");
        put(0, h * 0.69, 0, 8, h * 0.34, 8, "#628344", i, "rock");
      });
    }
    for (let s = 50; s < length; s += 216) {
      if (circuit.deck(s) > 0 || Math.abs(curve(s, 18)) > 0.001) continue;
      const p = track(s);
      for (const side of [-1, 1])
        site(s, side * 18, 3, (put) => {
          put(0, 8, 0, 0.68, 16, 0.68, "#354957");
          put(0, 15.7, 0, 5, 0.55, 0.85, "#354957");
          put(0, 16, 0, 0.6, 0.6, 0.6, amber, 0, "glow");
        });
      for (const side of [-1, 1]) {
        piece(
          p.x + side * 1.9 * Math.cos(p.yaw),
          16,
          p.z + side * 1.9 * Math.sin(p.yaw),
          0.1,
          0.1,
          60,
          ink,
          p.yaw,
        );
        const cab = track(s + side * 1.9, side * 4);
        piece(cab.x, 14.7, cab.z, 0.16, 2.6, 0.16, ink, p.yaw);
        piece(
          cab.x,
          12.4,
          cab.z,
          2.5,
          2.55,
          3.1,
          side > 0 ? "#ec391d" : amber,
          p.yaw,
        );
        piece(cab.x, 12.67, cab.z, 2.55, 1.2, 3.15, "#123247", p.yaw);
        piece(cab.x, 13.7, cab.z, 2.7, 0.2, 3.3, cream, p.yaw);
      }
    }
  } else {
    // One side is a container quay, the other is open water.
    for (let i = 0; i < 36; i++) {
      const s = (i * length) / 36 + 32;
      if (Math.abs(curve(s, 26)) > 0.001) continue;
      site(s, 47, 25, (put) => {
        put(0, -0.65, 0, 42, 3, 10, "#14253c");
        put(0, 0.95, 0, 42, 0.56, 10, "#e54734");
        put(-14, 4, 0, 8, 6, 8, "#dde2da");
        put(-14, 6, 0, 8.4, 1.2, 8.35, "#28425c");
        for (let j = -3; j <= 3; j++)
          put(-14 + j, 6, -4.2, 0.66, 0.54, 0.12, "#ffdc77", 0, "glow");
        put(-14, 10, 0, 0.22, 6, 0.22, cream);
        put(-14, 13, 0, 0.6, 0.6, 0.6, "#ff3030", 0, "glow");
        for (let j = 0; j < 5; j++)
          for (let layer = 0; layer < 1 + ((j + i) % 3); layer++) {
            put(
              -7 + j * 6,
              2.5 + layer * 2.5,
              0,
              5.85,
              2.4,
              7,
              ["#ed7040", "#3377a6", "#19acaa"][(i + j + layer) % 3],
            );
          }
      });
    }
    for (let i = 0; i < 220; i++) {
      const h = 13 + noise(i) * 58;
      site((i * length) / 220, 124 + noise(i * 2) * 37, 14, (put) => {
        put(0, h / 2, 0, 13, h, 14, "#172b4a");
        for (let j = 0; j < h / 4 - 1; j++)
          put(
            0,
            2 + 4 * j,
            -7.1,
            10,
            0.66,
            0.2,
            (i + j) % 3 ? "#66d7ff" : "#ffc760",
            0,
            "glow",
          );
      });
    }
    for (let i = 0; i < 1400; i++) {
      const p = track((i * length) / 1400, 12 + noise(i) * 80);
      piece(
        p.x,
        -1.44,
        p.z,
        1 + noise(i * 3) * 4,
        0.04,
        0.16,
        i % 6 ? "#1f7998" : "#8a9edb",
        p.yaw,
        "glow",
      );
    }
  }
}
