// One camera move over the robot, driven by the scroll. Stop 0 is the opening; every stop is a view and what the robot does there.
import * as THREE from "three";
import { ACCENT, cameraRig, flatMaterial, loadRobot, span, type Studio, type View } from "../kit/three";
import { heroLidar } from "./lidar";
import { callouts, exhibit, type Exhibit } from "../shared-b/exhibit";
import { shut } from "../shared-b/shut";
import { ARRIVE, STEP, STOPS } from "./stops";

export interface FilmApi {
  hover: (index: number | null) => void;
  at: (e: { clientX: number; clientY: number }) => number | null;
  /** Flies to a project and turns to one of its layers; null goes back to the picture of all eight. */
  open: (index: number | null, layer: number) => Promise<void>;
}
// The last picture, in data order. A robot's size is its scale, a screen's its width in metres (the phone's its height).
const ROW = [
  { slug: "amr", x: 0, z: 0, turn: -0.5, size: 1 },
  { slug: "kai-rams", x: -0.35, z: -0.92, turn: 0.18, size: 0.94 },
  { slug: "gizantara", x: 0.3, z: -1.46, turn: 0.32, size: 0.66 },
  { slug: "tautin", x: -0.1, z: -2.02, turn: 0.45, size: 0.66 },
  { slug: "rw25-cimahi", x: 0.3, z: 1.47, turn: -0.4, size: 0.5 },
  { slug: "bojong-travel", x: -0.2, z: 2.08, turn: -0.35, size: 0.76 },
  { slug: "agv-line-follower", x: 0.3, z: 0.6, turn: -0.35, size: 2.3 },
  { slug: "rc-iot", x: 0.3, z: 1, turn: -0.55, size: 2.3 },
];

// On a phone a row would run out of the picture, so there they stand as a group, the tall ones behind.
const GROUP = [
  { slug: "amr", x: 0, z: 0, turn: -0.5, size: 1 },
  { slug: "kai-rams", x: -1.1, z: -0.6, turn: 0.12, size: 0.9 },
  { slug: "gizantara", x: 0.1, z: -0.8, turn: 0.2, size: 0.54 },
  { slug: "tautin", x: 1, z: -0.56, turn: 0.2, size: 0.54 },
  { slug: "rw25-cimahi", x: 0, z: 0.74, turn: -0.3, size: 0.5 },
  { slug: "bojong-travel", x: -1.1, z: 0.62, turn: -0.15, size: 0.8 },
  { slug: "agv-line-follower", x: 1, z: 0.08, turn: -0.3, size: 1.9 },
  { slug: "rc-iot", x: 1, z: 0.66, turn: -0.45, size: 1.9 },
];

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

export default async function scene(s: Studio) {
  const amr = await loadRobot("amr", s);
  const hero = heroLidar(s, amr);
  const film = s.host.closest<HTMLElement>(".film")!;
  const small = s.host.clientWidth < 768;
  const PLACES = small ? GROUP : ROW;
  amr.root.updateMatrixWorld(true);
  const drum = new THREE.Box3().setFromObject(amr.part("2D LiDAR").object);
  const mast = drum.clone().expandByObject(amr.part("Kinect").object);

  const whole = amr.box.clone();
  const top = { x: -0.05, y: 0.09, w: 1.1, h: 0.42 };
  // The bay in front with the boards, the one behind with the batteries, and the whole body with one wheel drawn out.
  const box = (...v: number[]) => new THREE.Box3(new THREE.Vector3(v[0], v[1], v[2]), new THREE.Vector3(v[3], v[4], v[5]));
  const [b0, b1] = [whole.min, whole.max];
  const boards = box(0.02, 0.08, -0.24, b1.x, 0.26, 0.24), power = box(b0.x, 0.08, -0.24, 0.02, 0.26, 0.24), wheel = box(b0.x, 0, -0.2, b1.x, 0.27, 0.62);
  const line = new THREE.Box3(new THREE.Vector3(small ? -1.2 : -0.4, 0, small ? -1.02 : -2.32), new THREE.Vector3(small ? 1.15 : 0.45, 1.24, small ? 1.02 : 2.32));
  const views: View[] = [
    { fit: drum, azimuth: 32, elevation: 6, fov: 32, pad: 0, rect: small ? { x: -0.12, y: 0.1, w: 1.24, h: 0.44 } : { x: 0.18, y: 0.08, w: 0.64, h: 0.575 } },
    { fit: mast, azimuth: 20, elevation: 3, fov: 26, rect: small ? { x: 0.06, y: 0.1, w: 0.88, h: 0.42 } : { x: 0.46, y: 0.14, w: 0.5, h: 0.6 } },
    { fit: boards, azimuth: 24, elevation: 40, fov: 24, rect: small ? { x: 0.02, y: 0.2, w: 0.96, h: 0.3 } : { x: s.host.clientWidth < 1100 ? 0.52 : 0.45, y: 0.35, w: s.host.clientWidth < 1100 ? 0.32 : 0.4, h: 0.52 } },
    { fit: power, azimuth: 142, elevation: 38, fov: 24, rect: small ? { x: 0.02, y: 0.2, w: 0.96, h: 0.3 } : { x: 0.17, y: 0.35, w: 0.39, h: 0.5 } },
    { fit: wheel, azimuth: 62, elevation: 15, fov: 24, rect: small ? { x: 0.02, y: 0.16, w: 0.96, h: 0.34 } : { x: 0.1, y: 0.34, w: 0.45, h: 0.46 } },
    { fit: whole, azimuth: 28, elevation: 9, fov: 24, rect: small ? top : { x: 0.5, y: 0.1, w: 0.44, h: 0.82 } },
    { fit: line, azimuth: 0, elevation: small ? 24 : 13, fov: 22, rect: small ? { x: 0.01, y: 0.15, w: 0.98, h: 0.42 } : { x: 0.01, y: 0.18, w: 0.98, h: 0.66 }, pad: 0 },
  ];
  // The camera under the scanner stays out of the opening picture: it comes up the mast on the way to its own.
  const kinect = amr.part("Kinect"), seat = { end: kinect.end.clone(), via: kinect.via.clone() };
  const cam = cameraRig(s, views[0]);
  cam.sway(0.8);

  // The scan: one flat sector of light at lens height that sweeps with the drum.
  const beam = flatMaterial(
    { signal: { value: ACCENT }, sweep: { value: 0 }, opacity: { value: 0 } },
    "varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    `uniform vec3 signal; uniform float sweep, opacity; varying vec3 vPos;
     void main() {
       float r = length(vPos.xz), d = mod(atan(-vPos.z, vPos.x) - sweep, 6.2831853);
       d = 6.2831853 - d; // behind the beam
       float a = exp(-d * 5.0) * 0.5 + (1.0 - smoothstep(0.0, 0.02, d)) * 0.5;
       gl_FragColor = vec4(signal, a * opacity * smoothstep(0.036, 0.05, r) * (1.0 - smoothstep(0.15, 0.9, r)));
     }`,
  );
  const fan = s.noShadow(new THREE.Mesh(new THREE.CircleGeometry(0.9, 160).rotateX(-Math.PI / 2), beam));
  const eye = drum.getCenter(new THREE.Vector3());
  fan.position.set(eye.x, drum.min.y + hero.eye - 1.2, eye.z);
  s.scene.add(fan);

  const words = Array.from(film.querySelectorAll<HTMLElement>("[data-stop]"));
  const roll = film.querySelector<HTMLElement>(".lineup ul")!;
  const names = Array.from(film.querySelectorAll<HTMLElement>("[data-name]"));
  const frame = film.querySelector("[data-open-frame]")!;
  const [pinsRight, pinsLeft] = [film.querySelector("[data-pins=right]")!, film.querySelector("[data-pins=left]")!];
  const labels = callouts(s);

  // What the film takes apart: the lids go up and out of the picture, the wheels with their drive out along the axle.
  const lids = amr.parts.filter((p) => p.stage === 6 || p.stage === 7);
  const seats = lids.map((p) => ({ end: p.end.clone(), via: p.via.clone() }));
  const lift = (film: boolean) => lids.forEach((p, k) => (film ? (p.end.set(0, 2.1, 0), p.via.set(0, 0.5, 0)) : (p.end.copy(seats[k].end), p.via.copy(seats[k].via))));
  const drive = amr.parts.filter((p) => p.stage === 2);
  const led = new THREE.MeshBasicMaterial({ color: new THREE.Color("hsl(214, 95%, 66%)"), toneMapped: false });
  s.onDispose(() => led.dispose());
  const leds = ["Controller PCB", "Raspberry Pi 5"].map((name) => {
    const part = amr.part(name), dot = s.noShadow(new THREE.Mesh(new THREE.SphereGeometry(0.0022, 12, 8), led));
    s.scene.add(dot);
    return { part, dot };
  });

  // The others come for the last picture. They load while the film is in its middle.
  const all: ({ ex: Exhibit; x: number; z: number; turn: number; here: number; away: number; lean: number } | null)[] = PLACES.map(() => null);
  const own = await exhibit(s, "amr", { robot: amr });
  own.root.rotation.y = 0;
  s.scene.add(own.root);
  all[0] = { ex: own, x: 0, z: 0, turn: 0, here: 1, away: 0, lean: 0 };
  let asked = false;
  const load = async () => {
    for (const i of [1, 6, 2, 7, 3, 5, 4]) {
      const p = PLACES[i];
      const ex = await exhibit(s, p.slug, { width: p.size, scale: p.size });
      ex.root.rotation.y = p.turn;
      ex.root.visible = false;
      s.scene.add(ex.root);
      all[i] = { ex, x: p.x, z: p.z, turn: p.turn, here: 0, away: 0, lean: 0 };
    }
  };

  const n = STOPS.length;
  let turn = 0.35, night = -1, dark = false, pinned = -1, open: number | null = null, hovered: number | null = null, returning = 9, at = 0, held = -1;
  const spot = new THREE.Vector3();
  s.scene.fog = new THREE.Fog(0xffffff, 60, 90);
  const drop = (name: string, detail?: unknown) => film.dispatchEvent(new CustomEvent(name, { detail }));

  return {
    update(t: number, dt: number) {
      // Between two stops the camera moves; near each it holds. The last stretch of the scroll holds the last picture.
      const down = -film.getBoundingClientRect().top / s.host.clientHeight;
      const p = Math.min(n - 1, Math.max(0, down / STEP));
      // Past the last stop the camera stands still, and only then do the others come in.
      const come = s.reduceMotion ? +(p > n - 1.5) : span((down - (n - 1) * STEP) / ARRIVE, 0, 1);
      const i = Math.min(Math.floor(p), n - 2);
      at = s.reduceMotion ? Math.round(p) : i + span(p - i, 0.28, 0.72);
      const intro = s.reduceMotion ? 1 : ease(t / 3.4);
      if (open !== null && p < n - 1.45) drop("leave");

      returning += dt;
      const calm = 1 - span(at, 1, 2) * (1 - span(at, 4.5, 5.5)) * 0.6;
      cam.offset.azimuth = 26 * (1 - intro) + (s.reduceMotion ? 0 : Math.sin((t / 14) * Math.PI * 2) * 2.5 * intro * calm * (at > 5.5 ? 0.5 : 1));
      cam.offset.zoom = 1 + 0.5 * (1 - intro);
      if (open === null) cam.path(views, at / (n - 1), returning < 1.3 ? 0.8 : 0.35);

      const dusk = span(at, 1.35, 1.8) * (1 - span(at, 3.25, 3.6));
      if (dusk !== night) {
        night = dusk;
        film.style.setProperty("--night-by", `${(night * 100).toFixed(1)}%`);
        s.light({ key: 1 - 0.25 * night, env: 1 - 0.7 * night, rim: 1 + 0.6 * night, shadow: 1 - night }, 0);
        if (dark !== night > 0.5) drop("night", (dark = night > 0.5));
      }
      if (at > 5.02 || open !== null) {
        if (held !== 9) amr.set(0), shut(amr, true), lift(false);
        held = 9;
      } else {
        if (held === 9 || held < 0) amr.set(0), lift(true);
        const inside = at > 1.05 && at < 4.95 ? 1 : 0;
        if (held !== inside) shut(amr, !(held = inside));
        const up = span(at, 1.25, 1.85) * (1 - span(at, 3.15, 3.6)), out = span(at, 3.55, 4) * (1 - span(at, 4.15, 4.6));
        lids.forEach((q) => q.set(up));
        drive.forEach((q) => q.set(out));
      }
      if (held !== 9) {
        kinect.end.set(0, -0.6, 0), kinect.via.set(0, -0.3, 0);
        kinect.set(1 - span(at, 0.15, 0.7));
      } else kinect.end.copy(seat.end), kinect.via.copy(seat.via);
      leds.forEach(({ part, dot }, k) => {
        dot.visible = night > 0.05;
        dot.position.copy(part.anchor());
        dot.position.y += 0.02;
        dot.scale.setScalar(0.75 + 0.35 * Math.sin((t / 4) * Math.PI * 2 + k * 2));
      });

      turn += dt * (0.35 + 0.25 * (1 - span(t, 2, 3.4))) * Math.PI * 2 * (s.reduceMotion ? 0 : 1);
      // The strips move against the drum: a slow swing, and a long pass as the camera travels.
      hero.pose(turn, 0.25 + Math.sin(t * 0.28) * 0.55 - (1 - intro) * 1.6 + Math.min(at, 1) * 0.9);
      beam.uniforms.sweep.value = turn;
      beam.uniforms.opacity.value = 0.34 * span(t, 3, 4) * (1 - 0.5 * Math.min(at, 1)) * (1 - span(at, 1, 1.4) * (1 - span(at, 4.6, 5))) * (1 - span(at, 5, 5.5)) * (open === null ? 1 : 0);
      own.update(t, dt);

      if (at > 2.6 && !asked) (asked = true), void load();
      s.extent(1.4 + 1.6 * span(at, 5, 5.6) * (open === null ? 1 : 0.2), open === null ? undefined : { x: PLACES[open].x, z: PLACES[open].z });
      const k = s.reduceMotion ? 1 : 1 - Math.exp(-dt * 6);
      let some = 0;
      all.forEach((o, j) => {
        if (!o) return;
        // In pairs from the middle outwards, from outside the picture.
        const order = Math.abs(PLACES[j].z) / 2.1;
        o.here = j ? span(come, order * 0.35, 0.5 + order * 0.35) : 1;
        o.away += ((open !== null && open !== j ? 1 : 0) - o.away) * k;
        o.lean += ((hovered === j && open === null ? 1 : 0) - o.lean) * (s.reduceMotion ? 1 : 1 - Math.exp(-dt * 10));
        some = Math.max(some, o.away);
        const side = Math.sign(o.z) * (1 - o.here) * (3.6 - Math.abs(o.z) * 0.4);
        o.ex.root.position.set(o.x - 9 * o.away, 0, o.z + side + Math.sign(o.z) * o.away * 1.5);
        o.ex.root.rotation.y = (j ? o.turn : -0.5 * span(at, 5.2, 5.9)) * (1 - 0.8 * o.lean);
        o.ex.root.visible = j === 0 || (o.here > 0.01 && o.away < 0.985);
        if (j) {
          o.ex.lit(span(o.here, 0.8, 1));
          o.ex.robot?.roll((-Math.abs(side) * 1) / PLACES[j].size);
          o.ex.update(t, dt);
        } else own.body.visible = o.away < 0.985;
      });
      const fog = s.scene.fog as THREE.Fog;
      const d = s.camera.position.distanceTo(open === null ? spot.set(0, 0, 0) : spot.set(PLACES[open].x, 0.2, PLACES[open].z));
      fog.near = some > 0.01 ? d + 1.2 + (1 - some) * 8 : 60;
      fog.far = some > 0.01 ? d + 4.5 + (1 - some) * 14 : 90;
      own.haze(0);
      all.forEach((o) => o?.ex.haze(some > 0.01 ? THREE.MathUtils.smoothstep(s.camera.position.distanceTo(o.ex.root.position), fog.near, fog.far) : 0));

      cam.update(dt);
      if (open === null) {
        const stop = at % 1 < 0.02 || at % 1 > 0.98 ? Math.round(at) : -1;
        if (stop !== pinned) {
          const pins = STOPS[Math.max(stop, 0)]?.pins ?? [];
          labels.set((stop < 0 ? [] : pins).slice(0, small ? 0 : 9).map((q) => amr.part(q)), STOPS[Math.max(stop, 0)]?.side === "right" ? pinsLeft : pinsRight, STOPS[Math.max(stop, 0)]?.side === "right" ? "left" : "right");
          pinned = stop;
        }
      }
      labels.update(dt);

      film.style.setProperty("--gone", String(span(at, 5.2, 5.6)));
      film.style.setProperty("--open", String(1 - span(at, 0.3, 0.55)));
      words.forEach((el, j) => {
        // One text goes just before the next one comes, so there is always something to read.
        const seen = j === n - 1 ? (open === null ? span(at, j - 0.4, j - 0.15) : 0) : (j ? span(at, j - 0.42, j - 0.18) : 1) * (1 - span(at, j + 0.2, j + 0.44));
        el.style.opacity = seen.toFixed(3);
        el.style.visibility = seen < 0.01 ? "hidden" : "visible";
        el.style.transform = j && j < n - 1 ? `translateY(${((1 - seen) * (at < j ? 12 : -12)).toFixed(1)}px)` : "";
      });
      roll.style.opacity = span(come, 0.86, 1).toFixed(3);
      roll.style.visibility = come > 0.86 ? "inherit" : "hidden";
      // Each name stands under its thing, tied to its foot by a line; on a narrow stage in two rows, so that neighbours do not meet.
      if (come > 0.8 && s.host.clientWidth >= 768) {
        const feet = names.map((_, j) => {
          const { x, y } = s.project(spot.set(PLACES[j].x, 0, PLACES[j].z));
          return { x, y };
        });
        const rows = s.host.clientWidth < 1200 ? 2 : 1, foot = Math.max(...feet.map((f) => f.y)) + 34;
        const order = names.map((_, j) => j).sort((a, b) => feet[a].x - feet[b].x);
        order.forEach((j, r) => {
          const half = names[j].offsetWidth / 2, y = foot + (r % rows) * 38;
          names[j].style.left = `${Math.min(s.host.clientWidth - half - 16, Math.max(half + 16, feet[j].x)).toFixed(1)}px`;
          names[j].style.top = `${y.toFixed(1)}px`;
          names[j].style.setProperty("--tie", `${(y - feet[j].y - (j ? 6 : 30)).toFixed(1)}px`);
        });
      }
    },
    api: {
      hover: (j) => void (hovered = j),
      at(e) {
        if (at < 5.8 || open !== null) return null;
        const list = all.filter((o) => o !== null);
        const hit = s.pick(e, list.map((o) => o.ex.root));
        return hit ? all.findIndex((o) => o?.ex.root === hit) : null;
      },
      async open(j, layer) {
        const before = open;
        open = j;
        if (before !== null && before !== j) all[before]?.ex.rest();
        if (j === null) {
          returning = 0;
          labels.set([], null);
          return;
        }
        if (!asked) (asked = true), void load();
        while (!all[j]) await new Promise((r) => setTimeout(r, 60));
        const o = all[j]!;
        await o.ex.layer(layer);
        if (open !== j) return;
        // The frame is asked where the thing will stand, not where it is on its way.
        o.ex.root.position.set(o.x, 0, o.z);
        o.ex.root.rotation.y = j ? o.turn : -0.5;
        cam.fly(o.ex.view({ rect: frame, fov: 24 }), before === null ? 1.05 : 0.75);
        labels.set(o.ex.named, frame);
      },
    } satisfies FilmApi,
  };
}
