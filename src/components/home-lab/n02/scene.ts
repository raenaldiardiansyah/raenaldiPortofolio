import * as THREE from "three";
import { ACCENT, cameraRig, driveTo, flatMaterial, floorPlan, loadRobot, panel, planRoute, span, type Robot, type Studio, type View } from "../kit/three";
import { pathLine } from "../shell-a/path-line";
import { lay, layLine, layoutFor, NEXT, RIDE, START, STOP_AT, under } from "./floor";

export interface Api {
  /** The project the robot stands at or is about to reach; -1 before the first, 8 after the last. */
  onStop?: (i: number) => void;
  /** Takes the thing of the current stop apart, or goes up to its screen. */
  open: (slug: string | null) => void;
  /** The project whose thing is under the pointer. */
  pick: (e: { clientX: number; clientY: number }) => string | null;
}
/** What stands at each stop, in the order of the data. */
const THINGS: { slug: string; image?: string; robot?: "line-follower" | "rc" }[] = [
  { slug: "amr" },
  { slug: "kai-rams", image: "/images/kai-rams.webp" },
  { slug: "gizantara", image: "/images/gizantara-landing.webp" },
  { slug: "tautin", image: "/images/tautin-landing.webp" },
  { slug: "rw25-cimahi", image: "/images/pharmindo.webp" },
  { slug: "bojong-travel", image: "/images/bojong-travel.webp" },
  { slug: "agv-line-follower", robot: "line-follower" },
  { slug: "rc-iot", robot: "rc" },
];
const LAST = THINGS.length + 1; // down to the margin, after the first screen and the eight stops

const SPEED = 2.35, PULL = 2.8, BRAKE = 1.7; // m/s, m/s²
const RANGE = 2.1, SPREAD = 0.55; // the fan: metres, half its opening in radians

const KEY = new THREE.Vector3(-2.6, 3, 1.3);

/** What the LiDAR sees ahead: a soft sector with the beam running through it. */
function fanAhead(s: Studio) {
  const uniforms = { signal: { value: ACCENT }, beam: { value: 0 }, opacity: { value: 1 } };
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(RANGE, 48, -SPREAD, SPREAD * 2).rotateX(-Math.PI / 2),
    flatMaterial(uniforms, "varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      `uniform vec3 signal; uniform float beam, opacity; varying vec3 vPos;
       void main() {
         float r = length(vPos.xz) / ${RANGE.toFixed(2)}, a = atan(-vPos.z, vPos.x);
         float behind = beam - a;
         float edge = smoothstep(0.0, 0.012, ${SPREAD.toFixed(2)} - abs(a));
         float light = 0.085 + smoothstep(-0.05, 0.0, behind) * exp(-max(behind, 0.0) * 3.5) * 0.1 * (1.0 - r * 0.4);
         gl_FragColor = vec4(signal, light * edge * (1.0 - smoothstep(0.55, 1.0, r) * 0.75) * opacity);
       }`),
  );
  mesh.position.y = 0.006;
  return { mesh: s.noShadow(mesh), uniforms };
}

export default async function scene(s: Studio) {
  const amr = await loadRobot("amr", s, { origin: "axle" });
  amr.root.rotation.order = "YXZ";
  s.scene.add(amr.root);
  s.light({ shadow: 2 }, 0);
  s.scene.fog = new THREE.Fog(0xffffff, 40, 60);
  const fan = fanAhead(s);
  s.scene.add(fan.mesh);

  const section = s.host.parentElement!, ride = section.parentElement!;
  const plain = ride.hasAttribute("data-plain"); // reduced motion: the first screen only, the projects are a list
  const lines = Array.from(section.querySelectorAll<HTMLElement>("h1 span"));
  const names = Array.from(section.querySelectorAll<HTMLElement>(".paint")).map((el) => ({ el, lines: Array.from(el.children) as HTMLElement[], widths: [] as number[] }));
  let widths: number[] = [];
  const zOf = (i: number) => START + NEXT * i;

  /** The first screen's camera further down the floor, a little round its target. */
  const moved = (v: ReturnType<typeof layoutFor>["view"], z: number, degrees: number) => {
    const a = (degrees * Math.PI) / 180, dx = v.position.x - v.target.x, dz = v.position.z - v.target.z;
    return {
      fov: v.fov,
      position: { x: v.target.x + dx * Math.cos(a) - dz * Math.sin(a), y: v.position.y, z: v.target.z + dx * Math.sin(a) + dz * Math.cos(a) + z },
      target: { x: v.target.x, y: v.target.y, z: v.target.z + z },
    };
  };
  const build = () => {
    const layout = layoutFor(s.host.clientWidth, s.host.clientHeight);
    const stops = THINGS.flatMap((_, i) => layout.stop.way.map(([x, z]): [number, number] => [x, z + zOf(i)]));
    // The last stretch comes down to the page's margin, where the line goes on.
    const { clientWidth: W, clientHeight: H } = s.host, end = moved(layout.close, zOf(7) + 3.4, 0);
    const road = parseFloat(getComputedStyle(s.host).getPropertyValue("--road"));
    const down = [0.66, 0.8, 1, 1.25, 1.5].map((y): [number, number] => {
      const p = under(end, W, H, road, y * H);
      return [p.x, p.z];
    });
    const route = planRoute([...layout.route, ...(plain ? [] : [...stops, ...down])], { lookahead: 0.7, speed: SPEED });
    const line = pathLine(s, route);
    const plan = floorPlan(s, route, { width: 0.016 });
    const [drawn, circle, arc] = plan.root.children;
    drawn.visible = false; // the option draws its own line; the kit adds circle, arc and goal
    s.scene.add(line.mesh, plan.root);
    return { layout, route, line, plan, circle, arc, from: route.progressAt(layout.from), park: route.progressAt(layout.park), exit: plain ? 1 : route.progressAt({ x: layout.route[layout.route.length - 1][0], z: layout.route[layout.route.length - 1][1] }),
      /** Where it stands: first screen, eight stops, out of the picture. */
      stands: plain ? [] : [route.progressAt(layout.park), ...THINGS.map((_, i) => route.progressAt({ x: layout.stop.park.x, z: layout.stop.park.z + zOf(i) })), 1],
      views: plain ? [] : [layout.view, ...THINGS.map((_, i) => moved(layout.close, zOf(i), i % 2 ? 4 : -4)), end],
    };
  };
  let now = build();
  const cam = cameraRig(s, now.layout.view);
  let size = "", built = `${s.host.clientWidth}x${s.host.clientHeight}`;

  /* ---------- the eight things ---------- */
  type Thing = { slug: string; root: THREE.Group; robot?: Robot; tall: number; apart: number };
  const things: (Thing | undefined)[] = THINGS.map(() => undefined);
  const asked = new Set<number>();
  let ink = { map: { value: null as THREE.Texture | null }, open: { value: 0 } };
  const stand = (t: Thing | undefined, i: number) => {
    if (!t || !i) return;
    const { panel: p, mini } = now.layout.stop;
    if (t.robot) {
      t.root.position.set(mini.x, 0, zOf(i) + mini.z);
      t.root.scale.setScalar(mini.scale);
      t.root.rotation.y = -0.9;
    } else {
      t.root.position.set(p.x, 0, zOf(i) + p.z);
      t.root.scale.setScalar(t.tall > 1 ? (p.width * 0.62) / t.tall : p.width);
      t.root.rotation.y = -Math.PI / 2 - 0.14;
    }
  };
  const fetchThing = async (i: number) => {
    if (asked.has(i) || !THINGS[i]) return;
    asked.add(i);
    const { slug, image, robot: kind } = THINGS[i];
    const root = new THREE.Group();
    let robot: Robot | undefined, tall = 0;
    if (image) {
      const p = await panel(s, { image, width: 1 });
      root.add(p.root);
      tall = p.height;
    } else if (kind) {
      robot = await loadRobot(kind, s);
      root.add(robot.root);
    } else {
      // The corridor he mapped, printed on the floor: its walls, and the ground between them.
      const map = await new THREE.TextureLoader().loadAsync("/images/amr-map.webp");
      s.onDispose(() => map.dispose());
      const { x, z, width } = now.layout.stop.map;
      const print = new THREE.Mesh(
        new THREE.PlaneGeometry(1, map.image.height / map.image.width).rotateX(-Math.PI / 2),
        flatMaterial((ink = { map: { value: map }, open: { value: 0 } }), "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
          "uniform sampler2D map; uniform float open; varying vec2 vUv; void main() { float l = 1.0; for (int i = 0; i < 9; i++) l = min(l, texture2D(map, vUv + (vec2(i / 3, i % 3) - 1.0) * 0.0022).r); float wall = 1.0 - smoothstep(0.5, 0.76, l); gl_FragColor = vec4(mix(vec3(0.86, 0.9, 0.95), vec3(0.294, 0.333, 0.388), wall), max(wall, smoothstep(0.86, 0.98, l) * 0.8) * (1.0 - open)); }"),
      );
      print.scale.setScalar(width);
      print.position.set(x, 0.002, zOf(0) + z);
      root.add(s.noShadow(print));
    }
    s.scene.add(root);
    things[i] = { slug, root, robot: robot ?? (i ? undefined : amr), tall, apart: 0 };
    stand(things[i], i);
  };
  /** Where the scroll is: 0 the first screen, 1 to 8 the stops, 9 the margin; the robot rests at the whole numbers. */
  const placeOf = (screens: number) => {
    if (screens < 0.86) return span(screens, 0.06, 0.86);
    const i = Math.min(7, Math.floor((screens - 0.88) / 0.6));
    return i + 1 + span(screens, STOP_AT(i) + 0.12, STOP_AT(i) + 0.5);
  };
  let opened: string | null = null, shown = "", near = 0, told = -2, u = 0, drift = 0;
  const upTo = (i: number): View => {
    const t = things[i]!;
    const narrow = s.host.clientWidth < 1100;
    t.root.updateWorldMatrix(true, true);
    amr.root.updateWorldMatrix(true, true);
    if (!t.robot) return { fit: t.root, azimuth: 98, elevation: 5, fov: 30, pad: 0.02, rect: narrow ? { x: 0.04, y: 0.1, w: 0.92, h: 0.42 } : { x: 0.2, y: 0.11, w: 0.6, h: 0.6 } };
    const box = i ? t.robot.apartBox().applyMatrix4(t.robot.root.matrixWorld) : t.robot.apartBox().applyMatrix4(amr.root.matrixWorld);
    return { fit: box, azimuth: 92, elevation: 20, fov: 30, pad: -0.06, rect: narrow ? { x: 0.05, y: 0.1, w: 0.9, h: 0.44 } : { x: 0.3, y: 0.09, w: 0.5, h: 0.84 } };
  };
  /** A closed robot is drawn without what is in it. */
  const shut = (r: Robot, on: boolean) => {
    let name = "";
    for (const p of r.parts) {
      name = p.label ?? name;
      p.object.visible = !on || !/motor|PCB|driver|encoder|ESP32|converter|BMS|holder/i.test(name);
    }
  };
  const api: Api = {
    open: (slug) => (opened = slug),
    pick(e) {
      const t = things[Math.round(u) - 1];
      if (!t || Math.abs(u - Math.round(u)) > 0.1) return null;
      return s.pick(e, [t.slug === "amr" ? amr.root : t.root]) && t.slug;
    },
  };
  const resize = () => {
    size = `${s.host.clientWidth}x${s.host.clientHeight}`;
    const layout = layoutFor(s.host.clientWidth, s.host.clientHeight);
    if (built !== size) {
      now.line.remove();
      now.plan.root.removeFromParent();
      now = build();
      at = now.park;
      speed = 0;
    }
    built = size;
    things.forEach(stand);
    cam.fly(layout.view, 0);
  };
  const measure = () => {
    widths = lines.map((l) => l.offsetWidth);
    for (const n of names) n.widths = n.lines.map((l) => l.offsetWidth);
  };
  measure();
  const watch = new ResizeObserver(measure);
  [...lines, ...names.flatMap((n) => n.lines)].forEach((l) => watch.observe(l));
  s.onDispose(() => watch.disconnect());

  let lidWas = 0;
  let at = s.reduceMotion ? now.park : now.from;
  let speed = 0, pitch = 0, parked = 0, laps = 0, turn = 0, seen = 1;
  resize();
  const front = amr.parts.slice(18, 19).concat(amr.parts.slice(20, 21)); // the front lid and its screws

  const corner = new THREE.Vector3();
  const place = (x: number, z: number) => {
    const p = s.project(corner.set(x, 0, z));
    return { x: p.x, y: p.y };
  };

  return {
    api,
    update(t: number, dt: number) {
      if (size !== `${s.host.clientWidth}x${s.host.clientHeight}`) resize();
      const { route, layout } = now;
      const screens = plain ? 0 : Math.min(RIDE, Math.max(0, -ride.getBoundingClientRect().top / window.innerHeight));
      // Critically damped behind the scroll, so a mouse wheel does not jerk it.
      const want = placeOf(screens), w = 9;
      if (Math.abs(want - u) > 2.5 || !dt) (u = want), (drift = 0);
      const gap = u - want, m = (drift + w * gap) * dt, k = Math.exp(-w * dt);
      u = want + (gap + m) * k;
      drift = (drift - w * m) * k;
      const stop = u < 0.6 ? -1 : u > 8.5 ? 8 : Math.floor(u + 0.4) - 1;
      if (stop !== told) api.onStop?.((told = stop));
      const here = Math.round(u) - 1;
      ride.toggleAttribute("data-moving", Math.abs(u - here - 1) > 0.12); // the painted name passes where the words stand
      if (u > 0.02) for (const i of [here, here + 1, here + 2]) fetchThing(i);
      ride.style.setProperty("--off", Math.min(1, screens * 5).toFixed(3));

      // Once, if nobody has scrolled: off the page at the lower right, in again from the left, and the whole lap.
      if (parked > 8 && !laps && window.scrollY < 8) {
        laps = 1;
        parked = 0;
      }
      const leaving = laps === 1;
      const end = leaving ? now.exit : now.park;
      const before = speed;
      const travelling = u > 0.004;
      if (travelling) {
        // The scroll drives now. The lap at the start is caught up quickly.
        const i = Math.min(LAST - 1, Math.floor(u));
        const goal = THREE.MathUtils.lerp(now.stands[i], now.stands[i + 1], u - i);
        const last = at;
        // The page was opened down here (Back from a project): it is already there.
        if (!laps && t < 1 && u > 0.9) at = goal;
        at = laps === 1 || at < now.park - 0.002 ? at + (goal - at) * (1 - Math.exp(-dt * 7)) : goal;
        if (Math.abs(goal - at) < 0.001) at = goal;
        speed = dt ? (Math.abs(at - last) * route.length) / dt : 0;
        laps = 2;
      } else if (t > 0.3 && at < end) {
        const bend = Math.min(Math.abs(route.at(at).curvature) / 0.9, 1);
        const top = SPEED * (1 - 0.25 * bend) * (window.scrollY > 40 && !leaving ? 2.5 : 1);
        const stop = Math.sqrt(2 * BRAKE * (end - at) * route.length) + 0.015;
        speed = Math.min(speed + PULL * dt, top, leaving ? top : stop);
        at = Math.min(end, at + (speed * dt) / route.length);
      } else speed = 0;
      if (!s.reduceMotion && at >= now.park && !leaving) parked += dt;
      seen += ((laps === 1 && at > now.exit * 0.94 ? 0 : 1) - seen) * (1 - Math.exp(-dt * 6));
      if (laps === 1 && at >= now.exit) {
        laps = 2;
        at = 0;
      }

      const pose = route.at(at);
      driveTo(amr, pose);
      // The body leans a little when it pulls away and when it stops.
      const lean = dt ? THREE.MathUtils.clamp(((speed - before) / dt) * 0.0032, -0.008, 0.008) : 0;
      pitch += (lean - pitch) * (1 - Math.exp(-dt * 7));
      amr.root.rotation.z = pitch;
      // At a stop: the thing opens, or the camera goes up to it.
      const open = opened !== null && things[here]?.slug === opened && Math.abs(u - here - 1) < 0.2;
      near = s.reduceMotion ? +open : Math.min(1, Math.max(0, near + (open ? dt : -dt) / 0.6));
      things.forEach((o, i) => {
        if (!o) return;
        o.root.visible = Math.abs(u - i - 1) < 1.1 && (near < 1 || i === here);
        if (!o.robot) return;
        const apart = Math.min(1, Math.max(0, o.apart + (open && i === here ? dt / 0.8 : -dt / 0.5)));
        if (apart !== o.apart) o.robot.set((o.apart = apart), { stagger: 0.5 });
        shut(o.robot, i > 0 && !apart);
        if (i && o.root.visible) o.robot.update(apart ? t : 0, dt);
      });
      ink.open.value = near;
      amr.update(t, dt);
      const lid = things[0]?.apart ? 0 : span(1 - Math.abs(u - 1), 0.86, 1);
      if (lid) for (const p of front) p.object.position.y = 0.26 * lid;
      else if (lidWas) for (const p of front) p.object.position.y = 0;
      lidWas = lid;
      const rest = here >= 0 && here < 8 ? 1 - span(Math.abs(u - here - 1), 0.05, 0.4) : 0;
      s.extent(1 + 1.3 * rest, { x: pose.x * (1 - rest * 0.8), z: pose.z - rest * 0.6 });
      s.key.position.copy(s.key.target.position).add(KEY); // lower and from the left, so the shadow lies beside the robot

      const driving = span(speed, 0.05, 0.9);
      now.line.done = pose.done;
      now.line.opacity = seen;
      now.plan.update(pose);
      now.plan.opacity = seen * (0.4 + 0.6 * driving);
      now.circle.visible = now.arc.visible = driving > 0.02;

      // Parked, the fan looks about, or towards the pointer.
      const aim = parked > 0.6 ? (Math.abs(s.pointer.x) + Math.abs(s.pointer.y) > 0.02 && !s.touch ? THREE.MathUtils.clamp(s.pointer.x * 0.9, -0.7, 0.7) : Math.sin(((parked - 0.6) / 6) * Math.PI * 2) * (s.host.clientWidth < 1100 ? 0.3 : 0.6)) : 0;
      turn += (aim - turn) * (1 - Math.exp(-dt * 2.2));
      fan.mesh.position.set(pose.x, 0.006, pose.z);
      fan.mesh.rotation.y = -pose.heading - turn;
      fan.uniforms.beam.value = s.reduceMotion ? 0.2 : ((t * 1.15) % 1.7) - SPREAD;

      const target = open ? `${here}` : "";
      if (open && target !== shown) cam.fly(upTo(here), 0.7);
      else if (!open && !plain) cam.path(now.views, u / LAST, near > 0 ? 0.35 : 0.03);
      shown = target;
      cam.sway(0.35 * span(t, 0, 1) * (1 - near));
      cam.update(dt);
      now.line.update();
      now.line.opacity = seen * (1 - 0.8 * near);
      // What lies behind is given back to the white of the page.
      const fog = s.scene.fog as THREE.Fog, floor = s.camera.position.y * 1.82;
      const away = THREE.MathUtils.lerp(floor, near && things[here] ? s.camera.position.distanceTo(corner.setFromMatrixPosition((here ? things[here]!.root : amr.root).matrixWorld)) : floor, near);
      fog.near = THREE.MathUtils.lerp(40, away + 2.2, span(u, 0.1, 0.8));
      fog.far = THREE.MathUtils.lerp(60, away + 5.5, span(u, 0.1, 0.8));
      const seenAhead = (z: number) => corner.set(0, 0, z).applyMatrix4(s.camera.matrixWorldInverse).z < -0.6;
      const first = u < 1 && seenAhead(layout.baselines[2] + 0.3);
      lines.forEach((l) => (l.style.visibility = first ? "" : "hidden"));
      if (first) {
        lay(lines, widths, layout, place);
        section.style.setProperty("--name", (1 - span(u, 0.35, 0.75)).toFixed(3));
      }
      names.forEach((n, i) => {
        const far = Math.abs(u - i - 1), z = zOf(i) + layout.stop.base;
        const on = far < 0.75 && near < 1 && seenAhead(z + 0.3);
        n.el.style.visibility = on ? "visible" : "hidden";
        if (!on) return;
        n.el.style.opacity = ((1 - span(far, 0.4, 0.75)) * (1 - near)).toFixed(3);
        const cap = Math.min(layout.stop.cap, (layout.stop.most * 140) / Math.max(...n.widths, 1));
        n.lines.forEach((l, j) => layLine(l, n.widths[j], layout.stop.left, z - (n.lines.length - 1 - j) * cap * 1.75, cap, layout.stretch, place));
      });
    },
  };
}
