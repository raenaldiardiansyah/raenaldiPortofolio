// Where the page's trace ends: one more chip. It wakes when the line reaches it, opens, and the Mini AGV comes up.
import * as THREE from "three";
import { ACCENT, block, board, cameraRig, clipBelow, loadRobot, span, studioMaterials, type Studio } from "../kit/three";
import { shut } from "../shared-b/shut";
import { marking, paleLid } from "./scene";

const CHIP = { label: "Raenaldi A. S.", x: 0, z: 0, w: 0.4, d: 0.46, h: 0.08 };
/** The height, as a share of the picture, at which the line on the page runs into it (index.tsx draws up to there). */
const LINE = 0.74;

export default async function scene(s: Studio) {
  await document.fonts.load("500 100px 'Chivo Mono'").catch(() => {});
  const [pcb, agv] = await Promise.all([board(s, { w: 3.2, d: 5, chips: [CHIP], seed: 11 }), loadRobot("line-follower", s)]);
  s.scene.add(pcb.root);
  s.extent(0.9);
  s.contact({ y: pcb.top, w: 1.6, d: 1.6, reach: 0.1, strength: 1.2 });
  s.light({ key: 1.15, env: 1.12, rim: 1, shadow: 1 }, 0);
  const fog = (s.scene.fog = new THREE.Fog(0xffffff));
  const [chip] = pcb.chips, ink = chip.name.material as THREE.MeshStandardMaterial;
  ink.map?.dispose();
  ink.map = marking(s, CHIP, "2026");
  paleLid(s, chip.name.parent!, CHIP);

  // The trace goes on over the board, from the left edge of the picture to the chip.
  const copper = new THREE.MeshBasicMaterial({ color: 0xc6cdd8, toneMapped: false, fog: false }), signal = new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false, fog: false });
  s.onDispose(() => (copper.dispose(), signal.dispose()));
  const far = 2.2, near = CHIP.d / 2 + 0.05;
  const line = (m: THREE.Material, wide: number, y: number) => {
    const g = s.noShadow(new THREE.Mesh(new THREE.PlaneGeometry(1, wide).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 0, -0.5), m));
    g.position.set(0, pcb.top + y, far);
    g.scale.z = far - near;
    s.scene.add(g);
    return g;
  };
  line(copper, 0.006, 0.0014);
  const live = line(signal, 0.009, 0.0018);

  const gold = pcb.top + CHIP.h - 0.024;
  const plate = block(CHIP.w - 0.042, 0.006, CHIP.d - 0.042, studioMaterials(s).gold, [0, 0, 0], 0.002);
  s.scene.add(plate);
  shut(agv, true);
  agv.root.scale.setScalar(1.12);
  agv.root.rotation.y = -0.55;
  clipBelow(agv.root, gold + 0.002);
  s.scene.add(agv.root);
  const tall = agv.size.y * 1.12;

  const view = { position: { x: 1.4, y: 0.6, z: 0 }, target: { x: 0, y: 0.1, z: 0 }, fov: 26, shift: { x: 0, y: 0 } };
  const cam = cameraRig(s, view);
  const mark = new THREE.Vector3(0, pcb.top, 1);
  let seen = 0;
  return {
    update(t: number, dt: number) {
      const r = s.host.getBoundingClientRect();
      const to = s.reduceMotion || r.top < window.innerHeight * 0.6 ? 1 : 0;
      seen = s.reduceMotion ? 1 : Math.min(to ? 1 : 0.0001 + seen, seen + dt / 1.9);
      const v = seen;
      live.scale.z = Math.max(0.001, (far - near) * span(v, 0, 0.22));
      ink.color.setScalar(0.3 + 0.7 * span(v, 0.1, 0.24));
      chip.open(span(v, 0.2, 0.62));
      const up = 1 - (1 - span(v, 0.36, 1)) ** 2;
      plate.position.y = pcb.top + 0.017 + (gold - pcb.top - 0.017) * span(v, 0.28, 0.42);
      agv.root.visible = up > 0.01;
      agv.root.position.set(0, gold + 0.003 - (1 - up) * tall * 1.02, 0);
      agv.root.rotation.y = -0.55 + (s.reduceMotion ? 0 : 0.35 * Math.sin(t * 0.35) * span(v, 0.9, 1));
      agv.update(t, dt);
      // Narrow pictures stand further off; and the line on the board meets the line on the page.
      view.position.x = 1.4 * Math.max(1, 1.2 / Math.max(0.5, s.host.clientWidth / s.host.clientHeight));
      const p = s.project(mark).y / s.host.clientHeight;
      if (Math.abs(p - LINE) > 0.002) view.shift.y += LINE - p;
      cam.fly(view, 0);
      cam.update(dt);
      const d = s.camera.position.length();
      fog.near = d * 1.02;
      fog.far = d * 1.5;
    },
  };
}
