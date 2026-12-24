// The big white box with the robot in it: on the first screen, and once more, small, at the end of the page.
import * as THREE from "three";
import { foldBox, loadRobot, span, studioMaterials, type Studio } from "../kit/three";
import { shut } from "../shared-b/shut";
import { card } from "./card";
import { finish } from "./shelf";

export const W = 0.62, H = 0.32, D = 1.04;
const WALL = 0.018;
/** How far the wheels stand above the table once the robot has come up: the deck is then clear of the rim. */
const LIFT = 0.17;

export async function robotBox(s: Studio) {
  // The kit's key comes from behind; the front of a white box needs a lamp of its own to read as white.
  const front = new THREE.DirectionalLight(0xffffff, 2.5);
  front.position.set(3, 0.7, 1.6);
  s.scene.add(front);
  const [box, amr] = await Promise.all([foldBox(s, { w: W, h: H, d: D, wall: WALL, lip: 0.07 }), loadRobot("amr", s)]);
  // A paper of its own, so that this box can fade while the eight small ones stay.
  const shared = studioMaterials(s).paper, paper = shared.clone();
  s.onDispose(() => paper.dispose());
  box.root.traverse((o) => void ((o as THREE.Mesh).material === shared && ((o as THREE.Mesh).material = paper)));
  card(s, box.root, paper, { w: W, h: H, d: D });
  await finish(s, box.root, { w: W, h: H, d: D, wall: WALL });
  const all = new Set<THREE.Material>();
  box.root.traverse((o) => (o as THREE.Mesh).isMesh && all.add((o as THREE.Mesh).material as THREE.Material));
  all.forEach((m) => (m.transparent = true));
  const casts: THREE.Mesh[] = [];
  box.root.traverse((o) => (o as THREE.Mesh).castShadow && casts.push(o as THREE.Mesh));
  let solid = true;
  s.scene.add(box.root);
  shut(amr, true);
  // It stands along the box and looks out of its left end; mast, camera and LiDAR come down on it last.
  const top = ["Mast", "Kinect", "2D LiDAR"].map((n) => amr.part(n));
  const at = amr.parts.indexOf(top[0]);
  const late = amr.parts.slice(at);
  late.forEach((p) => (p.end.set(0, 0.07 + 0.045 * (p.stage - 8), 0), p.via.copy(p.end).multiplyScalar(0.5)));
  return {
    box, amr, front, paper,
    /** 1 = there, 0 = gone. */
    fade(v: number) {
      box.root.visible = v > 0.01;
      all.forEach((m) => (m.opacity = v));
      if (solid === v > 0.98) return;
      solid = !solid;
      // A wall that can be seen through leaves no shadow, on the kit's layer for such things (1).
      casts.forEach((m) => (m.layers.set(solid ? 0 : 1), (m.castShadow = solid)));
    },
    /** The robot in the box: `up` 0 lies under the floor, 1 looks over the rim; `apart` 1 has its mast in the air. */
    pose(root: THREE.Object3D, up: number, apart: number) {
      root.position.set(0, LIFT - 1.35 * (1 - up), 0);
      root.rotation.y = -Math.PI / 2;
      root.scale.setScalar(1);
      if (apart >= 0) late.forEach((p) => p.set(1 - span(1 - apart, (p.stage - 8) * 0.2, 0.55 + (p.stage - 8) * 0.2)));
    },
  };
}
