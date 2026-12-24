import * as THREE from "three";
import { block, cameraRig, cutaway, loadRobot, panel, span, spotlight, studioMaterials, type Robot, type Studio, type View } from "../kit/three";

export interface Api {
  /** The stop the light is slow over, or -1. */
  onStop?: (i: number) => void;
  /** Sends the light to a stop and keeps it there; -1 lets it go on. */
  visit: (i: number) => void;
  /** Puts the light on one of the eight projects. `inside` goes up to it: a robot comes apart, a screen fills the view. */
  choose: (slug: string, inside: boolean) => void;
  /** The project under the pointer: the light leans towards it. */
  lean: (slug: string | null) => void;
  /** The project whose thing is under the pointer. */
  pick: (e: { clientX: number; clientY: number }) => string | null;
}
/** The row at night, in the order of the data; a picture stands there as a screen. */
const ROW: { slug: string; image?: string; width?: number; robot?: "line-follower" | "rc" }[] = [
  { slug: "amr" },
  { slug: "kai-rams", image: "/images/kai-rams.webp", width: 1.25 },
  { slug: "gizantara", image: "/images/gizantara-landing.webp", width: 1.25 },
  { slug: "tautin", image: "/images/tautin-landing.webp", width: 1.25 },
  { slug: "rw25-cimahi", image: "/images/pharmindo.webp", width: 0.5 },
  { slug: "bojong-travel", image: "/images/bojong-travel.webp", width: 1.25 },
  { slug: "agv-line-follower", robot: "line-follower" },
  { slug: "rc-iot", robot: "rc" },
];
const GAP = 1.65, TURN = -Math.PI / 4;
const STOPS = ["Controller PCB", "Motor driver", "DC motor", "12 V battery"];
/** The studio, and the room once its light has gone down. */
const DAY = { key: 1, env: 1, rim: 1, shadow: 1 }, DUSK = { key: 0.62, env: 0.68, rim: 1.2, shadow: 1.5 };
const NIGHT = { key: 0.3, env: 0.5, rim: 0.9, shadow: 1.2 };
/** A robot that is open at night: enough light to tell its boards from its lids. */
const BENCH = { key: 0.9, env: 0.95, rim: 1.2, shadow: 1.2 };
type Room = typeof DAY;
const mix = (a: Room, b: Room, k: number): Room => ({
  key: THREE.MathUtils.lerp(a.key, b.key, k),
  env: THREE.MathUtils.lerp(a.env, b.env, k),
  rim: THREE.MathUtils.lerp(a.rim, b.rim, k),
  shadow: THREE.MathUtils.lerp(a.shadow, b.shadow, k),
});
const TOUR = 6, AGAIN = 9;

export default async function scene(s: Studio) {
  const amr = await loadRobot("amr", s);
  amr.set(0);
  s.scene.add(amr.root);
  s.extent(1.15);
  const ride = s.host.parentElement!, section = ride.querySelector<HTMLElement>(".first")!, page = ride.closest(".n05")!;
  const cut = cutaway(amr, s, { color: new THREE.Color("#c9cfd8") });
  /** Where the lamp hangs from what it lights: over the shoulder by day, high above the row at night. */
  const over = new THREE.Vector3(), HERO = new THREE.Vector3(1, 1.9, 1.5), ABOVE = new THREE.Vector3(-0.6, 4.2, 2.2);
  const lamp = spotlight(s, { from: over.copy(HERO), pool: 1 });
  const disc = s.scene.children[s.scene.children.length - 1]; // the kit's light on the floor: for the night only

  const phone = () => s.host.clientWidth < 900;
  const view = (): View =>
    phone()
      ? { fit: amr, azimuth: 42, elevation: 17, fov: 30, pad: 0, rect: { x: 0.06, y: s.host.clientWidth < 600 ? 0.285 : 0.33, w: 0.88, h: s.host.clientWidth < 600 ? 0.46 : 0.5 } }
      : { position: { x: 1.34, y: 0.62, z: 1.36 }, target: { x: 0, y: 0.26, z: 0 }, fov: 33, shift: { x: 0.17, y: 0.17 } };
  const cam = cameraRig(s, view());
  let size = "";

  const body = new THREE.Box3(new THREE.Vector3(-0.4, 0.06, -0.21), new THREE.Vector3(0.4, 0.23, 0.21));
  const stops = STOPS.map((n) => amr.part(n).anchor());
  const onScreen = stops.map(() => new THREE.Vector2());
  const rest = new THREE.Vector2(), goal = new THREE.Vector2(), lens = new THREE.Vector2(), drift = new THREE.Vector2();
  const outline = new THREE.Box2(), near = new THREE.Box2();
  const measure = () => {
    stops.forEach((p, i) => {
      const { x, y } = s.project(p);
      onScreen[i].set(x, y);
    });
    outline.makeEmpty();
    for (const x of [body.min.x, body.max.x]) for (const y of [body.min.y, body.max.y]) for (const z of [body.min.z, body.max.z]) {
      const p = s.project(hit.set(x, y, z));
      outline.expandByPoint(goal.set(p.x, p.y));
    }
    if (phone()) rest.copy(onScreen[2]).add(goal.set(-0.03 * s.host.clientWidth, -0.02 * s.host.clientHeight));
    else rest.set(0.701 * s.host.clientWidth, 0.69 * s.host.clientHeight);
  };
  const ray = new THREE.Raycaster();
  const hit = new THREE.Vector3(), aim = new THREE.Vector3(0.1, 0.2, 0);
  const curve = new THREE.CatmullRomCurve3([], true, "centripetal");
  const track = () => {
    curve.points = [...onScreen, rest].map((p) => new THREE.Vector3(p.x, p.y, 0));
  };

  /* The visitor's hand: a mouse, or a finger drawn sideways (the lens then sits above it, where it can be seen). */
  let hand: { x: number; y: number } | null = null, idle = 99, visiting = -1;
  const onMove = (e: PointerEvent) => {
    const r = s.host.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top - (e.pointerType === "mouse" ? 0 : 70);
    if (y > r.height) return;
    // Near the robot only: over the name the light would have nothing to show.
    hand = near.copy(outline).expandByScalar(radius).containsPoint(goal.set(x, y)) ? { x, y } : null;
    idle = 0;
  };
  const onLeave = () => (hand = null);
  section.addEventListener("pointermove", onMove, { passive: true });
  section.addEventListener("pointerleave", onLeave);
  s.onDispose(() => {
    section.removeEventListener("pointermove", onMove);
    section.removeEventListener("pointerleave", onLeave);
  });

  /* ---------- the row of eight ---------- */
  type Thing = { slug: string; x: number; root: THREE.Object3D; box: THREE.Box3; apartBox?: THREE.Box3; robot?: Robot; cut?: ReturnType<typeof cutaway>; dim?: (v: number) => void; lit: number; apart: number; gone: number };
  const things: (Thing | undefined)[] = ROW.map(() => undefined);
  const add = (i: number, t: Omit<Thing, "x" | "box" | "lit" | "apart" | "gone" | "slug">) => {
    t.root.position.x = i * GAP;
    t.root.updateWorldMatrix(true, true);
    things[i] = {
      ...t,
      slug: ROW[i].slug,
      x: i * GAP,
      box: t.robot ? t.robot.box.clone().applyMatrix4(t.root.matrixWorld) : new THREE.Box3().setFromObject(t.root),
      apartBox: t.robot?.apartBox().applyMatrix4(t.root.matrixWorld),
      lit: 0,
      apart: 0,
      gone: 0,
    };
  };
  amr.root.rotation.y = TURN;
  add(0, { root: amr.root, robot: amr, cut });
  amr.root.rotation.y = 0;
  let asked = false;
  /** The other seven: once the first screen stands, or at the first scroll on a phone. */
  const fetchRow = () => {
    if (asked) return;
    asked = true;
    ROW.forEach(async (r, i) => {
      if (r.image) {
        const p = await panel(s, { image: r.image, width: r.width! });
        const root = new THREE.Group(), dark = studioMaterials(s).graphite;
        p.root.rotation.y = -Math.PI / 2;
        p.root.position.y = 0.28;
        root.add(p.root, block(0.05, 0.3, 0.03, dark, [0, 0.15, -0.03], 0.006), block(0.34, 0.014, 0.2, dark, [0, 0.007, -0.03], 0.006));
        s.scene.add(s.shadows(root));
        add(i, { root, dim: p.lit });
      } else if (r.robot) {
        const robot = await loadRobot(r.robot, s);
        robot.root.scale.setScalar(3.6);
        robot.root.rotation.y = TURN;
        s.scene.add(robot.root);
        add(i, { root: robot.root, robot, cut: cutaway(robot, s, { color: new THREE.Color("#c9cfd8") }) });
      }
    });
  };
  if (!s.touch) window.setTimeout(fetchRow, 3500);
  /** A closed robot is drawn without what is in it. */
  const shut = (r: Robot, on: boolean) => {
    let name = "";
    for (const p of r.parts) {
      name = p.label ?? name;
      p.object.visible = !on || !/Gearbox|motor|V battery|PCB|Raspberry|driver|encoder|ESP32|converter|BMS|holder/i.test(name);
    }
  };
  let chosen = 0, inside = false, leaning = -1, since = 9, was = "", from = 0, lampFrom = 0, close = 0;
  const start = things[0]!.box.clone(), frame = start.clone();
  const index = (slug: string | null) => ROW.findIndex((r) => r.slug === slug);
  /** 0 to 1 at `seconds` after the last choice. */
  const after = (seconds: number) => (s.reduceMotion ? 1 : span(since, 0, seconds));
  const boxOf = (i: number) => things[i]?.box ?? new THREE.Box3(new THREE.Vector3(i * GAP - 0.6, 0, -0.2), new THREE.Vector3(i * GAP + 0.6, 0.9, 0.2));
  const row = (x: number): View => {
    if (phone()) return { fit: frame, azimuth: 88, elevation: 11, fov: 30, pad: 0.04, rect: { x: 0.07, y: 0.115, w: 0.86, h: 0.36 } };
    const back = 4.1 * Math.max(1, 1.5 / (s.host.clientWidth / s.host.clientHeight));
    return { position: { x: x + 0.1, y: 1, z: back }, target: { x, y: 0.5, z: 0 }, fov: 30, shift: { x: 0.13, y: -0.04 } };
  };
  const upTo = (i: number): View => {
    const t = things[i]!;
    const rect = phone() ? { x: 0.05, y: 0.1, w: 0.9, h: 0.38 } : t.robot ? { x: 0.4, y: 0.1, w: 0.56, h: 0.82 } : { x: 0.37, y: 0.175, w: 0.6, h: 0.62 };
    return { fit: t.apartBox ?? t.box, azimuth: 90, elevation: t.robot ? 14 : 1, fov: 24, pad: !t.robot ? 0.02 : phone() ? -0.02 : -0.12, rect };
  };
  const pins = Array.from(ride.querySelectorAll<HTMLElement>("[data-pin]"));
  const go = (now: number, on: boolean, dt: number, seconds: number) => (s.reduceMotion ? +on : Math.min(1, Math.max(0, now + ((on ? 1 : -1) * dt) / seconds)));

  const api: Api = {
    visit: (i) => (visiting = i),
    choose(slug, into) {
      const i = index(slug);
      if (i !== chosen) {
        from = THREE.MathUtils.lerp(from, chosen * GAP, after(0.7));
        lampFrom = THREE.MathUtils.lerp(lampFrom, chosen * GAP, after(0.42));
        start.copy(frame);
        chosen = i;
        since = 0;
        fetchRow();
      }
      inside = into;
    },
    lean: (slug) => (leaning = index(slug)),
    pick(e) {
      const all = things.filter((t): t is Thing => !!t);
      const hit = s.pick(e, all.map((t) => t.root));
      return all.find((t) => t.root === hit)?.slug ?? null;
    },
  };
  let nudge = 0, told = -1, clock = s.reduceMotion ? 1e3 : 0, tour = 0, radius = 0;
  const p = new THREE.Vector3();

  return {
    api,
    update(time: number, dt: number) {
      if (size !== `${s.host.clientWidth}x${s.host.clientHeight}`) {
        size = `${s.host.clientWidth}x${s.host.clientHeight}`;
        cam.fly(view(), 0);
      }
      if (!s.reduceMotion) clock += dt;
      /* The scroll: the dark ground comes up from below like an edge; the row then leaves with the page. */
      const scrolled = Math.max(0, -ride.getBoundingClientRect().top / window.innerHeight);
      const into = s.reduceMotion ? +(scrolled > 0.5) : span(scrolled, 0.08, 0.6);
      const night = into, wipe = s.reduceMotion ? into : Math.min(1, Math.max(0, (scrolled - 0.06) / 0.5));
      ride.style.setProperty("--in", Math.min(1, scrolled * 4).toFixed(3));
      ride.style.setProperty("--night", night.toFixed(3));
      ride.style.setProperty("--words", span(scrolled, 0.6, 0.8).toFixed(3)); // not before the pane stands clear of the robot
      ride.style.setProperty("--wipe", wipe.toFixed(4));
      page.toggleAttribute("data-night", wipe >= 1 && ride.getBoundingClientRect().bottom > 56);
      if (scrolled > 0.05) fetchRow();
      if (into > 0) clock = Math.max(clock, 9); // no opening once the visitor is on the way
      since += dt;
      const open = inside && !!things[chosen];
      close = go(close, open, dt, 0.6);
      const x = THREE.MathUtils.lerp(from, chosen * GAP, after(0.7));
      frame.min.lerpVectors(start.min, boxOf(chosen).min, after(0.7));
      frame.max.lerpVectors(start.max, boxOf(chosen).max, after(0.7));
      amr.root.rotation.y = TURN * into;
      things.forEach((t, i) => {
        if (!t) return;
        const on = i === chosen;
        // What has been chosen before moves out to the left: the names and the words stand there.
        t.gone = go(t.gone, i < chosen, dt, 0.6);
        t.root.position.x = t.x - 2.6 * span(t.gone, 0, 1) + (on ? 0 : Math.sign(i - chosen) * 3 * close);
        t.root.visible = into === 0 ? i === 0 : Math.abs(t.x - x) < (phone() ? 1.5 : 4.4) && (on || close < 1);
        // A screen comes on like a lamp: up, one short dip, up.
        t.lit = go(t.lit, on, dt, 0.4);
        const dip = t.lit > 0.45 && t.lit < 0.6 ? 0.55 : 1;
        t.dim?.(THREE.MathUtils.lerp(1, Math.max(i === leaning ? 0.55 : 0.32, 0.32 + 0.68 * t.lit * dip), night));
        if (!t.robot) return;
        const apart = go(t.apart, open && on, dt, open ? 0.8 : 0.5);
        if (apart !== t.apart) t.robot.set((t.apart = apart), { stagger: 0.5 });
        shut(t.robot, into > 0 && !on);
        t.robot.update(t.apart || i === 0 ? time : 0, dt);
      });
      const settle = span(clock, 2, 5);
      cam.offset.azimuth = (2.2 * (1 - span(clock, 0, 3.4)) + settle * 1.1 * Math.sin((clock / 16) * Math.PI * 2)) * (1 - into);
      cam.sway(0.35 * settle);
      const place = open ? `${chosen}` : "";
      if (open && place !== was) cam.fly(upTo(chosen), 0.7);
      else if (!open) cam.path([view(), row(x)], into, close > 0 ? 0.35 : 0.04);
      was = place;
      cam.update(dt);
      measure();
      track();

      const dusk = span(clock, 0.6, 1.8);
      const room = mix(DAY, DUSK, dusk);
      s.light(mix(room, mix(NIGHT, BENCH, things[chosen]?.robot ? close : 0), into), 0);

      // Its own way round: the four stops, then the resting place. Slow over each of them. Later one stop at a time.
      idle += dt;
      const away = !hand || (idle > 1.6 && !outline.containsPoint(goal.set(hand.x, hand.y)));
      const taken = visiting >= 0 || !away;
      if (s.reduceMotion) tour = TOUR;
      else if (!taken) tour += clock > 2.6 ? dt : 0;
      let stop = -1;
      const n = STOPS.length + 1;
      if (visiting >= 0) {
        goal.copy(onScreen[visiting]);
        stop = visiting;
      } else if (!away) goal.set(hand!.x, hand!.y);
      else {
        let f = 0; // place on the curve: 0 to 3 the stops, 4 the resting place
        if (tour < TOUR) f = (tour / TOUR) * STOPS.length;
        else {
          // Every nine seconds to the next stop and back.
          const lap = Math.floor((tour - TOUR) / AGAIN), u = (tour - TOUR) % AGAIN;
          const go = span(u, 4.4, 5.8) * (1 - span(u, 7.4, 8.8));
          const to = lap % STOPS.length;
          goal.copy(rest).lerp(onScreen[to], go);
          if (go > 0.6) stop = to;
          f = -1;
        }
        if (f >= 0) {
          const nearest = Math.round(f);
          if (nearest < STOPS.length && Math.abs(f - nearest) < 0.36) stop = nearest;
          const slow = f - (0.72 / (Math.PI * 2)) * Math.sin(f * Math.PI * 2);
          curve.getPoint((slow / n) % 1, p);
          goal.set(p.x, p.y);
        }
      }
      if (away) {
        goal.x = Math.min(goal.x, s.host.clientWidth - radius * 0.9);
        goal.y = Math.min(goal.y, s.host.clientHeight - radius - 12);
      }
      if (s.reduceMotion || clock < 1.9) stop = visiting;
      if (stop !== told) api.onStop?.((told = stop));

      // Critically damped: 220 ms behind the hand, almost none behind its own route.
      if (clock < 1.7 || (s.reduceMotion && away)) lens.copy(goal), drift.set(0, 0);
      const w = taken ? 9 : 6, step = Math.min(dt, 0.05), k = Math.exp(-w * step);
      for (const c of ["x", "y"] as const) {
        const gap = lens[c] - goal[c], m = (drift[c] + w * gap) * step;
        lens[c] = goal[c] + (gap + m) * k;
        drift[c] = (drift[c] - w * m) * k;
      }
      const { clientWidth: W, clientHeight: H } = s.host;
      const u = Math.min(1, Math.max(0, (clock - 1.6) / 0.6)) * (1 - span(scrolled, 0.02, 0.3));
      radius = (phone() ? 88 : Math.min(240, Math.max(150, W * 0.14))) * (1 - (1 - u) ** 4);
      // At night the lens is where the lamp is: on the chosen robot, once the light has arrived.
      const t = things[chosen];
      let opening: ReturnType<typeof cutaway> | undefined = cut;
      if (into > 0.5) {
        opening = t?.cut;
        radius = 0;
        if (t?.robot && !t.apart) {
          const middle = t.box.getCenter(p), wide = chosen ? 0.4 : 0.36;
          if (!chosen) middle.y = 0.17;
          const at = s.project(middle);
          lens.set(at.x, at.y);
          const pixels = (wide * H) / (2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(middle));
          radius = pixels * (s.reduceMotion ? 1 : span(since, 0.3, 0.75)) * night;
        }
      }
      const nx = (lens.x / W) * 2 - 1, ny = 1 - (lens.y / H) * 2;
      things.forEach((o) => o?.cut && o.cut !== opening && o.cut.off());
      if (radius > 0.5) opening?.circle(nx, ny, radius / (H / 2));
      else opening?.off();
      ride.style.setProperty("--dusk", dusk.toFixed(3));
      ride.style.setProperty("--lx", `${lens.x.toFixed(1)}px`);
      ride.style.setProperty("--ly", `${lens.y.toFixed(1)}px`);
      ride.style.setProperty("--lr", `${radius.toFixed(1)}px`);

      // The lamp hangs above the shoulder and points at what the lens looks at.
      ray.setFromCamera(new THREE.Vector2(nx, ny), s.camera);
      if (!ray.ray.intersectBox(body, hit)) {
        ray.ray.closestPointToPoint(body.getCenter(p), hit);
        body.clampPoint(hit, hit);
      }
      aim.lerp(hit, 1 - Math.exp(-dt * 10));
      const metres = (radius / H) * 2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(aim);
      disc.visible = into > 0.5;
      s.key.shadow.autoUpdate = into < 1 || close > 0; // the studio lamp is out: only the spotlight's shadow is drawn
      if (into > 0.5) {
        // The lamp runs ahead of the camera, and leans to what the pointer is on.
        const to = THREE.MathUtils.lerp(lampFrom, chosen * GAP, after(0.42));
        nudge += ((leaning >= 0 && leaning !== chosen && !inside ? (leaning - chosen) * GAP * 0.3 : 0) - nudge) * (1 - Math.exp(-dt * 8));
        over.copy(ABOVE);
        lamp.light.penumbra = 0.45;
        aim.set(to + nudge, 0.15, 0);
        // A screen up close is its own light; a robot gets the lamp.
        lamp.aim(aim, Math.min(0.72, 0.18 + (frame.max.x - frame.min.x) * 0.5), (things[chosen]?.robot ? 4.6 : 0.8 * (1 - close)) * span(into, 0.5, 1) * night);
        s.extent(2.6, { x, z: 0 });
      } else {
        over.copy(HERO);
        lamp.light.penumbra = 0.9;
        lamp.aim(aim, Math.max(metres, 0.01) * 1.25, 2.6 * u);
        s.extent(1.15);
      }
      // The names of an open robot's parts, once they are out.
      pins.forEach((el) => {
        const part = t?.robot && t.slug === el.dataset.robot && t.apart > 0.95 && t.robot.parts.find((q) => q.label?.startsWith(el.dataset.pin!));
        el.style.opacity = part ? "1" : "0";
        if (!part) return;
        const at = s.project(part.anchor());
        el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      });
    },
  };
}
