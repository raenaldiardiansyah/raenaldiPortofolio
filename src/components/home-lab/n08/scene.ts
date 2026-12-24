// Low over a white circuit board: eight chips are the eight projects, in the order of the data.
import * as THREE from "three";
import { projects } from "../../../data/projects";
import { ACCENT, block, board, cameraRig, clipBelow, flatMaterial, span, studioMaterials, type Studio, type View } from "../kit/three";
import { callouts, exhibit, type Exhibit } from "../shared-b/exhibit";
import { LAYERS } from "../shared-b/layers";

const CHIPS = [
  { label: "Autonomous Mobile Robot", x: 0.55, z: 0.42, w: 0.5, d: 0.5, h: 0.09 },
  { label: "KAI RAMS", x: 0.18, z: -0.62, w: 0.42, d: 0.42, h: 0.06 },
  { label: "Gizantara", x: -0.32, z: 0.12, w: 0.36, d: 0.36, h: 0.06 },
  { label: "TautIn", x: 0.02, z: 1.12, w: 0.34, d: 0.34, h: 0.06 },
  { label: "RW 25 Pharmindo", x: -0.62, z: -0.95, w: 0.36, d: 0.36, h: 0.06 },
  { label: "Bojong Travel", x: -0.78, z: 0.85, w: 0.36, d: 0.36, h: 0.06 },
  { label: "Mini AGV", kind: "can" as const, x: 0.86, z: -0.72, w: 0.34, d: 0.5, h: 0.075 },
  { label: "RC IoT Car", kind: "can" as const, x: 0.82, z: 1.28, w: 0.34, d: 0.5, h: 0.075 },
];
const AMR = CHIPS[0];
const LID = 0.014; // the kit's lid, in metres

/** The marking on a lid. Seen from this low it would be a thin line, so it is drawn tall, as words on a road are. */
export function marking(s: Studio, q: { label: string; kind?: string; w: number; d: number }, year: string) {
  const c = document.createElement("canvas");
  [c.width, c.height] = [1024, Math.round((1024 * q.w) / q.d)];
  const g = c.getContext("2d")!;
  g.fillStyle = q.kind ? "#2b2f37" : "#c3c9d3";
  const words = q.label.split(" ");
  const lines = q.label.length < 11 ? [q.label] : [words[0], words.slice(1).join(" ")];
  if (q.label.startsWith("RW")) [lines[0], lines[1]] = ["RW 25", "Pharmindo"];
  const tall = 1.75;
  const font = (px: number) => (g.font = `500 ${px}px 'Chivo Mono', ui-monospace, monospace`);
  font(100);
  const size = Math.min(150, 83000 / Math.max(...lines.map((l) => g.measureText(l).width)));
  g.save();
  g.scale(1, tall);
  let y = (c.height - 84) / tall;
  font(size * 0.56);
  g.globalAlpha = 0.72;
  g.fillText(year, 90, y);
  g.globalAlpha = 1;
  y -= size * 0.82;
  font(size);
  for (const l of lines.reverse()) {
    g.fillText(l, 90, y);
    y -= size * 1.02;
  }
  g.restore();
  g.beginPath();
  g.arc(100, 92, 24, 0, 7);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  s.onDispose(() => t.dispose());
  return t;
}

/** Under its lid a chip is pale, so that dark masts stand out before it. */
export function paleLid(s: Studio, lid: THREE.Object3D, { w, d }: { w: number; d: number }) {
  const pale = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.7 });
  s.onDispose(() => pale.dispose());
  lid.add(block(w - 0.03, 0.003, d - 0.03, pale, [w / 2, -0.001, 0], 0.001));
}

export interface BoardApi {
  hover: (i: number | null) => void;
  at: (e: { clientX: number; clientY: number }) => number | null;
  /** Opens a chip and lets its project rise out of it, at one of its layers; null shuts it. */
  open: (i: number | null, layer: number) => Promise<void>;
}
/** What stands in each chip: a robot's scale, a screen's width, the phone's height; in metres on the board. */
const SIZE = [{ scale: 0.52 }, { width: 0.5 }, { width: 0.34 }, { width: 0.32 }, { width: 0.32 }, { width: 0.44 }, { scale: 1.05 }, { scale: 1.05 }];

export default async function scene(s: Studio) {
  await document.fonts.load("500 100px 'Chivo Mono'").catch(() => {});
  const pcb = await board(s, {
    w: 3.4, d: 4.2, chips: CHIPS,
    links: [[0, 1], [0, 2], [0, 4], [0, 3], [0, 6], [1, 4], [2, 5], [2, 4], [4, 5]],
  });
  s.scene.add(pcb.root);
  s.extent(2.2);
  s.contact({ y: pcb.top, w: 3.4, d: 4.2, reach: 0.1, strength: 1.2 });
  s.light({ key: 1.15, env: 1.12, rim: 1, shadow: 1 }, 0);
  const fog = (s.scene.fog = new THREE.Fog(0xffffff));

  // The bus lines are dead copper until the current, which spreads from the big chip, has reached them.
  const reach = { value: 0 };
  pcb.root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.ShaderMaterial | undefined;
    if (!m?.isShaderMaterial || !m.uniforms.focus) return;
    m.uniforms.reach = reach;
    m.vertexShader = m.vertexShader.replace("void main() {", "varying vec2 vAt; void main() { vAt = position.xz;");
    m.fragmentShader = m.fragmentShader
      .replace("smoothstep(0.55, 1.0, at)", "smoothstep(0.35, 1.0, at)") // a longer, deeper streak than the kit's
      .replace("vec3(0.3, 0.7, 1.0), head * head * 0.7", "vec3(0.0, 0.2, 0.75), head")
      .replace("void main() {", "uniform float reach; varying vec2 vAt; void main() {")
      .replace(/\}\s*$/, "")
      .concat(`
         float far = length(vAt - vec2(${AMR.x}, ${AMR.z}));
         float on = 1.0 - smoothstep(reach - 0.12, reach, far);
         float front = on * smoothstep(reach - 0.3, reach - 0.06, far);
         gl_FragColor.rgb = mix(vec3(0.62, 0.68, 0.77), mix(gl_FragColor.rgb, vec3(0.2, 0.6, 1.0), front * 0.5), on);
         gl_FragColor.a = mix(body * 0.4, max(gl_FragColor.a, front * body), on);
       }`);
  });

  // The line the current comes in on, from the near edge to the big chip.
  const from = AMR.x + AMR.w / 2 + 0.03, to = 1.7;
  const supply = flatMaterial(
    { signal: { value: ACCENT }, head: { value: 2 }, on: { value: 0 } },
    "varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    `uniform vec3 signal; uniform float head, on; varying vec2 vAt;
     void main() {
       float a = 1.0 - smoothstep(0.0035, 0.0055, abs(vAt.y - ${AMR.z}));
       float tail = vAt.x - head;
       float glow = step(0.0, tail) * exp(-tail * 14.0);
       vec3 idle = mix(vec3(0.62, 0.68, 0.77), signal, on);
       gl_FragColor = vec4(mix(idle, vec3(0.12, 0.5, 1.0), glow), a * max(0.4, glow));
     }`,
  );
  const wire = s.noShadow(new THREE.Mesh(new THREE.PlaneGeometry(to - from, 0.03).rotateX(-Math.PI / 2).translate((from + to) / 2, pcb.top + 0.0012, AMR.z), supply));
  s.scene.add(wire);

  const glow = new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false });
  s.onDispose(() => glow.dispose());
  const lids = pcb.chips.map((c, i) => {
    const q = CHIPS[i];
    const ink = c.name.material as THREE.MeshStandardMaterial;
    ink.map?.dispose();
    ink.map = marking(s, q, projects[i].year);
    const lid = c.name.parent!;
    paleLid(s, lid, q);
    const seam = s.noShadow(new THREE.Mesh(new THREE.BoxGeometry(q.w - 0.008, 0.006, q.d - 0.008), glow));
    seam.position.y = c.height - LID + 0.003;
    c.root.add(seam);
    return { lid, seam, ink, rest: lid.position.y, up: 0, v: 0, far: Math.hypot(q.x - AMR.x, q.z - AMR.z) };
  });
  const [dark, bright] = [new THREE.Color(0x3c4048), new THREE.Color(0xffffff)];

  // The big chip with the robot on it, framed beside the words (style.css has the frame); at first from further off.
  const hero = new THREE.Box3(new THREE.Vector3(AMR.x - AMR.w / 2, 0.04, AMR.z - AMR.d / 2), new THREE.Vector3(AMR.x + AMR.w / 2, 0.8, AMR.z + AMR.d / 2));
  const frame = s.host.querySelector("[data-frame]")!;
  const view = (back: number): View => ({ fit: hero, rect: frame, azimuth: 2 + 9 * back, elevation: 17 + 9 * back, fov: 32, pad: 0.42 * back });
  const cam = cameraRig(s, view(s.reduceMotion ? 0 : 1));
  cam.sway(0.6);

  const floor = pcb.top + 0.0165; // the gold floor inside a chip
  // How each thing stands to the reader: robots at an angle, pictures straight on.
  const yaw = CHIPS.map((_, i) => (i === 0 || i > 5 ? -0.5 : -0.1));
  // A robot would stand behind the wall of its chip, so the gold floor goes up to the rim and the robot comes up through it.
  const gold = studioMaterials(s).gold;
  const lifts = CHIPS.map((q, i) => {
    if (yaw[i] !== -0.5) return null;
    const plate = block(q.w - 0.042, 0.006, q.d - 0.042, gold, [q.x, 0, q.z], 0.002);
    plate.visible = false;
    s.scene.add(plate);
    return plate;
  });
  const LIFT = CHIPS.map((q, i) => (lifts[i] ? (q.h ?? 0.075) - 0.024 : 0));
  const things: (Exhibit | undefined)[] = [];
  const asked: Promise<void>[] = [];
  const bring = (i: number) =>
    (asked[i] ??= exhibit(s, projects[i].slug, { ...SIZE[i], alone: true }).then((ex) => {
      if (ex.robot) clipBelow(ex.root, floor + LIFT[i] - 0.001);
      ex.root.visible = false;
      s.scene.add(ex.root);
      things[i] = ex;
    }));
  // The flagship needs no click: its chip opens by itself.
  void bring(0);
  const HERO = 2.8;
  const labels = callouts(s);
  const openRect = s.host.querySelector("[data-open-frame]")!;
  let open: number | null = null, inside = 0, returning = 9, early = false;
  let hovered: number | null = null, lit = 0;
  return {
    update(t: number, dt: number) {
      const time = s.reduceMotion ? 99 : t;
      const glide = 1 - (1 - Math.min(1, time / 5)) ** 3.4;
      returning += dt;
      if (open === null) cam.path([view(1), view(0)], glide, s.reduceMotion ? 0 : 0.7 * (1 - span(returning, 0.5, 1.4)));
      const shown = open ?? (time > HERO ? 0 : null);
      inside += ((open === null ? 0 : 1) - inside) * (s.reduceMotion ? 1 : 1 - Math.exp(-dt * 6));
      // The rest is fetched while nobody waits for it.
      if (!early && t > 5 && !s.touch) (early = true), void CHIPS.reduce((wait, _, i) => wait.then(() => bring(i)), Promise.resolve());
      cam.offset.azimuth = s.reduceMotion ? 0 : Math.sin(((t - 5) / 16) * Math.PI * 2) * 1.8 * span(t, 5, 8) * (1 - inside);
      cam.update(dt);
      const far = Math.hypot(s.camera.position.x - AMR.x, s.camera.position.y, s.camera.position.z - AMR.z);
      const q = CHIPS[open ?? 0], d = Math.hypot(s.camera.position.x - q.x, s.camera.position.y, s.camera.position.z - q.z);
      fog.near = THREE.MathUtils.lerp(far + 0.3, d * 1.1 + 0.12, inside);
      fog.far = THREE.MathUtils.lerp(far + 0.5 + 1.6 * span(time, 0, 1.2), d * 1.7 + 0.35, inside);
      s.extent(2.2 - 1.5 * inside, { x: q.x * inside, z: q.z * inside });

      // In at the near edge at .9 s, at the big chip by 1.6 s, then outwards.
      supply.uniforms.head.value = time > 1.7 ? (((t - 1.7) % 7) < 6 ? 3 : to - ((t - 1.7) % 7 - 6) * 1.1) : to - (time - 0.95) * 1.35;
      supply.uniforms.on.value = span(time, 1.5, 1.9);
      reach.value = Math.max(0, (time - 1.6) * 1.15);
      pcb.pulse(t);

      const k = s.reduceMotion ? 1 : 1 - Math.exp(-dt * 16);
      lids.forEach((l, i) => {
        l.ink.color.copy(dark).lerp(bright, span(reach.value - l.far, 0.05, 0.5));
        l.up += ((hovered === i && open === null ? 1 : 0) - l.up) * k;
        // The lid first, then what is in it; on the way back the other way round.
        const busy = lids.some((o, j) => j && j !== open && o.v > 0.35), ex = things[i];
        const to = shown === i && !busy ? (ex ? 1 : 0.4) : 0;
        l.v = s.reduceMotion ? to : to > l.v ? Math.min(to, l.v + dt / (open === null ? 1.5 : 0.65)) : Math.max(to, l.v - dt / 0.4);
        pcb.chips[i].open(span(l.v, 0, 0.55));
        if (ex) {
          const up = 1 - (1 - span(l.v, 0.38, 1)) ** 2, chip = CHIPS[i];
          ex.root.visible = up > 0.01;
          if (lifts[i]) lifts[i].visible = l.v > 0.3;
          if (up > 0.01) {
            const lift = lifts[i];
            ex.root.position.set(chip.x, floor + LIFT[i] - (ex.robot ? (1 - up) * ex.size.y * 1.02 : 0), chip.z);
            if (lift) lift.position.y = floor + LIFT[i] * span(l.v, 0.3, 0.5) - 0.003;
            ex.root.rotation.y += (yaw[i] - ex.root.rotation.y) * (up < 0.1 ? 1 : k);
            if (!ex.robot) ex.root.scale.y = Math.max(0.01, up), ex.lit(span(up, 0.7, 1));
            ex.update(t, dt);
          }
        }
        l.lid.position.y = l.rest + 0.006 * l.up;
        l.seam.visible = l.up > 0.02;
      });
      lit += ((hovered === null ? 0 : 1) - lit) * k;
      if (hovered !== null) pcb.focus(hovered, lit);
      else pcb.focus(-1, 0);
      labels.update(dt);
    },
    api: {
      hover: (i) => void (hovered = i),
      async open(i, layer) {
        const before = open;
        if (before !== null && before !== i) things[before]?.rest();
        open = i;
        labels.set([], null);
        if (i === null) return void (returning = 0);
        if (!things[i]) {
          // Not here yet: go to the chip and lift its lid meanwhile.
          const { x, z, d } = CHIPS[i];
          cam.fly({ position: { x: x + d * 3.4, y: 0.12 + d * 1.1, z: z + d * 0.6 }, target: { x, y: 0.14, z }, fov: 28, shift: { x: s.host.clientWidth < 768 ? 0 : -0.17, y: s.host.clientWidth < 768 ? 0.2 : -0.04 } }, 0.8);
        }
        await bring(i);
        const ex = things[i]!, { root } = ex;
        await ex.layer(layer);
        if (open !== i) return;
        // The view is asked for where it will stand, not where it is on its way up.
        yaw[i] = ex.robot && !LAYERS[ex.slug][layer].image ? -0.5 : -0.1;
        const was = [root.position.y, root.scale.x, root.scale.y, root.rotation.y] as const;
        root.position.set(CHIPS[i].x, floor + LIFT[i], CHIPS[i].z);
        root.rotation.y = yaw[i];
        root.scale.setScalar(1);
        const look = ex.view({ rect: openRect, azimuth: THREE.MathUtils.radToDeg(yaw[i]) + (ex.robot ? 8 : 5), elevation: 16, fov: 28 });
        // A small vehicle is shown with the chip it came out of.
        if (i > 5 && !LAYERS[ex.slug][layer].image && !LAYERS[ex.slug][layer].parts) Object.assign(look, { pad: 0.44 });
        cam.fly(look, 0.8);
        [root.position.y, root.scale.x, root.scale.y, root.rotation.y] = was;
        root.scale.z = root.scale.x;
        if (ex.named.length) labels.set(ex.named, openRect);
      },
      at: (e) => {
        if (open !== null) return null;
        if (things[0] && s.pick(e, [things[0].root])) return 0;
        const hit = s.pick(e, pcb.chips.map((c) => c.root));
        const i = pcb.chips.findIndex((c) => c.root === hit);
        return i < 0 ? null : i;
      },
    } satisfies BoardApi,
  };
}
