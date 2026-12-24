// The end of the page: the same box, and the way you have still to go shuts it.
import * as THREE from "three";
import { cameraRig, clipBelow, span, type Studio } from "../kit/three";
import { D, robotBox, W } from "./box";

export default async function scene(s: Studio) {
  s.extent(1.1);
  s.light({ key: 1.1, env: 1, rim: 0.9, shadow: 0.9 }, 0);
  const { box, amr, pose } = await robotBox(s);
  clipBelow(amr.root, 0.02);
  s.scene.add(amr.root);
  const cam = cameraRig(s, { fit: new THREE.Box3(new THREE.Vector3(-W / 2 - 0.1, 0, -D / 2 - 0.3), new THREE.Vector3(W / 2, 1.42, D / 2 + 0.06)), azimuth: 34, elevation: 14, fov: 24, pad: 0.02 });
  let shutBy = 0;
  return {
    update(t: number, dt: number) {
      const r = s.host.getBoundingClientRect();
      // Open while it comes up the window, shut when its foot has been on screen for a while.
      const to = s.reduceMotion ? 0 : span((window.innerHeight * 0.92 - r.bottom) / (window.innerHeight * 0.42), 0, 1);
      shutBy += (to - shutBy) * (1 - Math.exp(-dt * 6));
      const lid = 1 - span(shutBy, 0.5, 1);
      box.lid(1.12 * lid);
      box.glow(0.3 + 0.7 * lid);
      pose(amr.root, 1 - span(shutBy, 0, 0.62), 0);
      amr.root.visible = shutBy < 0.7;
      amr.update(t, dt);
      cam.update(dt);
    },
  };
}
