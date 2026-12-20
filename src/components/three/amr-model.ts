import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The AMR, built in code. Proportions follow the robot's simulation model (metres, Y up, X towards the front,
 * floor at y = 0): a 790 × 456 mm base, charcoal below and orange above, 150 mm drive wheels at x = 0, casters at
 * the front, a 40 mm aluminium mast to 1.2 m braced by two struts, the RPLIDAR on top and the Kinect below it.
 * The insides (motors with their gearboxes and encoders, batteries, controller board, BTS7960 drivers and the
 * Raspberry Pi 5) are drawn where they sit. Small parts such as the gear trains illustrate the kind of part, not a
 * measured drawing of it. The cart it can tow, a warehouse roll cage on a drawbar, is an illustration too.
 */

export type Vec = [number, number, number];

export interface AmrPiece {
  label?: string;
  detail?: string;
  object: THREE.Object3D;
  /** Where the piece ends up when the robot is taken apart, relative to where it sits. */
  offset: Vec;
  /** A point the piece passes on the way out, so it leaves its bay before it moves aside. */
  via?: Vec;
  /** Assembly order: lower stages go in first and come out last. */
  stage: number;
  /** Movement inside the piece (gears turning, a cover sliding off), given how far apart the robot is (0 to 1). */
  update?: (apart: number, dt: number) => void;
  /** Part of the cart the robot can tow, so shown only while it is towing. */
  cart?: boolean;
  /** Movement that goes with towing: the hitch pin, from 0 (up, nothing attached) to 1 (down, through the tow bar). */
  tow?: (down: number) => void;
  /** Outer shell, cut open under a hovering pointer: solid up to `above` (metres from the floor), except for `keep`. */
  shell?: { above: number; keep?: THREE.Material[] };
}

export const TAU = Math.PI * 2;
export const srgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Colours of the main parts are the simulation model's own; finishes are chosen per material.
export function makeMaterials() {
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);
  return {
    // Less of the room's bright ceiling in the paint, so the deck stays orange seen from above.
    paint: phys({ color: srgb(0.95, 0.3, 0.05), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.45 }),
    skirt: std({ color: srgb(0.14, 0.14, 0.14), roughness: 0.78, metalness: 0.15 }),
    panel: std({ color: srgb(0.14, 0.14, 0.14), roughness: 0.48, metalness: 0.55 }),
    alu: std({ color: srgb(0.72, 0.73, 0.75), roughness: 0.36, metalness: 0.9 }),
    anod: std({ color: srgb(0.08, 0.08, 0.08), roughness: 0.42, metalness: 0.7 }),
    steel: std({ color: 0xc9ccd1, roughness: 0.22, metalness: 1 }),
    darkSteel: std({ color: 0x4a4e55, roughness: 0.34, metalness: 0.95 }),
    brass: std({ color: 0xc9a25a, roughness: 0.28, metalness: 1 }),
    rubber: std({ color: 0x161616, roughness: 0.9 }),
    rim: phys({ color: srgb(0.75, 0.1, 0.1), roughness: 0.32, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    urethane: std({ color: srgb(0.55, 0.55, 0.55), roughness: 0.5 }),
    plastic: std({ color: 0x1b1c1e, roughness: 0.55 }),
    piano: phys({ color: srgb(0.03, 0.03, 0.03), roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.06 }),
    glass: phys({ color: 0x07080a, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }),
    lensRed: phys({ color: srgb(0.3, 0, 0), roughness: 0.08, clearcoat: 1 }),
    lensBlue: phys({ color: srgb(0.1, 0.1, 0.4), roughness: 0.08, clearcoat: 1 }),
    lensGrey: phys({ color: srgb(0.2, 0.2, 0.2), roughness: 0.08, clearcoat: 1 }),
    battery: std({ color: 0x2b2e33, roughness: 0.6 }),
    batteryTop: std({ color: 0x3d4148, roughness: 0.5 }),
    red: std({ color: 0xc8352a, roughness: 0.45 }),
    black: std({ color: 0x0e0e0f, roughness: 0.5 }),
    white: std({ color: 0xe8e4d8, roughness: 0.55 }),
    blue: std({ color: 0x1f5fae, roughness: 0.45 }),
    gold: std({ color: 0xd9b15c, roughness: 0.3, metalness: 1 }),
    chip: std({ color: 0x161719, roughness: 0.42 }),
    fr4: std({ color: 0x1e5c34, roughness: 0.6 }),
    fr4Black: std({ color: 0x141517, roughness: 0.6 }),
    sink: std({ color: 0x9aa0a7, roughness: 0.38, metalness: 0.9 }),
    blackSink: std({ color: 0x1c1d20, roughness: 0.45, metalness: 0.6 }),
    zinc: std({ color: 0xb4bac1, roughness: 0.42, metalness: 0.85 }),
    deckPlate: std({ color: 0x50555c, roughness: 0.62, metalness: 0.55 }),
    carton: std({ color: 0xc79a63, roughness: 0.88 }),
    tape: std({ color: 0xe3cfa4, roughness: 0.5 }),
    led: std({ color: 0x3cff7a, emissive: 0x2bff6a, emissiveIntensity: 1.6 }),
  };
}
export type Mats = ReturnType<typeof makeMaterials>;

/* ---------- small builders ---------- */

function place<T extends THREE.Object3D>(o: T, at: Vec, rot?: Vec): T {
  o.position.set(...at);
  if (rot) o.rotation.set(...rot);
  return o;
}
export const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, at: Vec = [0, 0, 0], rot?: Vec) => place(new THREE.Mesh(geo, mat), at, rot);
export const group = (...children: THREE.Object3D[]) => {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
};

export function rbox(size: Vec, r: number, mat: THREE.Material, at: Vec) {
  const radius = Math.min(r, Math.min(...size) / 2 - 1e-5);
  return mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 2, radius), mat, at);
}

// A cylinder along an axis; `r2` makes it a cone frustum (r at the +axis end).
export function cyl(r: number, h: number, mat: THREE.Material, at: Vec, axis: "x" | "y" | "z" = "y", seg = 32, r2 = r) {
  const geo = new THREE.CylinderGeometry(r, r2, h, seg);
  if (axis === "x") geo.rotateZ(-Math.PI / 2);
  if (axis === "z") geo.rotateX(Math.PI / 2);
  return mesh(geo, mat, at);
}

function rounded<T extends THREE.Path>(p: T, x0: number, y0: number, x1: number, y1: number, r: number): T {
  p.moveTo(x1 - r, y0);
  p.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  p.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  p.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  p.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return p;
}
export const rrShape = (x0: number, y0: number, x1: number, y1: number, r: number) => rounded(new THREE.Shape(), x0, y0, x1, y1, r);
export const rrHole = (x0: number, y0: number, x1: number, y1: number, r: number) => rounded(new THREE.Path(), x0, y0, x1, y1, r);
export const circleHole = (x: number, y: number, r: number) => new THREE.Path().absarc(x, y, r, 0, TAU, false);
export const disc = (r: number) => new THREE.Shape().absarc(0, 0, r, 0, TAU, false) as THREE.Shape;

// Bevelled extrusion whose outline lands exactly on the shape (the bevel eats into it, never past it).
function extrude(shape: THREE.Shape, depth: number, bevel: number, curveSegments = 10) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - 2 * bevel, 1e-5),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments,
  });
}
// Shape drawn in (x, z) as seen from above, filled from y0 up to y0 + h.
export function slabY(shape: THREE.Shape, y0: number, h: number, bevel: number, mat: THREE.Material) {
  const geo = extrude(shape, h, bevel);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, y0 + h - bevel, 0);
  return mesh(geo, mat);
}
// Shape drawn in (x, y) as seen from the side, filled from z0 to z0 + w.
export function slabZ(shape: THREE.Shape, z0: number, w: number, bevel: number, mat: THREE.Material, curveSegments = 10) {
  const geo = extrude(shape, w, bevel, curveSegments);
  geo.translate(0, 0, z0 + bevel);
  return mesh(geo, mat);
}

export function instances(geo: THREE.BufferGeometry, mat: THREE.Material, list: { at: Vec; rot?: Vec }[]) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const o = new THREE.Object3D();
  list.forEach((t, i) => {
    o.position.set(...t.at);
    o.rotation.set(...(t.rot ?? [0, 0, 0]));
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  });
  im.computeBoundingBox();
  im.computeBoundingSphere();
  return im;
}

// Button-head screws pointing up (axis "y") or along ±z, as one instanced mesh.
export function screws(mat: THREE.Material, r: number, at: Vec[], axis: "y" | "z" | "-z" = "y") {
  const geo = new THREE.CylinderGeometry(r * 0.8, r, r * 0.6, 16);
  if (axis !== "y") geo.rotateX(axis === "z" ? Math.PI / 2 : -Math.PI / 2);
  return instances(geo, mat, at.map((p) => ({ at: p })));
}

// Tube along a smooth curve through the points (wires and cables).
export function wire(points: Vec[], r: number, mat: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return mesh(new THREE.TubeGeometry(curve, Math.max(16, points.length * 12), r, 8, false), mat);
}

// A round bar from one point to another.
function rod(a: Vec, b: Vec, r: number, mat: THREE.Material) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const m = cyl(r, from.distanceTo(to), mat, [0, 0, 0], "y", 12);
  m.position.copy(from).add(to).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
  return m;
}

// Aluminium T-slot profile (a 40 mm 4040 scaled to `a`), drawn in (x, z) and extruded up by `length`.
function tslot(a: number, length: number, mat: THREE.Material) {
  const k = a / 40;
  const side: [number, number][] = [
    [19.2, 20], [4.1, 20], [4.1, 15.8], [8.2, 15.8], [8.2, 12.5], [4.2, 8.5],
    [-4.2, 8.5], [-8.2, 12.5], [-8.2, 15.8], [-4.1, 15.8], [-4.1, 20], [-19.2, 20], [-20, 19.2],
  ];
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 4; i++) {
    const c = Math.cos((i * Math.PI) / 2), s = Math.sin((i * Math.PI) / 2);
    for (const [x, y] of side) pts.push(new THREE.Vector2((x * c - y * s) * k, (x * s + y * c) * k));
  }
  const shape = new THREE.Shape(pts);
  shape.holes.push(circleHole(0, 0, 4.2 * k));
  return slabY(shape, 0, length, a * 0.012, mat);
}

// Spur gear outline: teeth centred on angles 2πi/z. For an internal (ring) gear the teeth point inwards.
function gearOutline(teeth: number, m: number, internal = false) {
  const rp = (m * teeth) / 2;
  const tip = internal ? rp - m : rp + m;
  const root = internal ? rp + 1.25 * m : rp - 1.25 * m;
  const p = TAU / teeth;
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * p;
    for (const [da, r] of [[-0.34, root], [-0.25, rp], [-0.12, tip], [0.12, tip], [0.25, rp], [0.34, root]] as const) {
      pts.push(new THREE.Vector2(Math.cos(a + da * p) * r, Math.sin(a + da * p) * r));
    }
  }
  return pts;
}
// A gear lying in (x, y), centred on z.
function gear(teeth: number, m: number, thick: number, mat: THREE.Material, bore: number) {
  const shape = new THREE.Shape(gearOutline(teeth, m));
  shape.holes.push(circleHole(0, 0, bore));
  return slabZ(shape, -thick / 2, thick, m * 0.15, mat, 6);
}

// Marks a node that moves on its own (a wheel turning, a cover sliding off), so `bake` keeps it separate.
export function live<T extends THREE.Object3D>(o: T): T {
  o.userData.live = true;
  return o;
}

// A copy of `geo` moved by the affine `m`. Same result as clone().applyMatrix4(m), several times faster on the
// thousands of copies the robot makes (applyMatrix4 goes through a Vector3 per vertex).
const normalMatrix = new THREE.Matrix3();
function transformed(geo: THREE.BufferGeometry, m: THREE.Matrix4) {
  const out = geo.clone();
  const e = m.elements;
  const p = out.attributes.position.array as Float32Array;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i], y = p[i + 1], z = p[i + 2];
    p[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
    p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
    p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
  }
  const normal = out.attributes.normal;
  if (normal) {
    const n = normalMatrix.getNormalMatrix(m).elements;
    const a = normal.array as Float32Array;
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      const nx = n[0] * x + n[3] * y + n[6] * z, ny = n[1] * x + n[4] * y + n[7] * z, nz = n[2] * x + n[5] * y + n[8] * z;
      const len = Math.hypot(nx, ny, nz) || 1;
      a[i] = nx / len;
      a[i + 1] = ny / len;
      a[i + 2] = nz / len;
    }
  }
  return out;
}

/**
 * Merges the still meshes of a piece into one mesh per material, so the robot costs tens of draw calls instead of
 * hundreds (what keeps phones smooth). Nodes marked `live` keep their place and are merged inside themselves.
 */
export function bake(node: THREE.Object3D) {
  node.updateMatrixWorld(true);
  const toNode = node.matrixWorld.clone().invert();
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const relative = new THREE.Matrix4();
  const instance = new THREE.Matrix4();
  const found: THREE.Mesh[] = [];
  const nested: THREE.Object3D[] = [];
  const visit = (o: THREE.Object3D) => {
    for (const child of o.children) {
      if (child.userData.live) nested.push(child);
      else {
        if ((child as THREE.Mesh).isMesh) found.push(child as THREE.Mesh);
        visit(child);
      }
    }
  };
  visit(node);
  for (const mesh of found) {
    const base = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    for (const name of Object.keys(base.attributes)) if (name !== "position" && name !== "normal" && name !== "uv") base.deleteAttribute(name);
    const im = mesh as THREE.InstancedMesh;
    const count = im.isInstancedMesh ? im.count : 1;
    for (let i = 0; i < count; i++) {
      relative.multiplyMatrices(toNode, mesh.matrixWorld);
      if (im.isInstancedMesh) relative.multiply((im.getMatrixAt(i, instance), instance));
      const part = transformed(base, relative);
      // A mirrored transform turns the triangles inside out; swap two corners of each to turn them back.
      if (relative.determinant() < 0) {
        for (const attr of Object.values(part.attributes) as THREE.BufferAttribute[]) {
          const a = attr.array, n = attr.itemSize;
          for (let t = 0; t < attr.count; t += 3) {
            for (let k = 0; k < n; k++) [a[(t + 1) * n + k], a[(t + 2) * n + k]] = [a[(t + 2) * n + k], a[(t + 1) * n + k]];
          }
        }
      }
      const material = mesh.material as THREE.Material;
      byMaterial.set(material, [...(byMaterial.get(material) ?? []), part]);
    }
    base.dispose();
    mesh.geometry.dispose();
    mesh.removeFromParent();
  }
  byMaterial.forEach((parts, material) => {
    node.add(new THREE.Mesh(mergeGeometries(parts), material));
    parts.forEach((p) => p.dispose());
  });
  nested.forEach(bake);
  return node;
}

/* ---------- textures ---------- */

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, store: THREE.Texture[]) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  store.push(tex);
  return tex;
}

// Copper traces under the solder mask: right-angle and 45° runs with vias at the ends.
export function traces(ctx: CanvasRenderingContext2D, w: number, h: number, colour: string, count: number, seed: number) {
  const r = rng(seed);
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (let i = 0; i < count; i++) {
    let x = r() * w, y = r() * h;
    ctx.lineWidth = r() < 0.2 ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 3; s++) {
      const len = 20 + r() * 90;
      const dir = Math.floor(r() * 8);
      x = Math.min(w, Math.max(0, x + Math.round(Math.cos((dir * Math.PI) / 4)) * len));
      y = Math.min(h, Math.max(0, y + Math.round(Math.sin((dir * Math.PI) / 4)) * len));
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, TAU);
    ctx.fill();
  }
}

// A board's top face: mask, traces, mounting holes, pads and silkscreen outlines around the given parts.
function boardTexture(
  w: number,
  h: number,
  mask: string,
  trace: string,
  silk: string,
  seed: number,
  marks: { x: number; y: number; w: number; h: number; pads?: boolean }[],
  store: THREE.Texture[],
) {
  return canvasTexture(
    w,
    h,
    (ctx) => {
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, w, h);
      traces(ctx, w, h, trace, 46, seed);
      for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) {
        ctx.fillStyle = "#d9b15c";
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, TAU);
        ctx.fill();
        ctx.fillStyle = "#0b0b0b";
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = silk;
      ctx.lineWidth = 2;
      ctx.fillStyle = "#d9b15c";
      for (const m of marks) {
        ctx.strokeRect(m.x - m.w / 2 - 12, m.y - m.h / 2 - 12, m.w + 24, m.h + 24);
        if (!m.pads) continue;
        // Gull-wing pads on all four sides (LQFP).
        const n = 25, pitch = m.w / n;
        for (let i = 0; i < n; i++) {
          const o = -m.w / 2 + pitch * (i + 0.5);
          ctx.fillRect(m.x + o - pitch * 0.25, m.y - m.h / 2 - 9, pitch * 0.5, 7);
          ctx.fillRect(m.x + o - pitch * 0.25, m.y + m.h / 2 + 2, pitch * 0.5, 7);
          ctx.fillRect(m.x - m.w / 2 - 9, m.y + o - pitch * 0.25, 7, pitch * 0.5);
          ctx.fillRect(m.x + m.w / 2 + 2, m.y + o - pitch * 0.25, 7, pitch * 0.5);
        }
      }
      const r = rng(seed + 1);
      for (let i = 0; i < 40; i++) ctx.fillRect(r() * w, r() * h, 6, 4); // pads of the small passives
    },
    store,
  );
}

/* ---------- the robot ---------- */

const X0 = -0.2, X1 = 0.59, ZW = 0.228; // footprint
const AXLE_Y = 0.075; // drive axle height: 150 mm wheels on the floor
const MAST_X = 0.195;
/** Where the hitch pin stands: the point a towed cart turns about. */
export const HITCH_X = X0 - 0.085;

function chassis(M: Mats) {
  const g = group();
  const wall = 0.01; // more than twice the bevel, or the caps of these rings fold over
  // Charcoal skirt and floor.
  const skirt = rrShape(X0, -ZW, X1, ZW, 0.05);
  skirt.holes.push(rrHole(X0 + wall, -ZW + wall, X1 - wall, ZW - wall, 0.04));
  g.add(slabY(skirt, 0.045, 0.1, 0.003, M.skirt));
  const floor = rrShape(X0 + 0.004, -ZW + 0.004, X1 - 0.004, ZW - 0.004, 0.046);
  floor.holes.push(rrHole(-0.085, 0.152, 0.085, 0.214, 0.01), rrHole(-0.085, -0.214, 0.085, -0.152, 0.01));
  g.add(slabY(floor, 0.045, 0.006, 0.001, M.skirt));
  // Orange body and deck; the deck is open over the battery bay (under the lid) and the front bay (under its cover).
  const body = rrShape(X0, -ZW, X1, ZW, 0.05);
  body.holes.push(rrHole(X0 + wall, -ZW + wall, X1 - wall, ZW - wall, 0.04));
  g.add(slabY(body, 0.145, 0.091, 0.003, M.paint));
  const deck = rrShape(X0, -ZW, X1, ZW, 0.05);
  deck.holes.push(rrHole(-0.165, -0.193, 0.07, 0.193, 0.012), rrHole(0.292, -0.198, 0.563, 0.198, 0.012));
  deck.holes.push(circleHole(0.15, 0, 0.007)); // cable grommet behind the mast
  g.add(slabY(deck, 0.236, 0.008, 0.003, M.paint));
  // Battery shelf inside, rubber bumper at the front, grommet.
  g.add(rbox([0.25, 0.006, 0.4], 0.002, M.anod, [-0.05, 0.144, 0]));
  g.add(rbox([0.016, 0.04, 0.36], 0.008, M.rubber, [X1 + 0.004, 0.09, 0]));
  g.add(cyl(0.0085, 0.003, M.rubber, [0.15, 0.2445, 0]));
  // Deck screws around the edge.
  const at: Vec[] = [];
  for (let i = 0; i < 9; i++) for (const z of [-0.214, 0.214]) at.push([-0.18 + i * 0.094, 0.2447, z]);
  for (const x of [-0.186, 0.576]) for (const z of [-0.15, -0.05, 0.05, 0.15]) at.push([x, 0.2447, z]);
  g.add(screws(M.steel, 0.0035, at));
  // Plates the gear motors bolt to, either side of the middle.
  for (const s of [1, -1]) g.add(rbox([0.06, 0.05, 0.004], 0.001, M.anod, [0, 0.076, s * 0.101]));
  return g;
}

// Tow hitch on the back wall: a bolted plate, a tongue ending in a jaw, and above the jaw a linear actuator that
// drops a pin through the eye of a tow bar, or lifts it out to let the cart go.
function towHitch(M: Mats) {
  const px = HITCH_X;
  const g = group(
    rbox([0.006, 0.12, 0.13], 0.002, M.anod, [X0 - 0.003, 0.12, 0]),
    rbox([0.05, 0.014, 0.05], 0.003, M.anod, [X0 - 0.03, 0.07, 0]),
    rbox([0.006, 0.032, 0.05], 0.0015, M.anod, [X0 - 0.052, 0.07, 0]),
    rbox([0.108, 0.006, 0.046], 0.0015, M.anod, [X0 - 0.058, 0.128, 0]), // shelf the actuator stands on
  );
  for (const y of [0.0565, 0.0835]) g.add(rbox([0.05, 0.005, 0.05], 0.0015, M.anod, [X0 - 0.075, y, 0]));
  for (const y of [0.1, 0.165]) for (const z of [-0.045, 0.045]) g.add(cyl(0.005, 0.004, M.steel, [X0 - 0.008, y, z], "x", 6));
  for (const z of [-0.018, 0.018]) {
    const brace = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.04, 0), new THREE.Vector2(0, 0.03)]);
    const m = slabZ(brace, z - 0.0015, 0.003, 0.0006, M.anod);
    m.position.set(X0 - 0.006, 0.131, 0);
    g.add(m);
  }
  g.add(cyl(0.017, 0.012, M.alu, [px, 0.137, 0], "y", 32), cyl(0.0155, 0.046, M.paint, [px, 0.166, 0], "y", 40), cyl(0.0165, 0.006, M.alu, [px, 0.192, 0], "y", 32));
  g.add(wire([[px + 0.015, 0.18, 0], [px + 0.04, 0.2, 0.004], [X0 - 0.012, 0.19, 0.01], [X0 - 0.002, 0.172, 0.012]], 0.0026, M.black));
  const pin = live(group(cyl(0.0055, 0.094, M.steel, [0, 0.0475, 0], "y", 20, 0.0035)));
  pin.position.x = px;
  g.add(pin);
  const tow = (down: number) => void (pin.position.y = 0.0385 * (1 - down));
  tow(0);
  return { object: g, tow };
}

/* The cart: a warehouse roll cage, 600 × 420 mm, on a hinged A-frame drawbar whose eye drops over the hitch pin.
   Swivel casters at the front, fixed ones at the back, mesh sides, and a coupling at the back for the next cart. */
const CART_FRONT = HITCH_X - 0.215, CART_BACK = CART_FRONT - 0.6, DECK_Y = 0.15;
const DRAW_Y = 0.07, HINGE_Z = 0.13;

function towBar(M: Mats) {
  const eye = disc(0.017);
  eye.holes.push(circleHole(0, 0, 0.0075));
  const ring = slabY(eye, DRAW_Y - 0.005, 0.01, 0.001, M.steel);
  ring.position.x = HITCH_X;
  const apex: Vec = [HITCH_X - 0.07, DRAW_Y, 0];
  const g = group(ring, rod([HITCH_X - 0.015, DRAW_Y, 0], apex, 0.009, M.darkSteel));
  for (const s of [1, -1]) {
    const hinge: Vec = [CART_FRONT + 0.012, 0.1, s * HINGE_Z];
    g.add(rod(apex, hinge, 0.008, M.darkSteel), cyl(0.011, 0.03, M.darkSteel, hinge, "z", 16));
  }
  return g;
}

function cart(M: Mats) {
  const mid = (CART_FRONT + CART_BACK) / 2;
  const top = DECK_Y + 0.56;
  const g = group(slabY(rrShape(CART_BACK, -0.21, CART_FRONT, 0.21, 0.012), DECK_Y - 0.012, 0.012, 0.0015, M.deckPlate));
  // Box-section frame under the deck, and the brackets the drawbar hinges on.
  for (const z of [-0.2, 0.2]) g.add(rbox([0.6, 0.03, 0.02], 0.003, M.zinc, [mid, DECK_Y - 0.027, z]));
  for (const x of [CART_FRONT - 0.01, mid, CART_BACK + 0.01]) g.add(rbox([0.02, 0.03, 0.4], 0.003, M.zinc, [x, DECK_Y - 0.027, 0]));
  for (const s of [1, -1]) for (const dz of [-0.017, 0.017]) g.add(rbox([0.03, 0.04, 0.004], 0.001, M.zinc, [CART_FRONT + 0.004, 0.108, s * HINGE_Z + dz]));
  // Heavy casters: the front pair swivels on a bearing plate, the back pair is fixed and is the axle the cart follows on.
  for (const x of [CART_FRONT - 0.09, CART_BACK + 0.09]) {
    for (const z of [-0.155, 0.155]) {
      g.add(rbox([0.07, 0.004, 0.06], 0.001, M.steel, [x, 0.119, z]));
      if (x > mid) g.add(cyl(0.026, 0.006, M.darkSteel, [x, 0.114, z], "y", 24));
      for (const dz of [-0.017, 0.017]) g.add(rbox([0.03, 0.078, 0.003], 0.001, M.steel, [x, 0.08, z + dz]));
      g.add(cyl(0.05, 0.024, M.urethane, [x, 0.05, z], "z", 40), cyl(0.02, 0.03, M.plastic, [x, 0.05, z], "z", 24));
      g.add(cyl(0.004, 0.044, M.darkSteel, [x, 0.05, z], "z", 12));
    }
  }
  // The cage: corner posts, rails along the sides and back, and wire mesh between them. The front stays open to load.
  const fx = CART_FRONT - 0.012, bx = CART_BACK + 0.012, zs = 0.198;
  for (const x of [fx, bx]) for (const z of [-zs, zs]) g.add(rbox([0.022, top - DECK_Y, 0.022], 0.003, M.zinc, [x, (DECK_Y + top) / 2, z]));
  for (const y of [DECK_Y + 0.28, top]) {
    for (const z of [-zs, zs]) g.add(cyl(0.007, fx - bx, M.zinc, [mid, y, z], "x", 12));
    g.add(cyl(0.007, 2 * zs, M.zinc, [bx, y, 0], "z", 12));
  }
  for (let i = 1; i < 6; i++) for (const z of [-zs, zs]) g.add(cyl(0.0035, top - DECK_Y, M.zinc, [bx + ((fx - bx) * i) / 6, (DECK_Y + top) / 2, z], "y", 8));
  for (let i = 1; i < 4; i++) g.add(cyl(0.0035, top - DECK_Y, M.zinc, [bx, (DECK_Y + top) / 2, -zs + (2 * zs * i) / 4], "y", 8));
  // Coupling at the back, so a second cart can hang on this one.
  g.add(rbox([0.05, 0.012, 0.05], 0.003, M.darkSteel, [CART_BACK - 0.02, DRAW_Y, 0]));
  g.add(cyl(0.0055, 0.05, M.steel, [CART_BACK - 0.03, DRAW_Y + 0.02, 0], "y", 16, 0.0035));
  return g;
}

function goods(M: Mats) {
  const g = group();
  const boxes: { size: Vec; x: number; y: number; z: number }[] = [
    { size: [0.25, 0.2, 0.35], x: CART_FRONT - 0.15, y: DECK_Y, z: 0 },
    { size: [0.24, 0.25, 0.35], x: CART_FRONT - 0.415, y: DECK_Y, z: 0 },
    { size: [0.2, 0.13, 0.25], x: CART_FRONT - 0.155, y: DECK_Y + 0.201, z: 0.02 },
  ];
  for (const { size: [w, h, d], x, y, z } of boxes) {
    g.add(rbox([w, h, d], 0.004, M.carton, [x, y + h / 2, z]));
    // Tape over the seam and a little way down each end, and a label.
    g.add(rbox([0.036, 0.001, d + 0.001], 0.0004, M.tape, [x, y + h + 0.0003, z]));
    for (const s of [1, -1]) g.add(rbox([0.036, 0.05, 0.001], 0.0004, M.tape, [x, y + h - 0.025, z + (s * d) / 2]));
    g.add(rbox([0.06, 0.04, 0.001], 0.0004, M.white, [x + w / 2 - 0.05, y + h * 0.4, z + d / 2 + 0.0003]));
  }
  return g;
}

function lid(M: Mats) {
  const shape = rrShape(-0.175, -0.203, 0.08, 0.203, 0.016);
  for (const x of [-0.16, 0.065]) for (const z of [-0.188, 0.188]) shape.holes.push(circleHole(x, z, 0.003));
  const g = group(slabY(shape, 0.244, 0.005, 0.0015, M.panel));
  // Stiffening ribs and a rubber finger pull.
  for (let i = 0; i < 5; i++) g.add(rbox([0.18, 0.0018, 0.006], 0.0008, M.panel, [-0.05, 0.2496, -0.12 + i * 0.06]));
  g.add(rbox([0.01, 0.002, 0.07], 0.001, M.rubber, [-0.158, 0.2498, 0]));
  return g;
}

function bayCover(M: Mats) {
  const shape = rrShape(0.293, -0.197, 0.562, 0.197, 0.011);
  for (let i = 0; i < 8; i++) shape.holes.push(rrHole(0.35 + i * 0.016, -0.185, 0.357 + i * 0.016, -0.05, 0.0035)); // over the Raspberry Pi
  for (let i = 0; i < 4; i++) shape.holes.push(rrHole(0.36 + i * 0.028, 0.11, 0.368 + i * 0.028, 0.17, 0.0035)); // over the drivers
  for (const x of [0.305, 0.55]) for (const z of [-0.185, 0.185]) shape.holes.push(circleHole(x, z, 0.003));
  return group(slabY(shape, 0.239, 0.005, 0.0015, M.panel));
}

// Socket-head cap screws that hold the lid and the bay cover; they spin out before the panels lift.
function panelScrews(M: Mats, at: [number, number][], y: number) {
  const heads: THREE.Group[] = [];
  const g = group();
  for (const [x, z] of at) {
    // One material per screw keeps each to a single draw call while it turns; the hex socket is a darker recess.
    const s = live(group(
      cyl(0.0042, 0.0045, M.darkSteel, [0, 0.00225, 0], "y", 20),
      cyl(0.0021, 0.0006, M.darkSteel, [0, 0.0042, 0], "y", 6, 0.0016),
      cyl(0.0025, 0.014, M.darkSteel, [0, -0.007, 0], "y", 12),
    ));
    s.position.set(x, y, z);
    heads.push(s);
    g.add(s);
  }
  return {
    object: g,
    update: (k: number) => {
      const turn = ease(0, 0.6, k) * 6 * TAU;
      for (const s of heads) s.rotation.y = -turn;
    },
  };
}

function battery(M: Mats, z: number, label: THREE.Texture, link: boolean) {
  const x = -0.05;
  const g = group(
    rbox([0.151, 0.081, 0.062], 0.004, M.battery, [x, 0.1875, z]),
    rbox([0.153, 0.006, 0.064], 0.002, M.batteryTop, [x, 0.231, z]),
  );
  // F2 spade terminals, red cover on the positive one.
  for (const [tx, cover] of [[-0.105, M.red], [0.005, M.black]] as const) {
    g.add(rbox([0.014, 0.003, 0.014], 0.001, cover, [tx, 0.2355, z]));
    g.add(mesh(new THREE.BoxGeometry(0.0064, 0.007, 0.0008), M.steel, [tx, 0.2405, z]));
  }
  // Two carry handles, one on each short end, to lift the battery straight up out of the bay.
  for (const end of [x - 0.0755, x + 0.0755]) {
    const out = Math.sign(end - x);
    for (const dz of [-0.02, 0.02]) g.add(rbox([0.008, 0.014, 0.008], 0.0015, M.black, [end + out * 0.003, 0.214, z + dz]));
    g.add(wire([[end + out * 0.006, 0.217, z - 0.02], [end + out * 0.017, 0.221, z - 0.012], [end + out * 0.017, 0.221, z + 0.012], [end + out * 0.006, 0.217, z + 0.02]], 0.003, M.black));
  }
  const face = new THREE.MeshStandardMaterial({ map: label, roughness: 0.55 });
  for (const side of [1, -1]) g.add(mesh(new THREE.PlaneGeometry(0.13, 0.06), face, [x, 0.188, z + side * 0.0311], [0, side > 0 ? 0 : Math.PI, 0]));
  // Series link from this battery's negative terminal to the next one's positive.
  if (link) g.add(wire([[0.005, 0.241, z], [-0.01, 0.2425, z + 0.03], [-0.09, 0.2425, z + 0.04], [-0.105, 0.241, z + 0.07]], 0.0028, M.black));
  return g;
}

function electronicsPlate(M: Mats) {
  const g = group(rbox([0.16, 0.006, 0.34], 0.002, M.anod, [0.42, 0.159, 0]));
  for (const x of [0.35, 0.49]) for (const z of [-0.16, 0.16]) g.add(cyl(0.004, 0.105, M.alu, [x, 0.1035, z], "y", 6));
  return g;
}

function controllerPcb(M: Mats, store: THREE.Texture[]) {
  // Board 130 × 95 mm on brass standoffs; the canvas is 4 px per mm.
  const bx = 0.42, by = 0.1712, W = 0.13, H = 0.095;
  const mx = ((0.405 - (bx - W / 2)) / W) * 520, my = 190;
  const tex = boardTexture(520, 380, "#1d6a3b", "#2c8a50", "#e8efe6", 7, [{ x: mx, y: my, w: 56, h: 56, pads: true }], store);
  const g = group(
    mesh(new THREE.BoxGeometry(W, 0.0016, H), M.fr4, [bx, by, 0]),
    mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.45, clearcoat: 0.5 }), [bx, by + 0.00081, 0]),
  );
  for (const x of [bx - W / 2 + 0.0035, bx + W / 2 - 0.0035]) for (const z of [-H / 2 + 0.0035, H / 2 - 0.0035]) g.add(cyl(0.0028, 0.0082, M.brass, [x, 0.1663, z], "y", 6));
  // STM32F407 in LQFP-100 with its marking.
  const mark = canvasTexture(
    128,
    128,
    (ctx) => {
      ctx.fillStyle = "#1b1c1f";
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = "#9a9ca0";
      ctx.font = "bold 22px monospace";
      ctx.textAlign = "center";
      ctx.fillText("STM32", 64, 58);
      ctx.fillText("F407", 64, 86);
      ctx.beginPath();
      ctx.arc(18, 110, 6, 0, TAU);
      ctx.fill();
    },
    store,
  );
  g.add(rbox([0.014, 0.0014, 0.014], 0.0004, M.chip, [0.405, by + 0.0015, 0]));
  g.add(mesh(new THREE.PlaneGeometry(0.0135, 0.0135).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: mark, roughness: 0.5 }), [0.405, by + 0.0023, 0]));
  g.add(rbox([0.011, 0.0035, 0.0045], 0.0015, M.steel, [0.428, by + 0.0026, 0.016])); // crystal
  for (const [x, z] of [[0.47, -0.03], [0.47, -0.018], [0.378, 0.034]]) {
    g.add(cyl(0.004, 0.009, M.black, [x, by + 0.0053, z], "y", 20));
    g.add(cyl(0.0038, 0.0004, M.steel, [x, by + 0.0099, z], "y", 20));
  }
  // Screw terminals at the front edge.
  for (const z of [-0.03, 0, 0.03]) {
    g.add(rbox([0.008, 0.01, 0.02], 0.0008, M.blue, [0.478, by + 0.0058, z]));
    g.add(screws(M.steel, 0.0016, [[0.478, by + 0.011, z - 0.005], [0.478, by + 0.011, z + 0.005]]));
  }
  // Pin headers, JST connectors, USB and two LEDs.
  for (const [x, z, along] of [[0.364, 0, "z"], [0.43, 0.041, "x"]] as const) {
    const n = 16, len = n * 0.00254;
    g.add(rbox(along === "z" ? [0.0025, 0.0025, len] : [len, 0.0025, 0.0025], 0.0003, M.black, [x, by + 0.002, z]));
    const pins = Array.from({ length: n }, (_, i) => {
      const o = -len / 2 + 0.00127 + i * 0.00254;
      return { at: (along === "z" ? [x, by + 0.004, z + o] : [x + o, by + 0.004, z]) as Vec };
    });
    g.add(instances(new THREE.BoxGeometry(0.0006, 0.007, 0.0006), M.gold, pins));
  }
  for (const z of [-0.038, -0.024]) g.add(rbox([0.006, 0.006, 0.012], 0.0006, M.white, [0.39, by + 0.0038, z]));
  g.add(rbox([0.007, 0.0028, 0.009], 0.0005, M.steel, [0.358, by + 0.0022, -0.03]));
  for (const z of [0.02, 0.025]) g.add(rbox([0.0016, 0.0008, 0.0008], 0.0002, M.led, [0.45, by + 0.0012, z]));
  return g;
}

// BTS7960 driver module: board with the power stage under a finned aluminium heatsink.
function motorDriver(M: Mats, x: number, z: number) {
  const y = 0.162;
  const g = group(rbox([0.05, 0.0016, 0.05], 0.0005, M.fr4Black, [x, y + 0.0058, z]));
  for (const dx of [-0.021, 0.021]) for (const dz of [-0.021, 0.021]) g.add(cyl(0.0025, 0.005, M.brass, [x + dx, y + 0.0025, z + dz], "y", 6));
  g.add(rbox([0.04, 0.004, 0.04], 0.0006, M.sink, [x, y + 0.0086, z]));
  g.add(instances(new THREE.BoxGeometry(0.04, 0.016, 0.0016), M.sink, Array.from({ length: 9 }, (_, i) => ({ at: [x, y + 0.0186, z - 0.018 + i * 0.0045] as Vec }))));
  g.add(rbox([0.008, 0.01, 0.04], 0.0008, M.blue, [x + 0.022, y + 0.0116, z])); // power terminals
  g.add(rbox([0.0025, 0.0025, 0.02], 0.0003, M.black, [x - 0.022, y + 0.0078, z])); // logic header
  return g;
}

// Raspberry Pi 5: 85 × 56 mm board under the Active Cooler (finned heatsink with a blower fan). USB ×4 and Ethernet
// on the short back edge, USB-C power and two micro-HDMI on one long edge, the 40-pin header along the other.
function raspberryPi(M: Mats, store: THREE.Texture[]) {
  const bx = 0.42, bz = -0.115, by = 0.1708, W = 0.085, H = 0.056;
  const tex = boardTexture(340, 224, "#1e5c34", "#2a7444", "#e6ece6", 21, [{ x: 150, y: 96, w: 64, h: 64 }, { x: 230, y: 70, w: 36, h: 44 }], store);
  const g = group(
    mesh(new THREE.BoxGeometry(W, 0.0016, H), M.fr4, [bx, by, bz]),
    mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }), [bx, by + 0.00081, bz]),
  );
  // Standoffs on the 58 × 49 mm hole pattern, which sits towards the edge away from the USB ports.
  for (const x of [bx + W / 2 - 0.0035, bx + W / 2 - 0.0615]) for (const z of [bz - 0.0245, bz + 0.0245]) g.add(cyl(0.0025, 0.008, M.brass, [x, 0.166, z], "y", 6));
  // Active Cooler: base plate and fins over the SoC, the blower in the corner beside them.
  const cx = bx + 0.006, cz = bz - 0.002;
  g.add(rbox([0.05, 0.003, 0.04], 0.001, M.blackSink, [cx, by + 0.0035, cz]));
  g.add(instances(new THREE.BoxGeometry(0.03, 0.01, 0.0012), M.blackSink, Array.from({ length: 9 }, (_, i) => ({ at: [cx - 0.009, by + 0.01, cz - 0.016 + i * 0.004] as Vec }))));
  const shroud = rrShape(-0.011, -0.011, 0.011, 0.011, 0.003);
  shroud.holes.push(circleHole(0, 0, 0.0085));
  const ring = slabY(shroud, by + 0.005, 0.009, 0.0005, M.plastic);
  ring.position.set(cx + 0.013, 0, cz);
  g.add(ring);
  const fan = live(group(cyl(0.0035, 0.004, M.plastic, [0, 0, 0], "y", 20)));
  const blade = new THREE.BoxGeometry(0.0055, 0.006, 0.0008);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    fan.add(mesh(blade, M.plastic, [Math.cos(a) * 0.0058, 0, Math.sin(a) * 0.0058], [0, -a, 0]));
  }
  fan.position.set(cx + 0.013, by + 0.009, cz);
  g.add(fan);
  // Back edge: two stacks of USB-A and the Ethernet jack.
  const ex = bx - W / 2 + 0.008;
  for (const z of [bz - 0.0185, bz + 0.0005]) g.add(rbox([0.017, 0.0155, 0.0135], 0.0008, M.steel, [ex, by + 0.0086, z]));
  g.add(rbox([0.021, 0.0135, 0.016], 0.0008, M.steel, [ex + 0.002, by + 0.0076, bz + 0.0195]));
  // Long edge: USB-C and two micro-HDMI.
  const pz = bz - H / 2 + 0.0035;
  g.add(rbox([0.009, 0.0032, 0.0075], 0.0012, M.steel, [bx + W / 2 - 0.0112, by + 0.0024, pz]));
  for (const x of [bx + W / 2 - 0.026, bx + W / 2 - 0.0395]) g.add(rbox([0.0065, 0.003, 0.0075], 0.0008, M.steel, [x, by + 0.0023, pz]));
  // 40-pin header along the opposite long edge.
  const hz = bz + H / 2 - 0.0035;
  g.add(rbox([0.051, 0.0025, 0.005], 0.0003, M.black, [bx + 0.0055, by + 0.002, hz]));
  const pins = Array.from({ length: 40 }, (_, i) => ({ at: [bx + 0.0055 - 0.0241 + (i >> 1) * 0.00254, by + 0.0045, hz + ((i & 1) - 0.5) * 0.00254] as Vec }));
  g.add(instances(new THREE.BoxGeometry(0.0006, 0.0075, 0.0006), M.gold, pins));
  let spin = 0;
  return { object: g, update: (_k: number, dt: number) => void (fan.rotation.y = spin += dt * 18) };
}

// Planetary stage: ring teeth = sun + 2 × planet, and sun + ring divisible by 3 so the planets space evenly.
const SUN = 9, PLANET = 12, RING = 33, MODULE = 0.0011;

function gearbox(M: Mats, s: 1 | -1) {
  // Drawn for the +z side with local z growing outwards; the mirror serves the other side.
  const side = group();
  side.scale.z = s;
  side.position.set(0, AXLE_Y, 0);
  // Flange against the motor, ring gear housing, internals, cover with the output bearing.
  const flange = rrShape(-0.024, -0.024, 0.024, 0.024, 0.006);
  flange.holes.push(circleHole(0, 0, 0.008));
  side.add(slabZ(flange, 0.103, 0.004, 0.0008, M.anod));
  side.add(screws(M.darkSteel, 0.0024, [[-0.018, -0.018, 0.1072], [0.018, -0.018, 0.1072], [-0.018, 0.018, 0.1072], [0.018, 0.018, 0.1072]], "z"));
  const ring = disc(0.023);
  ring.holes.push(new THREE.Path(gearOutline(RING, MODULE, true)));
  side.add(slabZ(ring, 0.107, 0.02, 0.0006, M.darkSteel, 48));

  const sun = live(gear(SUN, MODULE, 0.014, M.brass, 0.0015));
  sun.position.z = 0.117;
  side.add(sun);
  const carrier = live(group());
  const planets: THREE.Mesh[] = [];
  const pc = ((SUN + PLANET) * MODULE) / 2;
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3;
    const p = live(gear(PLANET, MODULE, 0.012, M.steel, 0.0018));
    p.position.set(Math.cos(a) * pc, Math.sin(a) * pc, 0.117);
    p.userData.phase = a + Math.PI - Math.PI / PLANET; // a tooth gap faces each tooth of the sun
    p.rotation.z = p.userData.phase;
    planets.push(p);
    carrier.add(p, cyl(0.0016, 0.016, M.steel, [p.position.x, p.position.y, 0.119], "z", 12));
  }
  carrier.add(slabZ(disc(0.0175), 0.1245, 0.003, 0.0005, M.steel, 40));
  carrier.add(cyl(0.004, 0.045, M.steel, [0, 0, 0.149], "z", 24)); // output shaft into the wheel hub
  side.add(carrier);

  const cover = live(group());
  const shell = disc(0.023);
  shell.holes.push(circleHole(0, 0, 0.0045));
  cover.add(slabZ(shell, 0.128, 0.022, 0.0012, M.anod, 48));
  cover.add(cyl(0.011, 0.006, M.anod, [0, 0, 0.153], "z", 32)); // bearing boss
  cover.add(cyl(0.0075, 0.0012, M.steel, [0, 0, 0.1562], "z", 32)); // bearing seal
  const coverScrews = [0, 1, 2, 3].map((i) => {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    return [Math.cos(a) * 0.017, Math.sin(a) * 0.017, 0.1505] as Vec;
  });
  cover.add(screws(M.darkSteel, 0.0022, coverScrews, "z"));
  side.add(cover);

  let angle = 0;
  return {
    object: group(side),
    update: (k: number, dt: number) => {
      // Once out, the cover and the carrier slide off so the planets show, and the stage turns slowly.
      const open = ease(0.55, 1, k);
      cover.position.z = open * 0.06;
      carrier.position.z = open * 0.034;
      angle += dt * 4 * open;
      sun.rotation.z = angle;
      const carrierAngle = (angle * SUN) / (SUN + RING);
      carrier.rotation.z = carrierAngle;
      for (const p of planets) p.rotation.z = p.userData.phase - ((angle - carrierAngle) * SUN) / PLANET;
    },
  };
}

function gearMotor(M: Mats, s: 1 | -1) {
  const side = group();
  side.scale.z = s;
  side.position.set(0, AXLE_Y, 0);
  side.add(cyl(0.02, 0.005, M.alu, [0, 0, 0.1005], "z", 40)); // front flange
  side.add(cyl(0.0195, 0.063, M.steel, [0, 0, 0.0665], "z", 48)); // can
  for (const z of [0.05, 0.083]) side.add(cyl(0.0199, 0.0016, M.darkSteel, [0, 0, z], "z", 48)); // crimp rings
  side.add(cyl(0.019, 0.007, M.plastic, [0, 0, 0.0315], "z", 40)); // end bell
  side.add(cyl(0.0012, 0.009, M.steel, [0, 0, 0.0108], "z", 12)); // shaft through the encoder
  // Hall encoder: round board on the end bell, magnet disc on the shaft, connector and leads.
  const pcb = disc(0.017);
  pcb.holes.push(circleHole(0, 0, 0.0025));
  side.add(slabZ(pcb, 0.0262, 0.0016, 0.0003, M.fr4, 40));
  for (const a of [0.3, 0.3 + Math.PI / 2]) side.add(rbox([0.003, 0.0015, 0.0012], 0.0003, M.chip, [Math.cos(a) * 0.012, Math.sin(a) * 0.012, 0.0256]));
  side.add(rbox([0.012, 0.005, 0.005], 0.0006, M.white, [0, -0.0125, 0.0238]));
  const magnet = live(cyl(0.011, 0.003, M.chip, [0, 0, 0.022], "z", 40));
  side.add(magnet);
  side.add(wire([[0.008, 0.016, 0.034], [0.014, 0.026, 0.03], [0.03, 0.032, 0.02]], 0.0013, M.red));
  side.add(wire([[0.004, 0.017, 0.034], [0.008, 0.028, 0.029], [0.024, 0.036, 0.018]], 0.0013, M.black));
  let angle = 0;
  return { object: group(side), update: (k: number, dt: number) => void (magnet.rotation.z = angle += dt * 4 * ease(0.55, 1, k)) };
}

function driveWheel(M: Mats, s: 1 | -1) {
  const spin = live(group());
  spin.position.set(0, AXLE_Y, s * 0.183);
  const profile = [[0.052, -0.022], [0.064, -0.025], [0.069, -0.0235], [0.0715, -0.019], [0.0715, 0.019], [0.069, 0.0235], [0.064, 0.025], [0.052, 0.022]];
  spin.add(mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 80).rotateX(Math.PI / 2), M.rubber));
  // Tread blocks in two staggered rows bring the tyre to 150 mm.
  const tread: { at: Vec; rot: Vec }[] = [];
  for (let i = 0; i < 40; i++) {
    for (const row of [-1, 1]) {
      const a = ((i + (row > 0 ? 0.5 : 0)) / 40) * TAU;
      tread.push({ at: [Math.cos(a) * 0.07325, Math.sin(a) * 0.07325, row * 0.0105], rot: [0, 0, a] });
    }
  }
  spin.add(instances(new RoundedBoxGeometry(0.0036, 0.0085, 0.018, 1, 0.001), M.rubber, tread));
  // Red rim with five spokes, a lip either side, steel hub and wheel bolts.
  const rim = disc(0.0525);
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * TAU + 0.2, a1 = ((i + 1) / 5) * TAU - 0.2;
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.043, a0, a1, false);
    hole.absarc(0, 0, 0.02, a1, a0, true);
    rim.holes.push(hole);
  }
  spin.add(slabZ(rim, -0.016, 0.032, 0.0018, M.rim, 32)); // its outer edge sits inside the tyre
  const lip = disc(0.0555);
  lip.holes.push(circleHole(0, 0, 0.0505));
  for (const z of [-0.022, 0.019]) spin.add(slabZ(lip, z, 0.003, 0.0008, M.rim, 64));
  spin.add(cyl(0.0145, 0.044, M.darkSteel, [0, 0, 0], "z", 32));
  spin.add(cyl(0.0065, 0.004, M.steel, [0, 0, s * 0.024], "z", 24));
  const bolts = Array.from({ length: 5 }, (_, i) => [Math.cos((i / 5) * TAU) * 0.0095, Math.sin((i / 5) * TAU) * 0.0095, s * 0.0225] as Vec);
  spin.add(screws(M.steel, 0.0024, bolts, s > 0 ? "z" : "-z"));
  return { object: group(spin), update: (k: number) => void (spin.rotation.z = -s * k * 4) };
}

// Swivel caster under the front: top plate, bearing, fork and a 50 mm wheel.
function caster(M: Mats, s: 1 | -1) {
  const cx = 0.498, cz = s * 0.125;
  const g = group(rbox([0.04, 0.003, 0.034], 0.001, M.steel, [cx, 0.0435, cz]), cyl(0.015, 0.004, M.darkSteel, [cx, 0.0395, cz], "y", 32));
  g.add(screws(M.steel, 0.0022, [[cx - 0.015, 0.0455, cz - 0.012], [cx + 0.015, 0.0455, cz - 0.012], [cx - 0.015, 0.0455, cz + 0.012], [cx + 0.015, 0.0455, cz + 0.012]]));
  const swivel = live(group());
  swivel.position.set(cx, 0, cz);
  swivel.add(rbox([0.026, 0.0025, 0.026], 0.0008, M.steel, [-0.004, 0.0365, 0]));
  for (const z of [-0.0115, 0.0115]) swivel.add(rbox([0.026, 0.022, 0.002], 0.0008, M.steel, [-0.006, 0.026, z]));
  swivel.add(cyl(0.0026, 0.027, M.darkSteel, [-0.008, 0.025, 0], "z", 12));
  const tyre = [[0.009, -0.008], [0.021, -0.008], [0.025, -0.005], [0.025, 0.005], [0.021, 0.008], [0.009, 0.008]];
  const wheel = live(group(
    mesh(new THREE.LatheGeometry(tyre.map(([r, y]) => new THREE.Vector2(r, y)), 48).rotateX(Math.PI / 2), M.urethane),
    cyl(0.0095, 0.019, M.plastic, [0, 0, 0], "z", 24),
  ));
  wheel.position.set(-0.008, 0.025, 0);
  swivel.add(wheel);
  g.add(swivel);
  return {
    object: g,
    update: (k: number) => {
      swivel.rotation.y = s * ease(0.3, 1, k) * 1.1;
      wheel.rotation.z = -k * 6;
    },
  };
}

function mast(M: Mats) {
  const g = group();
  const plate = rrShape(0.125, -0.07, 0.265, 0.07, 0.012);
  for (const x of [0.14, 0.25]) for (const z of [-0.055, 0.055]) plate.holes.push(circleHole(x, z, 0.003));
  g.add(slabY(plate, 0.244, 0.01, 0.0015, M.alu));
  g.add(screws(M.darkSteel, 0.004, [[0.14, 0.2545, -0.055], [0.25, 0.2545, -0.055], [0.14, 0.2545, 0.055], [0.25, 0.2545, 0.055]]));
  const post = tslot(0.04, 0.943, M.alu);
  post.position.set(MAST_X, 0.254, 0);
  g.add(post);
  g.add(rbox([0.041, 0.003, 0.041], 0.001, M.black, [MAST_X, 1.1985, 0])); // end cap
  // Corner brackets at the foot, front and back.
  for (const dx of [-1, 1]) {
    const b = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.03, 0), new THREE.Vector2(0, 0.03)]);
    const m = slabZ(b, -0.009, 0.018, 0.0008, M.anod);
    m.position.set(MAST_X + dx * 0.02, 0.254, 0);
    m.scale.x = dx;
    g.add(m);
  }
  // LiDAR and Kinect cables down the back of the mast into the grommet, held with cable ties.
  g.add(wire([[0.172, 1.19, 0.006], [0.172, 1.0, 0.006], [0.172, 0.6, 0.006], [0.171, 0.32, 0.006], [0.158, 0.262, 0.003], [0.15, 0.24, 0]], 0.0028, M.black));
  g.add(wire([[0.172, 1.07, -0.006], [0.172, 0.8, -0.006], [0.171, 0.4, -0.006], [0.165, 0.29, -0.004], [0.151, 0.24, -0.002]], 0.0036, M.black));
  const tie = rrShape(-0.0235, -0.0235, 0.0235, 0.0235, 0.004);
  tie.holes.push(rrHole(-0.0205, -0.0205, 0.0205, 0.0205, 0.002));
  for (const y of [0.42, 0.68, 0.94]) {
    const t = slabY(tie, y, 0.0035, 0.0006, M.black);
    t.position.x = MAST_X - 0.003;
    g.add(t);
  }
  return g;
}

// 20 mm diagonal brace from the deck to the side of the mast.
function strut(M: Mats, s: 1 | -1) {
  const from = new THREE.Vector3(MAST_X, 0.254, s * 0.19);
  const dir = new THREE.Vector3(MAST_X, 0.7, s * 0.02).sub(from);
  const bar = group(tslot(0.02, dir.length(), M.anod));
  bar.position.copy(from);
  bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return group(
    bar,
    rbox([0.03, 0.004, 0.034], 0.001, M.anod, [MAST_X, 0.246, s * 0.192]),
    rbox([0.03, 0.034, 0.004], 0.001, M.anod, [MAST_X, 0.69, s * 0.022]),
    screws(M.darkSteel, 0.0028, [[MAST_X - 0.009, 0.2485, s * 0.192], [MAST_X + 0.009, 0.2485, s * 0.192]]),
  );
}

// RPLIDAR on its plate at the top of the mast; the scanning head turns.
function lidar(M: Mats) {
  const g = group(rbox([0.1, 0.008, 0.1], 0.002, M.alu, [MAST_X, 1.204, 0]));
  g.add(screws(M.darkSteel, 0.003, [[MAST_X - 0.04, 1.2085, -0.04], [MAST_X + 0.04, 1.2085, -0.04], [MAST_X - 0.04, 1.2085, 0.04], [MAST_X + 0.04, 1.2085, 0.04]]));
  // Base: a stadium with the drive motor at the back.
  g.add(slabY(rrShape(MAST_X - 0.062, -0.035, MAST_X + 0.035, 0.035, 0.034), 1.208, 0.014, 0.003, M.plastic));
  g.add(cyl(0.011, 0.012, M.black, [MAST_X - 0.045, 1.228, 0], "y", 24));
  const head = live(group(
    cyl(0.034, 0.012, M.black, [0, 0.006, 0], "y", 64),
    cyl(0.0335, 0.016, M.glass, [0, 0.02, 0], "y", 64),
    cyl(0.034, 0.008, M.black, [0, 0.032, 0], "y", 64),
    cyl(0.028, 0.004, M.black, [0, 0.038, 0], "y", 64, 0.032),
  ));
  for (const dz of [-0.01, 0.01]) {
    head.add(cyl(0.0058, 0.004, M.darkSteel, [0.0325, 0.02, dz], "x", 24));
    head.add(cyl(0.0042, 0.0015, M.lensGrey, [0.0352, 0.02, dz], "x", 24));
  }
  head.position.set(MAST_X, 1.222, 0);
  g.add(head);
  let angle = 0;
  return { object: g, update: (_k: number, dt: number) => void (head.rotation.y = angle += dt * 2.4) };
}

// Kinect v1 on a bracket off the front of the mast: IR projector, RGB camera and IR camera behind the front glass.
function kinect(M: Mats) {
  const g = group(rbox([0.04, 0.02, 0.05], 0.002, M.alu, [0.235, 1.13, 0]));
  g.add(screws(M.darkSteel, 0.0028, [[0.235, 1.1405, -0.015], [0.235, 1.1405, 0.015]]));
  g.add(rbox([0.04, 0.064, 0.28], 0.016, M.piano, [0.273, 1.13, 0]));
  g.add(rbox([0.003, 0.034, 0.21], 0.0012, M.glass, [0.2925, 1.132, 0]));
  for (const [z, r, mat] of [[0.0375, 0.0055, M.lensRed], [-0.003, 0.0058, M.lensBlue], [-0.0375, 0.0055, M.lensGrey]] as const) {
    g.add(cyl(r + 0.0016, 0.002, M.darkSteel, [0.2942, 1.132, z], "x", 32));
    g.add(cyl(r, 0.0024, mat, [0.2946, 1.132, z], "x", 32));
  }
  g.add(cyl(0.0012, 0.001, M.led, [0.2948, 1.132, 0.018], "x", 12));
  // Vent slots on top at both ends, cable out of the back.
  const vents: { at: Vec }[] = [];
  for (const end of [-1, 1]) for (let i = 0; i < 7; i++) vents.push({ at: [0.273, 1.1622, end * (0.1 + i * 0.0045)] });
  g.add(instances(new RoundedBoxGeometry(0.022, 0.0012, 0.0022, 1, 0.0005), M.black, vents));
  g.add(wire([[0.255, 1.112, -0.09], [0.24, 1.1, -0.07], [0.222, 1.085, -0.03], [0.2165, 1.07, -0.008]], 0.0036, M.black));
  return g;
}

function batteryLabel(store: THREE.Texture[]) {
  return canvasTexture(
    260,
    120,
    (ctx) => {
      ctx.fillStyle = "#2b2e33";
      ctx.fillRect(0, 0, 260, 120);
      ctx.fillStyle = "#e9e7e1";
      ctx.fillRect(0, 18, 260, 4);
      ctx.fillRect(0, 98, 260, 4);
      ctx.font = "bold 52px sans-serif";
      ctx.textBaseline = "middle";
      ctx.fillText("12V", 18, 62);
      ctx.fillStyle = "#c8352a";
      ctx.font = "bold 30px sans-serif";
      ctx.fillText("+", 224, 44);
      ctx.fillStyle = "#e9e7e1";
      ctx.fillText("−", 226, 80);
    },
    store,
  );
}

/** Builds the robot as pieces that come apart. `dispose` frees textures and materials; geometry goes with the scene. */
export async function buildAmr() {
  const M = makeMaterials();
  const textures: THREE.Texture[] = [];
  const label = batteryLabel(textures);
  const makers: (() => AmrPiece)[] = [
    () => ({ label: "Chassis", object: chassis(M), offset: [0, 0, 0], stage: 0, shell: { above: 0.052, keep: [M.anod] } }),
    () => ({ label: "Tow hitch", detail: "motor-driven pin", ...towHitch(M), offset: [-0.2, 0, 0], stage: 1 }),
    () => ({ label: "Tow bar", object: towBar(M), offset: [-0.3, 0, 0], stage: 1, cart: true }),
    () => ({ label: "Cart", detail: "warehouse roll cage", object: cart(M), offset: [-0.44, 0, 0], stage: 1, cart: true }),
    () => ({ label: "Goods", object: goods(M), offset: [-0.44, 0.3, 0], stage: 2, cart: true }),
    () => ({ label: "Caster wheel ×2",...caster(M, 1), offset: [0.16, 0, 0.12], stage: 1 }),
    () => ({ ...caster(M, -1), offset: [0.16, 0, -0.12], stage: 1 }),
    () => ({ label: "Drive wheel ×2", detail: "150 mm", ...driveWheel(M, 1), offset: [0, 0, 0.38], stage: 2 }),
    () => ({ ...driveWheel(M, -1), offset: [0, 0, -0.38], stage: 2 }),
    () => ({ label: "Gearbox ×2", ...gearbox(M, 1), offset: [0, 0, 0.27], stage: 2 }),
    () => ({ ...gearbox(M, -1), offset: [0, 0, -0.27], stage: 2 }),
    () => ({ label: "DC motor ×2", detail: "with encoder", ...gearMotor(M, 1), offset: [0, 0, 0.17], stage: 2 }),
    () => ({ ...gearMotor(M, -1), offset: [0, 0, -0.17], stage: 2 }),
    () => ({ label: "12 V battery ×2", detail: "in series, 24 V to the motors", object: battery(M, -0.07, label, true), offset: [0, 0.34, -0.14], via: [0, 0.3, -0.02], stage: 3 }),
    () => ({ object: battery(M, 0, label, false), offset: [0, 0.34, 0], via: [0, 0.3, 0], stage: 3 }),
    () => ({ label: "12 V battery", detail: "controller supply", object: battery(M, 0.07, label, false), offset: [0, 0.48, 0.14], via: [0, 0.44, 0.02], stage: 3 }),
    () => ({ object: electronicsPlate(M), offset: [0.3, 0.1, 0], via: [0, 0.12, 0], stage: 4 }),
    () => ({ label: "Controller PCB", detail: "STM32F407", object: controllerPcb(M, textures), offset: [0.3, 0.3, 0], via: [0, 0.2, 0], stage: 5 }),
    () => ({ label: "Motor driver ×2", detail: "BTS7960", object: group(motorDriver(M, 0.38, 0.135), motorDriver(M, 0.455, 0.135)), offset: [0.3, 0.26, 0.16], via: [0, 0.2, 0.02], stage: 5 }),
    () => ({ label: "Raspberry Pi 5", detail: "runs ROS 2", ...raspberryPi(M, textures), offset: [0.3, 0.42, -0.14], via: [0, 0.3, -0.02], stage: 5 }),
    () => ({ label: "Battery bay lid", object: lid(M), offset: [0, 0.62, 0], via: [0, 0.4, 0], stage: 6, shell: { above: 0 } }),
    () => ({ object: bayCover(M), offset: [0.3, 0.56, 0], via: [0, 0.4, 0], stage: 6, shell: { above: 0 } }),
    () => ({ ...panelScrews(M, [[-0.16, -0.188], [-0.16, 0.188], [0.065, -0.188], [0.065, 0.188]], 0.249), offset: [0, 0.72, 0], via: [0, 0.6, 0], stage: 7, shell: { above: 0 } }),
    () => ({ ...panelScrews(M, [[0.305, -0.185], [0.305, 0.185], [0.55, -0.185], [0.55, 0.185]], 0.244), offset: [0.3, 0.66, 0], via: [0, 0.55, 0], stage: 7, shell: { above: 0 } }),
    () => ({ label: "Mast", detail: "40 × 40 mm profile", object: mast(M), offset: [0, 0.08, 0], stage: 8 }),
    () => ({ object: strut(M, 1), offset: [0, 0.08, 0.05], stage: 8 }),
    () => ({ object: strut(M, -1), offset: [0, 0.08, -0.05], stage: 8 }),
    () => ({ label: "Kinect camera", detail: "v1", object: kinect(M), offset: [0.24, 0.04, 0], stage: 9 }),
    () => ({ label: "2D LiDAR", detail: "RPLIDAR", ...lidar(M), offset: [0, 0.26, 0], stage: 10 }),
  ];
  // Building everything at once blocks a phone for seconds; one piece per task leaves the page free to scroll.
  const pieces: AmrPiece[] = [];
  for (const make of makers) {
    const p = make();
    bake(p.object);
    pieces.push(p);
    await new Promise((r) => setTimeout(r));
  }
  return {
    pieces,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      Object.values(M).forEach((m) => m.dispose());
    },
  };
}
