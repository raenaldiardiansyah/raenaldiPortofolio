// Further down, the robot from the first screen stands beside what is being done to it now: same pedestal, same blue ring.
import * as THREE from "three";
import { cameraRig, loadRobot, pedestal, span, type Studio } from "../kit/three";
import { shut } from "../shared-b/shut";

const RADIUS = 0.62, TOP = 0.05;

export default async function scene(s: Studio) {
  s.extent(1.2);
  const ped = pedestal(s, RADIUS, TOP, { ring: true });
  const amr = await loadRobot("amr", s);
  shut(amr, true);
  ped.turn.add(amr.root);
  s.scene.add(ped.root);
  s.contact({ y: TOP, w: RADIUS * 1.9, d: RADIUS * 1.9, reach: 0.16 });
  const cam = cameraRig(s, { fit: new THREE.Box3(new THREE.Vector3(-0.42, 0, -RADIUS), new THREE.Vector3(0.42, 1.32, RADIUS)), azimuth: 0, elevation: 9, fov: 26, pad: 0.03 });
  let seen = 0;
  return {
    update(t: number, dt: number) {
      seen = s.reduceMotion ? 1 : seen + dt;
      ped.ring.geometry.setDrawRange(0, Math.round(span(seen, 0.2, 1.4) * 160) * 6);
      ped.turn.rotation.y = -0.6 - (s.reduceMotion ? 0 : t * 0.22);
      amr.update(t, dt);
      cam.update(dt);
    },
  };
}
