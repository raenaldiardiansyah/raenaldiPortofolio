// The black tape a line follower reads, laid along a closed route.
import * as THREE from "three";
import type { Route, Studio } from "../kit/three";

export function tape(s: Studio, route: Route, y: number) {
  const n = route.path.length - 1;
  const pos = new Float32Array(n * 6), index: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = route.path[(i + n - 1) % n], b = route.path[(i + 1) % n], p = route.path[i];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    const [ox, oz] = [(-(b.z - a.z) / l) * 0.009, ((b.x - a.x) / l) * 0.009];
    pos.set([p.x + ox, 0, p.z + oz, p.x - ox, 0, p.z - oz], i * 6);
    const [q, r] = [i * 2, ((i + 1) % n) * 2];
    index.push(q, q + 1, r, r, q + 1, r + 1);
  }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const strip = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  strip.position.y = y;
  strip.receiveShadow = true;
  return s.noShadow(strip);
}
