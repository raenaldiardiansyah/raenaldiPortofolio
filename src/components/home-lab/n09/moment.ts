// After the film, one more shot of it: the robot's controller board by itself, and the camera gliding along it.
import * as THREE from "three";
import { cameraRig, loadRobot, span, type Studio, type View } from "../kit/three";

export default async function scene(s: Studio) {
  const amr = await loadRobot("amr", s);
  const pcb = amr.part("Controller PCB");
  amr.parts.forEach((p) => (p.object.visible = p === pcb));
  s.scene.add(amr.root);
  amr.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pcb.object), size = box.getSize(new THREE.Vector3());
  amr.root.position.sub(new THREE.Vector3((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2));
  s.extent(Math.max(size.x, size.z) * 1.6);
  s.contact({ y: 0, w: size.x * 1.6, d: size.z * 1.6, reach: size.y });
  s.light({ key: 1.05, env: 1.1, rim: 1.1, shadow: 1 }, 0);
  const half = Math.min(size.x, size.z) * 0.5;
  // A strip across the board that travels from one corner to the other.
  const near = (x: number, z: number): THREE.Box3 =>
    new THREE.Box3(new THREE.Vector3(x - half * 0.5, 0, z - half * 0.62), new THREE.Vector3(x + half * 0.5, size.y * 0.7, z + half * 0.62));
  const views: View[] = [
    { fit: near(size.x * 0.12, size.z * 0.2), azimuth: 58, elevation: 24, fov: 24, pad: 0 },
    { fit: near(0, 0), azimuth: 28, elevation: 32, fov: 24, pad: 0 },
    { fit: near(-size.x * 0.06, -size.z * 0.12), azimuth: -8, elevation: 27, fov: 24, pad: 0 },
  ];
  const cam = cameraRig(s, views[1]);
  return {
    update(t: number, dt: number) {
      const r = s.host.getBoundingClientRect();
      const by = s.reduceMotion ? 0.5 : span((window.innerHeight - r.top) / (window.innerHeight + r.height), 0.1, 0.9);
      cam.path(views, by, 0.5);
      cam.offset.azimuth = s.reduceMotion ? 0 : Math.sin(t * 0.3) * 3;
      cam.update(dt);
    },
  };
}
