// The floor the name is painted on: camera, lettering and route in metres, and the maths that lays HTML on it.
// No three here: the letters stand on the page before the 3D arrives.
export interface FloorLayout {
  view: { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number }; fov: number };
  /** The same at a stop, from the stop's origin; layoutFor adds it. */
  close: FloorLayout["view"];
  /** Narrower windows than this widen the lens, so the lines never leave the page. */
  aspect: number;
  /** Left edge, baselines and cap height of the three lines, and how much they are stretched along the floor. */
  left: number;
  baselines: [number, number, number];
  cap: number;
  stretch: number;
  route: [number, number][];
  /** Where the drive begins and where it parks. */
  from: { x: number; z: number };
  park: { x: number; z: number };
  stop: Stop;
}
/** One project's stop, in metres from its own origin: the painted name, the way in, where the robot parks, and the thing. */
export interface Stop {
  left: number;
  base: number;
  cap: number;
  /** The name gets smaller until its longest line fits this. */
  most: number;
  way: [number, number][];
  park: { x: number; z: number };
  panel: { x: number; z: number; width: number };
  mini: { x: number; z: number; scale: number };
  map: { x: number; z: number; width: number };
}
const WIDE: Omit<FloorLayout, "close"> = {
  view: { position: { x: -0.75, y: 3.7, z: 5.7 }, target: { x: 0.12, y: 0, z: 0.12 }, fov: 41 },
  aspect: 1.6,
  left: -3, baselines: [-1.65, 0.2, 2.05], cap: 0.8, stretch: 1.006,
  // Round the name, never through it: the mast would stand in the letters.
  route: [[-6, -3], [0.6, -3.05], [2.1, -2.75], [2.95, -1.7], [3, -0.4], [2.75, 1], [2.1, 1.95], [1.1, 2.25], [0.45, 2.9], [0.6, 4.4], [1.1, 6]],
  from: { x: -1.6, z: -3.05 },
  park: { x: 1.35, z: 2.2 },
  stop: {
    left: -1.9, base: -0.2, cap: 0.55, most: 2.6,
    way: [[0.65, -4.2], [-0.6, -3.4], [0.15, -2.4], [1.05, -1.2], [1.12, 0.2], [0.9, 1.2]],
    park: { x: 1.12, z: 0.2 }, panel: { x: -0.95, z: -1.55, width: 2.1 }, mini: { x: -0.3, z: 0.95, scale: 3.6 }, map: { x: -0.55, z: -2.5, width: 3.3 },
  },
};
const PHONE: Omit<FloorLayout, "close"> = {
  view: { position: { x: -0.35, y: 6.6, z: 7.2 }, target: { x: -0.02, y: 0, z: 0.75 }, fov: 42 },
  aspect: 390 / 844,
  left: -1.5, baselines: [-1.5, 0.15, 1.8], cap: 0.41, stretch: 1.626,
  // The name fills the width: the path leaves the page beside it and comes in again under its last line.
  route: [[-4, -2.9], [1, -2.9], [2.3, -2.3], [2.6, -0.8], [2.45, 0.7], [1.8, 1.55], [0.98, 2.05], [0.72, 2.9], [0.92, 4], [1, 6]],
  from: { x: 2.2, z: 1.2 },
  park: { x: 0.8, z: 2.4 },
  stop: {
    left: -1.18, base: -0.25, cap: 0.29, most: 1.7,
    way: [[0.4, -4.2], [-0.4, -3.5], [0.15, -2.6], [0.72, -1.5], [0.8, -0.1], [0.7, 1.3]],
    park: { x: 0.8, z: -0.1 }, panel: { x: -0.3, z: -1.2, width: 1.7 }, mini: { x: -0.4, z: 0.62, scale: 3 }, map: { x: -0.1, z: -1.9, width: 2.4 },
  },
};

/** At the stops the camera is this much nearer than over his name. */
const NEARER = 0.7;
export function layoutFor(w: number, h: number): FloorLayout {
  const l = w < 1100 ? PHONE : WIDE;
  const wider = Math.max(0.72, l.aspect / (w / h)); // a tablet gets closer, so the name still fills it
  const fov = (2 * Math.atan(Math.tan((l.view.fov * Math.PI) / 360) * wider) * 180) / Math.PI;
  const { position: p, target: q } = l.view;
  const near = (a: number, b: number) => b + (a - b) * (l === PHONE ? 0.8 : NEARER), back = 0.3; // metres up the page
  return { ...l, view: { ...l.view, fov }, close: { position: { x: near(p.x, q.x), y: near(p.y, q.y), z: near(p.z, q.z) - back }, target: { ...q, z: q.z - back }, fov } };
}

/** The first project's origin and the distance to the next one, down the page. */
export const START = 12, NEXT = 7.5;
/** Scroll, in screens: when each project stands, how long the drive to the next takes, and where the ride ends. */
export const STOP_AT = (i: number) => 1 + 0.6 * i;
export const RIDE = 5.75;

type Place = (x: number, z: number) => { x: number; y: number };

/** Floor point to pixels for a camera at rest, without three. */
export function eye({ view }: Pick<FloorLayout, "view">, w: number, h: number): Place {
  const { position: p, target: q, fov } = view;
  const unit = (a: number[]) => a.map((v) => v / Math.hypot(...a));
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const ahead = unit([q.x - p.x, q.y - p.y, q.z - p.z]);
  const right = unit(cross(ahead, [0, 1, 0]));
  const up = cross(right, ahead);
  const f = h / 2 / Math.tan((fov * Math.PI) / 360);
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return (x, z) => {
    const d = [x - p.x, -p.y, z - p.z];
    const depth = dot(d, ahead);
    return { x: w / 2 + (dot(d, right) / depth) * f, y: h / 2 - (dot(d, up) / depth) * f };
  };
}

/** The other way: the floor point under a pixel. */
export function under({ position: p, target: q, fov }: FloorLayout["view"], w: number, h: number, px: number, py: number) {
  const [ax, ay, az] = [q.x - p.x, q.y - p.y, q.z - p.z], l = Math.hypot(ax, ay, az), flat = Math.hypot(ax, az);
  const f = h / 2 / Math.tan((fov * Math.PI) / 360), r = (px - w / 2) / f, u = (h / 2 - py) / f;
  // Ahead, plus r times right, plus u times up; then down to the floor.
  const x = ax / l - (r * az) / flat - (u * ay * ax) / (l * flat), y = ay / l + (u * flat) / l, z = az / l + (r * ax) / flat - (u * ay * az) / (l * flat);
  return { x: p.x - (p.y / y) * x, z: p.z - (p.y / y) * z };
}

const SIZE = 200; // the lines' font size in style.css
/** Lays the three lines of the name on the floor. */
export function lay(lines: HTMLElement[], widths: number[], l: FloorLayout, place: Place) {
  lines.forEach((el, i) => layLine(el, widths[i], l.left, l.baselines[i], l.cap, l.stretch, place));
}
/** One line: its box becomes the picture of a rectangle on the floor (a matrix3d). */
export function layLine(el: HTMLElement, w: number, left: number, z: number, cap: number, stretch: number, place: Place) {
  const metre = cap / (0.7 * SIZE); // per CSS pixel; a capital is 0.7 em
  const top = z - 0.78 * SIZE * metre * stretch, bottom = z + 0.22 * SIZE * metre * stretch, end = left + w * metre;
  const [a, b, c, d] = [place(left, top), place(end, top), place(end, bottom), place(left, bottom)];
  const [x1, x2, x3] = [b.x - c.x, d.x - c.x, a.x - b.x + c.x - d.x];
  const [y1, y2, y3] = [b.y - c.y, d.y - c.y, a.y - b.y + c.y - d.y];
  const det = x1 * y2 - x2 * y1;
  const g = (x3 * y2 - x2 * y3) / det, k = (x1 * y3 - x3 * y1) / det;
  el.style.transform = `matrix3d(${[
    (b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w,
    (d.x - a.x + k * d.x) / SIZE, (d.y - a.y + k * d.y) / SIZE, 0, k / SIZE,
    0, 0, 1, 0, a.x, a.y, 0, 1,
  ].join()})`;
}
