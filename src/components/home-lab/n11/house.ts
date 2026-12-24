import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ACCENT, block, carton, cutaway, flatMaterial, loadRobot, panel, studioMaterials, type Robot, type Studio } from "../kit/three";
import { SCALE, START } from "./floor";
import { clear, veil, type Veil } from "./veil";

/** The warehouse in its own metres; the group brings it to the floor's. */
export const XS = [-3.75, -1.25, 1.25, 3.75];
export const SHELF = { z: -2.1, deep: 1, high: 1.98, deck: 0.46 };
export const BAY = 1.95;

/** Every project's place, in the order of the list. */
export const PLACES = [
  { slug: "amr", x: XS[1], shelf: false },
  { slug: "kai-rams", x: XS[0], shelf: true, image: "/images/kai-rams.webp" },
  { slug: "gizantara", x: XS[1], shelf: true, image: "/images/gizantara-landing.webp" },
  { slug: "tautin", x: XS[2], shelf: true, image: "/images/tautin-landing.webp" },
  { slug: "rw25-cimahi", x: XS[0], shelf: false, image: "/images/pharmindo.webp" },
  { slug: "bojong-travel", x: XS[3], shelf: true, image: "/images/bojong-travel.webp" },
  { slug: "agv-line-follower", x: XS[2], shelf: false, robot: "line-follower" as const },
  { slug: "rc-iot", x: XS[3], shelf: false, robot: "rc" as const },
];

/** One of the eight products. */
export interface Thing {
  slug: string;
  root: THREE.Object3D;
  veil: Veil;
  /** How far it is out of the light: 0 there, 1 gone. */
  off: number;
  robot?: Robot;
  cut?: ReturnType<typeof cutaway>;
  /** A screen's own light. */
  lit?: (v: number) => void;
  /** What a screen stands on once the shelf is dark. */
  stand?: { root: THREE.Object3D; veil: Veil };
  /** A robot by day: few meshes in place of its parts, and what they stand in for. */
  closed?: THREE.Object3D;
  solid?: THREE.Object3D[];
  /** A robot with all its parts out, in its root's own metres. */
  out?: THREE.Box3;
  apart: number;
}

const INSIDE = /Gearbox|motor|V battery|PCB|Raspberry|driver|encoder|ESP32|converter|BMS|holder/i;
/** A closed robot is drawn without what is in it. */
export const shut = (r: Robot, on: boolean) => {
  let name = "";
  for (const p of r.parts) {
    name = p.label ?? name;
    p.object.visible = !on || !INSIDE.test(name);
  }
};

/** Everything that never moves, as one mesh per material: a third of the draw calls. With `copy` it goes in there, in
 *  finishes of its own, and `from` stays as it is. Returns what was merged; `turning` leaves out what moves by itself. */
export function merged(from: THREE.Object3D, copy?: THREE.Group, turning = false) {
  from.updateWorldMatrix(true, true);
  const home = copy ? new THREE.Matrix4() : from.matrixWorld.clone().invert();
  const sets = new Map<string, THREE.Mesh[]>();
  const moves = (o: THREE.Object3D | null): boolean => !!o && o !== from && (!!o.userData.live || moves(o.parent));
  from.traverseVisible((o) => {
    const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!m.isMesh || Array.isArray(m.material) || (turning && moves(m))) return;
    const key = [m.material.uuid, m.castShadow, m.receiveShadow, m.layers.mask, m.renderOrder, !!m.geometry.index, Object.keys(m.geometry.attributes).sort()].join();
    sets.set(key, [...(sets.get(key) ?? []), m]);
  });
  Array.from(sets.values()).forEach((set) => {
    if (set.length < 2 && !copy) return;
    const geometry = mergeGeometries(set.map((m) => m.geometry.clone().applyMatrix4(home.clone().multiply(m.matrixWorld))));
    if (!geometry) return;
    const own = set[0].material as THREE.Material, one = new THREE.Mesh(geometry, copy ? own.clone() : own);
    one.castShadow = set[0].castShadow;
    one.receiveShadow = set[0].receiveShadow;
    one.layers.mask = set[0].layers.mask;
    one.renderOrder = set[0].renderOrder;
    if (!copy) set.forEach((m) => m.removeFromParent());
    (copy ?? from).add(one);
  });
  return Array.from(sets.values()).flat();
}

export type House = Awaited<ReturnType<typeof house>>;

/** The building, the seven things in it (the eighth drives about) and the places' blue marks. */
export async function house(s: Studio) {
  const root = new THREE.Group();
  root.scale.setScalar(SCALE);
  root.position.z = START;
  const own: THREE.Material[] = [];
  const paint = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more });
    own.push(m);
    return m;
  };
  s.onDispose(() => own.forEach((m) => m.dispose()));
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  own.push(unseen);
  const floor = paint("#eaedf1", { roughness: 0.75 }), white = paint("#f4f6f8"), steel = paint("#bcc3cd", { metalness: 0.35, roughness: 0.42 }), back = paint("#d5dae2", { roughness: 0.8 }), dark = paint("#c0c6cf", { roughness: 0.7 });
  const grey = new THREE.Color("#aeb6c1"), beam = new THREE.Color("#bcc3cd");

  /** On a phone the rails, too thin there to see their round edges, are plain boxes. */
  const cut = new Map<string, THREE.BufferGeometry>(); // the same few lengths of steel, each worked out once
  const rail = (w: number, h: number, d: number, m: THREE.Material, [x, y, z]: [number, number, number], radius: number) => {
    if (!s.touch) {
      const size = [w, h, d, radius].join(), known = cut.get(size);
      const one = known ? new THREE.Mesh(known, m) : block(w, h, d, m, [x, y, z], radius);
      cut.set(size, one.geometry);
      one.position.set(x, y, z);
      return one;
    }
    const plain = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    plain.position.set(x, y, z);
    return plain;
  };

  /* ---------- the building ---------- */
  const still = new THREE.Group(), lines = new THREE.Group();
  root.add(still, lines);
  // The slab lies in the floor, its top a hair under it: the robot drives on without a step, and the floor's shadows fall on it.
  const slab = block(11, 0.1, 6.1, floor, [0, -0.053, 0], 0.045);
  still.add(slab);

  const { z: Z, deep: D, high: H, deck } = SHELF;
  for (const x of [-5, -2.5, 0, 2.5, 5]) {
    for (const side of [-1, 1]) {
      const z = Z + (side * (D - 0.08)) / 2;
      still.add(rail(0.08, H, 0.08, steel, [x, H / 2, z], 0.012), rail(0.17, 0.014, 0.17, steel, [x, 0.007, z], 0.004));
    }
    // Ladder rungs and one diagonal in each frame, as in a real pallet rack.
    for (const y of [0.24, 0.98, 1.72]) still.add(rail(0.035, 0.035, D - 0.16, steel, [x, y, Z], 0.006));
    const cross = rail(0.03, Math.hypot(0.74, D - 0.16), 0.03, steel, [x, 1.35, Z], 0.006);
    cross.rotation.x = Math.atan2(D - 0.16, 0.74);
    still.add(cross);
  }
  still.add(
    rail(10.06, 0.09, 0.05, steel, [0, H - 0.05, Z + D / 2 - 0.03], 0.01),
    rail(10.06, 0.09, 0.05, steel, [0, H - 0.05, Z - D / 2 + 0.03], 0.01),
    rail(10.06, 0.09, 0.05, steel, [0, deck - 0.06, Z - D / 2 + 0.03], 0.01),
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
  const put = (o: THREE.Object3D, x: number, y: number, z: number, turn: number) => {
    o.position.set(x, y, z);
    o.rotation.y = turn;
    still.add(o);
  };
  put(carton(s, 0.62, 0.36, 0.7), -3.4, H + 0.02, Z + 0.02, -Math.PI / 2 + 0.06);
  put(carton(s, 0.62, 0.3, 0.66), 1.55, H + 0.02, Z, -Math.PI / 2 - 0.05);
  put(carton(s, 0.5, 0.24, 0.42), 2.2, H + 0.02, Z + 0.08, -Math.PI / 2 + 0.1);

  const lineGeo = [new THREE.PlaneGeometry(0.055, 1.5), new THREE.PlaneGeometry(2.155, 0.055)].map((g) => g.rotateX(-Math.PI / 2));
  for (const p of PLACES.filter((p) => !p.shelf)) {
    const m = new THREE.MeshBasicMaterial({ color: grey, toneMapped: false });
    own.push(m);
    const bay = new THREE.Group();
    for (const [g, x, z] of [[0, -1.05, BAY], [0, 1.05, BAY], [1, 0, BAY + 0.75]] as const) {
      const l = new THREE.Mesh(lineGeo[g], m);
      l.position.set(p.x + x, 0.003, z);
      bay.add(s.noShadow(l));
    }
    lines.add(bay);
    marks.set(p.slug, { material: m, rest: grey, now: 0 });
    if (p.slug !== "amr") still.add(block(1.5, 0.14, 1, white, [p.x, 0.07, BAY], 0.02));
  }

  /* ---------- the products on their places ---------- */
  const things: Thing[] = await Promise.all(PLACES.filter((p) => p.image || p.robot).map(async (p): Promise<Thing> => {
    const group = new THREE.Group(), cover = clear();
    root.add(group);
    if (p.image) {
      const tall = p.slug === "rw25-cimahi", y = tall ? 0.16 : deck + 0.035, z = tall ? BAY : Z + 0.1;
      const view = await panel(s, { image: p.image, width: (tall ? 0.7 : 2.06) / 3 });
      view.root.scale.setScalar(3); // the frame grows with it
      view.root.rotation.y = -Math.PI / 2;
      view.root.position.y = y;
      group.position.set(p.x, 0, z);
      group.add(view.root);
      for (const x of tall ? [0] : [-0.7, 0.7]) still.add(rail(tall ? 0.34 : 0.1, 0.05, 0.3, steel, [p.x + x, y - 0.005, z], 0.01));
      // n05's neck and foot, for when the shelf is gone.
      const ink = studioMaterials(s).graphite, stand = new THREE.Group(), hidden = clear(1);
      stand.add(block(0.075, y + 0.1, 0.045, ink, [0, (y + 0.1) / 2, -0.05], 0.009), block(tall ? 0.4 : 0.56, 0.021, 0.3, ink, [0, 0.011, -0.045], 0.009));
      stand.visible = false;
      group.add(s.shadows(stand));
      veil(s, stand, hidden);
      veil(s, view.root, cover);
      return { slug: p.slug, root: group, veil: cover, lit: view.lit, stand: { root: stand, veil: hidden }, apart: 0, off: 0 };
    }
    // The robot in its parts for the highlight, and a closed copy in few meshes that stands there by day.
    const closed = new THREE.Group(), robot = await loadRobot(p.robot!, s), out = robot.apartBox();
    robot.root.scale.setScalar(4);
    robot.root.rotation.y = -0.35;
    robot.root.updateMatrixWorld(true);
    out.applyMatrix4(robot.root.matrixWorld);
    shut(robot, true);
    merged(robot.root, closed);
    const open = cutaway(robot, s, { color: new THREE.Color("#c9cfd8") });
    group.position.set(p.x, 0.14, BAY);
    group.add(closed, robot.root);
    for (const o of [closed, robot.root]) veil(s, o, cover);
    // On a phone one plain block, never seen itself, casts the closed robot's shadow.
    if (s.touch) {
      const size = new THREE.Box3().setFromObject(closed).getSize(new THREE.Vector3());
      closed.traverse((o) => (o.castShadow = false));
      const cast = block(size.x * 0.85, size.y * 0.85, size.z * 0.85, unseen, [0, size.y / 2, 0], 0);
      cast.castShadow = true;
      closed.add(cast);
    }
    return { slug: p.slug, root: group, veil: cover, apart: 0, off: 0, out, robot, cut: open, closed, solid: [robot.root] };
  }));
  s.shadows(still, 0.05);
  slab.receiveShadow = slab.castShadow = false;
  merged(still);
  const cover = clear();
  veil(s, still, cover);
  veil(s, lines, cover);

  // The slab's own soft shadow on the page round it.
  const edge = s.noShadow(new THREE.Mesh(new THREE.PlaneGeometry(12.4, 7.5).rotateX(-Math.PI / 2), flatMaterial({ on: { value: 1 } },
    "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    "uniform float on; varying vec2 vAt; void main() { vec2 q = abs(vAt) - vec2(5.35, 2.9); float d = length(max(q, 0.0)); gl_FragColor = vec4(0.03, 0.05, 0.09, 0.3 * pow(1.0 - smoothstep(0.0, 0.72, d), 1.6) * on); }")));
  edge.position.set(0.05, -0.1, 0.1);
  edge.renderOrder = -4;
  root.add(edge);

  /** Only to be found under the pointer. */
  const spots = PLACES.map((p) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, p.shelf ? 1.5 : 1.1, p.shelf ? 1 : 1.5));
    m.position.set(p.x, p.shelf ? deck + 0.75 : 0.55, p.shelf ? Z : BAY);
    m.visible = false;
    root.add(m);
    return m;
  });
  root.updateMatrixWorld(true);
  return {
    root,
    things,
    veil: cover,
    /** The building goes and comes; the products stay. */
    set shown(v: boolean) {
      still.visible = lines.visible = edge.visible = v;
    },
    set edge(v: number) {
      (edge.material as THREE.ShaderMaterial).uniforms.on.value = v;
    },
    pick: (e: { clientX: number; clientY: number }) => {
      const hit = s.pick(e, spots);
      return hit ? PLACES[spots.indexOf(hit)].slug : null;
    },
    /** The places that are blue now. */
    mark(on: (slug: string) => boolean, dt: number) {
      marks.forEach((m, slug) => {
        m.now += (+on(slug) - m.now) * (s.reduceMotion ? 1 : 1 - Math.exp(-dt * 12));
        m.material.color.copy(m.rest).lerp(ACCENT, m.now);
      });
    },
  };
}
