// The floor the name is painted on: camera, lettering and route in metres, and the maths that lays HTML on it.
// No three here: the letters stand on the page before the 3D arrives.
export interface FloorLayout {
  view: { position: { x: number; y: number; z: number }; target: { x: number; y: number; z: number }; fov: number };
  /** Narrower windows than this widen the lens, so the lines never leave the page. */
  aspect: number;
  /** Left edge, baselines and cap height of the three lines, and how much they are stretched along the floor. */
  left: number;
  baselines: [number, number, number];
  cap: number;
  stretch: number;
  route: [number, number][];
  /** Where the drive begins, where it parks, and where it leaves the first screen. */
  from: { x: number; z: number };
  park: { x: number; z: number };
  exit: { x: number; z: number };
}
/** The warehouse: its middle down the floor, and its own metres to the floor's. The robot is drawn half as large again in there. */
export const START = 12, SCALE = 1 / 1.5;
/** On from his name: down the floor, round the right side of the shelf and in on the front lane. */
const WAY: [number, number][] = [[2.2, 7.6], [3.7, 9], [4.75, 10.4], [4.7, 11.6], [3.7, 12.28], [2.4, 12.28], [0.8, 12.28], [-0.833, 12.28]];
const WIDE: FloorLayout = {
  view: { position: { x: -0.75, y: 3.7, z: 5.7 }, target: { x: 0.12, y: 0, z: 0.12 }, fov: 41 },
  aspect: 1.6,
  left: -3, baselines: [-1.65, 0.2, 2.05], cap: 0.832, stretch: 1.006,
  // Round the name, never through it: the mast would stand in the letters.
  route: [[-6, -3], [0.6, -3.05], [2.1, -2.75], [2.95, -1.7], [3, -0.4], [2.75, 1], [2.1, 1.95], [1.1, 2.25], [0.45, 2.9], [0.6, 4.4], [1.1, 6], ...WAY],
  from: { x: -1.6, z: -3.05 },
  park: { x: 1.35, z: 2.2 },
  exit: { x: 1.1, z: 6 },
};
const PHONE: FloorLayout = {
  view: { position: { x: -0.35, y: 6.6, z: 7.2 }, target: { x: -0.02, y: 0, z: 0.75 }, fov: 42 },
  aspect: 390 / 844,
  left: -1.5, baselines: [-1.5, 0.15, 1.8], cap: 0.427, stretch: 1.626,
  // The name fills the width: the path leaves the page beside it and comes in again under its last line.
  route: [[-4, -2.9], [1, -2.9], [2.3, -2.3], [2.6, -0.8], [2.45, 0.7], [1.8, 1.55], [0.98, 2.05], [0.72, 2.9], [0.92, 4], [1.1, 6], ...WAY],
  from: { x: 2.2, z: 1.2 },
  park: { x: 0.8, z: 2.4 },
  exit: { x: 1.1, z: 6 },
};

export function layoutFor(w: number, h: number): FloorLayout {
  const l = w < 1100 ? PHONE : WIDE;
  const wider = Math.max(0.72, l.aspect / (w / h)); // a tablet gets closer, so the name still fills it
  const fov = (2 * Math.atan(Math.tan((l.view.fov * Math.PI) / 360) * wider) * 180) / Math.PI;
  return { ...l, view: { ...l.view, fov } };
}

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

const SIZE = 200; // the lines' font size in style.css
/** Lays the three lines of the name on the floor. */
export function lay(lines: HTMLElement[], widths: number[], l: FloorLayout, place: Place) {
  lines.forEach((el, i) => layLine(el, widths[i], l.left, l.baselines[i], l.cap, l.stretch, place));
}
/** One line: its box becomes the picture of a rectangle on the floor (a matrix3d). */
export function layLine(el: HTMLElement, w: number, left: number, z: number, cap: number, stretch: number, place: Place) {
  const metre = cap / (0.745 * SIZE); // per CSS pixel; a capital of Plus Jakarta Sans is 0.745 em, its baseline 0.91 em down the line
  const top = z - 0.94 * SIZE * metre * stretch, bottom = z + 0.06 * SIZE * metre * stretch, end = left + w * metre;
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
