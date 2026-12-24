// Eight pedestals on a loop that runs away from the reader. `at` is the place on the loop that stands in front.
import * as THREE from "three";
import { cameraRig, pedestal, span, type Studio, type View } from "../kit/three";
import { LAYERS } from "../shared-b/layers";
import { shut } from "../shared-b/shut";
import { projects } from "../../../data/projects";
import { callouts, exhibit, type Exhibit } from "../shared-b/exhibit";

const N = 8;
// Where the pedestals stand, from the front one round the loop. x runs towards the reader, -z is the reader's right.
const LOOP = new THREE.CatmullRomCurve3(
  [[0, 0], [-2.7, -1.85], [-5.2, -2.7], [-7, -1.5], [-8.4, 0], [-7, 1.5], [-5.2, 2.7], [-2.7, 1.85]].map(([x, z]) => new THREE.Vector3(x, 0, z)),
  true,
  "catmullrom",
  0.5,
);
const RADIUS = 0.62, TOP = 0.05;

export interface SelectApi {
  /** Brings a project to the front, the short way round, from wherever things are now. */
  select: (index: number) => void;
  /** The project under the pointer, or null. */
  at: (e: { clientX: number; clientY: number }) => number | null;
  hover: (index: number | null) => void;
  /** Goes in to a project's layer, or (null) back out to the round. */
  open: (index: number | null, layer: number) => Promise<void>;
}

export default async function scene(s: Studio) {
  const small = s.host.clientWidth < 768;
  s.scene.fog = new THREE.Fog(0xffffff, 2, 14);
  s.extent(3.4, { x: -1.4, z: 0 });

  type Item = { ped: ReturnType<typeof pedestal>; turn: number; tall: number; lean: number; yaw: number; ex?: Exhibit };
  const items: Item[] = Array.from({ length: N }, (_, i) => {
    const ped = pedestal(s, RADIUS, TOP, { ring: true });
    s.scene.add(ped.root);
    return { ped, turn: i === 0 || i > 5 ? -0.6 : i % 2 ? 0.16 : -0.16, tall: i === 0 ? 1.3 : 1.1, lean: 0, yaw: 0 };
  });
  const bring = (i: number, size: { scale?: number; width?: number }) => async () => {
    const ex = (items[i].ex = await exhibit(s, projects[i].slug, size));
    items[i].ped.turn.add(ex.root);
  };
  const load = [
    bring(0, {}),
    bring(1, { width: 1.16 }),
    bring(2, { width: 1.04 }),
    bring(3, { width: 1.04 }),
    bring(4, { width: 0.86 }),
    bring(5, { width: 1.1 }),
    bring(6, { scale: 3.9 }),
    bring(7, { scale: 3.9 }),
  ];
  await Promise.all(small ? [load[0]()] : [load[0](), load[1](), load[7]()]);
  const rest = small ? [1, 7, 2, 6, 3, 5, 4] : [2, 6, 3, 5, 4];
  void rest.reduce((before, i) => before.then(() => load[i]()), Promise.resolve()); // one after the other, while the first one plays

  // The pedestal and what stands on it land in the layout's own empty place.
  const rect = s.host.querySelector("[data-frame]")!;
  const view = (tall: number): View => ({
    fit: new THREE.Box3(new THREE.Vector3(-0.42, 0, -RADIUS), new THREE.Vector3(0.42, tall, RADIUS)),
    azimuth: 0, elevation: 8, fov: 26, pad: 0, rect,
  });
  items[0].ex!.robot!.part("2D LiDAR").end.y = small ? 0.04 : 0.12;
  shut(items[0].ex!.robot!, false); // batteries and boards are part of the opening
  const cam = cameraRig(s, view(items[0].tall));
  cam.sway(1);
  const labels = callouts(s);
  const openRect = s.host.querySelector("[data-open-frame]")!;
  const contact = s.contact({ y: TOP, w: RADIUS * 1.9, d: RADIUS * 1.9, reach: 0.16 });

  let at = 0, goal = 0, speed = 0, hovered: number | null = null, arrived = 0, whole = false, open: number | null = null, layer = 0, inside = 0, wide = 1;
  const place = new THREE.Vector3();
  const ringParts = 160 * 6;
  const wrap = (d: number) => ((((d + N / 2) % N) + N) % N) - N / 2;

  const pose = (t: number, dt: number) => {
    const cx = s.camera.position.x;
    // The haze starts a little behind the front pedestal, wherever the camera is; at first it lies close and draws back.
    const back = s.reduceMotion ? 1 : 1 - (1 - Math.min(1, Math.max(0, (t - 0.9) / 1.6))) ** 3;
    const fog = s.scene.fog as THREE.Fog;
    // Inside a project the haze closes in again, until only that one is left.
    const k = s.reduceMotion ? 1 : 1 - Math.exp(-dt * 6);
    inside += ((open === null ? 0 : 1) - inside) * k;
    wide += ((open !== null && LAYERS[projects[open].slug][layer].image ? 2.1 : 1) - wide) * k;
    fog.near = cx + 0.7 + 0.6 * back;
    fog.far = cx + 2 + ((s.host.clientWidth < 1100 ? 0.6 : s.host.clientWidth < 1200 ? 2.6 : 9) * (1 - inside) + 0.4 * inside) * back;
    const rest = Math.abs(goal - at);
    arrived = rest < 0.04 ? arrived + dt : 0;
    items.forEach((it, i) => {
      const d = wrap(i - at), near = Math.max(0, 1 - Math.abs(d));
      LOOP.getPoint((((d % N) + N) % N) / N, place);
      it.lean += ((hovered === i && near < 0.5 ? 1 : 0) - it.lean) * (1 - Math.exp(-dt * 12));
      it.ped.root.position.set(place.x + it.lean * 0.12, 0, place.z);
      // The tall one waits a size smaller, clear of the header.
      if (i === 0) it.ex?.robot?.root.scale.setScalar(0.76 + 0.24 * near * near * (3 - 2 * near));
      // On a narrow stage a neighbour would be a grey smudge at the edge: there is one thing at a time.
      it.ped.root.visible = Math.abs(d) < (s.host.clientWidth < 1100 ? 0.97 : 2.7);
      // Waiting, a thing looks at the reader; in front it stands at its own angle and turns a little; on the way it swings round.
      const facing = Math.atan2(place.z, cx - place.x);
      const idle = s.reduceMotion ? 0 : Math.sin(((t - 2.6) / 9) * Math.PI * 2) * (it.ex?.robot ? 0.22 : 0.09) * span(t, 2.6, 4);
      const on = near * near * (3 - 2 * near);
      it.ped.turn.rotation.y = facing * (1 - on) + (it.ex?.robot ? it.turn * (0.35 + 0.65 * on) : it.turn * on) + idle * on + Math.sin(Math.PI * near) * Math.sign(d) * -0.55;
      const own = open === i ? it.yaw : it.ped.turn.rotation.y;
      it.ped.turn.rotation.y += (own - it.ped.turn.rotation.y) * inside;
      it.ex?.lit(0.72 + 0.28 * on);
      const depth = cx - place.x;
      it.ex?.haze(THREE.MathUtils.smoothstep(depth, fog.near, fog.far));
      // The blue line is the front pedestal's only, and draws itself round on arrival.
      const drawn = i !== ((Math.round(goal) % N) + N) % N ? 0 : s.reduceMotion ? 1 : t < 1.6 ? span(t, 0.3, 1.5) : span(arrived, 0.02, 0.45);
      it.ped.ring.visible = drawn > 0;
      // A picture beside the robot needs a wider floor.
      const floor = near > 0.5 ? wide : 1;
      it.ped.root.children[0].scale.set(floor, 1, floor);
      it.ped.ring.scale.set(floor, 1, floor);
      it.ped.ring.geometry.setDrawRange(0, Math.round((drawn * ringParts) / 6) * 6);
    });
    contact.strength = 1 - Math.min(1, rest * 6);
  };

  return {
    update(t: number, dt: number) {
      if (s.reduceMotion) at = goal;
      else {
        // Critically damped: heavy off the mark, there in about 0.7 s, and it can change its mind halfway.
        const w = 8.6, gap = at - goal, k = Math.exp(-w * dt), c = (speed + w * gap) * dt;
        at = goal + (gap + c) * k;
        speed = (speed - w * c) * k;
      }
      const amr = items[0].ex!.robot!;
      if (open !== null && !whole) amr.set(0), shut(amr, (whole = true));
      if (!whole && (s.reduceMotion || t >= 3.2)) shut(amr, (whole = true));
      if (!whole) {
        // It comes together where it stands, floor upwards.
        amr.spread(1);
        amr.set(1 - Math.min(1, Math.max(0, (t - 0.3) / 2.6)));
      }
      pose(t, dt);
      items.forEach((it) => it.ex?.update(t, dt));
      cam.update(dt);
      labels.update(dt);
    },
    api: {
      select(index: number) {
        goal = Math.round(at) + wrap(index - Math.round(at));
        if (open === null) cam.fly(view(items[index].tall), 0.85);
      },
      at(e) {
        const hit = s.pick(e, items.map((it) => it.ped.root));
        return hit ? items.findIndex((it) => it.ped.root === hit) : null;
      },
      hover: (i) => void (hovered = i),
      async open(i, l) {
        const before = open;
        if (before !== null && before !== i) items[before].ex?.rest();
        labels.set([], null);
        open = i;
        layer = l;
        if (i === null) return cam.fly(view(items[((Math.round(goal) % N) + N) % N].tall), 0.9);
        while (!items[i].ex) await new Promise((r) => setTimeout(r, 60));
        const { ped, ex } = items[i];
        await ex!.layer(l);
        if (open !== i || layer !== l) return;
        // The view is asked for the place where it will stand, with the face the layer wants; the next frame puts it back on its way.
        const { image, crop } = LAYERS[ex!.slug][l];
        items[i].yaw = image ? -0.08 : ex!.robot ? -0.6 : crop ? 0 : -0.12;
        const from = [ped.root.position.clone(), ped.turn.rotation.y] as const;
        ped.root.position.set(0, 0, 0);
        ped.turn.rotation.y = items[i].yaw;
        if (i === 0) ex!.robot!.root.scale.setScalar(1);
        cam.fly(ex!.view({ rect: openRect, azimuth: ex!.robot && !image ? THREE.MathUtils.radToDeg(items[i].yaw) : 0, elevation: 13, fov: 26 }), before === null ? 1.1 : 0.75);
        ped.root.position.copy(from[0]);
        ped.turn.rotation.y = from[1];
        if (ex!.named.length) labels.set(ex!.named, openRect);
      },
    } satisfies SelectApi,
  };
}
