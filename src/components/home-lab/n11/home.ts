import * as THREE from "three";
import { ACCENT, cameraRig, driveTo, loadRobot, planRoute, span, type Studio, type View } from "../kit/three";
import { pathLine } from "../shell-a/path-line";
import { spare } from "./spare";

/** The end of the road, under Contact: the line from the margin comes in at the top left, and the robot drives it to the
 *  marked bay as the page scrolls. */
export default async function home(s: Studio) {
  const amr = spare.amr ?? (await loadRobot("amr", s, { origin: "axle" }));
  s.scene.add(amr.root);
  s.light({ shadow: 2 }, 0);
  const css = getComputedStyle(s.host), size = () => `${s.host.clientWidth}x${s.host.clientHeight}x${css.getPropertyValue("--robot")}`;
  /** As far away as it takes to show the robot as large as it came down the page. */
  const view = (): View => {
    const d = s.host.clientHeight / (2 * Math.tan((6 * Math.PI) / 180) * (parseFloat(css.getPropertyValue("--robot")) || 135));
    return { position: { x: 0, y: 0.42 + d / 2, z: d * Math.cos(Math.PI / 6) }, target: { x: 0, y: 0.42, z: 0 }, fov: 12 };
  };
  const cam = cameraRig(s, view());
  const rider = document.querySelector<HTMLElement>(".n11 .rider");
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
    cam.fly(view(), 0);
    cam.update(0);
    const w = s.host.clientWidth, x = ((rider?.getBoundingClientRect().left ?? 40) - s.host.getBoundingClientRect().left) / w, end = under(w < 768 ? 0.64 : 0.6, 0.72);
    const [cx, cz] = under(x, 0.4);
    const route = planRoute([...[-0.1, -0.02, 0.06, 0.14, 0.22, 0.31, 0.4].map((y) => under(x, y)), under(x + 16 / w, 0.56), under(x + 64 / w, 0.685), under(x + 150 / w, 0.72), [end[0] - 0.4, end[1]], end], { lookahead: 0.3 });
    const line = pathLine(s, route, 0.032);
    s.scene.add(line.mesh);
    bay.position.set(end[0] + 0.08, 0, end[1]);
    return { route, line, size: size(), from: route.progressAt({ x: cx, z: cz }) };
  };
  let now = build(), k = 0;
  /** How far the page has scrolled past the end of the rider's path, in windows. The path has ended once the rider no longer
   *  keeps its height in the window. */
  const past = () => (rider ? 0.62 - rider.getBoundingClientRect().top / innerHeight : 0);
  let inWindow = false;
  // Off screen this may stop drawing at any moment, so the rider is given back at once, and on the way in the robot starts
  // from where the page already is.
  const away = new IntersectionObserver(([e]) => {
    inWindow = e.isIntersecting;
    k = span(past(), 0.01, 0.3);
    if (!inWindow) rider?.removeAttribute("data-home");
  });
  away.observe(s.host);
  s.onDispose(() => away.disconnect());
  return {
    update(t: number, dt: number) {
      if (now.size !== size()) {
        now.line.remove();
        now = build();
      }
      // From the end of the rider's path the page's scroll drives this robot in its place.
      const over = past();
      k += (span(over, 0.01, 0.3) - k) * (1 - Math.exp(-dt * 4));
      const here = !rider || over > 0.004 || k > 0.004;
      amr.root.visible = here;
      rider?.toggleAttribute("data-home", here && inWindow);
      const pose = now.route.at(THREE.MathUtils.lerp(now.from, 1, k));
      driveTo(amr, pose);
      amr.update(t, dt);
      s.extent(1.4, { x: pose.x, z: pose.z });
      cam.update(dt);
      now.line.done = here ? pose.done : 0;
      now.line.update();
    },
  };
}
