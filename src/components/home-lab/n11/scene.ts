import * as THREE from "three";
import { ACCENT, cameraRig, cutaway, driveTo, flatMaterial, floorPlan, loadRobot, planRoute, span, type Studio, type View } from "../kit/three";
import { pathLine } from "../shell-a/path-line";
import { lay, layoutFor, SCALE, START } from "./floor";
import { house as buildHouse, merged, shut, type Thing } from "./house";
import { highlight } from "./light";
import { pace } from "./pace";
import { patrol as startPatrol, turned } from "./patrol";
import { spare } from "./spare";
import { clear, veil } from "./veil";

export interface Api {
  /** The place the AMR stands at, by project. */
  onStop?: (slug: string | null) => void;
  /** Pointer or focus on an entry: its place turns blue and the AMR waits. */
  point: (slug: string | null) => void;
  /** The warehouse goes dark and the lamp falls on a project; null brings the light back. */
  choose: (slug: string | null) => void;
  /** The project whose place is under the pointer. */
  pick: (e: { clientX: number; clientY: number }) => string | null;
}

const SPEED = 2.35, PULL = 2.8, BRAKE = 1.7; // m/s, m/s²
const RANGE = 2.1, SPREAD = 0.55; // the fan: metres, half its opening in radians
/** The lamp from the lower left over the name, so the shadow lies beside the robot; the studio's own in the warehouse. */
const LOW = new THREE.Vector3(-2.6, 3, 1.3), HIGH = new THREE.Vector3(-1.1, 3.4, 1.5);
const FLOOR = 4.15; // the radius the shadows cover in the warehouse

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
  spare.amr = amr.twin();
  s.onDispose(() => delete spare.amr);
  // All of it is built behind the still picture, so nothing is left to do while somebody scrolls. Nothing goes into the
  // scene before that: the canvas draws already, and would prepare each finish by itself, one after the other.
  const house = await buildHouse(s);
  amr.root.rotation.order = "YXZ";
  // By day a phone leaves the wheels and a lid, half the triangles, out of the robot's shadow: the body's covers theirs.
  const heavy: THREE.Mesh[] = [];
  if (s.touch) amr.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.castShadow && (m.geometry.index ?? m.geometry.attributes.position).count > 27_000) heavy.push(m);
  });
  for (const m of heavy) m.castShadow = false;
  const out = amr.apartBox(), closed = new THREE.Group();
  shut(amr, true);
  const solid = merged(amr.root, closed, true);
  amr.root.add(closed);
  s.scene.add(amr.root);
  const self: Thing = { slug: "amr", root: amr.root, robot: amr, cut: cutaway(amr, s, { color: new THREE.Color("#c9cfd8") }), veil: clear(), off: 0, apart: 0, out, closed, solid };
  veil(s, amr.root, self.veil);
  const fog = (s.scene.fog = new THREE.Fog(0xffffff, 40, 60));
  const fan = fanAhead(s);
  s.scene.add(fan.mesh);

  const section = s.host.parentElement!, ride = section.parentElement!, page = ride.closest<HTMLElement>(".n11")!, frame = s.host.querySelector("[data-frame]")!;
  const header = page.querySelector<HTMLElement>(".sa-header")!;
  /** Style is only worked out again for what has changed. */
  const tell = (e: HTMLElement, name: string, v: string) => e.style.getPropertyValue(name) !== v && e.style.setProperty(name, v);
  const lines = Array.from(section.querySelectorAll<HTMLElement>("h1 span"));
  const narrow = () => s.host.clientWidth < 900;

  /* ---------- the way: round the name and down to the warehouse ---------- */
  const build = () => {
    const layout = layoutFor(s.host.clientWidth, s.host.clientHeight);
    const route = planRoute(layout.route, { lookahead: 0.7, speed: SPEED });
    const line = pathLine(s, route);
    const plan = floorPlan(s, route, { width: 0.016 });
    const [drawn, circle, arc] = plan.root.children;
    drawn.visible = false; // the option draws its own line; the kit adds circle, arc and goal
    s.scene.add(line.mesh, plan.root);
    return { layout, route, line, plan, circle, arc, from: route.progressAt(layout.from), park: route.progressAt(layout.park), exit: route.progressAt(layout.exit) };
  };
  let now = build(), built = `${s.host.clientWidth}x${s.host.clientHeight}`;

  const whole = new THREE.Box3(new THREE.Vector3(-5.1, 0, -2.6), new THREE.Vector3(5.1, 2, 2.75));
  /** On a phone the camera stands closer and goes along with the AMR. */
  const close = new THREE.Box3(new THREE.Vector3(-2.3, 0, -2.6), new THREE.Vector3(2.3, 2.1, 2.7));
  for (const b of [whole, close]) for (const v of [b.min, b.max]) v.multiplyScalar(SCALE).setZ(v.z + START);
  const over = (target: [number, number, number], azimuth: number, elevation: number, distance: number, fov: number): View => {
    const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180], [x, y, z] = target;
    return { target: { x, y, z }, position: { x: x + distance * Math.cos(e) * Math.cos(a), y: y + distance * Math.sin(e), z: z + distance * Math.cos(e) * Math.sin(a) }, fov };
  };
  /** On a phone the first view slides along with the robot as soon as it drives off, so it never leaves the picture. */
  const start = (): View => {
    const { view, park } = now.layout;
    if (!narrow()) return view;
    const by = (amr.root.position.x - park.x) * span(u, 0, 0.15);
    return { ...view, target: { ...view.target, x: view.target.x + by }, position: { ...view.position, x: view.position.x + by } };
  };
  const views = (): View[] => [
    start(),
    narrow() ? over([amr.root.position.x - 0.3, 0.2, 7.9], 92, 38, 10, 34) : over([2, 0.2, 7.8], 88, 31, 9.5, 30),
    narrow() ? { fit: close, azimuth: 90, elevation: 32, fov: 12, pad: 0, rect: frame } : { fit: whole, azimuth: 90, elevation: 30, fov: 12, pad: 0.03, rect: frame },
  ];
  const cam = cameraRig(s, now.layout.view);
  /** How large the robot is at the warehouse, for the picture that takes over and for the end of the page: pixels to a metre.
   *  Asked of a camera of its own, so that a visitor who jumps past the warehouse gets it too. */
  const scout = { ...s, camera: new THREE.PerspectiveCamera() };
  const measure = () => {
    cameraRig(scout, views()[2]);
    const at = (x: number) => new THREE.Vector3(x, 0, START + 2.4).project(scout.camera).x;
    tell(page, "--robot", (((at(-2.2) - at(-3.2)) * s.host.clientWidth) / 2).toFixed(0));
  };

  /* ---------- the warehouse ---------- */
  const show = highlight(s, self);
  let fresh = 0; // the first frames draw all of it, unseen behind the camera
  const early: THREE.Object3D[] = [];
  house.root.traverse((o) => o.frustumCulled && early.push(o));
  early.forEach((o) => (o.frustumCulled = false));
  s.scene.add(house.root);
  show.house = house;
  const work = startPatrol(s, amr, house.root), quality = pace(s);
  const scrolled = () => Math.max(0, -ride.getBoundingClientRect().top / window.innerHeight);
  /** The project that is open already when the page comes back: its robot is there before the first frame, and nothing moves. */
  const left = () => ride.querySelector<HTMLElement>("[data-entry][aria-current]")?.dataset.entry ?? null;
  show.choose(left(), true);

  let arrived = false; // the camera of the last frame stood at the warehouse
  let widths = lines.map((l) => l.offsetWidth);
  const watch = new ResizeObserver(() => (widths = lines.map((l) => l.offsetWidth)));
  lines.forEach((l) => watch.observe(l));
  s.onDispose(() => watch.disconnect());

  /* ---------- on down the page: the robot leaves by the left and hands over to the picture that rides on the path ---------- */
  const rider = page.querySelector<HTMLElement>(".rider"), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0));
  const road = (): [number, number][] => {
    const { x: px, y: py } = s.pointer, w = s.host.clientWidth, h = s.host.clientHeight;
    s.pointer.set(0, 0); // as the camera stands once it no longer leans
    cam.update(0);
    const x = rider!.getBoundingClientRect().left - s.host.getBoundingClientRect().left, stop = h - parseFloat(getComputedStyle(page).getPropertyValue("--lift"));
    // On a phone the camera still slides along to the left end while the robot drives there.
    const slide = narrow() ? -3.1 * SCALE - (close.min.x + close.max.x) / 2 : 0;
    const points = [stop - 0.13 * h, stop - 0.065 * h, stop, h + 60].map((y): [number, number] => {
      ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), s.camera);
      const p = ray.ray.intersectPlane(ground, corner)!;
      return [p.x + slide, p.z];
    });
    s.pointer.set(px, py);
    cam.update(0);
    return points;
  };

  let clock = 0;
  let u = 0, drift = 0; // the scroll: 0 over the name, 1 in the warehouse
  let at = s.reduceMotion ? now.park : now.from, speed = 0, pitch = 0, parked = 0, laps = 0, turn = 0, seen = 1;
  let working = false, settling = 0, was = "", pointed: string | null = null, told: string | null = null;
  const gap = { x: 0, z: 0, heading: 0 }; // on the way back up: from where it was at work to the path
  const corner = new THREE.Vector3(), middle = new THREE.Vector3();
  const place = (x: number, z: number) => {
    const p = s.project(corner.set(x, 0, z));
    return { x: p.x, y: p.y };
  };

  measure();

  const api: Api = {
    point(slug) {
      pointed = slug;
    },
    choose: (slug) => show.choose(slug, false),
    pick: (e) => (u > 0.9 && !show.chosen ? house.pick(e) : null),
  };

  return {
    api,
    update(t: number, dt: number) {
      clock = t;
      quality(t);
      const size = `${s.host.clientWidth}x${s.host.clientHeight}`;
      if (built !== size) {
        built = size;
        now.line.remove();
        now.plan.root.removeFromParent();
        now = build();
        measure();
        at = u > 0.5 ? 1 : now.park;
        speed = 0;
        was = "";
      }
      const { route, layout } = now;
      const screens = scrolled();
      // Critically damped behind the scroll, so a mouse wheel does not jerk it.
      const want = s.reduceMotion ? +(screens > 0.5) : span(screens, 0.03, 0.97), w = 8;
      const stage = ride.getBoundingClientRect().bottom / window.innerHeight;
      // The page's own robot is on its path by now: this one has left, however quickly somebody came past here.
      const past = !!rider && !s.reduceMotion && !show.chosen && stage < 0.62;
      const jump = !dt || s.reduceMotion || past || (t < 1 && want > 0.9 && !working);
      if (jump) (u = want), (drift = 0);
      const lag = u - want, m = (drift + w * lag) * dt, f = Math.exp(-w * dt);
      u = want + (lag + m) * f;
      drift = (drift - w * m) * f;
      if (Math.abs(want - u) < 5e-4) u = want;
      tell(ride, "--words", (narrow() ? span(u, 0.7, 0.88) : span(u, 0.72, 0.95)).toFixed(3));
      ride.toggleAttribute("data-there", u > (narrow() ? 0.78 : 0.8));

      /* ---------- the robot on its way ---------- */
      if (parked > 8 && !laps && window.scrollY < 8) {
        // Once, if nobody has scrolled: off the page at the lower right, in again from the left, and the whole lap.
        laps = 1;
        parked = 0;
      }
      const leaving = laps === 1, end = leaving ? now.exit : now.park, before = speed;
      if (jump && u > 0.9) at = 1;
      else if (u > 0.004) {
        // The scroll drives now; the robot has a top speed, so after a jump it comes in a moment later.
        const goal = THREE.MathUtils.lerp(now.park, 1, u), most = (13 * dt) / route.length, from = at;
        at += THREE.MathUtils.clamp((goal - at) * (1 - Math.exp(-dt * (laps === 1 || at < now.park - 0.002 ? 7 : 20))), -most, most);
        if (Math.abs(goal - at) < 0.0005) at = goal;
        speed = dt ? (Math.abs(at - from) * route.length) / dt : 0;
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

      /* ---------- at work ---------- */
      if (!working && u === 1 && at === 1) {
        working = true;
        work.start(pose);
      } else if (working && u < 0.985) {
        working = false;
        const p = work.at;
        Object.assign(gap, { x: p.x - pose.x, z: p.z - pose.z, heading: turned(pose.heading, p.heading) });
        work.leave();
      }
      const night = show.night, look = show.look;
      const exit = s.reduceMotion || !rider ? 0 : span(screens, 1.03, 1.29);
      settling += (+working - settling) * (1 - Math.exp(-dt * 5));
      if (s.reduceMotion) settling = +working;
      if (working) {
        if (jump && look !== null) work.turnTo(look);
        // The way out is measured through the camera, so it waits until that stands at the warehouse.
        work.update(dt, (!!pointed && !exit) || !!show.chosen || night > 0 || (!!exit && !arrived), look, 1 - night, exit, road, stage < 0.62);
      } else {
        const k = Math.exp(-dt * 6);
        gap.x *= k;
        gap.z *= k;
        gap.heading *= k;
        driveTo(amr, { ...pose, x: pose.x + gap.x, z: pose.z + gap.z, heading: pose.heading + gap.heading });
      }
      const spot = amr.root.position;
      // The body leans a little when it pulls away and when it stops.
      const lean = dt && !working ? THREE.MathUtils.clamp(((speed - before) / dt) * 0.0032, -0.008, 0.008) : 0;
      pitch += (lean - pitch) * (1 - Math.exp(-dt * 7));
      amr.root.rotation.z = pitch;
      const gone = working && work.out && !show.chosen;
      rider?.toggleAttribute("data-in", !gone && stage > 0.62);
      const here = working && !show.chosen ? work.here : null;
      if (here !== told) api.onStop?.((told = here));
      house.mark((slug) => slug === here || slug === pointed || (working && work.near(slug)), dt);
      if (++fresh === 3) early.forEach((o) => (o.frustumCulled = true));
      house.root.visible = u > 0.02 || fresh < 3;

      /* ---------- the light ---------- */
      show.update(t, dt, { key: 1, env: 1, rim: 1, shadow: THREE.MathUtils.lerp(2, 1.15, span(u, 0.4, 0.9)) });
      if (gone || past) amr.root.visible = false;
      amr.update(t, dt);
      const wide = span(u, 0.25, 0.65), radius = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, FLOOR + 0.9 * exit, wide), 2.4, night);
      const at0 = show.chosen ? show.chosen.root.getWorldPosition(middle) : middle.set(0, 0, START);
      s.extent(radius, { x: THREE.MathUtils.lerp(THREE.MathUtils.lerp(spot.x, -0.9 * exit, wide), at0.x, night), z: THREE.MathUtils.lerp(THREE.MathUtils.lerp(spot.z, START, wide), at0.z, night) });
      s.key.position.copy(LOW).lerp(HIGH, wide).multiplyScalar(radius).add(s.key.target.position);
      for (const m of heavy) m.castShadow = night === 1;
      if (s.touch && night === 1) {
        // A phone draws one shadow at night, the lamp's; extent() above opens this one again with the light.
        s.key.shadow.camera.far = s.key.shadow.camera.near + 0.01;
        s.key.shadow.camera.updateProjectionMatrix();
      }

      const driving = span(speed, 0.05, 0.9), last = 1 - span(u, 0.86, 1);
      now.line.done = pose.done;
      now.plan.update(pose);
      now.plan.opacity = seen * (0.4 + 0.6 * driving) * last;
      now.circle.visible = now.arc.visible = driving > 0.02;
      now.plan.root.visible = last > 0;
      // Parked, the fan looks about, or towards the pointer.
      const aim = parked > 0.6 && u < 0.1 ? (Math.abs(s.pointer.x) + Math.abs(s.pointer.y) > 0.02 && !s.touch ? THREE.MathUtils.clamp(s.pointer.x * 0.9, -0.7, 0.7) : Math.sin(((parked - 0.6) / 6) * Math.PI * 2) * (s.host.clientWidth < 1100 ? 0.3 : 0.6)) : 0;
      turn += (aim - turn) * (1 - Math.exp(-dt * 2.2));
      fan.mesh.position.set(spot.x, 0.006, spot.z);
      fan.mesh.rotation.y = amr.root.rotation.y - turn;
      fan.mesh.visible = last > 0;
      fan.uniforms.opacity.value = last;
      fan.uniforms.beam.value = s.reduceMotion ? 0.2 : ((t * 1.15) % 1.7) - SPREAD;

      /* ---------- the camera ---------- */
      const x = THREE.MathUtils.clamp(spot.x, -3.1 * SCALE, 3.1 * SCALE), by = (x - (close.min.x + close.max.x) / 2) * (jump ? 1 : 1 - Math.exp(-dt * 1.8));
      close.min.x += by;
      close.max.x += by;
      const target = show.chosen ? show.chosen.slug : "";
      if (target && target !== was) cam.fly(show.view(), t < 1 ? 0 : was ? 0.6 : 0.85);
      else if (!target) cam.path(views(), u, jump ? 0 : night > 0 ? 0.6 : 0.04);
      was = target;
      cam.sway(0.35 * span(t, 0, 1) * (1 - night) * (1 - Math.min(1, exit * 4)));
      cam.update(dt);
      arrived = u > 0.995 && !night;
      now.line.opacity = seen * (1 - 0.72 * settling) * (1 - night) * (working ? 1 - span(exit, 0, 0.25) : 1);
      now.line.update();
      work.draw();
      show.draw();
      tell(ride, "--night", night.toFixed(3));
      tell(header, "--night", night.toFixed(3));
      page.toggleAttribute("data-night", night > 0.5 && ride.getBoundingClientRect().bottom > 56);

      // What lies behind is given back to the white of the page.
      const away = s.camera.position.distanceTo(corner.set(0, 0, START)), k = span(u, 0.25, 0.75);
      const floor = s.camera.position.y * 1.82;
      fog.near = THREE.MathUtils.lerp(THREE.MathUtils.lerp(40, floor + 3, span(u, 0.02, 0.2)), away + 2.4, k);
      fog.far = THREE.MathUtils.lerp(THREE.MathUtils.lerp(60, floor + 7, span(u, 0.02, 0.2)), away + 5, k);
      const first = u < 0.8 && corner.set(0, 0, layout.baselines[2] + 0.3).applyMatrix4(s.camera.matrixWorldInverse).z < -0.6;
      lines.forEach((l) => (l.style.visibility = first ? "" : "hidden"));
      if (first) {
        lay(lines, widths, layout, place);
        section.style.setProperty("--name", (1 - span(u, 0.3, 0.6)).toFixed(3));
      }
    },
  };
}
