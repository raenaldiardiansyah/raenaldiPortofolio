import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ACCENT, block, cameraRig, carton, castShapes, driveTo, floorPlan, lidarFan, loadRobot, panel, planRoute, span, type Robot, type Route, type Studio, type View } from "../kit/three";
import { pathLine } from "../shell-a/path-line";

export interface Api {
  /** The place the AMR stands at, by project. */
  onStop?: (slug: string | null) => void;
  /** Pointer or focus on an entry: its place turns blue. */
  point: (slug: string | null) => void;
  /** Stops the patrol while the visitor is on the list. */
  hold: (on: boolean) => void;
  /** Sends the AMR to a project's place and the camera up to it; null goes back to the whole warehouse. */
  choose: (slug: string | null) => void;
  /** The project whose place is under the pointer. */
  pick: (e: { clientX: number; clientY: number }) => string | null;
}

const FLOOR = 0.1; // the slab stands on the page
const XS = [-3.75, -1.25, 1.25, 3.75];
const SHELF = { z: -2.1, deep: 1, high: 1.98, deck: 0.46 };
const BAY = 1.95;
/** The two lanes the AMR uses: along the shelf and along the bays. */
const BACK = -0.5, FRONT = 0.42;
/** The AMR is the one who works here: half as large again as it is, so it is seen first. */
const BIG = 1.5;

/** Every project's place, in the order of the list. */
const PLACES = [
  { slug: "amr", x: XS[1], shelf: false },
  { slug: "kai-rams", x: XS[0], shelf: true, image: "/images/kai-rams.webp" },
  { slug: "gizantara", x: XS[1], shelf: true, image: "/images/gizantara-landing.webp" },
  { slug: "tautin", x: XS[2], shelf: true, image: "/images/tautin-landing.webp" },
  { slug: "rw25-cimahi", x: XS[0], shelf: false, image: "/images/pharmindo.webp" },
  { slug: "bojong-travel", x: XS[3], shelf: true, image: "/images/bojong-travel.webp" },
  { slug: "agv-line-follower", x: XS[2], shelf: false, robot: "line-follower" as const },
  { slug: "rc-iot", x: XS[3], shelf: false, robot: "rc" as const },
];

/** A closed robot is drawn without what is in it. */
const shut = (r: Robot, on: boolean) => {
  let name = "";
  for (const p of r.parts) {
    name = p.label ?? name;
    p.object.visible = !on || !/Gearbox|motor|V battery|PCB|Raspberry|driver|encoder|ESP32|converter|BMS|holder/i.test(name);
  }
};

const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Everything that never moves, as one mesh per material: a third of the draw calls. */
function merged(from: THREE.Group) {
  from.updateMatrixWorld(true);
  const home = from.matrixWorld.clone().invert();
  const sets = new Map<string, THREE.Mesh[]>();
  from.traverseVisible((o) => {
    const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const key = [m.material.uuid, m.castShadow, m.receiveShadow, m.layers.mask, m.renderOrder, !!m.geometry.index, Object.keys(m.geometry.attributes).sort()].join();
    sets.set(key, [...(sets.get(key) ?? []), m]);
  });
  Array.from(sets.values()).forEach((set) => {
    if (set.length < 2) return;
    const geometry = mergeGeometries(set.map((m) => m.geometry.clone().applyMatrix4(home.clone().multiply(m.matrixWorld))));
    if (!geometry) return;
    const one = new THREE.Mesh(geometry, set[0].material);
    one.castShadow = set[0].castShadow;
    one.receiveShadow = set[0].receiveShadow;
    one.layers.mask = set[0].layers.mask;
    one.renderOrder = set[0].renderOrder;
    set.forEach((m) => m.removeFromParent());
    from.add(one);
  });
}

export default async function scene(s: Studio) {
  const world = new THREE.Group();
  world.position.y = FLOOR;
  s.scene.add(world);
  const own: THREE.Material[] = [];
  const paint = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more });
    own.push(m);
    return m;
  };
  s.onDispose(() => own.forEach((m) => m.dispose()));
  const floor = paint("#eaedf1", { roughness: 0.75 }), white = paint("#f4f6f8"), steel = paint("#bcc3cd", { metalness: 0.35, roughness: 0.42 }), back = paint("#d5dae2", { roughness: 0.8 }), dark = paint("#c0c6cf", { roughness: 0.7 });
  const grey = new THREE.Color("#aeb6c1"), beam = new THREE.Color("#bcc3cd");

  /* ---------- the building ---------- */
  const still = new THREE.Group();
  world.add(still);
  still.add(block(11, FLOOR, 6.1, floor, [0, -FLOOR / 2, 0], 0.045));

  const { z: Z, deep: D, high: H, deck } = SHELF;
  for (const x of [-5, -2.5, 0, 2.5, 5]) {
    for (const side of [-1, 1]) {
      const z = Z + (side * (D - 0.08)) / 2;
      still.add(block(0.08, H, 0.08, steel, [x, H / 2, z], 0.012), block(0.17, 0.014, 0.17, steel, [x, 0.007, z], 0.004));
    }
    // Ladder rungs and one diagonal in each frame, as in a real pallet rack.
    for (const y of [0.24, 0.98, 1.72]) still.add(block(0.035, 0.035, D - 0.16, steel, [x, y, Z], 0.006));
    const cross = block(0.03, Math.hypot(0.74, D - 0.16), 0.03, steel, [x, 1.35, Z], 0.006);
    cross.rotation.x = Math.atan2(D - 0.16, 0.74);
    still.add(cross);
  }
  still.add(
    block(10.06, 0.09, 0.05, steel, [0, H - 0.05, Z + D / 2 - 0.03], 0.01),
    block(10.06, 0.09, 0.05, steel, [0, H - 0.05, Z - D / 2 + 0.03], 0.01),
    block(10.06, 0.09, 0.05, steel, [0, deck - 0.06, Z - D / 2 + 0.03], 0.01),
  );
  const marks = new Map<string, { material: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; rest: THREE.Color; now: number }>();
  for (const x of XS) {
    still.add(
      block(2.4, 0.03, D - 0.02, white, [x, deck, Z], 0.006), // the shelf the screen stands on
      block(2.4, 0.03, D - 0.02, white, [x, H + 0.005, Z], 0.006), // the top
      block(2.42, H - deck - 0.13, 0.02, back, [x, (H + deck) / 2 - 0.02, Z - D / 2 + 0.05], 0.004), // the back wall, in shade
      block(2.4, 0.024, D - 0.1, dark, [x, 0.1, Z], 0.006), // a low deck near the floor
    );
    const front = paint("#cfd4db", { metalness: 0.2, roughness: 0.45 });
    still.add(block(2.42, 0.1, 0.05, front, [x, deck - 0.055, Z + D / 2 - 0.03], 0.012));
    marks.set(PLACES.find((p) => p.shelf && p.x === x)!.slug, { material: front, rest: beam, now: 0 });
  }
  const put = (o: THREE.Object3D, x: number, y: number, z: number, turn = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = turn;
    still.add(o);
    return o;
  };
  put(carton(s, 0.62, 0.36, 0.7), -3.4, H + 0.02, Z + 0.02, -Math.PI / 2 + 0.06);
  put(carton(s, 0.62, 0.3, 0.66), 1.55, H + 0.02, Z, -Math.PI / 2 - 0.05);
  put(carton(s, 0.5, 0.24, 0.42), 2.2, H + 0.02, Z + 0.08, -Math.PI / 2 + 0.1);

  const lineGeo = [new THREE.PlaneGeometry(0.055, 1.5), new THREE.PlaneGeometry(2.155, 0.055)].map((g) => g.rotateX(-Math.PI / 2));
  for (const p of PLACES.filter((p) => !p.shelf)) {
    const m = new THREE.MeshBasicMaterial({ color: grey, toneMapped: false });
    own.push(m);
    for (const [g, x, z] of [[0, -1.05, BAY], [0, 1.05, BAY], [1, 0, BAY + 0.75]] as const) {
      const l = new THREE.Mesh(lineGeo[g], m);
      l.position.set(p.x + x, 0.003, z);
      world.add(s.noShadow(l));
    }
    marks.set(p.slug, { material: m, rest: grey, now: 0 });
    if (p.slug !== "amr") still.add(block(1.5, 0.14, 1, white, [p.x, 0.07, BAY], 0.02));
  }

  /* ---------- the projects on their places ---------- */
  /** The two small robots: one closed copy in few meshes, and the real one once somebody opens it. */
  const minis = new Map<string, { closed: THREE.Group; live?: Robot; apart: number; at: THREE.Vector3; kind: "line-follower" | "rc" }>();
  const screens: { x: number; lit: (v: number) => void }[] = [];
  const [amr] = await Promise.all([
    loadRobot("amr", s, { origin: "axle" }),
    ...PLACES.map(async (p) => {
      if (p.image) {
        const tall = p.slug === "rw25-cimahi";
        const view = await panel(s, { image: p.image, width: (tall ? 0.7 : 2.06) / 3 });
        view.root.scale.setScalar(3);
        const y = tall ? 0.16 : deck + 0.035;
        put(view.root, p.x, y, tall ? BAY : Z + 0.1, -Math.PI / 2);
        for (const x of tall ? [0] : [-0.7, 0.7]) still.add(block(tall ? 0.34 : 0.1, 0.05, 0.3, steel, [p.x + x, y - 0.005, tall ? BAY : Z + 0.1], 0.01));
        view.lit(s.reduceMotion ? 1 : 0.1);
        screens.push({ x: p.x + (p.shelf ? 0 : 0.6), lit: view.lit });
      } else if (p.robot) {
        const r = await loadRobot(p.robot, s), closed = new THREE.Group(), at = new THREE.Vector3(p.x, 0.14, BAY);
        shut(r, true);
        r.root.scale.setScalar(4);
        r.root.position.copy(at);
        r.root.rotation.y = -0.35;
        closed.add(r.root);
        world.add(closed);
        merged(closed);
        // On a phone the wheels, 60,000 of its triangles, stay out of the shadow: the body's covers theirs.
        if (s.touch) closed.traverse((o) => {
          const g = (o as THREE.Mesh).geometry;
          if (g && (g.index ?? g.attributes.position).count > 60_000) o.castShadow = false;
        });
        minis.set(p.slug, { closed, apart: 0, at, kind: p.robot });
      }
    }),
  ]);
  screens.sort((a, b) => a.x - b.x);
  s.shadows(still, 0.05);
  merged(still);
  amr.root.scale.setScalar(BIG);
  world.add(amr.root);
  s.extent(6.2);
  s.light({ shadow: 1.15, env: 1 }, 0);
  // Small shadows where things touch: on the floor, and on the shelf under the screens.
  s.contact({ y: FLOOR, w: 11, d: 6.1, reach: 0.34, strength: 1.5 });
  s.contact({ y: FLOOR + deck + 0.015, z: Z, w: 10, d: D - 0.02, reach: 0.3, strength: 0.9 });

  /* ---------- the AMR at work ---------- */
  const cast = castShapes([
    ...[-5, -2.5, 0, 2.5, 5].flatMap((x) => [-1, 1].map((e) => ({ x, z: Z + (e * (D - 0.08)) / 2, w: 0.17, d: 0.17 }))),
    ...PLACES.filter((p) => !p.shelf && p.slug !== "amr").map((p) => ({ x: p.x, z: BAY, w: 1.5, d: 1 })),
    { from: [-5, Z - D / 2] as [number, number], to: [5, Z - D / 2] as [number, number] },
  ]);
  const fan = lidarFan(s, { cast, range: 1.9, rays: 240, dotHeight: 0.12, dot: 0.05 });
  const flat = new THREE.Group(); // the floor drawings, lifted onto the slab
  flat.position.y = FLOOR + 0.003;
  flat.add(fan.root);
  s.scene.add(flat);

  const pose = { x: XS[1], z: BAY, heading: -Math.PI / 2 };
  let drive: { route: Route; line: ReturnType<typeof pathLine>; plan: ReturnType<typeof floorPlan>; at: number; speed: number; top: number; age: number; start: number } | null = null;
  let goal = 0, face = -Math.PI / 2, rest = 0, scan = 0, spin = 0, wheels = [0, 0];

  const clear = () => {
    if (!drive) return;
    drive.line.remove();
    drive.plan.root.removeFromParent();
    drive = null;
  };
  /** A new path from where the robot stands: out of its bay first if it is in there, then over the lane to the place. */
  const go = (to: number, open = false) => {
    const moving = drive?.speed ?? 0;
    clear();
    goal = to;
    const p = PLACES[to], z = p.shelf ? BACK : FRONT;
    const { x, z: from } = pose;
    // For an open project it parks beside the thing, on the side it comes from, inside the building; the AMR's own place is its bay.
    const home = open && p.slug === "amr";
    const beside = open && !home ? (p.x < -3 ? 1 : p.x > 3 ? -1 : x < p.x ? -1 : 1) * (p.shelf ? 1.85 : 2) : 0;
    const tx = p.x + beside;
    const way = Math.sign(tx - x) || 1, far = Math.abs(tx - x);
    const points: [number, number][] = [[x, from]];
    if (moving > 0.4) points.push([x + Math.cos(pose.heading) * 0.45, from + Math.sin(pose.heading) * 0.45]); // on from its present way, no jump
    else if (from > 1 && home) return;
    if (from > 1) points.push([x, from - 0.75], [x + way * Math.min(0.55, far / 3), from - 1.55]);
    else if (far > 1.6) points.push([x + way * 0.7, from + (z - from) * 0.12]);
    if (far > 1.6) points.push([tx - way * 0.8, z]);
    points.push([tx, z]);
    if (home) points.push([tx, BAY]);
    const route = planRoute(points, { lookahead: 0.5 });
    const line = pathLine(s, route, 0.05);
    const plan = floorPlan(s, route, { width: 0.02 });
    plan.root.children[0].visible = false; // the option's own line, even in width
    flat.add(line.mesh, plan.root);
    line.drawn = 0;
    drive = { route, line, plan, at: 0, speed: moving, top: Math.min(2.6, Math.max(1.5, route.length / (open ? 2.6 : 3.2))), age: open ? 0.35 : 0, start: moving > 0.4 ? pose.heading : route.at(0).heading };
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

  let lidsWere = 0, pointed: string | null = null, held = false, told: string | null = null;
  /* ---------- a project, opened ---------- */
  let open: (typeof PLACES)[number] | null = null, near = 0, lids = 0;
  const spots = PLACES.map((p) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, p.shelf ? 1.5 : 1.1, p.shelf ? 1 : 1.5));
    m.position.set(p.x, FLOOR + (p.shelf ? deck + 0.75 : 0.55), p.shelf ? Z : BAY);
    m.visible = false; // only to be found under the pointer
    s.scene.add(m);
    return m;
  });
  const boxes = new Map(PLACES.map((p) => {
    const tall = p.slug === "rw25-cimahi", half = tall ? 0.62 : p.shelf ? 1.06 : p.slug === "amr" ? 0.95 : 1.12;
    const [y0, y1] = p.shelf ? [deck + 0.02, H - 0.12] : [0, tall ? 1.5 : p.slug === "amr" ? 1.95 : 1.75];
    const deep = p.shelf || tall ? 0.1 : 0.75, z = p.shelf ? Z : BAY;
    return [p.slug, new THREE.Box3(new THREE.Vector3(p.x - half, FLOOR + y0, z - deep), new THREE.Vector3(p.x + half, FLOOR + y1, z + deep))];
  }));
  const wake = async (slug: string) => {
    const m = minis.get(slug);
    if (!m || m.live) return;
    const r = (m.live = await loadRobot(m.kind, s));
    r.root.scale.setScalar(4);
    r.root.position.copy(m.at);
    r.root.rotation.y = -0.35;
    world.add(r.root);
    m.closed.visible = false;
  };
  const api: Api = {
    point: (slug) => (pointed = slug),
    hold: (on) => (held = on),
    choose(slug) {
      const next = PLACES.find((p) => p.slug === slug) ?? null;
      if (next === open) return;
      open = next;
      if (!open) {
        cam.fly(view(), 0.8);
        rest = 0;
        return;
      }
      wake(open.slug);
      const flat = open.shelf || open.slug === "rw25-cimahi";
      // KAI RAMS stands behind the tall phone: from higher up nothing is in front of it.
      cam.fly({ fit: boxes.get(open.slug)!, azimuth: flat ? 84 : open.slug === "amr" ? 58 : 72, elevation: open.slug === "kai-rams" ? 24 : open.shelf ? 7 : flat ? 12 : 24, fov: 16, pad: 0.02, rect: frame }, 0.8);
      const i = PLACES.indexOf(open);
      if (s.reduceMotion) {
        const side = open.slug === "amr" ? 0 : open.x > 0 ? -1 : 1;
        Object.assign(pose, { x: open.x + side * 1.5, z: open.slug === "amr" ? BAY : open.shelf ? BACK : FRONT, heading: open.shelf ? -Math.PI / 2 : Math.PI / 2 });
        goal = i;
      } else go(i, true);
    },
    pick: (e) => {
      const hit = s.pick(e, spots);
      return hit ? PLACES[spots.indexOf(hit as (typeof spots)[number])].slug : null;
    },
  };

  const bounds = new THREE.Box3(new THREE.Vector3(-4.75, 0, -2.6), new THREE.Vector3(4.95, 2.2, 2.75));
  const phone = () => s.host.clientWidth < 900;
  const frame = s.host.parentElement!.querySelector("[data-frame]")!;
  /** On a phone the camera stands closer and goes along with the AMR. */
  const close = new THREE.Box3(new THREE.Vector3(-2.3, 0, -2.6), new THREE.Vector3(2.3, 2.1, 2.7));
  const follow = (dt: number) => {
    const x = THREE.MathUtils.clamp(pose.x, -3.1, 3.1), now = (close.min.x + close.max.x) / 2;
    const by = (x - now) * (1 - Math.exp(-dt * 1.8));
    close.min.x += by;
    close.max.x += by;
  };
  const view = (): View => (phone() ? { fit: close, azimuth: 76, elevation: 30, fov: 12, pad: 0, rect: frame } : { fit: bounds, azimuth: 74, elevation: 27, fov: 12, pad: 0, rect: frame });
  const cam = cameraRig(s, view());
  let narrow = phone();
  cam.sway(0.4);

  if (s.reduceMotion) {
    Object.assign(pose, { x: XS[0], z: BACK, heading: -Math.PI / 2 });
    goal = 1;
  }

  return {
    api,
    update(t: number, dt: number) {
      if (narrow !== phone()) {
        narrow = phone();
        if (!open) cam.fly(view(), 0);
      }
      if (narrow) follow(s.reduceMotion ? 9 : dt);
      // Its own place is empty until it is home, so the camera goes along with it.
      if (open?.slug === "amr") {
        const b = boxes.get("amr")!;
        b.translate(new THREE.Vector3(pose.x - (b.min.x + b.max.x) / 2, 0, pose.z - (b.min.z + b.max.z) / 2));
      }
      near = s.reduceMotion ? +!!open : Math.min(1, Math.max(0, near + (open ? dt : -dt) / 0.8));
      minis.forEach((m, slug) => {
        if (!m.live) return;
        const on = open?.slug === slug;
        const apart = s.reduceMotion ? +on : Math.min(1, Math.max(0, m.apart + (on ? dt / 0.9 : -dt / 0.5)));
        if (apart !== m.apart) m.live.set((m.apart = apart) * 0.75, { stagger: 0.5 });
        shut(m.live, !apart);
        m.live.update(apart ? t : 0, dt);
      });
      const own = open?.slug === "amr" && !drive && Math.abs(pose.z - BAY) < 0.1;
      lids = s.reduceMotion ? +own : Math.min(1, Math.max(0, lids + (own ? dt : -dt) / 0.6));
      shut(amr, !lids);
      if (!s.reduceMotion) screens.forEach((v, i) => v.lit(0.1 + 0.9 * span(t, 0.3 + i * 0.18, 0.62 + i * 0.18)));

      const wait = !open && (held || !!pointed);
      if (!drive && !s.reduceMotion && !(rest === 0 && pivot(face, dt))) {
        rest += dt;
        if (t > 0.9 && rest > (goal ? 1.9 : 0.3) && !wait && !open) {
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
          wheels = [wheels[0] + (p.left - from.left) / BIG, wheels[1] + (p.right - from.right) / BIG];
        }
        const p = d.route.at(d.at);
        d.line.done = p.done;
        d.plan.update(p);
        d.plan.opacity = span(d.age, 0.2, 0.6) * span(1 - d.at, 0, 0.08);
        if (d.at >= 1) {
          clear();
          rest = 0;
        }
      }
      driveTo(amr, { ...pose, left: wheels[0], right: wheels[1], goal: pose, curvature: 0, done: 0, cart: 0 });
      amr.update(t, dt);
      if (lids) for (const i of [17, 18, 19, 20]) amr.parts[i].object.position.y = 0.3 * span(lids, 0, 1);
      else if (lidsWere) for (const i of [17, 18, 19, 20]) amr.parts[i].object.position.y = 0;
      lidsWere = lids;
      // The shadow map closes in on the open place, so its shadow gets crisp.
      s.extent(THREE.MathUtils.lerp(6.2, 2.6, near), { x: open ? open.x * near : 0, z: open ? (open.shelf ? Z : BAY) * near : 0 });

      // The fan is quiet on the way and clear where the robot looks at something.
      const here = open ? open.slug : !drive && goal > 0 ? PLACES[goal].slug : null;
      scan += ((here ? 1 : 0.35) - scan) * (1 - Math.exp(-dt * 4));
      if (s.reduceMotion) scan = 1;
      spin += dt * 2.6;
      fan.opacity = scan * (s.reduceMotion ? 1 : span(t, 0.6, 1.2));
      fan.update(pose, s.reduceMotion ? 0.4 : spin);

      if (here !== told) api.onStop?.((told = here));
      for (const [slug, m] of Array.from(marks)) {
        const on = slug === here || slug === pointed || (drive && PLACES[goal].slug === slug && drive.at > 0.75) ? 1 : 0;
        m.now += (on - m.now) * (1 - Math.exp(-dt * 12));
        if (s.reduceMotion) m.now = on;
        m.material.color.copy(m.rest).lerp(ACCENT, m.now);
      }
      cam.update(dt);
      drive?.line.update();
    },
  };
}
