import * as THREE from "three";
import { ACCENT, cameraRig, driveTo, loadRobot, planRoute, span, type Studio } from "../kit/three";
import { passing } from "../shell-a/passing";
import { pathLine } from "../shell-a/path-line";

/** The end of the road, under Contact: the line from the margin comes in at the top left, and the robot drives it to the
 *  marked bay as the page scrolls. */
export default async function home(s: Studio) {
  const amr = await loadRobot("amr", s, { origin: "axle" });
  s.scene.add(amr.root);
  s.light({ shadow: 2 }, 0);
  const cam = cameraRig(s, { position: { x: 0, y: 3.4, z: 4.7 }, target: { x: 0, y: 0.42, z: 0 }, fov: 24 });
  const bay = new THREE.Group(), paint = new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false });
  for (const [x, z, w, d] of [[0.72, 0, 0.04, 0.94], [0.05, -0.45, 1.3, 0.04], [0.05, 0.45, 1.3, 0.04]]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), paint);
    line.position.set(x, 0.003, z);
    bay.add(line);
  }
  s.scene.add(s.noShadow(bay));

  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0)), ray = new THREE.Raycaster();
  /** The floor under a point of the picture, 0 to 1 each way. */
  const under = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), s.camera);
    const p = ray.ray.intersectPlane(ground, new THREE.Vector3())!;
    return [p.x, p.z] as [number, number];
  };
  const build = () => {
    cam.update(0);
    const w = s.host.clientWidth, x = parseFloat(getComputedStyle(s.host).getPropertyValue("--road")) / w, end = under(w < 768 ? 0.5 : 0.6, 0.72);
    const [cx, cz] = under(x, 0.4);
    const route = planRoute([...[-0.1, -0.02, 0.06, 0.14, 0.22, 0.31, 0.4].map((y) => under(x, y)), under(x + 16 / w, 0.56), under(x + 64 / w, 0.685), under(x + 150 / w, 0.72), [end[0] - 0.4, end[1]], end], { lookahead: 0.3 });
    const line = pathLine(s, route, 0.032);
    s.scene.add(line.mesh);
    bay.position.set(end[0] + 0.08, 0, end[1]);
    return { route, line, size: `${w}x${s.host.clientHeight}`, from: route.progressAt({ x: cx, z: cz }) };
  };
  let now = build(), k = 0;
  return {
    update(t: number, dt: number) {
      if (now.size !== `${s.host.clientWidth}x${s.host.clientHeight}`) {
        now.line.remove();
        now = build();
      }
      k += (span(passing(s.host), 0.18, 0.44) - k) * (1 - Math.exp(-dt * 4));
      const pose = now.route.at(THREE.MathUtils.lerp(now.from, 1, k));
      driveTo(amr, pose);
      amr.update(t, dt);
      s.extent(1.4, { x: pose.x, z: pose.z });
      cam.update(dt);
      now.line.done = pose.done;
      now.line.update();
    },
  };
}
