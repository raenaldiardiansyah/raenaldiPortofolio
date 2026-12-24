// What turns the kit's fold box into white card with light in it: a grain, and an inside that is white at the rim
// and takes on a little blue towards its floor.
import * as THREE from "three";
import type { Studio } from "../kit/three";

/** Card this white never looks grey, even where it turns from the light: a little of it is its own. */
export const CARD = "0.05";

function fibre(s: Studio) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const px = g.createImageData(512, 512);
  for (let i = 0; i < px.data.length; i += 4) {
    const v = 118 + Math.random() * 20;
    px.data.set([v, v, v, 255], i);
  }
  g.putImageData(px, 0, 0);
  for (let i = 0; i < 500; i++) {
    const [x, y, a] = [Math.random() * 512, Math.random() * 512, Math.random() * 7];
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? "90,90,90" : "170,170,170"},.16)`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.anisotropy = 8;
  s.onDispose(() => t.dispose());
  return t;
}

/** `size` is the box's own, standing at the origin; `paper` its own material. */
export function card(s: Studio, box: THREE.Object3D, paper: THREE.MeshStandardMaterial, size: { w: number; h: number; d: number }) {
  paper.color.set(0xfbfbfc);
  paper.roughness = 0.78;
  paper.bumpMap = fibre(s);
  paper.bumpScale = 0.35;
  paper.emissive.set(0xffffff);
  paper.emissiveIntensity = +CARD;
  box.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m?.isMeshStandardMaterial || m === paper || m.userData.deep) return;
    m.userData.deep = true;
    m.roughness = 0.9;
    m.onBeforeCompile = (shader) => {
      shader.uniforms.size = { value: new THREE.Vector3(size.w, size.h, size.d) };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vIn;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvIn = (modelMatrix * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vIn; uniform vec3 size;")
        .replace(
          "#include <emissivemap_fragment>",
          `float up = clamp(vIn.y / size.y, 0.0, 2.2);
           float deep = exp(-up * 1.25);
           // Corners get less of the light than the middle of a wall.
           vec2 off = vec2(size.x, size.z) * 0.5 - abs(vIn.xz);
           float corner = 1.0 - 0.6 * exp(-max(off.x, off.y) * 9.0) * step(up, 1.02);
           diffuseColor.rgb = mix(vec3(0.62, 0.74, 0.92), vec3(0.93), clamp(up, 0.0, 1.0));
           vec3 rim = vec3(0.86, 0.93, 1.0);
           totalEmissiveRadiance = length(totalEmissiveRadiance) * mix(rim, vec3(0.42, 0.66, 1.0), clamp(deep * 1.15 - 0.25, 0.0, 1.0)) * (0.35 + 0.3 * deep) * corner;`,
        );
    };
    m.needsUpdate = true;
  });
}
