import * as T from "three";
import type { Vehicle } from "./driving";

// Local coordinates stay attached to the vehicle as it turns. One dent per panel.
export type Dent = { x: number; y: number; z: number; depth: number };
export type Bodywork = Array<Dent | undefined>;
export function markPanel(
  body: Bodywork,
  car: Vehicle,
  other: Vehicle,
  loss: number,
  kind = -1,
) {
  const dx = other.x - car.x,
    dz = other.z - car.z;
  const c = Math.cos(car.yaw),
    s = Math.sin(car.yaw);
  const forward = dx * c + dz * s,
    right = dz * c - dx * s;
  if (Math.abs(forward) + Math.abs(right) < 1e-6) return;
  const end = Math.abs(forward) > Math.abs(right) * 1.15;
  const panel = end ? (forward > 0 ? 0 : 1) : right > 0 ? 2 : 3;
  const bike = kind === 1,
    player = kind === -1;
  const width = bike ? 0.19 : player ? 0.68 : 0.59;
  const length = bike ? 0.61 : player ? (forward > 0 ? 1.12 : 1.19) : 1.066;
  const clamp = (n: number) => Math.max(-0.85, Math.min(0.85, n));
  const x = end
    ? Math.sign(forward) * length
    : clamp(forward / Math.abs(right)) * length;
  let y = player ? 0.64 : 0.49;
  const z = end
    ? clamp(right / Math.abs(forward)) * width
    : Math.sign(right) * width;
  // An open-sided auto has a step below the passenger doorway.
  if (!end && (player || kind === 2) && x > -0.26 && x < 0.6)
    y = player ? 0.36 : 0.31;
  const depth = Math.min(1, (body[panel]?.depth ?? 0) + 0.22 + loss * 0.025);
  body[panel] = { x, y, z, depth };
}

// Each pooled vehicle gets its own uniforms. Geometry and unmarked paint stay shared.
export function bodyFinish(
  ...meshes: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[]
) {
  const clean = meshes.map((m) => m.material);
  const impacts = Array.from({ length: 4 }, () => new T.Vector4(0, 0, 0, 0));
  let active = false;
  function scratched(material: T.MeshStandardMaterial) {
    const m = material.clone();
    m.onBeforeCompile = (shader) => {
      shader.uniforms.impacts = { value: impacts };
      const header = "uniform vec4 impacts[4]; varying vec3 panelPoint;\n";
      shader.vertexShader =
        header +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
      #include <begin_vertex>
      panelPoint=position;
      for(int i=0;i<4;i++){
        vec4 hit=impacts[i];
        float weight=1.0-smoothstep(.035,.42,distance(hit.xyz,position));
        transformed.xz-=hit.xz*weight*hit.w*.105;
      }`,
        );
      shader.fragmentShader =
        header +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      for(int i=0;i<4;i++){
        vec4 hit=impacts[i];
        if(hit.w<=0.)continue;
        vec3 delta=panelPoint-hit.xyz;
        float r=length(delta*vec3(1.,1.52,1.))/(.185+hit.w*.245);
        if(r>1.)continue;
        float u=delta.x+delta.z;
        float v=delta.y+.23*u;
        float noise=fract(sin(dot(floor(vec2(u,v)*95.),vec2(57.7,21.3)))*2301.4);
        float mask=1.-smoothstep(.4,1.,r+noise*.19);
        float line=min(abs(v+.03+.05*u),min(abs(v-.012+.09*u),abs(v-.051-.12*u)));
        float scratch=(1.-smoothstep(.001,.009,line))*step(.18,noise);
        scratch=max(scratch,step(.88,noise)*.72);
        vec3 exposed=mix(vec3(.024,.029,.037),vec3(.74,.69,.56),scratch);
        diffuseColor.rgb=mix(diffuseColor.rgb,exposed,mask*(.54+.32*hit.w+.16*scratch));
      }`,
        );
    };
    return m;
  }
  return (body: Bodywork) => {
    if (active !== !!body.length) {
      active = !!body.length;
      meshes.forEach((m, i) => {
        if (!active) m.material.dispose();
        m.material = active ? scratched(clean[i]) : clean[i];
      });
    }
    if (!active) return;
    for (let i = 0; i < 4; i++) {
      const d = body[i];
      if (d) impacts[i].set(d.x, d.y, d.z, d.depth);
      else impacts[i].set(0, 0, 0, 0);
    }
  };
}
