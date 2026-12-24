import * as THREE from "three";
import { ACCENT, cameraRig, loadRobot, pointCloud, span, type Robot, type Studio, type View } from "../kit/three";
import { beam, corridor } from "./corridor";
import { flight } from "./flight";

export interface Api {
  /** Points the scanner at a project; `inside` is the second layer: the robot apart, the picture large. */
  choose: (slug: string, web: boolean, inside: boolean) => void;
}

/** One change of project, in seconds: the points fly, then the line goes over and leaves the real thing. */
const FLY = 0.38, SCAN = 0.36, DONE = FLY + SCAN;

const TURN = Math.PI * 2;
const WIDE = { position: { x: 2.75, y: 0.9, z: 0.62 }, target: { x: 0, y: 0.6, z: -0.12 }, fov: 43, shift: { x: 0.09, y: -0.1 } };
const PHONE = { position: { x: 4.3, y: 1.25, z: -0.12 }, target: { x: 0, y: 0.5, z: 0.2 }, fov: 40, shift: { x: 0, y: -0.12 } };
const TABLET = { position: { x: 3.9, y: 1.1, z: 0.62 }, target: { x: 0, y: 0.6, z: 0.08 }, fov: 43, shift: { x: 0.06, y: -0.16 } };
/** Just past the camera, so the first turn goes over everything in the picture and never through the lens. */
const START = 0.45;
const FIRST = 2.4, IDLE = 7;

export default async function scene(s: Studio) {
  const phone = () => s.host.clientWidth < 768;
  const view = () => (phone() ? PHONE : s.host.clientWidth < 1100 ? TABLET : WIDE);
  const [amr, hall] = await Promise.all([loadRobot("amr", s), corridor(s, { count: phone() ? 36_000 : 120_000, eye: view().position, to: view().target, half: phone() ? 0.24 : 0.85 })]);
  s.scene.add(amr.root);
  amr.root.updateWorldMatrix(true, true);
  const top = amr.part("2D LiDAR").anchor().clone();
  const cloud = pointCloud(amr, s, { count: phone() ? 45_000 : 60_000, reach: 1.1 });
  const light = beam(s, top.y, hall.reach);
  hall.uniforms.start.value = START;

  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.016, 20, 12), new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, toneMapped: false }));
  dot.position.copy(top);
  s.scene.add(s.noShadow(dot));

  const cam = cameraRig(s, view());
  cam.sway(0.7);
  let shown = view(), turned = 0;

  if (s.reduceMotion) {
    cloud.form(1);
    cloud.solid(1);
    dot.visible = false;
    Object.assign(hall.uniforms.turned, { value: 40 });
    hall.uniforms.fade.value = 0.001;
  }
  let formed = -1, solid = -1;

  /* ---------- the projects ---------- */
  const page = s.host.closest<HTMLElement>(".ride")!, work = page.querySelector<HTMLElement>("#work")!;
  const frame = work.querySelector<HTMLElement>("[data-frame]")!, fan = work.querySelector<SVGPolygonElement>("[data-fan] polygon")!;
  const grid = flight(s);
  type Thing = { robot: Robot; cloud: ReturnType<typeof pointCloud>; turn: number };
  const things = new Map<string, Thing | Promise<Thing>>([["amr", { robot: amr, cloud, turn: 0 }]]);
  const TURN0: Record<string, number> = { amr: 0.1, "agv-line-follower": -0.15, "rc-iot": -0.15 };
  const load = (slug: string) => {
    const has = things.get(slug);
    if (has) return has;
    const coming = (async () => {
      const robot = await loadRobot(slug === "rc-iot" ? "rc" : "line-follower", s);
      robot.root.scale.setScalar(3.4); // so its points are as fine as the AMR's
      robot.root.updateWorldMatrix(true, true);
      const thing: Thing = { robot, cloud: pointCloud(robot, s, { count: 45_000 }), turn: 0 };
      thing.cloud.form(1);
      robot.root.visible = false;
      s.scene.add(robot.root);
      things.set(slug, thing);
      return thing;
    })();
    things.set(slug, coming);
    return coming;
  };
  let working = false, want = { slug: "amr", web: false, inside: false }, on = "", clock = 99, thing: Thing | null = null, arrived = false, apart = 0, run = 0;
  const shotSrc = () => work.querySelector("[data-shot] img")!.getAttribute("src")!;
  const box = (e: Element) => {
    const a = e.getBoundingClientRect(), b = s.host.getBoundingClientRect();
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  };
  // The whole robot is framed with room to turn in, so it does not breathe while it does.
  const round = (r: Robot) => {
    const k = r.root.scale.x, half = Math.max(r.box.max.x - r.box.min.x, r.box.max.z - r.box.min.z) * 0.46 * k;
    return new THREE.Box3(new THREE.Vector3(-half, 0, -half), new THREE.Vector3(half, r.box.max.y * k, half));
  };
  /** On a phone the open robot keeps to the left, so its labels fit in beside it. */
  const beside = () => {
    const { x, y, w, h } = box(frame), { clientWidth, clientHeight } = s.host;
    return { x: x / clientWidth, y: y / clientHeight, w: (w - 76) / clientWidth, h: h / clientHeight };
  };
  const robotView = (r: Robot, open: boolean): View => ({ fit: open ? r.apartBox().applyMatrix4(r.root.matrixWorld) : round(r), azimuth: open && phone() ? 58 : 35, elevation: 14, fov: 20, pad: open && phone() ? (r === amr ? -0.3 : 0.1) : 0.04, rect: open && phone() ? beside() : frame });
  /** Shows a project: the points leave what stands there now and become the next thing. */
  const scan = async (slug: string, web: boolean) => {
    const mine = ++run;
    let next: Thing | null = null;
    if (web) await grid.read(shotSrc());
    else next = await load(slug);
    if (mine !== run || !working) return;
    // Where the points are now: on the robot that stands there, on the way, or nowhere yet.
    const settled = clock >= DONE && thing ? grid.robot(thing.cloud.points) : undefined;
    const start = !arrived ? grid.dust(box(frame)) : settled;
    arrived = true;
    if (thing) thing.robot.root.visible = false;
    if (thing && thing !== next) thing.robot.set(0);
    on = slug;
    thing = next;
    apart = 0;
    if (next) {
      next.robot.set(0);
      next.robot.root.visible = true;
      next.robot.root.rotation.y = next.turn = TURN0[slug];
      next.robot.root.updateWorldMatrix(true, true);
      cam.fly(robotView(next.robot, false), 0);
      cam.update(0.001);
      next.cloud.form(1);
      next.cloud.solid(0);
      grid.fly(grid.robot(next.cloud.points), start);
      if (want.inside) cam.fly(robotView(next.robot, true), 0.6);
    } else grid.fly(grid.picture(shotSrc(), box(work.querySelector("[data-shot]")!)), start);
    clock = s.reduceMotion ? DONE : 0;
  };
  const api: Api = {
    choose(slug, web, inside) {
      const same = slug === want.slug, was = want.inside;
      want = { slug, web, inside };
      if (!working) return;
      if (!same || on !== slug) {
        frame.style.setProperty("--line", s.reduceMotion ? "1" : "0");
        void scan(slug, web);
      } else if (was !== inside && thing) cam.fly(robotView(thing.robot, inside), 0.6);
    },
  };
  /** The one stage serves both screens: once the first one has left the page it moves down to the projects. */
  const enter = (to: boolean) => {
    working = to;
    page.toggleAttribute("data-work", to);
    hall.points.visible = !to;
    run++;
    if (to) {
      dot.visible = false;
      light(0, 0);
      amr.root.visible = false;
      for (const src of ["kai-rams", "gizantara-landing", "tautin-landing", "pharmindo", "bojong-travel"]) void grid.read(`/images/${src}.webp`);
      setTimeout(() => working && void Promise.resolve(load("agv-line-follower")).then(() => load("rc-iot")), 1500);
      cloud.form(1);
      s.light({ shadow: 1 }, 0);
      thing = null;
      on = "";
      arrived = false;
      clock = 99;
      grid.uniforms.all.value = 0;
      frame.style.setProperty("--line", s.reduceMotion ? "1" : "0");
      // The stage has just moved: let the page settle before anything is measured on it.
      requestAnimationFrame(() => working && scan(want.slug, want.web));
      return;
    }
    grid.uniforms.all.value = 0;
    grid.update();
    if (thing) thing.robot.root.visible = false;
    thing = null;
    fan.setAttribute("points", "");
    amr.set(0);
    amr.root.visible = true;
    amr.root.rotation.y = 0;
    formed = solid = -1;
    if (s.reduceMotion) cloud.solid(1);
    cam.fly((shown = view()), 0);
    cam.update(0.001);
  };
  const pins = Array.from(work.querySelectorAll<HTMLElement>("[data-pin]")).map((e) => ({ e, slug: e.dataset.robot!, part: e.dataset.pin! }));
  const seat = new THREE.Vector3();
  const label = () => {
    const list = pins.filter((p) => thing && p.slug === on).map((p) => ({ ...p, at: s.project(seat.copy(thing!.robot.part(p.part).anchor())) }));
    pins.forEach((p) => p.e.toggleAttribute("data-on", !!thing && p.slug === on && want.inside && apart > 0.9));
    // In one column beside the robot, in the order of height, a thin line back to the part.
    const area = box(frame), x = area.x + area.w - (phone() ? 106 : 150);
    // The labels belong to the board, which on a phone scrolls away under the pinned stage.
    const down = -box(frame.closest(".board")!).y;
    let last = -99;
    for (const p of list.sort((a, b) => a.at.y - b.at.y)) {
      const y = Math.max(p.at.y, last + 34);
      if (y < area.y) p.e.removeAttribute("data-on"); // it would stand in the bar above
      last = y;
      p.e.style.transform = `translate(${x}px, ${y - 12 + down}px)`;
      p.e.style.setProperty("--reach", `${Math.hypot(x - 10 - p.at.x, y - p.at.y).toFixed(0)}px`);
      p.e.style.setProperty("--lean", `${Math.atan2(p.at.y - y, p.at.x - x + 10).toFixed(4)}rad`);
    }
  };
  const showWork = (t: number, dt: number) => {
    clock += dt;
    const fly = span(clock, 0, FLY), line = span(clock, FLY - 0.04, DONE);
    grid.uniforms.k.value = Math.min(1, clock / FLY);
    grid.uniforms.all.value = arrived && clock < DONE + 0.05 ? 1 : 0;
    grid.update();
    // While a robot is still on its way over the network there is nothing to show yet but the beam.
    const shot = work.querySelector("[data-shot]");
    if (!arrived || (!thing && !shot)) return void (grid.uniforms.all.value = 0);
    let y: number;
    if (thing) {
      const { robot, cloud: own } = thing;
      // The robot's points lie exactly on the flying ones; from there the line climbs and leaves the real robot.
      own.points.visible = false;
      robot.root.visible = clock >= FLY;
      if (clock < DONE + 0.2) {
        own.solid(line);
        s.light({ shadow: line }, 0);
      }
      grid.uniforms.all.value = clock < FLY ? 1 : 0;
      grid.uniforms.line.value = -1;
      const goal = want.inside && clock > DONE ? 1 : 0;
      const by = s.reduceMotion ? goal : apart + Math.sign(goal - apart) * Math.min(Math.abs(goal - apart), dt / 0.8);
      if (by !== apart) robot.set((apart = by), { stagger: 0.6 });
      if (clock > DONE && !want.inside && !apart && !s.reduceMotion) {
        thing.turn += (dt / 40) * TURN;
        robot.root.rotation.y = thing.turn;
      }
      robot.update(t, dt);
      own.update(t);
      const b = box(frame);
      y = b.y + b.h * (0.94 - 0.88 * line);
    } else {
      const b = box(shot!);
      y = b.y + b.h * line;
      grid.uniforms.line.value = clock < FLY - 0.04 ? -1 : y;
      frame.style.setProperty("--line", line.toFixed(4));
    }
    frame.style.setProperty("--beam", clock < FLY - 0.04 || clock > DONE + 0.02 || thing ? "0" : "1");
    label();
    // The beam: from the end of the chosen name to the line.
    const lit = want.inside || s.reduceMotion ? 0 : span(clock, 0, 0.12) * (1 - span(clock, DONE, DONE + 0.2));
    const name = lit && work.querySelector(".names [data-on] a");
    fan.style.opacity = String(lit);
    if (name) {
      const a = box(name), b = box(thing ? frame : shot!), wide = 34;
      if (!fly) y = b.y + (thing ? b.h * 0.94 : 0);
      fan.setAttribute("points", phone() || a.y > b.y + b.h ? `${a.x + a.w / 2},${a.y} ${b.x},${y} ${b.x + b.w},${y}` : `${a.x + a.w + 14},${a.y + a.h / 2} ${b.x - 6},${y - wide} ${b.x - 6},${y + wide}`);
    }
  };

  return {
    api,
    update(t: number, dt: number) {
      const gone = -page.getBoundingClientRect().top / Math.max(s.host.clientHeight, 1);
      // The first screen's picture ends at 79 % of it (less on small ones), so from there on nothing of it is left to see.
      const past = gone > (phone() ? 0.66 : s.host.clientWidth < 1100 ? 0.72 : 0.8);
      if (past !== working) enter(past);
      if (working) {
        showWork(t, dt);
        cam.offset.zoom = 1;
        cam.update(dt);
        return;
      }
      if (shown !== view()) cam.fly((shown = view()), 0);
      hall.uniforms.up.value = s.reduceMotion ? 1 : 1 - span(gone, 0.2, 0.6);
      if (!s.reduceMotion) {
        // One quick turn draws the corridor; after it the beam slows down to its idle pace.
        const calm = span(t, 0.2 + FIRST * 0.9, 0.2 + FIRST + 1);
        const pace = TURN / (FIRST + (IDLE - FIRST) * calm);
        if (t > 0.2) turned += dt * pace;
        hall.uniforms.turned.value = turned;
        hall.uniforms.rise.value = 0.35 * pace; // 350 ms, as an angle
        hall.uniforms.fade.value = 0.62 * pace;
        const angle = START + turned;
        const lens = Math.atan2(s.camera.position.z, s.camera.position.x);
        const off = Math.abs(Math.atan2(Math.sin(angle - lens), Math.cos(angle - lens)));
        light(angle, span(t, 0.15, 0.4) * (1 - 0.25 * calm) * span(off, 0.12, 0.5));

        const f = span(t, 0.3, 1.7), v = phone() ? span(t, 1.5, 3) : span(t, 2, 3.9);
        if (f !== formed) cloud.form((formed = f));
        if (v !== solid) {
          cloud.solid((solid = v));
          s.light({ shadow: v }, 0);
        }
        dot.material.opacity = 1 - span(t, 3.5, 3.9);
        dot.scale.setScalar(1 + 0.25 * Math.sin(t * 5) * (1 - span(t, 0.3, 1)));
        dot.visible = dot.material.opacity > 0;
        cam.offset.zoom = 1 + 0.02 * Math.sin((Math.max(0, t - 5) / 16) * TURN);
      }
      hall.update();
      cloud.update(t);
      amr.update(t, dt);
      cam.update(dt);
    },
  };
}
