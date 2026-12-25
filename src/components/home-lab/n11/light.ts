import * as THREE from "three";
import { span, spotlight, type Studio, type View } from "../kit/three";
import { shut, type House, type Thing } from "./house";
import { name } from "./names";
import { cover, tall } from "./veil";

type Room = { key: number; env: number; rim: number; shadow: number };
const NIGHT: Room = { key: 0.3, env: 0.5, rim: 0.9, shadow: 1.2 };
/** A robot that is open at night: enough light to tell its boards from its lids. */
const BENCH: Room = { key: 0.9, env: 0.95, rim: 1.2, shadow: 1.2 };
const mix = (a: Room, b: Room, k: number): Room => {
  const l = (n: keyof Room) => THREE.MathUtils.lerp(a[n], b[n], k);
  return { key: l("key"), env: l("env"), rim: l("rim"), shadow: l("shadow") };
};
const towards = (now: number, on: boolean, by: number) => Math.min(1, Math.max(0, now + (on ? by : -by)));
const GONE = 0.6; // seconds the warehouse takes to go dark, and to come back
const NEXT = 0.3; // and one product, when the next has its turn

/** The heading the AMR turns to under the lamp: three quarters to the camera. */
const SHOWN = Math.PI / 4;

/** The highlight: the warehouse goes dark and the lamp falls on one product. */
export function highlight(s: Studio, amr: Thing) {
  const lamp = spotlight(s, { from: new THREE.Vector3(-0.6, 4.2, 2.2), pool: 1 });
  lamp.light.penumbra = 0.45;
  const pins = Array.from(s.host.querySelectorAll<HTMLElement>("[data-pin]")), ring = s.host.querySelector<HTMLElement>(".lens")!;
  let house: House | undefined, chosen: Thing | null = null, last: Thing | null = null;
  let night = 0, since = 0, wait = 0, drawn = 0, turn = false; // `turn`: from one product to the next, in the dark
  const box = new THREE.Box3(), from = new THREE.Vector3(), to = new THREE.Vector3(), aim = new THREE.Vector3(), p = new THREE.Vector3();
  const all = () => [amr, ...(house?.things ?? [])];
  const phone = () => s.host.clientWidth < 900;

  /** What the camera frames: a robot with all its parts out, a screen with its stand. */
  const measure = () => {
    const t = chosen!;
    t.root.updateWorldMatrix(true, true);
    if (!t.out) box.setFromObject(t.root);
    else box.copy(t.out).applyMatrix4(t === amr ? new THREE.Matrix4().makeRotationY(-SHOWN).setPosition(t.root.position) : t.root.matrixWorld);
  };
  return {
    set house(h: House) {
      house = h;
    },
    get night() {
      return span(night, 0, 1);
    },
    get chosen() {
      return chosen;
    },
    /** The heading the AMR turns to when it is the chosen one. */
    get look() {
      return chosen === amr ? SHOWN : null;
    },
    /** `at once`: the page comes back to an open project. */
    choose(slug: string | null, atOnce: boolean) {
      const next = all().find((t) => t.slug === slug) ?? null;
      if (next === chosen) return;
      const fresh = !chosen && night < 0.5;
      if (chosen) last = chosen;
      chosen = next;
      turn = !!chosen && !fresh;
      if (!chosen) return;
      from.copy(aim);
      chosen.root.getWorldPosition(to).setY(0.15);
      if (fresh) from.copy(to);
      wait = 0.6;
      since = atOnce || s.reduceMotion ? 99 : 0;
      if (atOnce || s.reduceMotion) night = 1;
      if (atOnce) {
        for (const o of all()) o.off = +(o !== chosen);
        chosen.robot?.set((chosen.apart = 1), { stagger: 0.5 });
      }
    },
    view(): View {
      measure();
      const robot = !!chosen!.out, w = s.host.clientWidth;
      // On a phone the AMR stands left of the middle: its parts' names need the room on the right.
      const under = s.host.clientHeight <= 480 ? 0.175 : Math.max(0.175, 190 / s.host.clientHeight); // a screen starts below the two rows of names
      const rect = phone() && s.host.clientHeight <= 480 ? { x: 0.5, y: 0.17, w: 0.46, h: 0.66 } : phone() ? { x: chosen === amr && w < 600 ? -0.07 : 0.05, y: 0.1, w: 0.9, h: 0.38 } : robot ? { x: 0.4, y: 0.1, w: 0.56, h: 0.82 } : { x: 0.37, y: under, w: 0.6, h: 0.795 - under };
      return { fit: box, azimuth: robot && chosen !== amr ? 65 : 90, elevation: robot ? 14 : 1, fov: 24, pad: !robot ? 0.02 : phone() ? (w < 600 ? -0.02 : 0.04) : chosen === amr ? -0.12 : 0.03, rect };
    },
    /** Before the camera. `day` is the light of the place he comes from. */
    update(t: number, dt: number, day: Room) {
      const still = s.reduceMotion;
      tall.value = s.renderer.domElement.height;
      since += dt;
      drawn++;
      const step = still ? 1 : dt / GONE;
      night = towards(night, !!chosen, step);
      const k = span(night, 0, 1);
      if (house) {
        cover(house.veil, night);
        house.shown = house.veil.gone.value < 1;
      }
      for (const o of all()) {
        const on = o === chosen;
        // Out of the light first, into it a moment later.
        if (!on || !turn || since > 0.42) o.off = towards(o.off, !!chosen && !on, still ? 1 : turn ? dt / NEXT : step);
        cover(o.veil, o.off);
        o.root.visible = o.veil.gone.value < 1;
        if (o.lit) {
          // A screen comes on like a lamp: up, one short dip, up.
          const v = since - wait + 0.2, up = still ? 1 : Math.min(1, Math.max(0, v / 0.4));
          const dim = still ? 0 : span(since, 0, 0.25);
          o.lit(!on ? 1 : since > wait - 0.2 ? 0.12 + 0.88 * up * (up > 0.45 && up < 0.62 ? 0.5 : 1) : 1 - 0.88 * dim);
        }
        if (o.stand) {
          // Up from the dark once the shelf has gone; after that it goes with its screen.
          cover(o.stand.veil, Math.max(o.off, 1 - Math.min(1, Math.max(0, (night - 0.45) / 0.5))));
          o.stand.root.visible = o.stand.veil.gone.value < 1;
        }
        if (!o.robot) continue;
        const out = on && since > wait + 1.05;
        const apart = still ? +on : towards(o.apart, out, dt / (out ? 0.8 : 0.5));
        if (apart !== o.apart) o.robot.set((o.apart = apart), { stagger: 0.5 });
        const first = drawn <= 3; // all of it is seen in the first frames, so nothing has to be prepared at the click
        shut(o.robot, !(on && night === 1) && !apart && !first);
        if (o.closed) {
          const parts = on || apart > 0;
          for (const m of o.solid!) m.visible = parts || first;
          o.closed.visible = !parts || first;
        }
        if (o !== amr && o.root.visible) o.robot.update(apart ? t : 0, dt);
      }
      const bench = chosen?.out ? span(since, wait, wait + 0.6) : 0;
      const room = mix(day, mix(NIGHT, BENCH, bench), k);
      // The building's shadows go before it does, the product's comes after.
      room.shadow = day.shadow * (1 - span(k, 0.1, 0.8)) + NIGHT.shadow * span(k, 0.85, 1);
      s.light(room, 0);
      // The lamp runs ahead of the camera.
      const lit = chosen ?? last;
      if (chosen === amr) amr.root.getWorldPosition(to).setY(0.15); // on a page that comes back it is only placed after it was chosen
      if (chosen) aim.lerpVectors(from, to, still ? 1 : span(since, 0, 0.42));
      lamp.light.shadow.intensity = span(k, 0.35, 1); // the floor counts the shadow of a lamp that is off, too
      lamp.light.shadow.autoUpdate = s.touch ? night === 1 : k > 0;
      const wide = box.isEmpty() ? 0.6 : Math.min(0.72, 0.18 + (box.max.x - box.min.x) * 0.5);
      lamp.aim(aim, wide, (lit?.lit ? 0.55 : 4.6) * span(k, 0.35, 1) * (turn && !still ? 1 - 0.85 * span(since, 0, 0.2) * (1 - span(since, 0.35, 0.65)) : 1));
    },
    /** After the camera: the lens over a closed robot, then its parts' names. */
    draw() {
      const r = chosen?.robot, { clientWidth: W, clientHeight: H } = s.host;
      let radius = 0;
      if (r && chosen!.cut && !s.reduceMotion && since < 90) {
        const mini = r.kind !== "amr", open = span(since, wait, wait + 0.4) * (1 - span(since, wait + 1, wait + 1.45));
        r.root.getWorldPosition(p).y += mini ? 0.18 : 0.17;
        radius = ((mini ? 0.3 : 0.36) * H * open) / (2 * Math.tan((s.camera.fov * Math.PI) / 360) * s.camera.position.distanceTo(p));
        const { x, y } = s.project(p);
        if (radius > 0.5) chosen!.cut.circle((x / W) * 2 - 1, 1 - (y / H) * 2, radius / (H / 2));
        ring.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        ring.style.width = ring.style.height = `${(radius * 2).toFixed(1)}px`;
      }
      ring.style.opacity = radius > 0.5 ? "1" : "0";
      for (const o of all()) if (o.cut && (o !== chosen || radius <= 0.5)) o.cut.off();
      name(pins, s, chosen?.robot && chosen.apart > 0.95 ? chosen : null);
    },
  };
}
