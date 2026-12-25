import * as THREE from "three";
import { castShapes, driveTo, floorPlan, lidarFan, planRoute, span, type Robot, type Route, type Studio } from "../kit/three";
import { pathLine } from "../shell-a/path-line";
import { SCALE, START } from "./floor";
import { BAY, PLACES, SHELF, XS } from "./house";

/** The two lanes the AMR uses, in the warehouse's metres: along the shelf and along the bays. */
const BACK = -0.5, FRONT = 0.42;
export const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The AMR at work in the warehouse: from place to place, a path for every trip, the LiDAR over what it stands at. */
export function patrol(s: Studio, amr: Robot, home: THREE.Group) {
  const { z: Z, deep: D } = SHELF;
  const cast = castShapes([
    ...[-5, -2.5, 0, 2.5, 5].flatMap((x) => [-1, 1].map((e) => ({ x, z: Z + (e * (D - 0.08)) / 2, w: 0.17, d: 0.17 }))),
    ...PLACES.filter((p) => !p.shelf && p.slug !== "amr").map((p) => ({ x: p.x, z: BAY, w: 1.5, d: 1 })),
    { from: [-5, Z - D / 2] as [number, number], to: [5, Z - D / 2] as [number, number] },
  ]);
  const fan = lidarFan(s, { cast, range: 1.9, rays: 240, dotHeight: 0.12, dot: 0.05 * SCALE });
  const flat = new THREE.Group(); // the drawings, just over the slab
  flat.position.y = 0.003;
  flat.add(fan.root);
  home.add(flat);

  const pose = { x: XS[1], z: FRONT, heading: Math.PI };
  let drive: { route: Route; line: ReturnType<typeof pathLine>; plan: ReturnType<typeof floorPlan>; at: number; speed: number; top: number; age: number; start: number } | null = null;
  /** The way out, down to the page's own path: `end` is where the page takes over. */
  let off: { route: Route; line: ReturnType<typeof pathLine>; at: number; end: number; start: number; age: number } | null = null;
  let goal = 0, face = Math.PI / 2, rest = 0, scan = 0, spin = 0, wheels = [0, 0], age = 0;

  const clear = () => {
    if (!drive) return;
    drive.line.remove();
    drive.plan.root.removeFromParent();
    drive = null;
  };
  const stay = () => {
    off?.line.remove();
    off = null;
  };
  /** Out over the lane at the left end and down `road`, points in the floor's metres; the robot stops at the last but one. */
  const goOut = (road: [number, number][]) => {
    clear();
    stay();
    const { x, z } = pose, down = road.map(([a, b]): [number, number] => [a / SCALE, (b - START) / SCALE]);
    const points: [number, number][] = [[x, z]];
    if (x > -3.6) points.push([x - 0.7, z + (FRONT - z) * 0.3], [Math.min(x - 1.5, -3.9), FRONT]);
    const route = planRoute([...points, [-4.9, FRONT + 0.05], ...down], { lookahead: 0.5 });
    const line = pathLine(s, route, 0.05 * SCALE), [ex, ez] = down[down.length - 2];
    flat.add(line.mesh);
    line.drawn = 0;
    off = { route, line, at: 0, end: route.progressAt({ x: ex, z: ez }), start: route.at(0).heading, age: 0 };
  };
  /** A new path from where the robot stands: out of its bay first if it is in there, then over the lane to the place. */
  const go = (to: number) => {
    clear();
    goal = to;
    const p = PLACES[to], z = p.shelf ? BACK : FRONT;
    const { x, z: from } = pose;
    const way = Math.sign(p.x - x) || 1, far = Math.abs(p.x - x);
    const points: [number, number][] = [[x, from]];
    if (from > 1) points.push([x, from - 0.75], [x + way * Math.min(0.55, far / 3), from - 1.55]);
    else if (far > 1.6) points.push([x + way * 0.7, from + (z - from) * 0.12]);
    if (far > 1.6) points.push([p.x - way * 0.8, z]);
    if (far > 0.05 || Math.abs(z - from) > 0.05) points.push([p.x, z]);
    if (points.length < 2) return;
    const route = planRoute(points, { lookahead: 0.5 });
    const line = pathLine(s, route, 0.05 * SCALE);
    const plan = floorPlan(s, route, { width: 0.02 });
    plan.root.children[0].visible = false; // the option's own line, even in width
    flat.add(line.mesh, plan.root);
    line.drawn = 0;
    drive = { route, line, plan, at: 0, speed: 0, top: Math.min(2.6, Math.max(1.5, route.length / 3.2)), age: 0, start: route.at(0).heading };
    face = p.shelf ? -Math.PI / 2 : Math.PI / 2;
  };
  /** Turns on the spot, wheels against each other. False once it looks that way. */
  const pivot = (to: number, dt: number) => {
    const gap = turned(pose.heading, to);
    if (Math.abs(gap) < 0.01) return false;
    const by = Math.sign(gap) * Math.min(Math.abs(gap), dt * Math.min(2.6, 0.5 + Math.abs(gap) * 4));
    pose.heading += by;
    wheels = [wheels[0] - by * amr.drive.half, wheels[1] + by * amr.drive.half];
    return true;
  };
  return {
    /** Takes the robot over where the way down the floor left it. */
    start(at: { x: number; z: number; heading: number }) {
      clear();
      stay();
      Object.assign(pose, { x: at.x / SCALE, z: (at.z - START) / SCALE, heading: at.heading });
      goal = rest = scan = age = 0;
      face = Math.PI / 2;
    },
    /** Where it stands on the floor, in the floor's metres. */
    get at() {
      return { x: pose.x * SCALE, z: START + pose.z * SCALE, heading: pose.heading };
    },
    turnTo(heading: number) {
      pose.heading = heading;
    },
    leave() {
      clear();
      stay();
      fan.opacity = 0;
    },
    /** It stands where the page's own path takes over. */
    get out() {
      return !!off && off.at === off.end;
    },
    /** The place it looks at now, or is about to reach. */
    get here() {
      return !drive && !off && goal > 0 ? PLACES[goal].slug : null;
    },
    near: (slug: string) => !!drive && PLACES[goal].slug === slug && drive.at > 0.75,
    /** `leaving`, 0 to 1, takes it out along `road`, at once if need be. */
    update(dt: number, wait: boolean, look: number | null, seen: number, leaving: number, road: () => [number, number][], atOnce: boolean) {
      if (look !== null) stay();
      else if (leaving > 0 && !off && !wait) goOut(road());
      if (!off) return this.work(dt, wait, look, seen);
      const o = off, from = o.route.at(o.at);
      o.line.drawn = span((o.age += dt), 0, 0.5);
      if (atOnce) o.at = o.end;
      else if (!wait && (o.at > 0 || !pivot(o.start, dt * 2))) {
        const gap = o.end * leaving - o.at, most = (11 * dt) / o.route.length;
        o.at += THREE.MathUtils.clamp(gap * (1 - Math.exp(-dt * 9)), -most, most);
        if (Math.abs(o.end * leaving - o.at) < 0.0008) o.at = o.end * leaving;
      }
      const p = o.route.at(o.at);
      if (o.at > 0) Object.assign(pose, { x: p.x, z: p.z, heading: p.heading });
      wheels = [wheels[0] + (p.left - from.left) * SCALE, wheels[1] + (p.right - from.right) * SCALE];
      o.line.done = p.done;
      o.line.opacity = seen;
      if (!leaving && o.at === 0) {
        stay();
        rest = 0.01;
      }
      driveTo(amr, { x: pose.x * SCALE, z: START + pose.z * SCALE, heading: pose.heading, left: wheels[0], right: wheels[1], goal: pose, curvature: 0, done: 0, cart: 0 });
      scan *= Math.exp(-dt * 6);
      fan.opacity = scan * seen;
      fan.update(pose, (spin += dt * 2.6));
    },
    /** `wait` holds it on its way; `look` is the heading it shows itself in when it is the chosen one. */
    work(dt: number, wait: boolean, look: number | null, seen: number) {
      age += dt;
      if (look !== null) {
        clear();
        pivot(look, dt * 1.3);
        rest = 0;
      } else if (!drive && !s.reduceMotion && !(rest === 0 && pivot(face, dt))) {
        rest += dt;
        if (rest > (goal ? 1.9 : 0.5) && !wait) {
          rest = 0;
          go((goal + 1) % PLACES.length || 1);
        }
      }
      if (drive) {
        const d = drive;
        d.age += dt;
        d.line.drawn = span(d.age, 0, 0.6);
        if (!(d.at === 0 && pivot(d.start, dt)) && d.age > 0.35) {
          const left = (1 - d.at) * d.route.length;
          d.speed = wait ? Math.max(0, d.speed - dt * 4) : Math.min(d.speed + dt * d.top * 1.7, d.top, Math.sqrt(2 * 1.6 * left) + 0.02);
          const from = d.route.at(d.at);
          d.at = Math.min(1, d.at + (d.speed * dt) / d.route.length);
          const p = d.route.at(d.at);
          Object.assign(pose, { x: p.x, z: p.z, heading: p.heading });
          wheels = [wheels[0] + (p.left - from.left) * SCALE, wheels[1] + (p.right - from.right) * SCALE];
        }
        const p = d.route.at(d.at);
        d.line.done = p.done;
        d.line.opacity = seen;
        d.plan.update(p);
        d.plan.opacity = span(d.age, 0.2, 0.6) * span(1 - d.at, 0, 0.08) * seen;
        if (d.at >= 1) {
          clear();
          rest = 0;
        }
      }
      driveTo(amr, { x: pose.x * SCALE, z: START + pose.z * SCALE, heading: pose.heading, left: wheels[0], right: wheels[1], goal: pose, curvature: 0, done: 0, cart: 0 });
      // The fan is quiet on the way and clear where the robot looks at something.
      scan += ((this.here ? 1 : 0.35) - scan) * (1 - Math.exp(-dt * 4));
      if (s.reduceMotion) scan = 1;
      spin += dt * 2.6;
      fan.opacity = scan * seen * (s.reduceMotion ? 1 : span(age, 0, 0.6));
      fan.update(pose, s.reduceMotion ? 0.4 : spin);
    },
    /** After the camera. */
    draw() {
      drive?.line.update();
      off?.line.update();
    },
  };
}
