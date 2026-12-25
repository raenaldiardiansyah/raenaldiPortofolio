import * as THREE from "three";
import { span, studioMaterials, type Studio } from "../kit/three";

/** How far something has gone into the night: `night` 1 has the colour of the ground behind it, `gone` 1 is not there. */
export interface Veil {
  night: { value: number };
  gone: { value: number };
}
export const clear = (v = 0): Veil => ({ night: { value: v }, gone: { value: v } });
/** One number for both, 0 to 1: the colour first, then grain by grain, and all of it gone well before the end. */
export function cover(v: Veil, k: number) {
  v.night.value = span(k, 0, 1);
  v.gone.value = Math.min(1, Math.max(0, (k - 0.2) / 0.5));
}
/** The picture's height in its own pixels; one scene of this option at a time. */
export const tall = { value: 1 };
/** Paints everything under `o` towards the night's ground (the gradient of .night in style.css), pixel for pixel, so it
 *  goes without a seam. */
export function veil(s: Studio, o: THREE.Object3D, by: Veil) {
  const shared = new Set<THREE.Material>(Object.values(studioMaterials(s))), copies = new Map<THREE.Material, THREE.Material>();
  o.traverse((c) => {
    const mesh = c as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!mesh.isMesh) return;
    let m = mesh.material;
    if (shared.has(m)) {
      if (!copies.has(m)) copies.set(m, m.clone());
      m = mesh.material = copies.get(m)!;
    }
    if (m.userData.veiled) return;
    m.userData.veiled = true;
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      before.call(m, shader, renderer);
      Object.assign(shader.uniforms, { nightBy: by.night, nightGone: by.gone, nightTall: tall });
      const last = shader.fragmentShader.includes("#include <dithering_fragment>") ? "#include <dithering_fragment>" : "#include <colorspace_fragment>";
      shader.fragmentShader = shader.fragmentShader.replace("void main() {", "uniform float nightBy, nightGone, nightTall;\nvoid main() {").replace(last, `${last}
        float nightAt = 1.0 - gl_FragCoord.y / nightTall;
        vec3 nightIs = mix(mix(vec3(0.1647, 0.1843, 0.2157), vec3(0.1216, 0.1412, 0.1686), min(nightAt / 0.6, 1.0)), vec3(0.0941, 0.1098, 0.1333), max((nightAt - 0.6) / 0.4, 0.0));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, nightIs, nightBy);
        /* grain by grain, so nothing dark stands before what is in the light */
        if (fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.00584)))) < nightGone) discard;`);
    };
    m.customProgramCacheKey = () => `${key} veil`;
  });
  s.onDispose(() => copies.forEach((m) => m.dispose()));
}
