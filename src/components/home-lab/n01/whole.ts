import * as THREE from "three";
import { cameraRig, loadRobot, span, type Studio } from "../kit/three";
import { passing } from "../shell-a/passing";

/** The end of the page: beside Contact the hanging parts come together again, with the scroll. */
export default async function whole(s: Studio) {
  const amr = await loadRobot("amr", s);
  s.scene.add(amr.root);
  amr.set(1, { stagger: 0.6 });
  amr.root.updateWorldMatrix(true, true);
  const wide = amr.apartBox().applyMatrix4(amr.root.matrixWorld), frame = wide.clone();
  const cam = cameraRig(s, { fit: frame, azimuth: 38, elevation: 10, fov: 24, pad: 0.02 });
  s.extent(1.4);
  let k = 0;
  return {
    update(t: number, dt: number) {
      const p = passing(s.host);
      k += (span(p, 0.16, 0.47) - k) * (1 - Math.exp(-dt * 6));
      amr.set(1 - k, { stagger: 0.6 });
      frame.min.lerpVectors(wide.min, amr.box.min, k);
      frame.max.lerpVectors(wide.max, amr.box.max, k);
      cam.offset.azimuth = 14 * (0.5 - p);
      for (const i of [19, 20]) amr.parts[i].object.visible = k > 0.85; // the screws read as dust in the air
      amr.update(t, dt);
      cam.update(dt);
    },
  };
}
