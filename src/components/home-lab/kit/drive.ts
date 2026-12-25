import * as THREE from "three";
import { purePursuit, type Pose } from "../../three/pure-pursuit";
import { HITCH_X } from "../../three/amr-model";
import { trail } from "../../three/trailer";
import type { Robot } from "./robots";
import { ACCENT, flatMaterial as flat, type Studio } from "./studio";

type XZ = { x: number; z: number };
const GREY = new THREE.Color("#9aa3b0");
/** From the hitch pin back to the cart's fixed axle (the cart in amr-model.ts), metres. */
const CART_AXLE = 0.725;

export interface RoutePose extends XZ {
  heading: number;
  /** Pure pursuit's goal point and the curvature of the arc towards it (sign = side). */
  goal: XZ;
  curvature: number;
  /** Metres each side's wheels have rolled. */
  left: number;
  right: number;
  /** Share of the path behind the robot, 0..1. */
  done: number;
  /** Heading of a towed cart. */
  cart: number;
}
export type Route = ReturnType<typeof planRoute>;

/**
 * Drives the whole path once with pure pursuit, in advance, and keeps every step. After that any moment of the drive can
 * be asked for: by progress (scroll) or by time, forwards or backwards, always the same.
 */
export function planRoute(
  through: readonly (readonly [number, number])[],
  { lookahead = 0.55, speed = 0.6, closed = false, half = 0.183 }: { lookahead?: number; speed?: number; closed?: boolean; half?: number } = {},
) {
  const curve = new THREE.CatmullRomCurve3(through.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, "centripetal");
  const length = curve.getLength();
  const step = Math.min(0.02, lookahead / 20);
  const path: XZ[] = curve.getSpacedPoints(Math.ceil(length / step)).map(({ x, z }) => ({ x, z }));
  const n = path.length - 1;
  // The goal point needs path ahead of it to the very end: once more round a closed path, straight on past an open one.
  const track = path.slice();
  if (closed) for (let lap = 0; lap < 2; lap++) track.push(...path.slice(1));
  else {
    const [a, b] = [path[n - 1], path[n]];
    const ahead = Math.ceil((lookahead * 2) / step);
    for (let i = 1; i <= ahead; i++) track.push({ x: b.x + (b.x - a.x) * i, z: b.z + (b.z - a.z) * i });
  }

  const pose: Pose = { ...path[0], heading: Math.atan2(path[1].z - path[0].z, path[1].x - path[0].x) };
  const axle = { x: pose.x + Math.cos(pose.heading) * (HITCH_X - CART_AXLE), z: pose.z + Math.sin(pose.heading) * (HITCH_X - CART_AXLE) };
  const from = closed ? n : 0; // a closed path is driven one lap first, so the lap that is kept joins up with itself
  const kept: number[][] = [];
  let near = 0, left = 0, right = 0;
  for (let i = 0; i < (track.length * 3 * step) / step; i++) {
    const before = pose.heading;
    const at = { x: pose.x, z: pose.z };
    const r = purePursuit(pose, track, near, lookahead, step, 1);
    const cart = trail(axle, { x: at.x + Math.cos(before) * HITCH_X, z: at.z + Math.sin(before) * HITCH_X }, CART_AXLE);
    if (r.nearest >= from) kept.push([at.x, at.z, before, r.goal - from, r.curvature, left, right, r.nearest - from, cart]);
    near = r.nearest;
    left += step + (pose.heading - before) * half;
    right += step - (pose.heading - before) * half;
    if (near >= from + n) break;
  }
  for (let i = 1; i < kept.length; i++) kept[i][8] = kept[i - 1][8] + Math.atan2(Math.sin(kept[i][8] - kept[i - 1][8]), Math.cos(kept[i][8] - kept[i - 1][8]));
  const last = kept.length - 1;
  const metres = last * step;

  /** The drive at 0..1 of its length. */
  function at(progress: number): RoutePose {
    const f = Math.min(Math.max(progress, 0), 1) * last;
    const i = Math.min(Math.floor(f), last - 1);
    const [a, b] = [kept[i], kept[i + 1]];
    const v = (k: number) => a[k] + (b[k] - a[k]) * (f - i);
    const g = closed ? v(3) % n : Math.min(v(3), n);
    const [p, q] = [path[Math.floor(g)], path[Math.min(Math.floor(g) + 1, n)]];
    const w = g - Math.floor(g);
    return {
      x: v(0), z: v(1), heading: v(2), curvature: v(4), left: v(5), right: v(6), done: Math.min(v(7) / n, 1), cart: v(8),
      goal: { x: p.x + (q.x - p.x) * w, z: p.z + (q.z - p.z) * w },
    };
  }
  const ramp = 0.9; // seconds to reach full speed, and to stop
  return {
    path,
    lookahead,
    length: metres,
    closed,
    /** Seconds the drive takes at its speed. */
    seconds: metres / speed + (closed ? 0 : ramp),
    at,
    /** The drive after `t` seconds: pulls away and stops softly. A closed path goes on for ever. */
    atTime(t: number) {
      if (closed) return at(((t * speed) / metres) % 1);
      const all = metres / speed + ramp;
      const c = Math.min(Math.max(t, 0), all);
      const soft = (u: number) => (u < ramp ? (u * u) / (2 * ramp) : u - ramp / 2);
      const d = c < all / 2 ? soft(c) : metres / speed - soft(all - c);
      return at((d * speed) / metres);
    },
    /** The progress at which the robot comes nearest to a point: where a stop on the way is. */
    progressAt(p: XZ) {
      let best = 0, d = Infinity;
      kept.forEach((k, i) => {
        const e = Math.hypot(k[0] - p.x, k[1] - p.z);
        if (e < d) [best, d] = [i, e];
      });
      return best / last;
    },
  };
}

/** Puts a robot (loaded with `origin: "axle"`) and its cart where the drive says, wheels turned to match. */
export function driveTo(robot: Pick<Robot, "root" | "roll"> & Partial<Pick<Robot, "cart">>, pose: RoutePose) {
  robot.root.position.set(pose.x, robot.root.position.y, pose.z);
  robot.root.rotation.y = -pose.heading;
  robot.roll(pose.left, pose.right);
  if (robot.cart) {
    robot.cart.position.set(pose.x + Math.cos(pose.heading) * HITCH_X, 0, pose.z + Math.sin(pose.heading) * HITCH_X);
    robot.cart.rotation.y = -pose.cart;
  }
}

/* ---------- drawing on the floor ---------- */

// A strip on the floor along points; `aS` runs from 0 to its length in metres.
function ribbon(count: number) {
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(count * 6), 3);
  const uv = new THREE.BufferAttribute(new Float32Array(count * 4), 2);
  geo.setAttribute("position", pos).setAttribute("uv", uv);
  const index: number[] = [];
  for (let i = 0; i < count - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  geo.setIndex(index);
  const set = (pts: XZ[], width: number, y: number) => {
    let s = 0;
    for (let i = 0; i < count; i++) {
      const p = pts[i], a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, count - 1)];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = (-(b.z - a.z) / l) * width, nz = ((b.x - a.x) / l) * width; // twice the half width: room for a soft edge
      if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      pos.setXYZ(i * 2, p.x + nx, y, p.z + nz);
      pos.setXYZ(i * 2 + 1, p.x - nx, y, p.z - nz);
      uv.setXY(i * 2, s, 1);
      uv.setXY(i * 2 + 1, s, -1);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    return s;
  };
  return { geo, set };
}

const PLAIN = "varying vec2 vUv; varying vec3 vPos; void main() { vUv = uv; vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
// Covers `x` (distance in units of a half width, 1 at the line's edge), never thinner than about a pixel and a half.
const EDGE = "float line(float x) { float w = fwidth(x); float r = max(0.5, w * 0.75); return (1.0 - smoothstep(r - w * 0.5, r + w * 0.5, abs(x))) * min(1.0, 0.5 / (w * 0.75)); }";

/** Pure pursuit drawn on the floor: the path (behind the robot solid, ahead dotted), the lookahead circle, the goal point
 *  and the arc the robot steers. */
export function floorPlan(s: Studio, route: Route, { width = 0.014, color = ACCENT }: { width?: number; color?: THREE.Color } = {}) {
  const root = new THREE.Group();
  const opacity = { value: 1 };
  const signal = { value: color };

  const line = ribbon(route.path.length);
  const length = line.set(route.path, width, 0.002);
  const done = { value: 0 };
  root.add(
    new THREE.Mesh(line.geo, flat(
      { opacity, signal, grey: { value: GREY }, done, total: { value: length }, dash: { value: width * 5 } },
      PLAIN,
      `uniform float opacity, done, total, dash; uniform vec3 signal, grey; varying vec2 vUv; ${EDGE}
       void main() {
         float behind = 1.0 - smoothstep(done * total - 0.02, done * total + 0.02, vUv.x);
         float d = abs(fract(vUv.x / dash) - 0.5) * 2.0;
         float dots = 1.0 - smoothstep(0.5 - fwidth(vUv.x / dash) * 2.0, 0.5 + fwidth(vUv.x / dash) * 2.0, d);
         gl_FragColor = vec4(mix(grey, signal, behind), line(vUv.y) * mix(dots * 0.95, 1.0, behind) * opacity);
       }`,
    )),
  );

  const L = route.lookahead;
  const circle = new THREE.Mesh(
    new THREE.PlaneGeometry(L * 2.2, L * 2.2).rotateX(-Math.PI / 2).translate(0, 0.0025, 0),
    flat({ opacity, signal, radius: { value: L }, thick: { value: width * 0.55 } }, PLAIN,
      `uniform float opacity, radius, thick; uniform vec3 signal; varying vec3 vPos; ${EDGE}
       void main() {
         float r = length(vPos.xz);
         float ring = line((r - radius) / thick);
         gl_FragColor = vec4(signal, (ring * 0.75 + (1.0 - smoothstep(radius - 0.005, radius, r)) * 0.06) * opacity);
       }`),
  );
  const goal = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0.004, 0),
    flat({ opacity, signal }, PLAIN,
      `uniform float opacity; uniform vec3 signal; varying vec3 vPos;
       void main() {
         float r = length(vPos.xz) * 2.0, w = fwidth(r);
         float all = 1.0 - smoothstep(1.0 - w, 1.0, r), core = 1.0 - smoothstep(0.55 - w, 0.55, r), gap = 1.0 - smoothstep(0.75 - w, 0.75, r);
         gl_FragColor = vec4(mix(signal, mix(vec3(1.0), signal, core), gap), all * opacity);
       }`),
  );
  goal.scale.setScalar(width * 7.5);
  const ARC = 40;
  const bend = ribbon(ARC);
  const points: XZ[] = Array.from({ length: ARC }, () => ({ x: 0, z: 0 }));
  const arc = new THREE.Mesh(bend.geo, flat({ opacity, signal }, PLAIN,
    `uniform float opacity; uniform vec3 signal; varying vec2 vUv; ${EDGE} void main() { gl_FragColor = vec4(signal, line(vUv.y) * 0.9 * opacity); }`));
  arc.frustumCulled = false;
  root.add(circle, arc, goal);
  s.noShadow(root);

  return {
    root,
    /** Fades the whole drawing. */
    set opacity(v: number) {
      opacity.value = v;
    },
    /** Shows or hides the working parts (circle, arc, goal), leaving the path. */
    set working(v: boolean) {
      circle.visible = arc.visible = goal.visible = v;
    },
    update(pose: RoutePose) {
      done.value = pose.done;
      circle.position.set(pose.x, 0, pose.z);
      goal.position.set(pose.goal.x, 0, pose.goal.z);
      const { curvature: k, heading, goal: g } = pose;
      const chord = Math.hypot(g.x - pose.x, g.z - pose.z);
      const len = Math.abs(k) < 1e-4 ? chord : (2 * Math.asin(Math.min(1, (chord * Math.abs(k)) / 2))) / Math.abs(k);
      const [c, sn] = [Math.cos(heading), Math.sin(heading)];
      points.forEach((p, j) => {
        const d = (len * j) / (ARC - 1);
        const fwd = Math.abs(k) < 1e-4 ? d : Math.sin(k * d) / k;
        const side = Math.abs(k) < 1e-4 ? 0 : (1 - Math.cos(k * d)) / k;
        p.x = pose.x + c * fwd - sn * side;
        p.z = pose.z + sn * fwd + c * side;
      });
      bend.set(points, width * 0.8, 0.003);
    },
  };
}

/* ---------- LiDAR ---------- */

/** Distance from (x, z) along `angle` (0 = +X, turning towards +Z) to the first thing in the way, or `range`. */
export type Cast = (x: number, z: number, angle: number, range: number) => number;
export type Obstacle =
  | { x: number; z: number; w: number; d: number; turn?: number }
  | { x: number; z: number; r: number }
  | { from: [number, number]; to: [number, number] };

/** What the LiDAR can hit: boxes (centre, size), circles, wall lines. */
export function castShapes(shapes: Obstacle[]): Cast {
  const segments: [number, number, number, number][] = [];
  const circles: { x: number; z: number; r: number }[] = [];
  for (const o of shapes) {
    if ("r" in o) circles.push(o);
    else if ("from" in o) segments.push([...o.from, ...o.to]);
    else {
      const [c, s] = [Math.cos(o.turn ?? 0), Math.sin(o.turn ?? 0)];
      const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [o.x + (a * o.w * c) / 2 - (b * o.d * s) / 2, o.z + (a * o.w * s) / 2 + (b * o.d * c) / 2]);
      p.forEach((a, i) => segments.push([a[0], a[1], p[(i + 1) % 4][0], p[(i + 1) % 4][1]]));
    }
  }
  return (x, z, angle, range) => {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    let best = range;
    for (const [ax, az, bx, bz] of segments) {
      const ex = bx - ax, ez = bz - az;
      const det = dx * ez - dz * ex;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((ax - x) * ez - (az - z) * ex) / det;
      const u = ((ax - x) * dz - (az - z) * dx) / det;
      if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
    }
    for (const c of circles) {
      const ox = c.x - x, oz = c.z - z;
      const along = ox * dx + oz * dz;
      const off = c.r * c.r - (ox * ox + oz * oz - along * along);
      if (along > 0 && off > 0 && along - Math.sqrt(off) < best) best = along - Math.sqrt(off);
    }
    return best;
  };
}

/** The LiDAR's view: a sweep over the floor, stopped by whatever is in the way, and a dot where each ray lands. */
export function lidarFan(
  s: Studio,
  { cast, range = 2.4, rays = 480, dotHeight = 0.06, dot = 0.022, color = ACCENT }: { cast: Cast; range?: number; rays?: number; dotHeight?: number; dot?: number; color?: THREE.Color },
) {
  const root = new THREE.Group();
  const uniforms = {
    signal: { value: color }, sweep: { value: 0 }, range: { value: range }, opacity: { value: 1 },
    dot: { value: dot }, scale: { value: 1 },
  };
  const pos = new THREE.BufferAttribute(new Float32Array((rays + 2) * 3), 3);
  const fan = new THREE.BufferGeometry().setAttribute("position", pos);
  fan.setIndex(Array.from({ length: rays }, (_, i) => [0, i + 1, i + 2]).flat());
  const since = "const float TAU = 6.2831853; float since(float a) { return mod(sweep - a, TAU); }";
  const mesh = new THREE.Mesh(fan, flat(uniforms, "varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    `uniform vec3 signal; uniform float sweep, range, opacity; varying vec3 vPos; ${since}
     void main() {
       float r = length(vPos.xz), d = since(atan(vPos.z, vPos.x));
       float edge = 1.0 - smoothstep(0.0, 0.012 / max(r / range, 0.08), d);
       float fade = 1.0 - smoothstep(range * 0.35, range, r);
       gl_FragColor = vec4(signal, (exp(-d * 1.1) * 0.2 + exp(-d * 9.0) * 0.16 + edge * 0.4) * (0.25 + 0.75 * fade) * opacity);
     }`));
  const hitPos = new THREE.BufferAttribute(new Float32Array(rays * 3), 3);
  const hitOn = new THREE.BufferAttribute(new Float32Array(rays), 1);
  const dots = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", hitPos).setAttribute("aOn", hitOn),
    flat(uniforms,
      `attribute float aOn; uniform float sweep, dot, scale; varying float vA; ${since}
       void main() {
         float d = since(atan(position.z, position.x));
         vA = aOn * (0.25 + 0.75 * exp(-d * 1.3));
         vec4 mv = modelViewMatrix * vec4(position, 1.0);
         gl_PointSize = max(dot * (1.0 + exp(-d * 6.0)) * scale / -mv.z, 2.0) * step(0.5, aOn);
         gl_Position = projectionMatrix * mv;
       }`,
      `uniform vec3 signal; uniform float opacity; varying float vA;
       void main() { float m = 1.0 - smoothstep(0.32, 0.5, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(signal, m * vA * opacity); }`),
  );
  mesh.frustumCulled = dots.frustumCulled = false;
  mesh.renderOrder = 1;
  dots.renderOrder = 2;
  root.add(mesh, dots);
  s.noShadow(root);
  return {
    root,
    set opacity(v: number) {
      uniforms.opacity.value = v;
    },
    /** `sweep` is an angle in the world: seconds x 2.4 looks like a real one; `-robot.lidarAngle + heading` matches the model's head. */
    update(at: XZ, sweep: number) {
      root.position.set(at.x, 0, at.z);
      uniforms.sweep.value = sweep;
      uniforms.scale.value = pointScale(s);
      pos.setXYZ(0, 0, 0.0035, 0);
      for (let i = 0; i <= rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        const d = cast(at.x, at.z, a, range);
        pos.setXYZ(i + 1, Math.cos(a) * d, 0.0035, Math.sin(a) * d);
        if (i === rays) break;
        hitPos.setXYZ(i, Math.cos(a) * d, dotHeight, Math.sin(a) * d);
        hitOn.setX(i, d < range - 1e-3 ? 1 : 0);
      }
      pos.needsUpdate = hitPos.needsUpdate = hitOn.needsUpdate = true;
    },
  };
}

/** Pixels per metre at one metre from the camera, for point sizes given in metres. */
export function pointScale(s: Studio) {
  return s.renderer.domElement.height / 2 / Math.tan((s.camera.fov * Math.PI) / 360);
}

/* ---------- the corridor he mapped ---------- */

// slam_toolbox's occupancy grid of the building corridor: 1000 x 775 pixels at 0.05 m.
const MAP = { src: "/images/amr-map.webp", w: 1000, h: 775, metres: 0.05 };
const CELL = 4;
const GW = Math.ceil(MAP.w / CELL), GH = Math.ceil(MAP.h / CELL);
const mapPoint = (px: number, py: number): [number, number] => [(px - MAP.w / 2) * MAP.metres, (py - MAP.h / 2) * MAP.metres];
// The middle of the long corridor, the corner and the cross corridor, read off the map.
const CENTRE_LINE = ([[254, 85], [258, 180], [262, 300], [266, 420], [270, 510], [267, 555], [281, 584], [315, 590], [365, 587], [450, 584], [550, 581], [650, 579], [760, 580], [815, 580]] as const).map(([x, y]) => mapPoint(x, y));

/** The corridor from the AMR's real SLAM map, as standing points that appear where the LiDAR has looked. Metres, true
 *  size (about 28 m by 25 m), middle of the map at the origin. */
export async function corridorMap(s: Studio, { height = 1.1, lookahead = 1.3 }: { height?: number; lookahead?: number } = {}) {
  const image = await new THREE.ImageLoader().loadAsync(MAP.src);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [MAP.w, MAP.h];
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const px = ctx.getImageData(0, 0, MAP.w, MAP.h).data;
  const cells = new Uint8Array(GW * GH); // 0 unknown, 1 free, 2 wall
  const pts: number[] = [], rand: number[] = [], owner: number[] = [];
  for (let y = 0; y < MAP.h; y++) {
    for (let x = 0; x < MAP.w; x++) {
      const v = px[(y * MAP.w + x) * 4];
      const c = Math.floor(y / CELL) * GW + Math.floor(x / CELL);
      if (v < 100) {
        cells[c] = 2;
        for (let k = 0; k < 3; k++) {
          const [wx, wz] = mapPoint(x + Math.random(), y + Math.random());
          pts.push(wx, Math.random() ** 1.4 * height, wz);
          rand.push(Math.random());
          owner.push(c);
        }
      } else if (v > 240 && !cells[c]) cells[c] = 1;
    }
  }
  const cast: Cast = (x, z, angle, range) => {
    const ox = (x / MAP.metres + MAP.w / 2) / CELL, oy = (z / MAP.metres + MAP.h / 2) / CELL;
    const dx = Math.cos(angle) / 2, dy = Math.sin(angle) / 2;
    const unit = CELL * MAP.metres;
    for (let i = 1; i * 0.5 * unit < range; i++) {
      const cx = Math.floor(ox + dx * i), cy = Math.floor(oy + dy * i);
      if (cx < 0 || cy < 0 || cx >= GW || cy >= GH || cells[cy * GW + cx] !== 1) return i * 0.5 * unit;
    }
    return range;
  };
  const route = planRoute(CENTRE_LINE, { lookahead, speed: 1.4 });
  // When on the route each cell is first seen, so the map can be built up to any point of it, and back.
  const RANGE = 7;
  const first = new Float32Array(GW * GH).fill(2);
  for (let i = 0; i <= 260; i++) {
    const p = route.at(i / 260);
    for (let r = 0; r < 260; r++) {
      const a = (r / 260) * Math.PI * 2;
      const d = cast(p.x, p.z, a, RANGE);
      for (let q = 0; q <= d + 0.25; q += 0.1) {
        const c = Math.floor(((p.z + Math.sin(a) * q) / MAP.metres + MAP.h / 2) / CELL) * GW + Math.floor(((p.x + Math.cos(a) * q) / MAP.metres + MAP.w / 2) / CELL);
        // Nearer things are mapped a moment before far ones.
        if (first[c] > 1.5) first[c] = Math.max(0, i / 260 - 0.012 + q * 0.0025);
      }
    }
  }
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  cloud.setAttribute("aRand", new THREE.Float32BufferAttribute(rand, 1));
  cloud.setAttribute("aFirst", new THREE.Float32BufferAttribute(owner.map((c) => first[c]), 1));
  const seen = new THREE.DataTexture(first, GW, GH, THREE.RedFormat, THREE.FloatType);
  seen.needsUpdate = true;
  s.onDispose(() => seen.dispose());
  const uniforms = {
    signal: { value: ACCENT }, grey: { value: new THREE.Color("#6d7683") }, progress: { value: 0 }, sweep: { value: 0 },
    origin: { value: new THREE.Vector3() }, scale: { value: 1 }, opacity: { value: 1 }, seen: { value: seen },
  };
  const points = new THREE.Points(cloud, flat(uniforms,
    `attribute float aRand, aFirst; uniform float progress, sweep, scale; uniform vec3 origin; varying float vGlow, vA;
     void main() {
       float age = progress - aFirst;
       float on = smoothstep(0.0, 0.004, age + aRand * 0.003);
       vec3 d = position - origin;
       float since = mod(sweep - atan(d.z, d.x), 6.2831853);
       vGlow = max(exp(-since * 1.6) * (1.0 - smoothstep(3.0, 7.0, length(d.xz))), exp(-age * 60.0)) * on;
       vA = on * (0.42 + 0.58 * vGlow);
       vec4 mv = modelViewMatrix * vec4(position, 1.0);
       gl_PointSize = clamp((0.018 + aRand * 0.012 + vGlow * 0.016) * scale / -mv.z, 1.3, 9.0);
       gl_Position = projectionMatrix * mv;
     }`,
    `uniform vec3 signal, grey; uniform float opacity; varying float vGlow, vA;
     void main() { float m = 1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(mix(grey, signal, vGlow), m * vA * opacity); }`));
  points.frustumCulled = false;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GW * CELL * MAP.metres, GH * CELL * MAP.metres).rotateX(-Math.PI / 2), flat(uniforms, PLAIN,
    `uniform sampler2D seen; uniform float progress, opacity; uniform vec3 grey; varying vec2 vUv;
     void main() { float on = step(texture2D(seen, vec2(vUv.x, 1.0 - vUv.y)).r, progress); gl_FragColor = vec4(grey, on * 0.1 * opacity); }`));
  floor.position.set(((GW * CELL - MAP.w) * MAP.metres) / 2, 0.001, ((GH * CELL - MAP.h) * MAP.metres) / 2);
  const root = s.noShadow(new THREE.Group().add(floor, points));
  return {
    root,
    route,
    cast,
    set opacity(v: number) {
      uniforms.opacity.value = v;
    },
    /** Shows what has been mapped by `progress` (0..1) of the route; `sweep` lights the walls the beam is on. */
    update(progress: number, at: XZ, sweep: number) {
      uniforms.progress.value = progress;
      uniforms.sweep.value = sweep;
      uniforms.origin.value.set(at.x, 0, at.z);
      uniforms.scale.value = pointScale(s);
    },
  };
}
