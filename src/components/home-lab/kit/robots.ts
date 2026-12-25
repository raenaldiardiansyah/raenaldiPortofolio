import * as THREE from "three";
import { HITCH_X, buildAmr, type AmrPiece } from "../../three/amr-model";
import { buildMiniAgv } from "../../three/mini-agv-model";
import type { Studio } from "./studio";

export type RobotKind = "amr" | "line-follower" | "rc";

/** What differs between the robots: wheel radius, half the track, and where along X they turn (the drive axle). */
const DRIVE = {
  amr: { wheel: 0.075, half: 0.183, axle: 0 },
  "line-follower": { wheel: 0.0325, half: 0.0895, axle: -0.075 },
  rc: { wheel: 0.0325, half: 0.0895, axle: 0 },
} as const;

// The spring of the site's own model viewer: slightly under critical, so pieces settle with a small give.
const STIFFNESS = 80;
const DAMPING = 2 * 0.78 * Math.sqrt(STIFFNESS);
const STAGE_GAP = 0.11;

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export interface RobotPart {
  label?: string;
  detail?: string;
  stage: number;
  /** Outer shell: what the section cut opens. `above` is where the cut starts, metres from the floor. */
  shell?: AmrPiece["shell"];
  /** The piece itself. Moved by the robot, so do not move it yourself. */
  object: THREE.Object3D;
  /** Where it goes when apart, relative to its seat; `via` bends the way there; `turn` is its rotation out there. Yours to change. */
  end: THREE.Vector3;
  via: THREE.Vector3;
  turn: THREE.Euler;
  /** How far apart this piece is now, 0..1 (a little past either end while springing). */
  apart: number;
  /** Middle of the piece in the world, wherever it is now. */
  anchor: () => THREE.Vector3;
  /** Puts this one piece at 0..1 without touching the others. */
  set: (apart: number) => void;
}

export type Robot = Awaited<ReturnType<typeof loadRobot>>;

// The models' finishes were set for a small panel. Under studio light, large and near, they need cleaner ones: paint with
// a clear coat, satin instead of chalk on the dark plastics. The colours stay the robot's own, a touch deeper because
// the film curve lifts them. Little gloss on the flat deck: seen from above it mirrors the lamps and turns pink.
function studioFinish(root: THREE.Object3D) {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
    if (!m?.isMeshStandardMaterial || seen.has(m)) return;
    seen.add(m);
    if (m.isMeshPhysicalMaterial && m.color.r > 0.8 && m.color.g < 0.2) {
      m.color.multiply(new THREE.Color(0.76, 1.06, 0.6)); // the film curve pulls a dark orange towards red
      Object.assign(m, { roughness: 0.6, specularIntensity: 0.3, clearcoat: 0.06, clearcoatRoughness: 0.22, envMapIntensity: 0.4 });
    } else if (m.color.r < 0.06 && m.roughness > 0.6 && m.roughness < 0.85) m.roughness = 0.46;
    else if (m.metalness > 0.8 && m.roughness > 0.3) m.roughness *= 0.8;
  });
}

/** Loads a robot as parts, standing on y = 0 and facing +X. It is freed with the stage. */
export async function loadRobot(
  kind: RobotKind,
  s: Studio,
  { origin = "middle", cart = false }: { origin?: "middle" | "axle"; cart?: boolean } = {},
) {
  const model = await (kind === "amr" ? buildAmr() : buildMiniAgv(kind === "rc" ? "remote-control" : "line-follower"));
  s.onDispose(model.dispose);
  const drive = DRIVE[kind];
  const small = kind !== "amr";
  const body = new THREE.Group(); // robot coordinates of the model files: drive axle at x = 0 (AMR)
  const root = new THREE.Group();
  root.add(body);
  const own = model.pieces.filter((p) => !p.cart);
  own.forEach((p) => body.add(p.object));
  studioFinish(root);
  s.shadows(root, small ? 0.006 : 0.024);

  const seat = own.reduce((b, p) => b.expandByObject(p.object), new THREE.Box3());
  const size = seat.getSize(new THREE.Vector3());
  body.position.set(origin === "axle" ? -drive.axle : -(seat.min.x + seat.max.x) / 2, -seat.min.y, 0);
  /** Bounds of the whole robot in `root`'s own coordinates. */
  const box = seat.clone().translate(body.position);

  // Which pieces carry wheels: the labelled one and those that follow it.
  const first = own.findIndex((p) => p.label?.startsWith(small ? "Wheel ×" : "Drive wheel"));
  const wheels = own.slice(first, first + (small ? 4 : 2)).map((p) => {
    const spin = p.object.children[0];
    return { spin, right: spin.position.z > 0, radius: drive.wheel as number };
  });
  const casters = small ? [] : own.filter((_, i) => i === own.findIndex((p) => p.label?.startsWith("Caster")) || own[i - 1]?.label?.startsWith("Caster"));
  for (const p of casters) {
    const swivel = p.object.children.find((c) => c.userData.live);
    const spin = swivel?.children.find((c) => c.userData.live);
    if (spin) wheels.push({ spin, right: p.offset[2] > 0, radius: 0.025 });
  }
  let head: THREE.Object3D | undefined;
  own.find((p) => p.label === "2D LiDAR")?.object.traverse((o) => void (o.userData.live && (head = o)));

  const lastStage = Math.max(...own.map((p) => p.stage));
  const rotation = new THREE.Quaternion();
  const none = new THREE.Quaternion();
  const swing = new THREE.Vector3();
  let spreadBy = 1;
  let bob = 0;

  const parts = own.map((p, i) => {
    const middle = new THREE.Box3().setFromObject(p.object).getCenter(new THREE.Vector3());
    body.worldToLocal(root.localToWorld(middle));
    const part: RobotPart & { speed: number; phase: number } = {
      label: p.label,
      detail: p.detail,
      stage: p.stage,
      shell: p.shell,
      object: p.object,
      end: new THREE.Vector3(...p.offset),
      via: new THREE.Vector3(...(p.via ?? (p.offset.map((v) => v / 2) as [number, number, number]))),
      turn: new THREE.Euler(),
      apart: 0,
      speed: 0,
      phase: i * 1.7,
      anchor: () => body.localToWorld(middle.clone().applyQuaternion(p.object.quaternion).add(p.object.position)),
      set(v) {
        part.apart = v;
        const t = Math.max(v, 0);
        // A curve from the seat past `via` to `end`; beyond 1 it carries on, so an overshoot stays smooth.
        p.object.position
          .copy(part.via)
          .multiplyScalar(2 * t * (1 - t) * spreadBy)
          .addScaledVector(part.end, t * t * spreadBy);
        if (part.turn.x || part.turn.y || part.turn.z) {
          p.object.quaternion.slerpQuaternions(none, rotation.setFromEuler(part.turn), Math.min(t, 1.2));
          // Turn about its own middle, not about the robot's.
          p.object.position.add(middle).sub(swing.copy(middle).applyQuaternion(p.object.quaternion));
        }
        if (bob) p.object.position.y += Math.sin(bob * 1.3 + part.phase) * size.y * 0.004 * clamp01(t) * spreadBy;
      },
    };
    return part;
  });

  let springing: { to: number; since: number } | null = null;
  let left = 0, right = 0;

  const tow = cart && kind === "amr" ? new THREE.Group() : undefined;
  if (tow) {
    const load = new THREE.Group();
    model.pieces.filter((p) => p.cart).forEach((p) => load.add(p.object));
    load.position.set(-HITCH_X, body.position.y, 0);
    tow.add(load);
    s.shadows(tow, 0.024);
    model.pieces.forEach((p) => p.tow?.(1));
  }

  const robot = {
    kind,
    root,
    size,
    box,
    parts: parts as RobotPart[],
    /** The cart, turning about the hitch pin. Add it to the scene (not to `root`) and give it the route's `cart` pose. */
    cart: tow,
    /** Wheel radius and half the distance between the wheels, in metres. */
    drive,
    get lidarAngle() {
      return head?.rotation.y ?? 0;
    },
    /** A named part, by the start of its label: part("Drive wheel"). */
    part(name: string) {
      const found = parts.find((p) => p.label?.startsWith(name));
      if (!found) throw new Error(`No part "${name}" on ${kind}: ${parts.map((p) => p.label).filter(Boolean).join(", ")}`);
      return found as RobotPart;
    },
    /** 1 = apart, 0 = whole. The same number always gives the same picture, so scroll can drive it both ways. The robot
     *  builds from the floor up; `stagger` is how much the stages wait for each other (0 = all at once). */
    set(apart: number, { stagger = 1.4 }: { stagger?: number } = {}) {
      springing = null;
      const built = (1 - apart) * (1 + stagger);
      for (const p of parts) p.set(apart > 1 ? apart : 1 - smooth(clamp01(built - (p.stage / lastStage) * stagger)));
    },
    /** Assembles (0) or takes apart (1) by itself, with springs, stage after stage. */
    springTo(to: number) {
      if (springing?.to === to) return;
      springing = { to, since: 0 };
      if (s.reduceMotion) for (const p of parts) p.set(to);
    },
    /** Further out than the model's own exploded view (1): 1.6 hangs the parts well clear of each other. */
    spread(k: number) {
      spreadBy = k;
      for (const p of parts) p.set(p.apart);
    },
    /** Turns the wheels to where they are after so many metres (left and right side). */
    roll(l: number, r = l) {
      left = l;
      right = r;
    },
    /** The same robot once more, whole and without its cart, for another stage. It shares every shape and finish, so there
     *  is nothing to build. */
    twin() {
      const copy = root.clone(), nodes: THREE.Object3D[] = [], theirs: THREE.Object3D[] = [];
      root.traverse((o) => void nodes.push(o));
      copy.traverse((o) => void theirs.push(o));
      const same = (o: THREE.Object3D) => theirs[nodes.indexOf(o)];
      const turning = wheels.map((w) => ({ ...w, spin: same(w.spin) })), scanner = head && same(head);
      return {
        root: copy,
        roll(l: number, r = l) {
          for (const w of turning) w.spin.rotation.z -= (w.right ? r : l) / w.radius;
        },
        update(_t: number, dt: number) {
          if (scanner && !s.reduceMotion) scanner.rotation.y += dt * 2.4;
        },
      };
    },
    /** Bounds with every part out where `end` and `spread` put it, for framing the exploded view. */
    apartBox() {
      const now = parts.map((p) => p.apart);
      const [b, held] = [bob, new THREE.Matrix4().copy(root.matrixWorld)];
      bob = 0;
      parts.forEach((p) => p.set(1));
      root.updateMatrixWorld(true);
      const out = parts.reduce((all, p) => all.expandByObject(p.object), new THREE.Box3()).applyMatrix4(held.invert());
      bob = b;
      parts.forEach((p, i) => p.set(now[i]));
      return out;
    },
    /** Every frame. */
    update(t: number, dt: number) {
      if (!s.reduceMotion) bob = t;
      if (springing && !s.reduceMotion) {
        springing.since += dt;
        const { to, since } = springing;
        for (const p of parts) {
          const order = to === 0 ? p.stage : lastStage - p.stage;
          let v = p.apart;
          if (since > order * STAGE_GAP) {
            for (let rest = dt; rest > 0; rest -= 1 / 120) {
              const step = Math.min(rest, 1 / 120);
              p.speed += (STIFFNESS * (to - v) - DAMPING * p.speed) * step;
              v += p.speed * step;
            }
          }
          p.set(v);
        }
      } else if (bob) for (const p of parts) if (p.apart > 0) p.set(p.apart);
      own.forEach((p, i) => p.update?.(clamp01(parts[i].apart), s.reduceMotion ? 0 : dt));
      for (const w of wheels) w.spin.rotation.z -= (w.right ? right : left) / w.radius;
    },
  };
  // Puts every moving bit (wheels, gears, casters) in its starting place.
  robot.update(0, 0);
  return robot;
}

/**
 * Hangs a part at a place on the stage: its middle lands on the pixel (x, y), `nearer` metres closer to the camera than
 * `centre`. Sets the part's way there; then drive it with `part.set(0..1)` or the robot's `set`. Call it again after the
 * camera or the stage's size changes.
 */
export function hang(part: RobotPart, s: Studio, { x, y, nearer = 0, centre }: { x: number; y: number; nearer?: number; centre: THREE.Vector3 }) {
  const { camera, host } = s;
  const keep = part.apart;
  part.set(0);
  const seat = part.anchor().clone();
  const ahead = camera.getWorldDirection(new THREE.Vector3());
  const depth = centre.clone().sub(camera.position).dot(ahead) - nearer;
  const to = new THREE.Vector3((x / host.clientWidth) * 2 - 1, 1 - (y / host.clientHeight) * 2, 0.5).unproject(camera).sub(camera.position);
  to.multiplyScalar(depth / to.dot(ahead)).add(camera.position);
  // The way is measured in the robot's own directions and size.
  const own = part.object.parent!;
  part.end.copy(own.worldToLocal(to)).sub(own.worldToLocal(seat));
  part.via.copy(part.end).multiplyScalar(0.5);
  part.set(keep);
}
