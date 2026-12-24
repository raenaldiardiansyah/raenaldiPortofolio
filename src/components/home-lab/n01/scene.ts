import * as THREE from "three";
import { ACCENT, cameraRig, hang, loadRobot, panel, span, type Robot, type Studio, type View } from "../kit/three";

/** Where each part hangs, in the model's own order: x, y in a 1440 x 900 stage, metres towards the camera, turn, and
 *  the point its way home bends through. The chassis, the mast and the LiDAR keep the middle axis. */
type Hang = [x: number, y: number, d: number, turn?: [number, number, number], via?: [number, number]];
/** Round the name, when the page opens. */
const HANG: Hang[] = [
  [720, 760, 0], // chassis
  [250, 620, 0.9, [0, 0.6, 0.2]], // tow hitch
  [545, 850, 0.9], [930, 850, 0.9], // casters
  [110, 655, 1.4, [0, 0.5, 0.1]], [1330, 690, 1, [0, -0.5, 0]], // drive wheels
  [395, 720, 1.1, [0, 0.5, 0]], [1120, 770, 1, [0, -0.4, 0]], // gearboxes
  [455, 610, 0.9, [0, 0.5, 0]], [1010, 655, 0.7, [0, -0.4, 0]], // motors
  [118, 170, 1, [0.1, 0.5, 0.15], [520, 200]], [300, 300, 0.7, [0.1, 0.3, -0.1], [560, 330]], [1350, 300, 0.9, [0.1, -0.4, 0.1], [860, 300]], // batteries
  [1190, 620, 0.2, [0.3, 0, 0.1], [850, 600]], // electronics plate
  [1062, 194, 2.05, [0.9, 0.3, 0.3]], // controller PCB
  [545, 330, 1.2, [0.6, 0.2, 0]], // motor drivers
  [470, 150, 1.9, [0.8, 0.4, -0.3]], // Raspberry Pi
  [285, 170, -0.2, [0.55, 0.3, 0.2], [560, 210]], [1290, 145, 0.1, [0.3, -0.3, -0.2], [760, 140]], // lids
  [620, 120, 0.4], [850, 110, 0.4], // screws
  [720, 470, 0.1], [575, 480, 0.3, [0, 0, -0.2]], [868, 480, 0.3, [0, 0, 0.2]], // mast, struts
  [925, 330, 0.9, [0, -0.3, 0.1]], // Kinect
  [720, 86, 0.5], // LiDAR
];
/** In a tidier column, in the work section; the web projects hang on its right. */
const SHELF: Hang[] = [
  [640, 760, 0], [430, 700, 0.6, [0, 0.6, 0.2]], [545, 850, 0.5], [770, 850, 0.5],
  [440, 790, 1, [0, 0.5, 0.1]], [860, 730, 0.8, [0, -0.5, 0]], [405, 610, 0.8, [0, 0.5, 0]], [880, 610, 0.8, [0, -0.4, 0]],
  [500, 640, 0.9, [0, 0.5, 0]], [800, 640, 0.7, [0, -0.4, 0]],
  [430, 430, 0.6, [0.1, 0.4, 0.1], [520, 200]], [430, 310, 0.5, [0.1, 0.3, -0.1], [560, 330]], [520, 520, 0.4, [0.1, -0.2, 0.1], [860, 300]],
  [770, 540, 0.3, [0.3, 0, 0.1], [850, 600]], [830, 410, 1.9, [0.9, 0.3, 0.3]], [800, 280, 1.2, [0.6, 0.2, 0]], [470, 180, 1.6, [0.8, 0.4, -0.3]],
  [560, 250, 0, [0.35, 0.3, 0.2], [560, 210]], [760, 190, 0.1, [0.3, -0.3, -0.2], [880, 210]], [570, 130, 0.3], [720, 120, 0.3],
  [640, 480, 0.1], [560, 480, 0.2, [0, 0, -0.2]], [720, 480, 0.2, [0, 0, 0.2]], [660, 255, 0.9, [0, -0.3, 0.1]], [640, 160, 0.3],
];
/** Who leaves when, by the same order: from the floor up, the LiDAR last. */
const ORDER = [0, 2.4, 1.2, 1.7, 3.2, 3.7, 4.6, 5.1, 6, 6.5, 7.8, 8.7, 9.6, 12.4, 13.8, 15, 16.2, 17.8, 18.7, 20, 20.4, 10.8, 21.8, 22.3, 24, 26.4];
const HOLD = 0.9, STEP = 0.163, BUILT = 7;
/** A part's spring: slightly under critical, and its goal moves over 0.55 s, so it leaves softly and seats with a give. */
const STIFF = 62, DAMP = 2 * 0.8 * Math.sqrt(STIFF), LEAVE = 0.55;

/** The web projects as thin screens: place and depth like the parts, width in metres, turn. */
const SCREENS = [
  { slug: "kai-rams", image: "/images/kai-rams.webp", x: 1120, y: 230, d: 0.9, w: 0.62, turn: -0.28 },
  { slug: "gizantara", image: "/images/gizantara-landing.webp", x: 1290, y: 418, d: 0.2, w: 0.6, turn: -0.42 },
  { slug: "tautin", image: "/images/tautin-landing.webp", x: 1040, y: 486, d: 1.2, w: 0.5, turn: -0.2 },
  { slug: "rw25-cimahi", image: "/images/pharmindo.webp", x: 1030, y: 735, d: 0.6, w: 0.24, turn: -0.25 },
  { slug: "bojong-travel", image: "/images/bojong-travel.webp", x: 1270, y: 668, d: 0.9, w: 0.56, turn: -0.35 },
];
/** Parts of the AMR that stand for the two small robots: the same kinds he built into them. */
const KIN: Record<string, number[]> = { "agv-line-follower": [15, 10, 11, 12], "rc-iot": [4, 5, 8, 9] };
const SMALL = { "agv-line-follower": "line-follower", "rc-iot": "rc" } as const;
const COVER = [18, 20], SCREWS = [19, 20];
/** What nobody sees in the closed robot is not drawn: gearboxes, motors, batteries, boards. */
const INSIDE = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

export interface Shown {
  label: string;
  detail?: string;
}
export interface Api {
  onPart?: (p: Shown | null) => void;
  /** Brings one project to the middle, or puts everything back. */
  choose: (slug: string | null) => void;
  /** The project under the pointer or the focus: its thing comes forward and a line leads to it. */
  point: (slug: string | null) => void;
  /** The project whose thing is under the pointer. */
  pick: (e: { clientX: number; clientY: number }) => string | null;
}

const ease = (v: number) => span(v, 0, 1);

export default async function scene(s: Studio) {
  const amr = await loadRobot("amr", s);
  s.scene.add(amr.root);
  const ride = s.host.parentElement!;
  const phone = () => s.host.clientWidth < 1024;
  /** A place in the 1440 x 900 drawings on this stage: on phones the work section keeps to the upper half. */
  const spot = (x: number, y: number): [number, number] => {
    const { clientWidth: w, clientHeight: h } = s.host;
    return phone() ? [(0.045 + ((x - 385) / 1045) * 0.86) * w, h * (0.105 + ((y - 100) / 770) * 0.45)] : [(x / 1440) * w, (y / 900) * h];
  };
  const AT = { fit: amr.box, azimuth: 38, elevation: 9, fov: 24, pad: 0.01 };
  const hero = (): View => ({ ...AT, rect: phone() ? { x: 0.08, y: 0.285, w: 0.84, h: 0.515 } : { x: 0.3, y: 0.095, w: 0.4, h: 0.88 } });
  const index = (): View => ({ ...AT, rect: phone() ? { x: 0.08, y: 0.12, w: 0.33, h: 0.42 } : { x: 0.3, y: 0.14, w: 0.27, h: 0.78 } });
  const front = () => (phone() ? { x: 0.06, y: 0.09, w: 0.88, h: 0.4 } : { x: 0.38, y: 0.12, w: 0.56, h: 0.78 });
  const cam = cameraRig(s, hero());

  const ring = s.noShadow(
    new THREE.Mesh(new THREE.RingGeometry(0.991, 1, 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, toneMapped: false, depthWrite: false })),
  );
  ring.position.y = 0.003;
  ring.visible = false;
  s.scene.add(ring);

  /* ---------- the five web projects ---------- */
  const screens = await Promise.all(
    SCREENS.map(async (c) => {
      const p = await panel(s, { image: c.image, width: c.w });
      const root = new THREE.Group();
      p.root.rotation.y = -Math.PI / 2;
      p.root.position.y = -p.height / 2;
      root.add(p.root);
      root.visible = false;
      s.scene.add(s.noShadow(root)); // five big shadows would lie under everything
      const pose = () => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion() });
      return { ...c, root, tall: p.height, seat: pose(), open: pose(), out: new THREE.Vector3(), in: 0, on: 0, away: 0, near: 0 };
    }),
  );

  /* ---------- where everything hangs ---------- */
  const middle = amr.box.getCenter(new THREE.Vector3());
  type Way = { end: THREE.Vector3; via: THREE.Vector3; turn: THREE.Euler };
  const ways: { hang: Way[]; shelf: Way[] } = { hang: [], shelf: [] };
  /** From its place on the shelf out of the picture, away from the middle. */
  const off: THREE.Vector3[] = [];
  const towards = new THREE.Vector3(); // 1 m to the camera
  const inWorld = (x: number, y: number, nearer: number) => {
    const ahead = s.camera.getWorldDirection(new THREE.Vector3());
    const depth = middle.clone().sub(s.camera.position).dot(ahead) - nearer;
    const to = new THREE.Vector3((x / s.host.clientWidth) * 2 - 1, 1 - (y / s.host.clientHeight) * 2, 0.5).unproject(s.camera).sub(s.camera.position);
    return to.multiplyScalar(depth / to.dot(ahead)).add(s.camera.position);
  };
  const measure = (table: Hang[], at: (x: number, y: number, i: number) => [number, number], bend: boolean) =>
    table.map(([x, y, d, turn, via], i): Way => {
      const p = amr.parts[i];
      const to = (px: [number, number]) => {
        hang(p, s, { x: px[0], y: px[1], nearer: phone() ? d * 0.6 : d, centre: middle });
        return p.end.clone();
      };
      const end = to(at(x, y, i));
      return { end, via: via && bend ? to(at(...via, i)) : end.clone().multiplyScalar(0.5), turn: new THREE.Euler(...(turn ?? [0, 0, 0])) };
    });
  let layout: "hang" | "shelf" = "hang";
  const use = (name: "hang" | "shelf") => {
    layout = name;
    amr.parts.forEach((p, i) => {
      p.end.copy(ways[name][i].end);
      p.via.copy(ways[name][i].via);
      p.turn.copy(ways[name][i].turn);
    });
  };
  let size = "";
  const place = () => {
    const { clientWidth: w, clientHeight: h } = s.host;
    size = `${w}x${h}`;
    const keep = { ...cam.offset };
    cam.sway(0);
    cam.offset.azimuth = 2.6; // where the camera stands while the parts still hang
    cam.fly(hero(), 0);
    cam.update(0);
    ways.hang = measure(HANG, (x, y, i) => [(x / 1440) * w, (phone() ? (i === 25 ? 0.282 : 0.3 + (y / 900) * 0.47) : y / 900) * h], !phone());
    cam.offset.azimuth = 0;
    cam.fly(index(), 0);
    cam.update(0);
    ways.shelf = measure(SHELF, spot, true);
    const [cx, cy] = spot(640, 480), far = Math.max(w, h) * 1.15;
    measure(
      SHELF,
      (x, y, i) => {
        const [px, py] = spot(x, y);
        let a = Math.atan2(py - cy, px - cx);
        // Nothing leaves to the left, where the words stand.
        if (i === 0 || i === 21 || i === 25 || px < cx + 20) a = (i === 0 || (i !== 21 && py > cy) ? 1 : -1) * 1.65;
        return [cx + Math.cos(a) * far, cy + Math.sin(a) * far];
      },
      false,
    ).forEach((way, i) => (off[i] = way.end.sub(ways.shelf[i].end)));
    s.camera.getWorldDirection(towards).negate();

    const f = front();
    const facing = new THREE.Object3D();
    for (const c of screens) {
      const narrow = Math.min(1, w / h / 1.6);
      c.root.scale.setScalar(phone() ? 1.1 : narrow);
      const [x, y] = spot(c.x, c.y);
      facing.position.copy(inWorld(x, y, phone() ? c.d * 0.6 : c.d));
      facing.lookAt(s.camera.position);
      facing.rotateY(c.turn);
      c.seat.at.copy(facing.position);
      c.seat.turn.copy(facing.quaternion);
      c.out.copy(inWorld(x + w * 0.75, y, c.d));
      // Square to the camera, as near as its size on the page asks for.
      const upright = c.tall > c.w, words = phone() && upright ? 44 : 0; // room for the caption
      const wide = upright ? ((f.h * h - words) * c.w) / c.tall : Math.min(f.w * w, 830, phone() ? ((f.h * h - 44) * c.w) / c.tall : 1e4);
      const depth = (c.w * c.root.scale.x * h) / (2 * Math.tan((s.camera.fov * Math.PI) / 360) * wide);
      const ahead = middle.clone().sub(s.camera.position).dot(towards.clone().negate());
      c.open.at.copy(inWorld((f.x + f.w / 2) * w, (f.y + f.h * (phone() || upright ? 0.5 : 0.46)) * h - words / 2, ahead - depth));
      c.open.turn.copy(s.camera.quaternion);
    }
    Object.assign(cam.offset, keep);
    use(layout);
    cam.fly(hero(), 0);
    cam.update(0);
  };

  /* ---------- the two small robots, once they are needed ---------- */
  const small = new Map<string, { robot: Robot; on: number }>();
  const asked = new Set<string>();
  const fetchSmall = async (slug: string) => {
    if (!(slug in SMALL) || asked.has(slug)) return;
    asked.add(slug);
    const robot = await loadRobot(SMALL[slug as keyof typeof SMALL], s);
    robot.root.scale.setScalar(4.2);
    robot.root.visible = false;
    for (const p of robot.parts) {
      // Straight in from above and below, clear of the words on the left.
      p.end.set(p.end.x * 0.4, p.end.y > 0.05 ? Math.max(p.end.y, 0.3) : -0.36, p.end.z * 0.4);
      p.via.copy(p.end).multiplyScalar(0.5);
    }
    s.scene.add(robot.root);
    small.set(slug, { robot, on: 0 });
  };
  if (!s.touch) window.setTimeout(() => Object.keys(SMALL).forEach(fetchSmall), 2500);

  const v = amr.parts.map(() => 1), speed = amr.parts.map(() => 0);
  let clock = s.reduceMotion ? 99 : 0;
  place();
  const seat = (i: number, apart: number) => {
    const p = amr.parts[i];
    p.set(Math.max(apart, 0));
    // The kit stops at the seat; the spring's give past it is a few millimetres back along the way in.
    if (apart < 0) p.object.position.addScaledVector(p.via, apart * 2);
  };

  /* ---------- the page's side ---------- */
  let chosen: string | null = null, pointed: string | null = null, turned = 0;
  const slugOf = (o: THREE.Object3D | null) => {
    if (!o) return null;
    const c = screens.find((c) => c.root === o);
    if (c) return c.slug;
    const i = amr.parts.findIndex((p) => p.object === o);
    return Object.keys(KIN).find((k) => KIN[k].includes(i)) ?? "amr";
  };
  const wire = s.host.querySelector("[data-wire]");
  const api: Api = {
    choose(slug) {
      chosen = slug;
      turned = 0;
      if (slug) fetchSmall(slug);
    },
    point: (slug) => (pointed = slug),
    pick: (e) => slugOf(s.pick(e, [...screens.map((c) => c.root), ...amr.parts.map((p) => p.object)])),
  };

  /* A part under a resting pointer comes a little way out and says its name. */
  let out = -1, slide = 0, timer = 0, scrolled = 0;
  const say = (i: number) => {
    if (i === out) return;
    out = i;
    slide = 0;
    if (i < 0) return api.onPart?.(null);
    let named = i;
    while (!amr.parts[named].label) named--; // the second of a pair follows the one that has the label
    api.onPart?.({ label: amr.parts[named].label!, detail: amr.parts[named].detail });
  };
  const ray = new THREE.Raycaster();
  const onMove = (e: PointerEvent) => {
    clearTimeout(timer);
    if (e.pointerType !== "mouse" || clock < BUILT || scrolled > 0.05) return;
    const r = s.host.getBoundingClientRect();
    const at = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    timer = window.setTimeout(() => {
      ray.setFromCamera(at, s.camera);
      const hit = ray.intersectObjects(amr.parts.map((p) => p.object), true)[0]?.object;
      say(amr.parts.findIndex((p) => hit && (p.object === hit || p.object.getObjectById(hit.id))));
    }, 120);
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  s.onDispose(() => {
    window.removeEventListener("pointermove", onMove);
    clearTimeout(timer);
  });

  let gate = s.reduceMotion ? 1 : 0, whole = 0, away = 0, cover = 0, wasOpen = false;
  const near: Record<string, number> = { amr: 0, "agv-line-follower": 0, "rc-iot": 0 };
  /** Moves a value to 0 or 1 in so many seconds. */
  const go = (now: number, on: boolean, dt: number, seconds: number) => (s.reduceMotion ? +on : Math.min(1, Math.max(0, now + ((on ? 1 : -1) * dt) / seconds)));
  const spotNow = new THREE.Vector3(), turnNow = new THREE.Quaternion();

  return {
    api,
    update(t: number, dt: number) {
      if (size !== `${s.host.clientWidth}x${s.host.clientHeight}`) place();
      scrolled = Math.min(1, Math.max(0, -ride.getBoundingClientRect().top / window.innerHeight));
      ride.style.setProperty("--q", scrolled.toFixed(3));
      if (clock === 0 && scrolled > 0.5) clock = 99; // came in by a link to the work
      const rate = clock < BUILT && scrolled > 0.05 ? (scrolled > 0.4 ? 5 : 2) : 1;
      if (!s.reduceMotion) clock += dt * rate;
      const q = Math.min(1, Math.max(0, (scrolled - 0.15) / 0.85));

      const air = Math.max(0, (q - 0.18) / 0.82); // the camera steps back first: the LiDAR must stay under the header

      /* The AMR: builds once, then follows the scroll apart and together. */
      turned += dt;
      if (chosen && chosen in SMALL && !small.has(chosen)) turned = 0;
      const isAmr = chosen === "amr", others = !!chosen && !isAmr;
      whole = go(whole, isAmr, dt, 0.8);
      away = go(away, others, dt, 0.6);
      cover = go(cover, isAmr && whole > 0.98, dt, 0.5);
      if (clock < BUILT) {
        amr.parts.forEach((_, i) => {
          const goal = 1 - span(clock, HOLD + ORDER[i] * STEP, HOLD + ORDER[i] * STEP + LEAVE);
          for (let rest = dt * rate; rest > 0; rest -= 1 / 120) {
            const step = Math.min(rest, 1 / 120);
            speed[i] += (STIFF * (goal - v[i]) - DAMP * speed[i]) * step;
            v[i] += speed[i] * step;
          }
          seat(i, v[i]);
        });
        amr.update(t, dt);
      } else {
        if (layout !== "shelf") use("shelf");
        gate = go(gate, true, dt, 0.5);
        const apart = air * ease(gate) * (1 - whole);
        amr.set(apart);
        if (out > 0 && scrolled < 0.05) {
          slide += (1 - slide) * (1 - Math.exp(-dt * 12));
          amr.parts[out].set(0.16 * slide); // the chassis stays: everything stands in it
        } else if (out >= 0 && scrolled >= 0.05) say(-1);
        amr.update(t, dt);
        const open = apart > 0 || cover > 0 || out > 0;
        for (const i of INSIDE) amr.parts[i].object.visible = open && away < 1 && (i > 9 || apart > 0 || out === i);
        const e = ease(away), up = ease(cover);
        for (const k of Object.keys(near)) near[k] = go(near[k], pointed === k && !chosen, dt, 0.25);
        amr.parts.forEach((p, i) => {
          if (e) p.object.position.addScaledVector(off[i], e);
          const kin = Object.keys(KIN).find((k) => KIN[k].includes(i)) ?? (i === 0 ? "amr" : "");
          if (near[kin]) p.object.position.addScaledVector(towards, ease(near[kin]) * 0.25);
          if (up && COVER.includes(i)) {
            // Up a little and forward: the mast and its struts stand behind it.
            p.object.position.y += Math.min(1, up * 2) * 0.12;
            p.object.position.x += Math.max(0, up * 2 - 1) * 0.36;
          }
        });
        amr.root.visible = away < 1;
      }

      // The screws are too small to read as parts: they are there once their lids are.
      for (const i of SCREWS) amr.parts[i].object.visible = clock < BUILT ? v[i] < 0.4 : air * ease(gate) * (1 - whole) < 0.12;

      /* The screens come in from the right with the scroll; the chosen one stands in front. */
      screens.forEach((c, i) => {
        c.in = s.reduceMotion ? +(scrolled > 0.5) : span(q, 0.42 + i * 0.07, 0.72 + i * 0.07);
        c.on = go(c.on, chosen === c.slug, dt, 0.6);
        c.away = go(c.away, !!chosen && chosen !== c.slug, dt, 0.5);
        c.near = go(c.near, pointed === c.slug && !chosen, dt, 0.25);
        const inn = c.in * (1 - ease(c.away) * (1 - c.on));
        c.root.visible = inn > 0.002 || c.on > 0;
        spotNow.lerpVectors(c.out, c.seat.at, inn).addScaledVector(towards, ease(c.near) * 0.25);
        if (!s.reduceMotion) spotNow.y += Math.sin(t * 0.8 + i * 1.9) * 0.004;
        c.root.position.lerpVectors(spotNow, c.open.at, ease(c.on));
        c.root.quaternion.copy(turnNow.slerpQuaternions(c.seat.turn, c.open.turn, ease(c.on)));
      });

      /* A small robot arrives in parts from all sides and builds itself. */
      small.forEach((m, slug) => {
        m.on = go(m.on, chosen === slug, dt, chosen === slug ? 0.9 : 0.5);
        m.robot.root.visible = m.on > 0;
        if (!m.on) return;
        const last = Math.max(...m.robot.parts.map((p) => p.stage));
        for (const p of m.robot.parts) p.set((1 - span(m.on, (p.stage / last) * 0.4, (p.stage / last) * 0.4 + 0.6)) * 4);
        m.robot.root.rotation.y = s.reduceMotion ? 0 : ease(m.on) * 0.35 * Math.sin(turned * 0.45);
        m.robot.update(0, dt);
      });

      const u = (clock - 6) / 1.5;
      ring.visible = u > 0 && u < 1 && scrolled < 0.1;
      const e = 1 - (1 - u) ** 3;
      ring.scale.setScalar(Math.max(e, 0.001) * 0.98);
      ring.material.opacity = 0.75 * (1 - e);

      const robot = isAmr ? amr : chosen && small.get(chosen)?.robot;
      if (robot) {
        if (!wasOpen) cam.fly({ fit: robot, azimuth: 38, elevation: isAmr ? 22 : 20, fov: 24, pad: isAmr ? 0.02 : 0.12, rect: front() }, 0.7);
      } else cam.path([hero(), index()], span(q, 0, 0.6), chosen || turned < 1 ? 0.6 : 0.3);
      wasOpen = !!robot;
      s.extent(1.4 + 0.8 * q * (robot ? 0 : 1));

      const idle = span(clock, 6.4, 9) * (1 - Math.min(1, q * 4));
      const built = span(clock, 0.9, 6);
      cam.offset.azimuth = clock > 90 && q > 0 ? 0 : (3 - span(clock, 0, 1.6) - 2 * built) * (1 - q) + idle * 2.5 * Math.sin(((clock - 6.4) / 14) * Math.PI * 2);
      cam.sway(q > 0 ? 0.25 : 0.6 * idle);
      cam.update(dt);

      // The line from the pointed entry to its thing; it lies under the canvas, so it runs behind the robot.
      if (wire && away > 0) wire.setAttribute("points", "");
      else if (wire && pointed && !chosen && !phone()) {
        const from = ride.querySelector(`[data-entry="${pointed}"]`)?.getBoundingClientRect(), stage = s.host.getBoundingClientRect();
        const c = screens.find((c) => c.slug === pointed);
        const to = s.project(c ? c.root.localToWorld(new THREE.Vector3(-c.w / 2, 0, 0)) : amr.parts[pointed === "amr" ? 0 : KIN[pointed][1]].anchor());
        if (from) {
          const y = from.top + from.height / 2 - stage.top, x = from.right - stage.left + 12;
          wire.setAttribute("points", `${x},${y} ${Math.max(x + 12, s.host.clientWidth * 0.236)},${y} ${to.x},${to.y}`);
        }
      }
    },
  };
}
