// A white box opens and the robot comes up out of it. The next step puts it away: eight small boxes, the robot in one.
import * as THREE from "three";
import { projects } from "../../../data/projects";
import { ACCENT, cameraRig, clipBelow, flatMaterial, span, studioMaterials, type Studio, type View } from "../kit/three";
import { callouts, exhibit, type Exhibit } from "../shared-b/exhibit";
import { D, robotBox, W } from "./box";
import { CARD } from "./card";
import { shelf } from "./shelf";

/** The scale of the small boxes, of the chosen one, and of the robot in its small box and out of it. */
const SMALL = 0.42, BIG = 1.25, IN_BOX = 0.26, OUT = 0.5;
const out = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;
/** Passes its end a little and comes back. */
const over = (t: number) => {
  const u = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.1 * u * u * u + 1.1 * u * u;
};

export interface BoxApi {
  /** The pointer is on the big box ("box"), on one of the eight, or on nothing. */
  near: (on: "box" | number | null) => void;
  at: (e: { clientX: number; clientY: number }) => "box" | number | null;
  /** The box shut, all eight out, or one of them open at a layer. */
  go: (to: null | "all" | number, layer: number) => Promise<void>;
}

export default async function scene(s: Studio) {
  s.extent(1.25);
  s.light({ key: 1.15, env: 1.05, rim: 0.9, shadow: 0.95 }, 0);
  const { box, amr, front, paper, fade, pose } = await robotBox(s);
  const small = s.host.clientWidth < 768, tall = s.host.clientWidth < s.host.clientHeight;
  const base = 0.008 * BIG + 0.0006;
  const own = await exhibit(s, "amr", { robot: amr });
  clipBelow(own.root, base);
  s.scene.add(own.root);

  // The light of the inside: on the mast from below, and what falls out over the rim onto the floor.
  const lamp = new THREE.PointLight(0xa9ccff, 0, 1.6, 1.6);
  lamp.position.set(0.12, 0.3, 0.16);
  s.scene.add(lamp);
  const spill = flatMaterial(
    { signal: { value: ACCENT }, opacity: { value: 0 } },
    "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    `uniform vec3 signal; uniform float opacity; varying vec2 vAt;
     void main() {
       vec2 q = max(abs(vAt - vec2(0.05, 0.0)) - vec2(${(W / 2).toFixed(2)}, ${(D / 2).toFixed(2)}), 0.0);
       gl_FragColor = vec4(mix(signal, vec3(0.2, 0.55, 1.0), 0.4), opacity * exp(-length(q) * 5.5));
       // Half a grey step of noise, or the fall-off shows as rings.
       gl_FragColor.a += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 60.0 * step(0.004, gl_FragColor.a);
     }`,
  );
  const pool = s.noShadow(new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), spill));
  pool.position.y = 0.0004;
  pool.renderOrder = -3;
  s.scene.add(pool);

  // The line where the card meets the table.
  const seat = flatMaterial(
    { opacity: { value: 0 } },
    "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    `uniform float opacity; varying vec2 vAt;
     void main() {
       vec2 q = max(abs(vAt) - vec2(${(W / 2 - 0.004).toFixed(3)}, ${(D / 2 - 0.004).toFixed(3)}), 0.0);
       float l = length(q);
       gl_FragColor = vec4(vec3(0.06, 0.08, 0.12), opacity * (0.5 * exp(-l * 90.0) + 0.16 * exp(-l * 22.0)));
     }`,
  );
  const line = s.noShadow(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.8).rotateX(-Math.PI / 2), seat));
  line.position.y = 0.0006;
  line.renderOrder = -2;
  s.scene.add(line);

  const first: View = {
    fit: new THREE.Box3(new THREE.Vector3(-W / 2, 0, -D / 2), new THREE.Vector3(W / 2, 1.42, D / 2)),
    azimuth: 38, elevation: 15, fov: 24, pad: 0, rect: s.host.querySelector("[data-frame]")!,
  };
  const cam = cameraRig(s, first);

  /* The eight, made the first time the box opens. */
  type Item = Awaited<ReturnType<typeof shelf>>[number] & { ex?: Exhibit; asked?: Promise<void>; v: number; gone: number; tip: number };
  let items: Item[] = [];
  const names = Array.from(s.host.querySelectorAll<HTMLElement>("[data-name]"));
  const openRect = s.host.querySelector("[data-open-frame]")!;
  const labels = callouts(s);
  const SIZE = [{}, { width: 0.62 }, { width: 0.56 }, { width: 0.56 }, { width: 0.44 }, { width: 0.6 }, { scale: 1.9 }, { scale: 1.9 }];
  const bring = (i: number) =>
    (items[i].asked ??= (async () => {
      const ex = i ? await exhibit(s, projects[i].slug, SIZE[i]) : own;
      if (i) {
        if (ex.robot) clipBelow(ex.root, base);
        ex.root.visible = false;
        s.scene.add(ex.root);
      }
      items[i].ex = ex;
    })());
  let making: Promise<void> | null = null;
  const make = () =>
    (making ??= shelf(s, tall).then((made) => {
      items = made.map((m) => ({ ...m, v: 0, gone: 1, tip: 0 }));
      items.forEach((it) => (it.box.root.visible = false, s.scene.add(it.box.root)));
      items[0].ex = own;
      const all = new THREE.Box3();
      made.forEach((m) => all.expandByPoint(spot.set(m.x - m.w / 2, 0, m.z - m.d / 2)).expandByPoint(spot.set(m.x + m.w / 2, m.h, m.z + m.d / 2)));
      all.expandByPoint(spot.set(made[0].x, (0.05 + 1.26 * IN_BOX) / SMALL, made[0].z));
      all.min.multiplyScalar(SMALL);
      all.max.multiplyScalar(SMALL);
      room = { fit: all, azimuth: 0, elevation: tall ? 44 : 30, fov: 26, pad: 0, rect: s.host.querySelector("[data-shelf-frame]")! };
    }));
  const spot = new THREE.Vector3();
  let room: View = first;
  let ahead = small;
  let goal: null | "all" | number = null, u = 0, hovered: "box" | number | null = null;
  const toward = (now: number, to: number, step: number) => (s.reduceMotion ? to : now < to ? Math.min(to, now + step) : Math.max(to, now - step));

  /** The eight boxes and the open one, for u = how far the big box has been laid out. */
  const shelves = (t: number, dt: number) => {
    const chosen = typeof goal === "number" ? goal : null;
    const busy = items.some((it, i) => i !== chosen && it.v > 0.4);
    items.forEach((it, i) => {
      const { root } = it.box;
      it.v = toward(it.v, chosen === i && (it.ex || it.v < 0.3) && !busy ? 1 : 0, dt / (chosen === i ? 0.62 : 0.34));
      it.gone = toward(it.gone, chosen !== null && chosen !== i ? 1 : 0, dt / 0.3);
      it.tip += ((hovered === i && goal === "all" ? 1 : 0) - it.tip) * (s.reduceMotion ? 1 : 1 - Math.exp(-dt * 13));
      const out = span(u, 0.42 + (i % 4) * 0.035 + (i > 3 ? 0.06 : 0), 0.78 + (i % 4) * 0.035 + (i > 3 ? 0.06 : 0));
      const to = span(it.v, 0, 0.55), here = out * (1 - it.gone * (1 - to));
      // Once its lid is up the box goes down into the table, and leaves what was in it.
      const k = (SMALL + (BIG - SMALL) * to) * (0.6 + 0.4 * out), stand = 1 - span(it.v, 0.42, 0.85);
      root.visible = here * stand > 0.02;
      root.scale.set(k, k * here * stand, k);
      root.position.set(it.x * SMALL * out * (1 - to), 0.0006, it.z * SMALL * out * (1 - to));
      it.box.lid(i ? it.tip * 0.28 + span(it.v, 0.2, 0.5) : 1.1 * span(u, 0.7, 0.95));
      it.box.glow(0.4 + 0.6 * it.tip);
      const ex = it.ex;
      if (!ex || (i === 0 && u < 0.4)) return;
      if (i === 0) {
        // The robot stands in its box, and grows out of it when it is the chosen one.
        const big = span(it.v, 0.1, 0.8), scale = (IN_BOX + (OUT - IN_BOX) * big) * out;
        ex.root.visible = here > 0.02;
        ex.root.scale.setScalar(Math.max(0.01, scale * (1 - it.gone)));
        ex.root.rotation.y = -Math.PI / 2 + (Math.PI / 2 - 0.55) * big;
        ex.root.position.set(it.x * SMALL * out * (1 - big), 0.045 * (1 - big) + base * big, it.z * SMALL * out * (1 - big));
        ex.update(t, dt);
        return;
      }
      const up = 1 - (1 - span(it.v, 0.4, 1)) ** 2;
      ex.root.visible = up > 0.01;
      if (!ex.root.visible) return;
      ex.root.rotation.y = ex.robot ? -0.55 : -0.12;
      ex.root.position.set(0, ex.robot ? base - (1 - up) * ex.size.y : base, 0);
      if (!ex.robot) ex.root.scale.y = Math.max(0.01, up), ex.lit(span(up, 0.7, 1));
      ex.update(t, dt);
    });
    // Each name under the front edge of its box.
    const shown = goal === "all" ? span(u, 0.86, 1) : 0;
    names.forEach((el, i) => {
      const it = items[i];
      el.style.opacity = (it ? shown : 0).toFixed(2);
      el.style.visibility = it && shown > 0.02 ? "visible" : "hidden";
      if (!it || !shown) return;
      const p = s.project(spot.set((it.x + it.w / 2) * SMALL, 0, it.z * SMALL));
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y + 2).toFixed(1)}px) translateX(-50%)`;
    });
  };

  const grey = new THREE.Color(0xe4e8ee), shared = studioMaterials(s).paper;
  let pointed = 0;
  return {
    update(t: number, dt: number) {
      const still = s.reduceMotion;
      const time = still ? 99 : t;
      u = toward(u, goal !== null && items.length ? 1 : 0, dt / (goal === null ? 0.95 : 1.25));
      pointed += ((hovered === "box" && goal === null ? 1 : 0) - pointed) * (still ? 1 : 1 - Math.exp(-dt * 7));
      const crack = 0.05 * span(time, 0.45, 1);
      const open = crack + (1.12 - 0.05) * over((time - 0.9) / 1.15) * (time > 0.9 ? 1 : 0);
      box.lid(open + pointed * 0.05);
      box.unfold(span(u, 0.06, 0.6));
      fade(1 - span(u, 0.1, 0.45));
      const closed = 1 - span(u, 0.1, 0.5);
      seat.uniforms.opacity.value = closed;
      paper.emissiveIntensity = +CARD + 0.2 * closed;
      // Eight white boxes on a white page: their paper is a shade darker, and the light comes from the side.
      shared.color.copy(grey);
      front.intensity = 0.7 + 1.8 * closed;
      // The light swells as the lid lifts, and breathes a little for ever.
      const breath = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.7);
      const light = closed * span(time, 0, 0.5) * (0.92 + 0.12 * breath);
      box.glow(light);
      lamp.intensity = light * Math.min(1, open * 2.5) * 0.85;
      spill.uniforms.opacity.value = light * Math.min(1, open * 1.8) * 0.17;

      // The robot comes up with its mast still in the air, and the mast, the camera and the LiDAR come down on it.
      if (u < 0.4) {
        own.root.visible = u < 0.3 && time > 1.3;
        pose(own.root, out((time - 1.3) / 1.5) - span(u, 0, 0.28), time < 5 ? 1 - THREE.MathUtils.clamp((time - 2) / 1.7, 0, 1) : -1);
        amr.update(t, dt);
      }
      shelves(t, dt);
      // What is in the boxes is fetched once they stand still, so that it does not hold them up.
      if (!ahead && u === 1 && cam.settled) (ahead = true), void items.reduce((wait, _, i) => wait.then(() => bring(i)), Promise.resolve());
      cam.update(dt);
      labels.update(dt);
    },
    api: {
      near: (on) => void (hovered = on),
      at(e) {
        if (goal === null) return s.pick(e, [box.root]) ? "box" : null;
        if (goal !== "all") return null;
        const hit = s.pick(e, items.map((it) => it.box.root));
        return hit ? items.findIndex((it) => it.box.root === hit) : null;
      },
      async go(to, layer) {
        const before = goal;
        goal = to;
        labels.set([], null);
        if (typeof before === "number" && before !== to) items[before]?.ex?.rest();
        if (to === null) return cam.fly(first, 0.95);
        await make();
        if (goal !== to) return;
        if (to === "all") {
          cam.fly(room, before === null ? 1.3 : 0.75);
          return;
        }
        await bring(to);
        const ex = items[to].ex!;
        await ex.layer(layer);
        if (goal !== to) return;
        // The view is asked for where it will stand, whatever it is doing now.
        const { position: p, rotation: r, scale: k } = ex.root, was = [p.clone(), r.y, k.clone()] as const;
        p.set(0, base, 0);
        r.y = ex.robot ? -0.55 : -0.12;
        k.setScalar(to ? 1 : OUT);
        cam.fly(ex.view({ rect: openRect, azimuth: THREE.MathUtils.radToDeg(ex.robot ? -0.55 : -0.12), elevation: 14, fov: 26 }), before === "all" ? 0.85 : 0.7);
        p.copy(was[0]);
        r.y = was[1];
        k.copy(was[2]);
        if (ex.named.length) labels.set(ex.named, openRect);
      },
    } satisfies BoxApi,
  };
}
