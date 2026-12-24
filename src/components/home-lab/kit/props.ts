import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { bake } from "../../three/amr-model";
import { ACCENT, type Studio } from "./studio";

const kits = new WeakMap<Studio, ReturnType<typeof makeMaterials>>();
function makeMaterials() {
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  return {
    white: std({ color: 0xe9ebee, roughness: 0.5 }),
    paper: std({ color: 0xf0f1f4, roughness: 0.85 }),
    grey: std({ color: 0xaeb4bd, roughness: 0.55 }),
    graphite: std({ color: 0x1b1e24, roughness: 0.42, metalness: 0.15 }),
    metal: std({ color: 0xc3c7cd, roughness: 0.28, metalness: 0.92 }),
    gold: std({ color: 0xe0ba70, roughness: 0.38, metalness: 0.85 }),
    accent: std({ color: ACCENT, roughness: 0.45 }),
  };
}
/** The props' own materials, shared within one stage: white, paper, grey, graphite, metal, gold, accent. */
export function studioMaterials(s: Studio) {
  let m = kits.get(s);
  if (!m) {
    kits.set(s, (m = makeMaterials()));
    s.onDispose(() => Object.values(m!).forEach((x) => x.dispose()));
  }
  return m;
}

type At = [number, number, number];
/** A box with rounded edges, centred on `at`. */
export function block(w: number, h: number, d: number, material: THREE.Material, at: At = [0, 0, 0], radius = 0.004) {
  // Legs and pads by the hundred: no rounding that nobody sees.
  const size = Math.max(w, h, d);
  const shape = size < 0.025 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, size < 0.05 ? 1 : 3, Math.min(radius, Math.min(w, h, d) / 2.02));
  const m = new THREE.Mesh(shape, material);
  m.position.set(...at);
  return m;
}
export const group = (...c: THREE.Object3D[]) => (c.length ? new THREE.Group().add(...c) : new THREE.Group());

/** A flat picture that reads from the +X side: its width runs along Z, its top edge is at the back. */
export const lying = (alongZ: number, alongX: number) => new THREE.PlaneGeometry(alongZ, alongX).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);

export async function picture(s: Studio, url: string) {
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  s.onDispose(() => t.dispose());
  return t;
}
export const ratio = (t: THREE.Texture) => (t.image as HTMLImageElement).width / (t.image as HTMLImageElement).height;

/** Hides everything of `object` under a height in the world: a robot rising out of a box or a chip. */
export function clipBelow(object: THREE.Object3D, y: number) {
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
  object.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (!m) return;
    m.clippingPlanes = [plane];
    m.clipShadows = true;
  });
  return {
    set y(v: number) {
      plane.constant = -v;
    },
  };
}

/* ---------- stands ---------- */

/** A round stand. Put the thing that turns into `turn` (its floor is the top of the stand). `ring` draws the blue line. */
export function pedestal(s: Studio, radius: number, height: number, { ring = false }: { ring?: boolean } = {}) {
  const m = studioMaterials(s);
  const b = Math.min(0.012, height / 3);
  const arc = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * (Math.PI / 2);
    return new THREE.Vector2(radius - b + Math.sin(a) * b, height - b + Math.cos(a) * b);
  });
  // From the foot up to the middle of the top, so the faces look outwards.
  const outline = [new THREE.Vector2(radius - 0.004, 0), new THREE.Vector2(radius, 0.004), ...arc.reverse(), new THREE.Vector2(0, height)];
  const root = s.shadows(group(new THREE.Mesh(new THREE.LatheGeometry(outline, 128), m.white)));
  const turn = new THREE.Group();
  turn.position.y = height;
  const line = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.965, radius * 0.965 + Math.max(0.004, radius * 0.008), 160).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, toneMapped: false }),
  );
  line.position.y = height + 0.0008;
  line.visible = ring;
  root.add(turn, s.noShadow(line));
  return { root, turn, ring: line };
}

/** A thick slab with rounded edges, its top at y = h: a table top, a plinth. */
export function slab(s: Studio, w: number, h: number, d: number) {
  return s.shadows(group(block(w, h, d, studioMaterials(s).white, [0, h / 2, 0], Math.min(0.02, h / 3))));
}

/* ---------- lit screens; their fronts face +X, like the robots ---------- */

async function screen(s: Studio, url: string, w: number, h?: number) {
  const first = await picture(s, url);
  const height = h ?? w / ratio(first);
  const uniforms = {
    a: { value: first }, b: { value: first }, ra: { value: ratio(first) }, rb: { value: ratio(first) },
    mixed: { value: 1 }, on: { value: 1 }, shape: { value: w / height },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    toneMapped: false, // a screen keeps the picture's own colours
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    // Fills the display from the top, as a browser does: what does not fit is cut at the sides or the bottom.
    fragmentShader: `uniform sampler2D a, b; uniform float ra, rb, mixed, on, shape; varying vec2 vUv;
      vec3 show(sampler2D t, float r) {
        vec2 uv = r > shape ? vec2((vUv.x - 0.5) * shape / r + 0.5, vUv.y) : vec2(vUv.x, 1.0 - (1.0 - vUv.y) * r / shape);
        return texture2D(t, uv).rgb;
      }
      void main() {
        gl_FragColor = vec4(mix(vec3(0.012, 0.014, 0.018), mix(show(a, ra), show(b, rb), mixed), on), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, height).rotateY(Math.PI / 2), material);
  let ask = 0;
  let stop = () => {};
  return {
    mesh,
    height,
    /** Another picture, crossfading. */
    async show(next: string, seconds = 0.6) {
      const mine = ++ask;
      const t = await picture(s, next);
      if (mine !== ask) return;
      stop();
      uniforms.a.value = uniforms.b.value;
      uniforms.ra.value = uniforms.rb.value;
      uniforms.b.value = t;
      uniforms.rb.value = ratio(t);
      let v = s.reduceMotion ? 1 : 0;
      uniforms.mixed.value = v;
      if (v) return;
      stop = s.onFrame((dt) => {
        v = Math.min(1, v + dt / seconds);
        uniforms.mixed.value = v * v * (3 - 2 * v);
        if (v === 1) stop();
      });
    },
    /** 0 dark, 1 lit. */
    lit(v: number) {
      uniforms.on.value = v;
    },
  };
}

/** A thin framed picture standing upright, `width` metres wide, as tall as the picture asks for. Its foot is at y = 0. */
export async function panel(s: Studio, { image, width = 0.6 }: { image: string; width?: number }) {
  const view = await screen(s, image, width);
  const edge = 0.007;
  view.mesh.position.set(0.0086, view.height / 2 + edge, 0);
  const root = group(block(0.016, view.height + edge * 2, width + edge * 2, studioMaterials(s).graphite, [0, view.height / 2 + edge, 0], 0.004), view.mesh);
  return { root: s.shadows(root), show: view.show, lit: view.lit, height: view.height + edge * 2 };
}

/** A monitor on a stand, `width` metres wide. */
export async function monitor(s: Studio, { image, width = 0.6 }: { image: string; width?: number }) {
  const m = studioMaterials(s);
  const k = width / 0.6;
  const view = await screen(s, image, width);
  const h = view.height, foot = 0.15 * k;
  view.mesh.position.set(0.0106 * k, foot + h / 2, 0);
  const root = group(
    block(0.02 * k, h + 0.018 * k, width + 0.018 * k, m.graphite, [0, foot + h / 2, 0], 0.006 * k),
    block(0.03 * k, h * 0.5, width * 0.4, m.metal, [-0.018 * k, foot + h / 2, 0], 0.012 * k),
    block(0.014 * k, foot + h * 0.4, 0.06 * k, m.metal, [-0.034 * k, (foot + h * 0.4) / 2, 0], 0.005 * k),
    block(0.17 * k, 0.008 * k, 0.22 * k, m.metal, [-0.01 * k, 0.004 * k, 0], 0.004 * k),
    view.mesh,
  );
  return { root: s.shadows(root), show: view.show, lit: view.lit };
}

/** A laptop, `width` metres wide. `open(0..1)` lifts the lid and lights the screen. */
export async function laptop(s: Studio, { image, width = 0.33 }: { image: string; width?: number }) {
  const m = studioMaterials(s);
  const k = width / 0.33;
  const depth = 0.225 * k;
  const view = await screen(s, image, width - 0.016 * k, depth - 0.02 * k);
  const base = group(
    block(depth, 0.011 * k, width, m.metal, [0, 0.0065 * k, 0], 0.005 * k),
    block(depth * 0.42, 0.0008 * k, width * 0.86, m.graphite, [-0.028 * k, 0.0122 * k, 0], 0.0003 * k),
    block(depth * 0.28, 0.0006 * k, width * 0.32, m.grey, [0.072 * k, 0.0121 * k, 0], 0.0002 * k),
  );
  const lid = group(
    block(0.006 * k, depth, width, m.metal, [-0.003 * k, depth / 2, 0], 0.0028 * k),
    block(0.001 * k, depth - 0.006 * k, width - 0.006 * k, m.graphite, [0.0002 * k, depth / 2, 0], 0.0004 * k),
    view.mesh,
  );
  view.mesh.position.set(0.0011 * k, depth / 2 + 0.003 * k, 0);
  lid.position.set(-depth / 2 + 0.004 * k, 0.0135 * k, 0);
  const open = (v: number) => {
    lid.rotation.z = -Math.PI / 2 + v * (Math.PI / 2 + 0.3);
    view.lit(Math.min(1, Math.max(0, v * 2.5 - 1)));
  };
  open(1);
  return { root: s.shadows(group(base, lid)), show: view.show, lit: view.lit, open };
}

/** A phone leaning on a small stand, `height` metres tall. */
export async function phone(s: Studio, { image, height = 0.155 }: { image: string; height?: number }) {
  const m = studioMaterials(s);
  const w = height * 0.5;
  const view = await screen(s, image, w * 0.93, height * 0.955);
  view.mesh.position.x = height * 0.0265;
  const body = group(block(height * 0.05, height, w, m.graphite, [0, 0, 0], height * 0.024), view.mesh);
  body.position.set(0, height * 0.55, 0);
  const back = block(height * 0.03, height * 0.5, w * 0.3, m.metal, [-height * 0.06, height * 0.29, 0], height * 0.012);
  body.rotation.z = back.rotation.z = 0.2;
  const foot = block(height * 0.42, height * 0.05, w * 0.72, m.metal, [-height * 0.02, height * 0.025, 0], height * 0.02);
  return { root: s.shadows(group(body, back, foot)), show: view.show, lit: view.lit };
}

/* ---------- storage ---------- */

/** A closed carton with tape, standing on y = 0. */
export function carton(s: Studio, w: number, h: number, d: number) {
  const m = studioMaterials(s);
  const tape = Math.min(0.045, d * 0.16);
  return s.shadows(
    bake(
      group(
        block(w, h, d, m.paper, [0, h / 2, 0], 0.004),
        block(w + 0.0012, 0.0012, tape, m.grey, [0, h, 0], 0.0004),
        block(0.0012, h * 0.24, tape, m.grey, [w / 2, h * 0.88, 0], 0.0004),
      ),
    ),
  );
}

/** A pallet, 0.8 x 1.2 m by default, 0.12 m high. */
export function pallet(s: Studio, w = 0.8, d = 1.2) {
  const m = studioMaterials(s);
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) g.add(block((w / 7) * 0.8, 0.02, d, m.white, [((i + 0.5) / 7 - 0.5) * w, 0.108, 0]));
  for (const x of [-1, 0, 1]) {
    g.add(block(0.1, 0.02, d, m.white, [x * (w / 2 - 0.06), 0.012, 0]));
    for (const z of [-1, 0, 1]) g.add(block(0.1, 0.076, 0.14, m.grey, [x * (w / 2 - 0.06), 0.06, z * (d / 2 - 0.08)]));
  }
  return s.shadows(bake(g));
}

/**
 * A storage rack, front towards +X: `bays` wide, `levels` high, with cartons on it. `slots` are the shelf places (bay by
 * bay, bottom up), in the rack's own coordinates.
 */
export function rack(
  s: Studio,
  { bays = 2, levels = 3, width = 1.1, depth = 0.55, level = 0.55, load = 0.8, seed = 5 }: { bays?: number; levels?: number; width?: number; depth?: number; level?: number; load?: number; seed?: number } = {},
) {
  const m = studioMaterials(s);
  let state = seed;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const g = new THREE.Group();
  const total = bays * width, height = (levels - 1) * level + 0.12 + level * 0.8;
  for (let b = 0; b <= bays; b++) {
    const z = b * width - total / 2;
    for (const x of [-depth / 2, depth / 2]) {
      g.add(block(0.045, height, 0.045, m.graphite, [x, height / 2, z], 0.005), block(0.09, 0.008, 0.09, m.graphite, [x, 0.004, z], 0.003));
    }
    for (let y = 0.2; y < height - 0.2; y += 0.36) g.add(block(depth, 0.02, 0.02, m.graphite, [0, y, z]));
  }
  const slots: THREE.Vector3[] = [];
  for (let b = 0; b < bays; b++) {
    const z = (b + 0.5) * width - total / 2;
    for (let l = 0; l < levels; l++) {
      const y = 0.12 + l * level;
      for (const x of [-depth / 2, depth / 2]) g.add(block(0.035, 0.07, width - 0.05, m.accent, [x, y - 0.04, z], 0.005));
      g.add(block(depth - 0.03, 0.014, width - 0.06, m.white, [0, y, z], 0.003));
      slots.push(new THREE.Vector3(0, y + 0.007, z));
      // A few cartons, each a little off square.
      let at = -width / 2 + 0.07;
      while (at < width / 2 - 0.2) {
        const [cw, ch, cd] = [0.2 + rnd() * 0.16, level * (0.32 + rnd() * 0.34), depth * (0.6 + rnd() * 0.2)];
        if (at + cw > width / 2 - 0.06) break;
        if (rnd() < load) {
          const c = carton(s, cd, ch, cw);
          c.position.set(depth * 0.04, y + 0.008, z + at + cw / 2);
          c.rotation.y = (rnd() - 0.5) * 0.08;
          g.add(c);
        }
        at += cw + 0.03 + rnd() * 0.05;
      }
    }
  }
  return { root: s.shadows(bake(g)), slots, size: { w: depth, h: height, d: total } };
}
