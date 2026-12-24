import { cameraRig, loadRobot, pointCloud, span, type Studio } from "../kit/three";
import { passing } from "../shell-a/passing";

/** The points once more, beside Contact: the scroll gathers them into the robot, then the line leaves the real one. */
export default async function again(s: Studio) {
  const amr = await loadRobot("amr", s);
  s.scene.add(amr.root);
  const cloud = pointCloud(amr, s, { count: 40_000, reach: 0.8 });
  const cam = cameraRig(s, { fit: amr.box, azimuth: 38, elevation: 12, fov: 22, pad: 0.05 });
  s.extent(1.2);
  let k = 0, was = -1;
  return {
    update(t: number, dt: number) {
      const p = passing(s.host);
      k += (p - k) * (1 - Math.exp(-dt * 5));
      const line = span(k, 0.42, 0.56);
      cloud.form(span(k, 0.08, 0.42));
      if (line !== was) {
        cloud.solid((was = line));
        s.light({ shadow: line }, 0);
      }
      cam.offset.azimuth = 30 * (0.5 - k);
      cloud.update(t);
      amr.update(t, dt);
      cam.update(dt);
    },
  };
}
