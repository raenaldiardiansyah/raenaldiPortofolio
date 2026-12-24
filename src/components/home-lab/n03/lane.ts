import * as THREE from "three";
import { cameraRig, carton, castShapes, driveTo, lidarFan, loadRobot, planRoute, type Studio } from "../kit/three";
import { passing } from "../shell-a/passing";
import { pathLine } from "../shell-a/path-line";

/** Beside Skills the AMR drives along its line, as far as the page has been scrolled, and its LiDAR goes round. */
export default async function lane(s: Studio) {
  const amr = await loadRobot("amr", s, { origin: "axle" });
  s.scene.add(amr.root);
  const boxes = [[-1.95, 0.55, 0.36, 0.5], [-1.1, 0.4, 0.26, 0.4], [0.75, 0.6, 0.42, 0.5], [2.35, 0.5, 0.3, 0.45]] as const;
  for (const [x, w, h, d] of boxes) {
    const c = carton(s, d, h, w);
    c.position.set(x, 0, -0.85);
    c.rotation.y = -Math.PI / 2 + x * 0.05;
    s.scene.add(s.shadows(c, 0.05) ?? c);
  }
  const wide = s.host.clientWidth > 700, end = wide ? 2.3 : 0.75;
  const route = planRoute([[-end - 4, 0], [0, 0], [end + 2, 0]], { lookahead: 0.5 });
  const line = pathLine(s, route, 0.03);
  const fan = lidarFan(s, { cast: castShapes(boxes.map(([x, w, , d]) => ({ x, z: -0.85, w, d }))), range: 1.5, rays: 240 });
  s.scene.add(line.mesh, fan.root);
  s.extent(wide ? 2.6 : 1.4);
  const cam = cameraRig(s, {
    fit: new THREE.Box3(new THREE.Vector3(-end - 0.65, 0, -0.5), new THREE.Vector3(end + 0.65, 1.32, 0.45)),
    azimuth: 82, elevation: 15, fov: 14, pad: 0.02,
  });
  let x = -end, spin = 0;
  return {
    update(t: number, dt: number) {
      // The scroll says how far; the robot gets there at its own speed.
      const gap = -end + 2 * end * Math.min(1, Math.max(0, (passing(s.host) - 0.12) / 0.62)) - x;
      x += Math.sign(gap) * Math.min(Math.abs(gap) * Math.min(1, dt * 4), dt * 1.6);
      const metres = x + end;
      const pose = { x, z: 0, heading: 0, left: metres, right: metres, goal: { x, z: 0 }, curvature: 0, done: 0, cart: 0 };
      driveTo(amr, pose);
      amr.update(t, dt);
      spin += dt * 2.6;
      fan.update(pose, spin);
      line.done = (x + end + 4) / (2 * end + 6);
      cam.update(dt);
      line.update();
    },
  };
}
