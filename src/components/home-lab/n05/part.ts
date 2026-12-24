import * as THREE from "three";
import { cameraRig, cutaway, loadRobot, span, type Studio } from "../kit/three";
import { passing } from "../shell-a/passing";

/** The lens once more, beside Skills: scrolling takes it over the closed robot, from the drive wheel to the boards. */
export default async function part(s: Studio) {
  const amr = await loadRobot("amr", s);
  amr.set(0);
  s.scene.add(amr.root);
  s.extent(1);
  const cut = cutaway(amr, s, { color: new THREE.Color("#c9cfd8") });
  const cam = cameraRig(s, {
    fit: new THREE.Box3(new THREE.Vector3(-0.42, 0, -0.24), new THREE.Vector3(0.42, 0.42, 0.24)),
    azimuth: 46, elevation: 24, fov: 24, pad: 0.03,
  });
  const from = amr.part("Drive wheel").anchor().clone(), to = amr.part("Controller PCB").anchor().clone(), at = from.clone();
  let k = 0;
  return {
    update(t: number, dt: number) {
      k += (span(passing(s.host), 0.32, 0.62) - k) * (1 - Math.exp(-dt * 5));
      cam.offset.azimuth = -8 + 16 * passing(s.host);
      amr.update(t, dt);
      cam.update(dt);
      const { clientWidth: w, clientHeight: h } = s.host;
      const p = s.project(at.lerpVectors(from, to, k)), r = Math.min(w * 0.24, 120) * span(t, 0.2, 0.9);
      if (r > 1) cut.circle((p.x / w) * 2 - 1, 1 - (p.y / h) * 2, r / (h / 2));
      s.host.style.setProperty("--lx", `${p.x.toFixed(1)}px`);
      s.host.style.setProperty("--ly", `${p.y.toFixed(1)}px`);
      s.host.style.setProperty("--lr", `${r.toFixed(1)}px`);
    },
  };
}
