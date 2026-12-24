// Lower down the page the bench comes back, seen from just over its edge: the Mini AGV goes on driving its line there.
import * as THREE from "three";
import { cameraRig, loadRobot, planRoute, slab, type Studio } from "../kit/three";
import { shut } from "../shared-b/shut";
import { tape } from "./tape";

const T = 0.05;

export default async function scene(s: Studio) {
  s.extent(1);
  s.scene.fog = new THREE.Fog(0xffffff, 6, 12);
  const bench = slab(s, 0.9, T, 4);
  bench.position.z = 1.42; // it ends at the right and runs out of the picture at the left
  s.scene.add(bench);
  s.contact({ y: T, w: 0.88, d: 1.5, reach: 0.11, strength: 1.45 });
  s.light({ key: 1.3, env: 0.9, shadow: 1.1 }, 0);
  const agv = await loadRobot("line-follower", s, { origin: "axle" });
  shut(agv, true);
  s.scene.add(agv.root);
  const route = planRoute([[0.02, -0.4], [0.24, -0.3], [0.28, 0], [0.24, 0.32], [0.02, 0.44], [-0.22, 0.32], [-0.16, 0.02], [-0.22, -0.28]], { lookahead: 0.09, speed: 0.13, closed: true, half: 0.0895 });
  s.scene.add(tape(s, route, T + 0.001));
  const cam = cameraRig(s, { fit: new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.72), new THREE.Vector3(0.4, 0.14, 0.62)), azimuth: 20, elevation: 21, fov: 24, pad: 0.02 });
  cam.sway(0.6);
  return {
    update(t: number, dt: number) {
      const p = route.atTime(s.reduceMotion ? 5 : t + 3);
      agv.root.position.set(p.x, T, p.z);
      agv.root.rotation.y = -p.heading;
      agv.roll(p.left, p.right);
      agv.update(t, dt);
      cam.update(dt);
    },
  };
}
