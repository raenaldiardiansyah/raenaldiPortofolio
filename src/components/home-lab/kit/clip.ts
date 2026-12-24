import * as THREE from "three";
import type { Robot } from "./robots";
import { ACCENT, flatMaterial, type PointSource, type Studio } from "./studio";

// One small shader change opens a robot: each pixel asks how far it is inside the opening, and is dropped if it is.
// The inside of a solid shows only where the solid was cut, so painting back faces flat fills the walls like a section
// drawing. Shadows are cut the same way, so light falls into the opening.
const HEAD = /* glsl */ `
  uniform int cMode; uniform vec4 cA; uniform mat4 cEye; uniform mat4 cHome; uniform float cAbove; uniform vec3 cEdge; uniform float cAspect;
  uniform vec4 cFar; uniform vec2 cWall;
  varying vec3 vCut;
  /* > 0 where the shell is taken away */
  float cutAt(vec3 w) {
    if (cMode == 0) return -1e3;
    if (cMode == 4) return dot(w, cA.xyz) - cA.w;                                 // plane in the world
    if (cMode == 3) return cA.w - distance(w, cA.xyz);                            // sphere in the world
    vec4 p = cEye * vec4(w, 1.0);
    vec2 n = p.xy / p.w;
    if (cMode == 1) return (n.x - cA.x) * cAspect;                                // right of a line on the screen
    return cA.z - length((n - cA.xy) * vec2(cAspect, 1.0));                       // circle on the screen
  }
  /* the walls on the far side stay, so the opening looks into a room and not through to the page */
  bool farWall(vec3 p) {
    vec2 q = (p.xz - cFar.xy) * cFar.zw;
    return cWall.y - length(max(cWall.y - q, 0.0)) < cWall.x;
  }`;

type Uniforms = Record<string, THREE.IUniform>;

function patch(material: THREE.Material, uniforms: Uniforms, solid: boolean) {
  material.side = THREE.DoubleSide;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("void main() {", "varying vec3 vCut;\nvoid main() {")
      .replace("#include <project_vertex>", "#include <project_vertex>\n  vCut = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", `${HEAD}\nvoid main() {
        float cutBy = cutAt(vCut);
        vec3 cutHome = (cHome * vec4(vCut, 1.0)).xyz;
        bool cutHere = cutHome.y > cAbove && (cMode == 4 || !farWall(cutHome));
        if (cutHere && cutBy > 0.0) discard;`);
    if (solid) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        `#include <dithering_fragment>
        if (cMode != 0 && cutHere) {
          if (!gl_FrontFacing) gl_FragColor.rgb = cEdge * 0.94;
          float cutPx = -cutBy / max(fwidth(cutBy), 1e-6);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, cEdge, 1.0 - smoothstep(1.0, 2.2, cutPx));
        }`,
      );
    }
  };
  material.customProgramCacheKey = () => (solid ? "kit-cut" : "kit-cut-depth");
}

/**
 * Opens a robot's shell so its inside shows. `whole: true` cuts every part, not only the shell (for growing a robot out
 * of the floor or out of points).
 */
export function cutaway(robot: Robot, s: Studio, { whole = false, color = ACCENT }: { whole?: boolean; color?: THREE.Color } = {}) {
  // Written straight to the screen after tone mapping, so in display colours.
  const edge = color.clone().convertLinearToSRGB();
  const shared: Uniforms = {
    cMode: { value: 0 },
    cA: { value: new THREE.Vector4() },
    cEye: { value: new THREE.Matrix4() },
    cHome: { value: new THREE.Matrix4() },
    cAspect: { value: 1 },
    cFar: { value: new THREE.Vector4() },
    cWall: { value: robot.kind === "amr" ? new THREE.Vector2(0.0115, 0.05) : new THREE.Vector2(0.013, 0.016) }, // thickness, corner radius
    cEdge: { value: new THREE.Vector3(edge.r, edge.g, edge.b) },
  };
  for (const part of robot.parts) {
    if (!whole && !part.shell) continue;
    const uniforms = { ...shared, cAbove: { value: whole ? -1e3 : (part.shell!.above ?? 0) } };
    const depth = new THREE.MeshDepthMaterial();
    patch(depth, uniforms, false);
    s.onDispose(() => depth.dispose());
    const copies = new Map<THREE.Material, THREE.Material>();
    part.object.traverse((o) => {
      const mesh = o as THREE.Mesh;
      const original = mesh.material as THREE.Material;
      if (!mesh.isMesh || (!whole && part.shell!.keep?.includes(original))) return;
      let copy = copies.get(original);
      if (!copy) {
        copies.set(original, (copy = original.clone()));
        patch(copy, uniforms, true);
      }
      mesh.material = copy;
      mesh.customDepthMaterial = depth;
    });
  }
  const eye = shared.cEye.value as THREE.Matrix4;
  const a = shared.cA.value as THREE.Vector4;
  const here = new THREE.Vector3();
  // The hulls, as drawn in amr-model.ts and mini-agv-model.ts.
  const shell = robot.kind === "amr" ? new THREE.Box3(new THREE.Vector3(-0.2, 0, -0.228), new THREE.Vector3(0.59, 0.25, 0.228)) : new THREE.Box3(new THREE.Vector3(-0.12, 0, -0.0725), new THREE.Vector3(0.12, 0.1, 0.0725));
  const refresh = () => {
    // The model files measure `above` from their own floor.
    const body = robot.root.children[0];
    body.updateWorldMatrix(true, false);
    const home = (shared.cHome.value as THREE.Matrix4).copy(body.matrixWorld).invert();
    const from = here.setFromMatrixPosition(s.camera.matrixWorld).applyMatrix4(home);
    (shared.cFar.value as THREE.Vector4).set(from.x > shell.max.x ? shell.min.x : shell.max.x, from.z > 0 ? shell.min.z : shell.max.z, from.x > shell.max.x ? 1 : -1, from.z > 0 ? 1 : -1);
    eye.multiplyMatrices(s.camera.projectionMatrix, s.camera.matrixWorldInverse);
    shared.cAspect.value = s.host.clientWidth / Math.max(s.host.clientHeight, 1);
  };
  refresh();
  const mode = (m: number, x = 0, y = 0, z = 0, w = 0) => {
    shared.cMode.value = m;
    a.set(x, y, z, w);
    refresh();
  };
  return {
    /** Shell closed. */
    off: () => mode(0),
    /** Open to the right of a vertical line on the screen, x from -1 (left edge) to 1 (right edge). */
    line: (x: number) => mode(1, x),
    /** A round opening on the screen: centre in -1..1 both ways (like `s.pointer`), radius in half stage heights. */
    circle: (x: number, y: number, radius: number) => mode(radius > 0 ? 2 : 0, x, y, radius),
    /** Open inside a ball in the world. */
    sphere: (centre: THREE.Vector3, radius: number) => mode(radius > 0 ? 3 : 0, centre.x, centre.y, centre.z, radius),
    /** Open on the side of a plane in the world that `normal` points to; `at` is a point on it. */
    plane: (normal: THREE.Vector3, at: THREE.Vector3) => mode(4, normal.x, normal.y, normal.z, normal.dot(at)),
  };
}

/** One pool of light with a soft edge and its own shadow; `pool` (0..1) also draws it on the floor, for a dark page. Turn the studio down first: `s.light({ key: .12, env: .3 })`. */
export function spotlight(s: Studio, { from = new THREE.Vector3(1.2, 2.6, 1.6), color = 0xfff8ee, pool = 0 }: { from?: THREE.Vector3; color?: THREE.ColorRepresentation; pool?: number } = {}) {
  const light = new THREE.SpotLight(color, 0, 0, 0.2, 0.65, 0);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(1024);
  light.shadow.radius = 5;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.004;
  s.scene.add(light, light.target);
  s.onDispose(() => light.shadow.map?.dispose());
  const goal = new THREE.Vector3();
  // The floor itself is see-through, so on a dark page the pool of light must be drawn.
  const lit = { value: 0 };
  const floor = s.noShadow(
    new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      flatMaterial(
        { opacity: lit },
        "varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        "uniform float opacity; varying vec2 vUv; void main() { float r = length(vUv); gl_FragColor = vec4(vec3(0.93, 0.95, 0.98), opacity * (1.0 - smoothstep(0.45, 1.0, r)) * (1.0 - 0.25 * r)); }",
      ),
    ),
  );
  floor.renderOrder = -5;
  floor.visible = pool > 0;
  s.scene.add(floor);
  return {
    light,
    /** Points at a place in the world, lighting a circle of `radius` metres there. `strength` 1 is about the studio's key light. */
    aim(point: PointSource, radius = 0.3, strength = 1.6) {
      goal.copy(typeof point === "function" ? point() : point);
      light.target.position.copy(goal);
      light.position.copy(goal).add(from);
      light.angle = Math.atan2(radius * 1.35, from.length());
      light.intensity = strength * 2.4;
      floor.position.set(goal.x, 0.0004, goal.z);
      floor.scale.setScalar(radius * 1.45);
      lit.value = pool * Math.min(1, strength);
      light.shadow.camera.near = from.length() * 0.3;
      light.shadow.camera.far = from.length() * 1.6;
    },
  };
}
