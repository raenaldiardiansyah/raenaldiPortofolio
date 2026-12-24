import * as THREE from "three";
import type { Studio } from "./studio";

/** A thing the camera can frame: a box, any object, a robot (its box follows its root), or several of them. */
export type Fit = THREE.Box3 | THREE.Object3D | { box: THREE.Box3; root: THREE.Object3D } | Fit[];
export type Rect = Element | { x: number; y: number; w: number; h: number };

export interface FramedView {
  fit: Fit;
  /** Degrees round the robot: 0 looks at its face (+X), 90 at its right side (+Z), 180 at its back. */
  azimuth: number;
  /** Degrees above the floor. */
  elevation: number;
  /** Where in the stage the thing must land: an element (an empty div in your layout) or fractions of the stage. */
  rect?: Rect;
  /** Fraction of the rectangle left free round the thing. */
  pad?: number;
  /** Vertical field of view, degrees: 18 is a long lens (product shot), 40 a close, lively one. */
  fov?: number;
  /** For something that turns on the spot: frames everything it sweeps, so it never grows out of the rectangle. */
  round?: boolean;
}
export interface FreeView {
  position: THREE.Vector3Like;
  target: THREE.Vector3Like;
  fov?: number;
  /** Moves the picture, in fractions of the stage: { x: .2 } shifts it a fifth to the right. */
  shift?: { x?: number; y?: number };
}
export type View = FramedView | FreeView;

const N = 9; // azimuth, elevation, log distance, target xyz, shift xy, fov
type State = number[];
const RAD = Math.PI / 180;

const forward = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), point = new THREE.Vector3();
const corners: [number, number, number][] = [];
for (const x of [0, 1]) for (const y of [0, 1]) for (const z of [0, 1]) corners.push([x, y, z]);

/** The camera: framed views, damped flights between them, and paths tied to the scroll. Call `update(dt)` every frame. */
export function cameraRig(s: Studio, start: View) {
  const { camera, host } = s;
  const offset = { azimuth: 0, elevation: 0, zoom: 1 };
  let swayBy = 0;
  let size = "";
  let frame = 0;
  const rects = new WeakMap<Element, { x: number; y: number; w: number; h: number; at: number }>();

  // An element's place in the stage; read again now and then, and at once when the stage changes size.
  const rectOf = (r?: Rect) => {
    if (!r) return { x: 0, y: 0, w: 1, h: 1 };
    if (!(r instanceof Element)) return r;
    const known = rects.get(r);
    if (known && frame - known.at < 20) return known;
    const a = r.getBoundingClientRect(), b = host.getBoundingClientRect();
    const now = { x: (a.left - b.left) / b.width, y: (a.top - b.top) / b.height, w: a.width / b.width, h: a.height / b.height, at: frame };
    if (now.w && now.h) rects.set(r, now);
    return now.w && now.h ? now : { x: 0, y: 0, w: 1, h: 1 };
  };

  const box = new THREE.Box3();
  const bounds = (fit: Fit, out: THREE.Box3): THREE.Box3 => {
    if (Array.isArray(fit)) {
      const all = fit.map((f) => bounds(f, new THREE.Box3()));
      return all.reduce((sum, b) => sum.union(b), out.makeEmpty());
    }
    if (fit instanceof THREE.Box3) return out.copy(fit);
    if (fit instanceof THREE.Object3D) return out.setFromObject(fit);
    fit.root.updateWorldMatrix(true, false);
    return out.copy(fit.box).applyMatrix4(fit.root.matrixWorld);
  };
  function resolve(view: View): State {
    const fov = view.fov ?? 24;
    if ("position" in view) {
      const d = point.copy(view.position as THREE.Vector3).sub(view.target as THREE.Vector3);
      const dist = d.length();
      return [Math.atan2(d.z, d.x), Math.asin(d.y / dist), Math.log(dist), view.target.x, view.target.y, view.target.z, (view.shift?.x ?? 0) * 2, -(view.shift?.y ?? 0) * 2, fov];
    }
    bounds(view.fit, box);
    const az = view.azimuth * RAD, el = view.elevation * RAD;
    const centre = box.getCenter(new THREE.Vector3());
    forward.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)); // from the target to the camera
    side.set(Math.sin(az), 0, -Math.cos(az));
    up.crossVectors(forward, side);
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const reach = Math.hypot(half.x, half.z);
    const pts = view.round
      ? Array.from({ length: 32 }, (_, i) => new THREE.Vector3(Math.cos((i / 16) * Math.PI) * reach, i < 16 ? half.y : -half.y, Math.sin((i / 16) * Math.PI) * reach))
      : corners.map(([x, y, z]) => new THREE.Vector3((x * 2 - 1) * half.x, (y * 2 - 1) * half.y, (z * 2 - 1) * half.z));
    const seen = pts.map((p) => [p.dot(side), p.dot(up), p.dot(forward)]);
    const rect = rectOf(view.rect);
    const pad = 1 - (view.pad ?? 0.06);
    const tanV = Math.tan((fov * RAD) / 2), tanH = tanV * (host.clientWidth / Math.max(host.clientHeight, 1));
    const extent = (d: number) => {
      let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const [x, y, z] of seen) {
        const w = Math.max(d - z, 1e-4);
        x0 = Math.min(x0, x / w / tanH);
        x1 = Math.max(x1, x / w / tanH);
        y0 = Math.min(y0, y / w / tanV);
        y1 = Math.max(y1, y / w / tanV);
      }
      return [x0, x1, y0, y1];
    };
    let near = Math.max(...seen.map((p) => p[2])) * 1.02, far = near * 400 + 1;
    for (let i = 0; i < 30; i++) {
      const mid = Math.sqrt(near * far);
      const [x0, x1, y0, y1] = extent(mid);
      if ((x1 - x0) / 2 <= rect.w * pad && (y1 - y0) / 2 <= rect.h * pad) far = mid;
      else near = mid;
    }
    const [x0, x1, y0, y1] = extent(far);
    return [az, el, Math.log(far), centre.x, centre.y, centre.z, (rect.x + rect.w / 2) * 2 - 1 - (x0 + x1) / 2, 1 - (rect.y + rect.h / 2) * 2 - (y0 + y1) / 2, fov];
  }

  let goal: () => State = () => resolve(start);
  let seconds = 0;
  const now: State = resolve(start);
  const speed: State = Array(N).fill(0);

  const near = (to: State) => {
    // The short way round.
    to[0] = now[0] + Math.atan2(Math.sin(to[0] - now[0]), Math.cos(to[0] - now[0]));
    return to;
  };

  function apply() {
    const w = host.clientWidth, h = host.clientHeight;
    const az = now[0] + offset.azimuth * RAD + s.pointer.x * swayBy * -0.09;
    const el = THREE.MathUtils.clamp(now[1] + offset.elevation * RAD + s.pointer.y * swayBy * -0.05, 0.005, 1.56);
    const dist = Math.exp(now[2]) / offset.zoom;
    camera.position.set(now[3] + dist * Math.cos(el) * Math.cos(az), now[4] + dist * Math.sin(el), now[5] + dist * Math.cos(el) * Math.sin(az));
    camera.lookAt(now[3], now[4], now[5]);
    camera.fov = now[8];
    camera.near = Math.max(dist * 0.04, 0.002);
    camera.far = dist * 12 + 20;
    // A lens shift, not a turn: the robot moves over the page without its perspective changing.
    if (w && h) camera.setViewOffset(w, h, (-now[6] * w) / 2, (now[7] * h) / 2, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  apply();

  return {
    /** Added on top of whatever view is on: degrees and a zoom factor. Animate it freely (a slow drift, a drag). */
    offset,
    /** Glides to a view and stays on it, also when the page changes size or the thing in view moves. */
    fly(view: View, time = 1.4) {
      goal = () => resolve(view);
      seconds = s.reduceMotion ? 0 : time;
    },
    /** 0..1 along a smooth path through the views. Call it every frame with the scroll progress; `soften` seconds take
     *  the steps out of a mouse wheel. */
    path(views: View[], progress: number, soften = 0.35) {
      const at = Math.min(Math.max(progress, 0), 1) * (views.length - 1);
      const i = Math.min(Math.floor(at), views.length - 2);
      const f = at - i;
      goal = () => {
        const p = [i - 1, i, i + 1, i + 2].map((k) => resolve(views[Math.min(Math.max(k, 0), views.length - 1)]));
        for (let k = 1; k < 4; k++) p[k][0] = p[k - 1][0] + Math.atan2(Math.sin(p[k][0] - p[k - 1][0]), Math.cos(p[k][0] - p[k - 1][0]));
        return p[1].map((_, c) => {
          const [a, b, d, e] = [p[0][c], p[1][c], p[2][c], p[3][c]];
          // Catmull-Rom with halved tangents: smooth through every view, without swinging wide of them.
          const m0 = (d - a) * 0.35, m1 = (e - b) * 0.35;
          const f2 = f * f, f3 = f2 * f;
          return (2 * f3 - 3 * f2 + 1) * b + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) * d + (f3 - f2) * m1;
        });
      };
      seconds = s.reduceMotion ? 0 : soften;
    },
    /** How much the view leans with the pointer (1 = about 5 degrees). */
    sway(amount: number) {
      swayBy = s.reduceMotion || s.touch ? 0 : amount;
    },
    /** True once a flight has arrived. */
    get settled() {
      return speed.every((v) => Math.abs(v) < 0.02);
    },
    update(dt: number) {
      frame++;
      const fresh = `${host.clientWidth}x${host.clientHeight}`;
      const resized = fresh !== size;
      if (resized) frame += 20; // measure the rectangles again
      size = fresh;
      const to = near(goal());
      if (!seconds || resized) {
        for (let i = 0; i < N; i++) [now[i], speed[i]] = [to[i], 0];
      } else {
        // Critically damped: leaves softly, arrives without overshoot, and can be redirected halfway.
        const w = 5.8 / seconds;
        for (let i = 0; i < N; i++) {
          const gap = now[i] - to[i];
          const k = Math.exp(-w * dt);
          const c = (speed[i] + w * gap) * dt;
          now[i] = to[i] + (gap + c) * k;
          speed[i] = (speed[i] - w * c) * k;
        }
      }
      apply();
    },
  };
}
export type CameraRig = ReturnType<typeof cameraRig>;
