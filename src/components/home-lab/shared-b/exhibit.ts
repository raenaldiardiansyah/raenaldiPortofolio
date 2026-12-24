// One project as a thing on the stage, and what its layers do to it: a robot comes apart, a monitor comes up beside it,
// the camera goes into a screen. The options place `root`, turn it, and ask for `view` when they fly.
import * as THREE from "three";
import { laptop, loadRobot, monitor, phone, span, type Robot, type RobotPart, type Studio, type View } from "../kit/three";
import { DEVICE, LAYERS, partName, PICTURE } from "./layers";
import { screens } from "./screens";
import { shut } from "./shut";

const KIND = { amr: "amr", "agv-line-follower": "line-follower", "rc-iot": "rc" } as const;
type Rect = { x: number; y: number; w: number; h: number };
export interface Look {
  rect: Element;
  azimuth?: number;
  elevation?: number;
  fov?: number;
}

/** `scale` is the robot's; `width` a screen's in metres (a phone's height). `alone`: a picture takes the robot's place
 *  instead of standing beside it. */
export async function exhibit(s: Studio, slug: string, { scale = 1, width = 1, robot: given, alone = false }: { scale?: number; width?: number; robot?: Robot; alone?: boolean } = {}) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  let robot: Robot | undefined, device: { root: THREE.Object3D; lit: (v: number) => void } | undefined;
  if (slug in KIND) {
    robot = given ?? (await loadRobot(KIND[slug as keyof typeof KIND], s));
    robot.root.scale.setScalar(scale);
    body.add(robot.root);
    shut(robot, true);
  } else {
    const image = PICTURE[slug], kind = DEVICE[slug];
    device = await (kind === "phone" ? phone(s, { image, height: width }) : kind === "laptop" ? laptop(s, { image, width }) : monitor(s, { image, width }));
    body.add(device.root);
  }
  const fx = device && screens(device.root);
  let face: THREE.Mesh | undefined;
  device?.root.traverse((o) => {
    if (((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.isShaderMaterial) face = o as THREE.Mesh;
  });
  root.updateMatrixWorld(true);
  const still = robot ? robot.box.clone().applyMatrix4(robot.root.matrixWorld) : new THREE.Box3().setFromObject(body);
  const size = still.getSize(new THREE.Vector3());
  // The monitor beside a robot is as big as the robot asks for.
  const wide = Math.max(size.x, size.y, size.z) * (slug === "amr" ? 0.92 : 1.5);
  const side: Record<string, { root: THREE.Object3D; lit: (v: number) => void; box: THREE.Box3; up: number }> = {};
  const layers = LAYERS[slug];
  let now = 0, aside = 0, closing = 0;
  const box = new THREE.Box3();

  const self = {
    slug, root, robot, body, size,
    lit: (v: number) => device?.lit(v),
    haze: (v: number) => fx?.haze(v),
    look: fx?.look,
    /** Turns to a layer; resolves when `view` can be asked for it. */
    async layer(i: number) {
      now = i;
      const l = layers[i];
      if (robot) {
        if (l.parts) {
          shut(robot, false);
          closing = 0;
          robot.spread(slug === "amr" ? 0.72 : 1);
          robot.springTo(1);
        } else {
          robot.springTo(0);
          closing = 1.6;
        }
      }
      if (l.image && !side[l.image]) {
        const m = await monitor(s, { image: l.image, width: wide });
        screens(m.root);
        m.root.visible = false;
        if (!alone) m.root.position.set(size.x * 0.1, 0, -wide * 0.2);
        side[l.image] = { ...m, up: 0, box: new THREE.Box3().setFromObject(m.root) };
        root.add(m.root);
      }
    },
    /** Everything back as it was. */
    rest: () => void self.layer(0),
    update(t: number, dt: number) {
      const l = layers[now], k = s.reduceMotion ? 1 : 1 - Math.exp(-dt * 7);
      aside += ((l.image ? 1 : 0) - aside) * k;
      if (robot && alone) {
        body.visible = aside < 0.5;
        body.scale.setScalar(Math.max(0.01, 1 - aside * 2));
      } else if (robot && aside > 0.001) {
        body.position.set(-size.x * 0.25 * aside, 0, wide * 0.56 * aside);
        body.scale.setScalar(1 - (slug === "amr" ? 0.5 : 0.25) * aside);
      } else body.position.setScalar(0);
      for (const [image, m] of Object.entries(side)) {
        m.up += ((l.image === image ? 1 : 0) - m.up) * k;
        m.root.visible = m.up > 0.02;
        m.root.scale.set(1, Math.max(0.01, m.up), 1);
        m.lit(span(m.up, 0.6, 0.98));
      }
      robot?.update(t, dt);
      if (closing > 0 && (closing -= s.reduceMotion ? 9 : dt) <= 0) shut(robot!, true);
    },
    /** The view for the present layer. Azimuth is measured from the thing's own front. */
    view({ rect, azimuth = robot ? 24 : 6, elevation = robot ? 12 : 8, fov = 26 }: Look): View {
      const l = layers[now];
      root.updateWorldMatrix(true, true);
      const front = new THREE.Vector3(1, 0, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
      const own = (-Math.atan2(-front.z, front.x) * 180) / Math.PI;
      const at = (b: THREE.Box3) => b.clone().applyMatrix4(root.matrixWorld);
      if (l.crop && face) {
        const [x, y, w, h] = l.crop;
        const g = face.geometry.boundingBox ?? (face.geometry.computeBoundingBox(), face.geometry.boundingBox!);
        const tall = g.max.y - g.min.y, broad = g.max.z - g.min.z;
        box.makeEmpty();
        // The picture fills the face's width from the top; +z is its left.
        const map = PICTURE_RATIO[slug] ?? 2;
        for (const [u, v] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]])
          box.expandByPoint(face.localToWorld(new THREE.Vector3(0, g.max.y - Math.min(tall, (v * broad) / map), g.max.z - u * broad)));
        return { fit: box.clone(), azimuth: own, elevation: DEVICE[slug] === "monitor" ? 0.5 : 14, fov, rect, pad: 0 };
      }
      if (l.parts && robot) {
        const out = robot.apartBox().applyMatrix4(robot.root.matrixWorld);
        const r = rectOf(s, rect), gap = labelRoom(s, r) / s.host.clientWidth;
        return { fit: out, azimuth: own + azimuth, elevation: 14, fov, rect: { x: r.x + gap, y: r.y, w: r.w - gap * 2, h: r.h }, pad: slug === "amr" ? -0.5 : -0.2 }; // the box is much emptier than it is wide
      }
      if (l.image) {
        const b = side[l.image].box.clone();
        if (!alone) b.max.z = wide * 0.56 + size.z * 0.35;
        return { fit: at(b), azimuth: own + 4, elevation: 7, fov, rect };
      }
      return { fit: at(still), azimuth: own + azimuth, elevation, fov, rect };
    },
    /** What the parts layer names. */
    get named(): RobotPart[] {
      const l = layers[now];
      return robot && l.parts ? l.parts.map((p) => robot.part(p)) : [];
    },
  };
  return self;
}
export type Exhibit = Awaited<ReturnType<typeof exhibit>>;
const PICTURE_RATIO: Record<string, number> = { "kai-rams": 1600 / 796, gizantara: 2, tautin: 1600 / 791, "rw25-cimahi": 586 / 1049, "bojong-travel": 1600 / 794 };

const rectOf = (s: Studio, el: Element): Rect => {
  const a = el.getBoundingClientRect(), b = s.host.getBoundingClientRect();
  return { x: (a.left - b.left) / b.width, y: (a.top - b.top) / b.height, w: a.width / b.width, h: a.height / b.height };
};
const labelRoom = (s: Studio, r: Rect) => (s.host.clientWidth < 768 ? 62 : Math.min(138, r.w * s.host.clientWidth * 0.2));

/** Names of parts, in two columns at the edges of a frame, each with a hair line to its part. */
export function callouts(s: Studio) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", "hb-lines");
  svg.setAttribute("aria-hidden", "true");
  s.host.append(svg);
  type Item = { part: RobotPart; el: HTMLElement; line: SVGPolylineElement; dot: SVGCircleElement };
  let items: Item[] = [], frame: Element | null = null, one: "left" | "right" | undefined, seen = 0, want = 0;
  const clear = () => {
    items.forEach((i) => (i.el.remove(), i.line.remove(), i.dot.remove()));
    items = [];
  };
  s.onDispose(() => (clear(), svg.remove()));
  return {
    /** `only`: all names in one column. */
    set(parts: RobotPart[], rect: Element | null, only?: "left" | "right") {
      want = parts.length ? 1 : 0;
      if (!parts.length) return;
      clear();
      seen = 0;
      frame = rect;
      one = only;
      items = parts.map((part) => {
        const el = document.createElement("span");
        el.className = "hb-part";
        s.host.append(el);
        const line = document.createElementNS(svg.namespaceURI, "polyline") as SVGPolylineElement;
        const dot = document.createElementNS(svg.namespaceURI, "circle") as SVGCircleElement;
        dot.setAttribute("r", "2.5");
        svg.append(line, dot);
        return { part, el, line, dot };
      });
    },
    update(dt: number) {
      if (!items.length) return;
      seen += (want - seen) * (s.reduceMotion ? 1 : 1 - Math.exp(-dt * (want ? 3 : 14)));
      if (!want && seen < 0.02) return clear();
      const r = rectOf(s, frame!), W = s.host.clientWidth, H = s.host.clientHeight;
      const left = r.x * W, right = (r.x + r.w) * W, top = r.y * H, bottom = (r.y + r.h) * H;
      const at = items.map((i) => ({ i, p: s.project(i.part.anchor()) })).sort((a, b) => a.p.x - b.p.x);
      const half = one === "left" ? at.length : one ? 0 : Math.ceil(at.length / 2), step = W < 768 ? 40 : 46;
      [at.slice(0, half), at.slice(half)].forEach((column, right_) => {
        column.sort((a, b) => a.p.y - b.p.y);
        let y = top;
        const ys = column.map((c) => (y = Math.max(y + step, Math.min(c.p.y, bottom - step))) );
        // Pushed off the foot: move the column up as one.
        const spill = Math.max(0, (ys.at(-1) ?? 0) - bottom + 12);
        column.forEach(({ i, p }, n) => {
          const ly = ys[n] - spill;
          i.el.textContent = partName(i.part.label!, i.part.detail);
          i.el.style.cssText = `opacity:${seen.toFixed(2)};top:${ly.toFixed(1)}px;${right_ ? `right:${(W - right).toFixed(1)}px;text-align:right` : `left:${left.toFixed(1)}px`}`;
          const edge = right_ ? right - i.el.offsetWidth - 8 : left + i.el.offsetWidth + 8;
          i.line.setAttribute("points", `${edge.toFixed(1)},${ly.toFixed(1)} ${(edge + (right_ ? -14 : 14)).toFixed(1)},${ly.toFixed(1)} ${p.x.toFixed(1)},${p.y.toFixed(1)}`);
          i.dot.setAttribute("cx", p.x.toFixed(1));
          i.dot.setAttribute("cy", p.y.toFixed(1));
          i.line.style.opacity = i.dot.style.opacity = seen.toFixed(2);
        });
      });
    },
  };
}
