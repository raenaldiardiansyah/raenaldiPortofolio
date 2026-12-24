// Two things n06 to n10 need from the kit's lit screens: they fade to white with the scene's fog, and they show a page at
// its full width (the kit cuts the sides of a picture wider than the display, which cuts words in half).
import * as THREE from "three";

/** Call it on a prop before the first frame. `haze(0..1)`: how much white lies over its screen. `look(zoom, x, y)`: moves
 *  into the picture, towards x, y (0..1 from its bottom left). */
export function screens(root: THREE.Object3D) {
  const amount = { value: 0 }, into = { value: new THREE.Vector3(1, 0.5, 0.5) };
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
    if (!m?.isShaderMaterial || m.fog) return;
    m.uniforms.haze = amount;
    m.uniforms.into = into;
    m.fragmentShader = m.fragmentShader
      .replace(/vec2 uv = r > shape[^;]*;/, "vec2 uv = vec2(vUv.x, 1.0 - (1.0 - vUv.y) * r / shape); uv = into.yz + (uv - into.yz) / into.x; if (uv.y < 0.0) return vec3(1.0);")
      .replace("uniform sampler2D", "uniform float haze; uniform vec3 into;\nuniform sampler2D")
      .replace(/(#include <colorspace_fragment>)/, "$1\n gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0), haze);");
  });
  return {
    haze: (v: number) => void (amount.value = v),
    look: (zoom: number, x: number, y: number) => void into.value.set(zoom, x, y),
  };
}
