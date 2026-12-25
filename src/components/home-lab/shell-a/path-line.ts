import * as THREE from "three";
import { ACCENT, flatMaterial, type Route, type Studio } from "../kit/three";

/** The painted path. Its width follows the distance only, not the direction, so it stays even through the bends. */
export function pathLine(s: Studio, route: Route, width = 0.027) {
  const p = route.path, n = p.length;
  const pos = new Float32Array(n * 6), dir = new Float32Array(n * 6), at = new Float32Array(n * 4), index: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(i - 1, 0)], b = p[Math.min(i + 1, n - 1)], l = Math.hypot(b.x - a.x, b.z - a.z);
    for (const j of [0, 1]) {
      pos.set([p[i].x, 0.004, p[i].z], (i * 2 + j) * 3);
      dir.set([(b.x - a.x) / l, 0, (b.z - a.z) / l], (i * 2 + j) * 3);
      at.set([i / (n - 1), j * 2 - 1], (i * 2 + j) * 2);
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  }
  const geo = new THREE.BufferGeometry().setIndex(index);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("dir", new THREE.BufferAttribute(dir, 3));
  geo.setAttribute("at", new THREE.BufferAttribute(at, 2));
  const uniforms = { signal: { value: ACCENT }, done: { value: 0 }, opacity: { value: 1 }, screen: { value: new THREE.Vector2(1, 1) }, metre: { value: 1 }, wide: { value: width / 2 }, drawn: { value: 1 } };
  const mesh = new THREE.Mesh(geo, flatMaterial(uniforms,
    `attribute vec3 dir; attribute vec2 at; uniform vec2 screen; uniform float metre, wide; varying vec2 vAt; varying float vHalf;
     void main() {
       vec4 a = projectionMatrix * modelViewMatrix * vec4(position, 1.0), b = projectionMatrix * modelViewMatrix * vec4(position + dir * 0.02, 1.0);
       vec2 along = normalize((b.xy / b.w - a.xy / a.w) * screen);
       vHalf = max(wide * metre / a.w, 0.7);
       a.xy += vec2(-along.y, along.x) * at.y * (vHalf + 1.0) / screen * 2.0 * a.w;
       vAt = vec2(at.x, at.y * (vHalf + 1.0));
       gl_Position = a;
     }`,
    `uniform vec3 signal; uniform float done, drawn, opacity; varying vec2 vAt; varying float vHalf;
     void main() {
       float ahead = step(done, vAt.x);
       gl_FragColor = vec4(signal, (1.0 - smoothstep(vHalf - 0.5, vHalf + 0.5, abs(vAt.y))) * mix(1.0, 0.28, ahead) * step(vAt.x, drawn) * opacity);
     }`));
  mesh.frustumCulled = false;
  return {
    mesh: s.noShadow(mesh),
    /** Share of the path behind the robot: solid; the rest is pale. */
    set done(v: number) {
      uniforms.done.value = v;
    },
    /** How much of it has been drawn yet, from its start. */
    set drawn(v: number) {
      uniforms.drawn.value = v;
    },
    set opacity(v: number) {
      uniforms.opacity.value = v;
    },
    /** Every frame, after the camera. */
    update() {
      const { clientWidth: w, clientHeight: h } = s.host;
      uniforms.screen.value.set(w, h);
      uniforms.metre.value = h / Math.tan((s.camera.fov * Math.PI) / 360) / 2;
    },
    remove() {
      mesh.removeFromParent();
      geo.dispose();
      mesh.material.dispose();
    },
  };
}
