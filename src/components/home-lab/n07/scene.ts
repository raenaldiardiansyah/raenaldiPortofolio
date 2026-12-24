// A white bench with everything he built standing on it, at close to true size, quietly running.
import * as THREE from "three";
import { projects } from "../../../data/projects";
import { ACCENT, cameraRig, castShapes, lidarFan, loadRobot, panel, planRoute, slab, span, type Obstacle, type Studio, type View } from "../kit/three";
import { callouts, exhibit } from "../shared-b/exhibit";
import { screens } from "../shared-b/screens";
import { shut } from "../shared-b/shut";
import { tape } from "./tape";

/** Where the chosen thing is set down: on the floor, in front of the bench. */
const FRONT = new THREE.Vector3(2, 0, 0);
const T = 0.05; // thickness of the bench: things stand on this height
const settle = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

export interface BenchApi {
  /** Lifts the things of one project a little and draws its ring (project index, or null). */
  hover: (index: number | null) => void;
  at: (e: { clientX: number; clientY: number }) => number | null;
  /** Takes a project off the bench and sets it down before the reader, at one of its layers; null puts it back. */
  open: (index: number | null, layer: number) => Promise<void>;
  /** Turns the view round the open thing, in degrees. */
  turn: (by: number) => void;
}

type Spot = [x: number, z: number, turn: number];
// By project, in data order; the small board belongs to the Mini AGV.
const WIDE: Record<string, Spot> = {
  amr: [-0.4, -1.02, -0.5], kai: [-0.5, 0.26, -0.12], giz: [0.04, 1.2, -0.42], taut: [-0.46, 0.92, -0.3], rw: [-0.02, 0.3, -0.12],
  boj: [0.36, 0.12, -0.1], agv: [0.5, -0.5, 0], rc: [0.56, 0.72, 0.62], pcb: [0.68, 0.34, 0.3], pad: [0.36, 0.52, -0.2],
};
const NARROW: Record<string, Spot> = {
  amr: [-0.62, -0.34, 0], kai: [-0.76, 0.42, -0.1], giz: [0.08, 0.46, -0.15], taut: [-0.36, 0.5, -0.1], rw: [0.46, 0.06, -0.1],
  boj: [0.88, -0.44, 0.2], agv: [0.4, -0.4, 0.9], rc: [0.88, 0.1, 0.62], pcb: [0.58, 0.58, 0.2], pad: [0.84, 0.5, -0.2],
};

export default async function scene(s: Studio) {
  const narrow = s.host.clientWidth < 1024;
  const at = narrow ? NARROW : WIDE;
  const [w, d] = narrow ? [2.35, 1.5] : [1.8, 2.96];
  s.extent(narrow ? 1.7 : 1.9);
  s.scene.fog = new THREE.Fog(0xffffff, 6.5, 15);
  s.scene.add(slab(s, w, T, d));
  s.contact({ y: T, w: w - 0.03, d: d - 0.03, reach: 0.11, strength: 1.45 });
  s.light({ key: 1.3, env: 0.86, shadow: 1.15 }, 0);

  const [amr, agv, rc] = await Promise.all([loadRobot("amr", s), loadRobot("line-follower", s, { origin: "axle" }), loadRobot("rc", s)]);
  const own = [{ robot: amr }, { width: narrow ? 0.6 : 0.74 }, { width: 0.44 }, { width: 0.44 }, { width: 0.22 }, { width: 0.36 }, { robot: agv }, { robot: rc }];
  const all = await Promise.all(projects.map((p, i) => exhibit(s, p.slug, own[i])));
  // The board out of the Mini AGV, a second time, lying beside its robots.
  const pcb = new THREE.Group();
  const spare = agv.part("PCB").object.clone();
  const middle = new THREE.Box3().setFromObject(spare);
  spare.position.sub(middle.getCenter(new THREE.Vector3())).y -= middle.min.y - middle.getCenter(new THREE.Vector3()).y;
  pcb.add(s.noShadow(spare)); // it lies flat: its shadow is not worth a dozen draw calls
  const run = s.noShadow(new THREE.Mesh(new THREE.SphereGeometry(0.0022, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color("hsl(214, 90%, 62%)"), toneMapped: false })));
  pcb.add(run);
  const size = middle.getSize(new THREE.Vector3());

  // The car's remote is a web page: it lies in a tablet beside it.
  const pad = await panel(s, { image: "/images/rc-iot-dashboard.webp", width: 0.25 });
  const padHaze = screens(pad.root), lean = new THREE.Group();
  pad.root.rotation.z = 1.02;
  lean.add(pad.root);

  type Thing = { root: THREE.Object3D; project: number; spot: Spot; k: number; r: number; drop: number; up: number; out: number; ring?: THREE.Mesh };
  const thing = (root: THREE.Object3D, project: number, key: string, k: number, r: number): Thing => {
    const spot = at[key];
    root.position.set(spot[0], T, spot[1]);
    root.rotation.y = spot[2];
    root.scale.setScalar(k);
    s.scene.add(root);
    return { root, project, spot, k, r, drop: 0, up: 0, out: 0 };
  };
  const mini = narrow ? 1.2 : 1.4;
  const things = [
    thing(all[0].root, 0, "amr", narrow ? 0.86 : 1, 0.5),
    thing(all[1].root, 1, "kai", 1, 0.2),
    thing(all[2].root, 2, "giz", 1, 0.27),
    thing(all[3].root, 3, "taut", 1, 0.27),
    thing(all[4].root, 4, "rw", 1, 0.09),
    thing(all[5].root, 5, "boj", 1, 0.11),
    thing(all[6].root, 6, "agv", mini, 0.24),
    thing(all[7].root, 7, "rc", mini, 0.24),
    thing(pcb, 6, "pcb", 1.75, 0.13),
    thing(lean, 7, "pad", 1, 0.15),
  ];
  const back = [...things].sort((a, b) => a.spot[0] - b.spot[0]);
  back.forEach((o, i) => (o.drop = 0.35 + i * 0.16));
  things.forEach((o) => {
    const line = new THREE.Mesh(
      new THREE.RingGeometry(o.r + 0.02, o.r + 0.0235, 96).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, toneMapped: false }),
    );
    line.position.set(o.spot[0], T + 0.0015, o.spot[1]);
    s.scene.add(s.noShadow(line));
    o.ring = line;
  });

  // The black line, and the Mini AGV that follows it as it does in life: pure pursuit, one lap for ever.
  const route = narrow ? null : planRoute([[0.56, -1.26], [0.71, -1.06], [0.71, -0.42], [0.58, -0.16], [0.44, -0.32], [0.42, -1.04]], { lookahead: 0.11, speed: 0.115, closed: true, half: 0.0895 * mini });
  // The AMR's own way, no longer than the bench allows: out along a bend, a look round, and back in reverse.
  const walk = planRoute(narrow ? [[-0.62, -0.34], [-0.5, -0.335], [-0.4, -0.31], [-0.3, -0.26]] : [[-0.4, -1.02], [-0.3, -0.94], [-0.22, -0.82], [-0.18, -0.68]], { lookahead: 0.16, speed: 0.1 });
  if (route) s.scene.add(tape(s, route, T + 0.001));

  // What the AMR's LiDAR sees: the things round it, as far as the edge of the bench.
  const seen: Obstacle[] = things.slice(1, 9).map((o) => ({ x: o.spot[0], z: o.spot[1], r: o.r * 0.75 }));
  const edge: Obstacle[] = [{ from: [-w / 2, -d / 2], to: [w / 2, -d / 2] }, { from: [w / 2, -d / 2], to: [w / 2, d / 2] }, { from: [w / 2, d / 2], to: [-w / 2, d / 2] }, { from: [-w / 2, d / 2], to: [-w / 2, -d / 2] }];
  const fan = lidarFan(s, { cast: castShapes([...seen.filter((_, i) => i !== 5), ...edge]), range: 1.9 });
  fan.root.children[1].visible = false; // no dots: they would trace the edge of the bench
  const lift = new THREE.Group();
  lift.position.y = T;
  lift.add(fan.root);
  s.scene.add(lift);
  const mast = { x: 0, z: 0 };

  const lit = [...[1, 2, 3, 5, 4].map((i) => all[i]), pad];
  const agvAt = all[6].root, rcAt = all[7].root;
  const labels = callouts(s);
  const openRect = s.host.querySelector("[data-open-frame]")!;
  const rect = s.host.querySelector("[data-frame]")!;
  const whole: View = {
    fit: narrow ? new THREE.Box3(new THREE.Vector3(-1.1, 0, -0.72), new THREE.Vector3(1.1, 1.05, 0.72)) : new THREE.Box3(new THREE.Vector3(-0.8, 0, -1.4), new THREE.Vector3(0.85, 1.2, 1.4)),
    azimuth: narrow ? 14 : 10, elevation: narrow ? 34 : 22, fov: narrow ? 34 : 30, pad: 0, rect,
  };
  const cam = cameraRig(s, whole);
  amr.part("2D LiDAR").end.y = 0.1;
  amr.spread(0.7);
  shut(amr, false);
  for (const p of [...amr.parts, ...agv.parts, ...rc.parts]) if (/screw|caster|line sensor/i.test(p.label ?? "") || (p.shell && p.stage === 7)) s.noShadow(p.object); // too small to see
  cam.sway(0.5);

  let hovered: number | null = null, open: number | null = null, inside = 0, drive = 0, walked = 0, built = false, look = 0, turned = 0;
  const YAW = (i: number) => (all[i].robot ? -0.55 : -0.12);
  const from = new THREE.Vector3();
  return {
    update(t: number, dt: number) {
      const still = s.reduceMotion;
      const e = still ? 1 : settle(t / 2);
      cam.offset.elevation = 30 * (1 - e);
      cam.offset.zoom = 1 - 0.1 * (1 - e);

      const k = still ? 1 : 1 - Math.exp(-dt * 6);
      inside += ((open === null ? 0 : 1) - inside) * k;
      turned += (look - turned) * (still ? 1 : 1 - Math.exp(-dt * 10));
      cam.offset.azimuth = turned;
      // It comes as parts, floor upwards, and is itself before it moves.
      if (!built && (still || t > 3 || open === 0)) amr.set(0), shut(amr, (built = true));
      if (!built) amr.set(1 - Math.min(1, Math.max(0, (t - 0.4) / 2.5)));
      if (!still && t > 4 && open !== 0) walked = (walked + dt) % (2 * walk.seconds + 5);
      const way = walk.atTime(walked < walk.seconds + 2 ? walked : 2 * walk.seconds + 2 - walked);
      things[0].spot = [way.x, way.z, -way.heading];
      amr.roll(way.left, way.right);
      for (const o of things) {
        o.up += ((o.project === hovered && open === null ? 1 : 0) - o.up) * (still ? 1 : 1 - Math.exp(-dt * 14));
        const down = still ? 1 : settle((t - o.drop) / 0.8);
        // Set down from a hand's height, with a small press at the end.
        const press = still ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, (t - o.drop - 0.42) / 0.3))) * -0.0012;
        o.root.position.set(o.spot[0], 0, o.spot[1]);
        o.root.rotation.y = o.spot[2];
        o.root.position.y = T + (o === things[0] ? 0 : (1 - down) * (0.1 + o.drop * 0.09)) + press + o.up * 0.014;
        const line = o.ring!;
        (line.material as THREE.MeshBasicMaterial).opacity = o.up;
        line.visible = o.up > 0.01;
        line.position.x = o.root.position.x;
        line.position.z = o.root.position.z;
      }

      lit.forEach((q, i) => q.lit(still ? 1 : span(t, 1.7 + i * 0.15, 2 + i * 0.15)));
      // The dashboard goes slowly into its row of carriages and out again.
      const go = still ? 0 : (0.5 - 0.5 * Math.cos((Math.max(0, t - 4) / 16) * Math.PI * 2)) * (1 - inside);
      all[1].look!(1 + 0.75 * go, 0.2, 0.86);

      if (route) {
        const p = route.atTime(still ? 9 : (drive += t > 2.6 && open !== 6 ? dt : 0));
        agvAt.position.x = p.x;
        agvAt.position.z = p.z;
        agvAt.rotation.y = -p.heading;
        agv.roll(p.left / mini, p.right / mini);
      }
      // The car: turns on the spot, looks, drives a length and back, turns home. 15 s a round.
      if (!still) {
        const c = Math.max(0, t - 4.2) % 15;
        const turn = -0.5 * (span(c, 0, 1.6) - span(c, 10, 11.6)), run = narrow ? 0 : 0.2 * (span(c, 2.6, 4.4) - span(c, 7, 8.8));
        const h = at.rc[2] + turn;
        rcAt.rotation.y = h;
        rcAt.position.x = at.rc[0] - Math.cos(h) * run;
        rcAt.position.z = at.rc[1] + Math.sin(h) * run;
        rc.roll((-run + turn * 0.0895 * mini) / mini, (-run - turn * 0.0895 * mini) / mini);
      }
      // A signal along two sides of the small board.
      const q = (t % 2.6) / 1.1;
      run.visible = !still && t > 3 && q < 1;
      run.position.set((-0.32 + 0.64 * Math.min(1, q * 1.7)) * size.x, size.y + 0.0004, (-0.36 + 0.72 * Math.max(0, q * 1.7 - 1) / 0.7) * size.z);

      // The chosen one is lifted over the bench's edge and set down in front; the rest fades into the haze behind it.
      const d = s.camera.position.distanceTo(FRONT), fog = s.scene.fog as THREE.Fog;
      fog.near = 6.5 + (d * 1.12 + 0.1 - 6.5) * inside;
      fog.far = 15 + (d * 1.5 + 0.6 - 15) * inside;
      for (const o of things) {
        const to = open === o.project && o.root !== pcb && o.root !== lean ? 1 : 0;
        o.out = still ? to : to ? Math.min(1, o.out + dt / 0.75) : Math.max(0, o.out - dt / 0.6);
        const a = o.out * o.out * (3 - 2 * o.out);
        if (a > 0) {
          o.root.position.lerp(FRONT, a).y += Math.sin(Math.PI * a) * 0.16;
          const by = YAW(o.project) - o.root.rotation.y;
          o.root.rotation.y += Math.atan2(Math.sin(by), Math.cos(by)) * a;
        }
        if (o.root !== pcb && o.root !== lean) all[o.project].haze(o.out > 0.5 ? 0 : inside * THREE.MathUtils.smoothstep(s.camera.position.distanceTo(o.root.position), fog.near, fog.far));
      }
      padHaze?.haze(inside * THREE.MathUtils.smoothstep(s.camera.position.distanceTo(lean.position), fog.near, fog.far));
      s.extent((narrow ? 1.7 : 1.9) - 0.7 * inside, { x: FRONT.x * inside, z: 0 });
      all.forEach((q, i) => q.update(t, i === 0 && (still || t < 1.6) ? 0 : dt));
      fan.opacity = still ? 0 : (1 - inside) * span(t, 3, 4);
      mast.x = way.x + Math.cos(way.heading) * 0.1;
      mast.z = way.z + Math.sin(way.heading) * 0.1;
      fan.update(mast, -amr.lidarAngle + way.heading);
      cam.update(dt);
      labels.update(dt);
    },
    api: {
      hover: (i) => void (hovered = i),
      turn: (by) => void (look = THREE.MathUtils.clamp(look + by, -25, 25)),
      async open(i, layer) {
        const before = open;
        if (before !== null && before !== i) all[before].rest();
        open = i;
        look = 0;
        labels.set([], null);
        if (i === null) return cam.fly(whole, 0.95);
        const ex = all[i], { root } = ex;
        await ex.layer(layer);
        if (open !== i) return;
        // The view is asked for where it will stand, not where it is on its way.
        const was = [root.position.clone(), root.rotation.y] as const;
        root.position.copy(FRONT);
        root.rotation.y = YAW(i);
        cam.fly(ex.view({ rect: openRect, azimuth: THREE.MathUtils.radToDeg(YAW(i)), elevation: 13, fov: 26 }), before === null ? 0.95 : 0.75);
        root.position.copy(was[0]);
        root.rotation.y = was[1];
        if (ex.named.length) labels.set(ex.named, openRect);
      },
      at(e) {
        if (open !== null) return s.pick(e, [all[open].root]) ? open : null;
        const hit = s.pick(e, things.map((o) => o.root));
        if (hit) return things.find((o) => o.root === hit)!.project;
        // Small things are easy to miss: the nearest one within 48 px also counts.
        let best: number | null = null, near = 48;
        const r = s.host.getBoundingClientRect();
        for (const o of things) {
          const p = s.project(from.copy(o.root.position).setY(T + 0.04));
          const off = Math.hypot(p.x - (e.clientX - r.left), p.y - (e.clientY - r.top));
          if (off < near) [best, near] = [o.project, off];
        }
        return best;
      },
    } satisfies BenchApi,
  };
}
