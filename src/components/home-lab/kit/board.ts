import * as THREE from "three";
import { bake } from "../../three/amr-model";
import { block, group, lying, studioMaterials } from "./props";
import { ACCENT, flatMaterial, type Studio } from "./studio";

export interface ChipSpec {
  x: number;
  z: number;
  /** Size along X (away from the reader) and along Z (width). */
  w: number;
  d: number;
  h?: number;
  label: string;
  /** "ic" is a black chip, "can" a module under a metal lid. */
  kind?: "ic" | "can";
}

type P2 = [number, number];
// From a to b in runs along the axes joined by one 45 degree stretch, as a board is routed.
function bend(a: P2, b: P2): P2[] {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const d = Math.min(Math.abs(dx), Math.abs(dz));
  const x = (Math.sign(dx) * (Math.abs(dx) - d)) / 2, z = (Math.sign(dz) * (Math.abs(dz) - d)) / 2;
  return Math.abs(dz) > Math.abs(dx) ? [a, [a[0], a[1] + z], [b[0], b[1] - z], b] : [a, [a[0] + x, a[1]], [b[0] - x, b[1]], b];
}

/**
 * A white circuit board, `w` metres deep (X) by `d` wide (Z), reading from the +X side. Chips open like boxes; links
 * between chips (pairs of indexes) carry a travelling pulse. `font` must be loaded by the page (it is awaited here).
 */
export async function board(
  s: Studio,
  { w, d, chips, links = [], font = "500 100px 'Chivo Mono', ui-monospace, monospace", thickness = 0.05, seed = 7 }: { w: number; d: number; chips: ChipSpec[]; links?: [number, number][]; font?: string; thickness?: number; seed?: number },
) {
  const m = studioMaterials(s);
  let state = seed;
  const rnd = () => (state = (state * 16807) % 2147483647) / 2147483647;
  await document.fonts.load(font).catch(() => {});

  /* ---------- copper under the mask ---------- */
  const px = (s.touch ? 2048 : 4096) / Math.max(w, d);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.round(d * px), Math.round(w * px)];
  const c = canvas.getContext("2d")!;
  const at = ([x, z]: P2) => [(d / 2 - z) * px, (x + w / 2) * px] as const;
  c.fillStyle = "#f3f5f8";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.lineJoin = c.lineCap = "round";
  const track = (pts: P2[], wide: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = wide * px;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(...at(p)) : c.moveTo(...at(p))));
    c.stroke();
  };
  const dot = (p: P2, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(...at(p), r * px, 0, 7);
    c.fill();
  };
  // The rows of legs of a chip: [runs along Z?, side, length of the row].
  const rows = (q: ChipSpec) => [[true, -1, q.d], [true, 1, q.d], [false, -1, q.w], [false, 1, q.w]] as [boolean, 1 | -1, number][];
  for (const q of chips) {
    for (const [alongZ, out, row] of rows(q)) {
      // Escape routing: a row of legs fans out in parallel runs that end in vias.
      const reach = (alongZ ? q.w : q.d) / 2 + 0.03;
      const n = Math.round(row / 0.034);
      for (let i = 0; i < n; i++) {
        if (rnd() < 0.3) continue;
        const o = ((i + 0.5) / n - 0.5) * row * 0.92;
        const lane = Math.abs(o) / row;
        const run = 0.13 + (0.5 - lane) * 0.36 + rnd() * 0.12;
        const drift = Math.sign(o) * lane * 0.34;
        const a: P2 = alongZ ? [q.x + out * reach, q.z + o] : [q.x + o, q.z + out * reach];
        const b: P2 = alongZ ? [a[0] + out * run, a[1] + drift] : [a[0] + drift, a[1] + out * run];
        track(bend(a, b), 0.0065, "#c6cdd8");
        dot(b, 0.013, "#c8a765");
        dot(b, 0.0058, "#fdfdfd");
      }
    }
    // Silkscreen outline.
    c.strokeStyle = "#d3d8e0";
    c.lineWidth = 0.004 * px;
    c.strokeRect(...at([q.x - q.w / 2 - 0.075, q.z + q.d / 2 + 0.075]), (q.d + 0.15) * px, (q.w + 0.15) * px);
  }
  const routes = links.map(([i, j]) => bend([chips[i].x, chips[i].z], [chips[j].x, chips[j].z]));
  for (const r of routes) for (const k of [-1, 1]) track(r.map(([x, z]) => [x + k * 0.028, z + k * 0.028]), 0.009, "#cdd6e4");
  const copper = new THREE.CanvasTexture(canvas);
  copper.colorSpace = THREE.SRGBColorSpace;
  copper.anisotropy = 16;
  const inset = 0.01;
  copper.repeat.set(1 - (inset * 2) / d, 1 - (inset * 2) / w);
  copper.offset.set(inset / d, inset / w);

  const root = new THREE.Group();
  root.add(block(w, thickness, d, m.white, [0, thickness / 2 - 0.0006, 0], Math.min(0.012, thickness / 3)));
  const face = new THREE.Mesh(lying(d - inset * 2, w - inset * 2), new THREE.MeshStandardMaterial({ map: copper, color: 0xeceef1, roughness: 0.42 }));
  face.position.y = thickness;
  root.add(face);

  /* ---------- live links ---------- */
  const pos: number[] = [], run: number[] = [], ends: number[] = [], index: number[] = [];
  const half = 0.011;
  links.forEach(([i, j], n) => {
    const r = routes[n];
    let along = 0;
    r.forEach((p, k) => {
      const [a, b] = [r[Math.max(k - 1, 0)], r[Math.min(k + 1, r.length - 1)]];
      const unit = (u: P2, v: P2): P2 => {
        const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
        return [(v[0] - u[0]) / l, (v[1] - u[1]) / l];
      };
      const [into, out] = [k ? unit(a, p) : unit(p, b), k < r.length - 1 ? unit(p, b) : unit(a, p)];
      along += k ? Math.hypot(p[0] - a[0], p[1] - a[1]) : 0;
      // Mitred corner: the strip keeps its width through the bend.
      const t = unit([0, 0], [into[0] + out[0], into[1] + out[1]]);
      const miter = half / Math.max(0.5, t[0] * out[0] + t[1] * out[1]);
      for (const q of [1, -1]) {
        pos.push(p[0] - t[1] * miter * q, thickness + 0.0012, p[1] + t[0] * miter * q);
        run.push(along, q);
        ends.push(i, j, n);
      }
      const v = pos.length / 3 - 4;
      if (k) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    });
  });
  const live = { time: { value: 0 }, signal: { value: ACCENT }, focus: { value: -1 }, amount: { value: 0 } };
  if (links.length) {
    const strip = new THREE.BufferGeometry();
    strip.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    strip.setAttribute("uv", new THREE.Float32BufferAttribute(run, 2));
    strip.setAttribute("aEnds", new THREE.Float32BufferAttribute(ends, 3));
    strip.setIndex(index);
    const material = flatMaterial(
      live,
      `attribute vec3 aEnds; uniform float focus, amount; varying vec2 vUv; varying float vPhase, vLit;
       void main() {
         vUv = uv; vPhase = aEnds.z * 0.618;
         vLit = amount * (1.0 - step(0.5, min(abs(aEnds.x - focus), abs(aEnds.y - focus))));
         gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
       }`,
      `uniform float time; uniform vec3 signal; varying vec2 vUv; varying float vPhase, vLit;
       void main() {
         float w = fwidth(vUv.y);
         float body = 1.0 - smoothstep(0.6 - w, 0.6 + w, abs(vUv.y));
         float at = fract(vUv.x / 1.1 - time * 0.42 + vPhase); // a pulse every 1.1 m, at 0.46 m a second
         float head = smoothstep(0.55, 1.0, at) * (1.0 - smoothstep(0.985, 1.0, at));
         gl_FragColor = vec4(mix(signal, vec3(0.3, 0.7, 1.0), head * head * 0.7), body * min(1.0, 0.42 + 0.5 * vLit + 0.58 * head));
       }`,
    );
    root.add(s.noShadow(new THREE.Mesh(strip, material)));
  }

  /* ---------- small parts, in rows beside the chips ---------- */
  const tan = new THREE.MeshStandardMaterial({ color: 0xb59b7c, roughness: 0.6 });
  s.onDispose(() => tan.dispose());
  const small = new THREE.Group();
  const passive = (x: number, z: number, turned: boolean, dark: boolean) => {
    if (Math.abs(x) > w / 2 - 0.05 || Math.abs(z) > d / 2 - 0.05) return;
    if (chips.some((q) => Math.abs(q.x - x) < q.w / 2 + 0.08 && Math.abs(q.z - z) < q.d / 2 + 0.08)) return;
    const g = group(block(0.03, 0.02, 0.028, dark ? m.graphite : tan, [0, 0, 0], 0.003), ...[0.018, -0.018].map((e) => block(0.01, 0.021, 0.029, m.metal, [e, 0, 0], 0.002)));
    g.position.set(x, thickness + 0.0108, z);
    if (turned) g.rotation.y = Math.PI / 2;
    small.add(g);
  };
  chips.forEach((q, i) =>
    rows(q).forEach(([alongZ, out], side) => {
      for (let k = 0; k < 5; k++) {
        if ((k + side * 3 + i) % 4 === 0) continue;
        const o = (k - 2) * 0.062;
        if (alongZ) passive(q.x + out * (q.w / 2 + 0.13), q.z + (side ? 0.09 : -0.08) + o, false, side === 0);
        else passive(q.x + o + (side === 3 ? -0.06 : 0.05), q.z + out * (q.d / 2 + 0.13), true, side === 2);
      }
    }),
  );
  if (small.children.length) root.add(bake(small));

  /* ---------- chips ---------- */
  const parts = chips.map((q) => {
    const can = q.kind === "can";
    const h = q.h ?? (can ? 0.075 : 0.07);
    const body = can ? m.metal : m.graphite;
    const wall = 0.018, top = 0.014;
    const shell = group(
      ...[1, -1].map((e) => block(wall, h - top, q.d, body, [e * (q.w / 2 - wall / 2), (h - top) / 2, 0])),
      ...[1, -1].map((e) => block(q.w - wall, h - top, wall, body, [0, (h - top) / 2, e * (q.d / 2 - wall / 2)])),
      block(q.w - 0.02, 0.008, q.d - 0.02, m.gold, [0, 0.008, 0], 0.002),
    );
    for (const [alongZ, out, row] of rows(q)) {
      const n = Math.max(4, Math.round(row / 0.036));
      for (let i = 0; i < n; i++) {
        const o = ((i + 0.5) / n - 0.5) * row * 0.94;
        // Gull wing: out of the body, down, and flat on its pad.
        const leg = group(
          block(0.022, 0.006, 0.012, m.metal, [0.008, 0.024, 0], 0.002),
          block(0.006, 0.024, 0.012, m.metal, [0.019, 0.014, 0], 0.002),
          block(0.024, 0.005, 0.012, m.metal, [0.03, 0.0028, 0], 0.002),
        );
        leg.rotation.y = alongZ ? (out > 0 ? 0 : Math.PI) : (-out * Math.PI) / 2;
        leg.position.set(alongZ ? out * (q.w / 2 - 0.004) : o, 0, alongZ ? o : out * (q.d / 2 - 0.004));
        shell.add(leg);
      }
    }
    const lid = group(block(q.w, top, q.d, body, [q.w / 2, top / 2, 0], 0.005));
    lid.position.set(-q.w / 2, h - top, 0);

    // The name, as laser print on the lid.
    const print = document.createElement("canvas");
    [print.width, print.height] = [1024, Math.round((1024 * q.w) / q.d)];
    const g = print.getContext("2d")!;
    g.fillStyle = can ? "#30343c" : "#aab1bd";
    let size = Math.min(108, print.height / 4.5);
    const setFont = () => (g.font = font.replace("100px", `${size}px`));
    setFont();
    const text: string[] = [];
    for (const word of q.label.split(" ")) {
      const joined = text.length ? `${text.at(-1)} ${word}` : word;
      if (text.length && g.measureText(joined).width < 830) text[text.length - 1] = joined;
      else text.push(word);
    }
    size *= Math.min(1, 830 / Math.max(...text.map((t) => g.measureText(t).width)));
    setFont();
    text.forEach((t, i) => g.fillText(t, 90, print.height / 2 + (i - (text.length - 1) / 2) * size * 1.2 + size * 0.35));
    g.beginPath();
    g.arc(100, 80, 20, 0, 7);
    g.fill();
    const ink = new THREE.CanvasTexture(print);
    ink.colorSpace = THREE.SRGBColorSpace;
    ink.anisotropy = 16;
    const name = new THREE.Mesh(lying(q.d - 0.01, q.w - 0.01), new THREE.MeshStandardMaterial({ map: ink, transparent: true, roughness: 0.7, depthWrite: false }));
    name.position.set(q.w / 2, top + 0.0006, 0);
    lid.add(name);

    const inside = new THREE.Group();
    inside.position.y = 0.0125;
    const chip = group(bake(shell), lid, inside);
    chip.position.set(q.x, thickness, q.z);
    root.add(chip);
    return {
      root: chip,
      spec: q,
      /** What rises out of the chip goes in here; y = 0 is its gold floor. See also `clipBelow`. */
      inside,
      /** Height of the chip above the board. */
      height: h,
      /** Lifts the lid from the front, hinged at the back, up to 110 degrees. */
      open(v: number) {
        lid.rotation.z = v * 1.92;
      },
      name,
    };
  });
  s.shadows(root, 0);
  face.castShadow = false;
  parts.forEach((p) => (p.name.castShadow = false));
  return {
    root,
    /** Height of the board's surface. */
    top: thickness,
    chips: parts,
    /** Moves the signal along the links. */
    pulse(t: number) {
      live.time.value = t;
    },
    /** Brightens the links of one chip (its index; amount 0..1). */
    focus(chip: number, amount = 1) {
      live.focus.value = chip;
      live.amount.value = amount;
    },
  };
}
