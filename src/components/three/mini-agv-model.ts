import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  type AmrPiece,
  type Mats,
  type Vec,
  TAU,
  bake,
  canvasTexture,
  circleHole,
  cyl,
  disc,
  group,
  instances,
  live,
  makeMaterials,
  mesh,
  rbox,
  rrHole,
  rrShape,
  screws,
  slabY,
  slabZ,
  srgb,
  traces,
  wire,
} from "./amr-model";

/**
 * The Mini AGV, built in code from photos of the car (metres, Y up, X towards the front, floor at y = 0), sized from
 * side photos against its 65 mm wheels: a black 240 × 145 mm box on an acrylic chassis plate, its front and back leaning
 * back (the bottom of the front and the top of the back stick out), four 65 mm wheels with
 * yellow rims, an LCD 16×2 behind a window in the front face, three 18650 cells in a holder across the back and a rocker switch at
 * the rear right. The car in the photos carries a breadboard on top; here the electronics are one PCB inside the
 * body under a closed lid. That board is an illustration: its KiCad layout has not been drawn yet.
 * Both versions share the body. The line follower drives two 25GA310 gear motors at the back and adds three TCRT5000
 * sensors and a load cell under a payload plate; the remote-control one drives four TT motors with two LM393 encoders.
 */

export type MiniAgvVariant = "line-follower" | "remote-control";

const X0 = -0.12, X1 = 0.12, ZW = 0.0725; // body footprint
const DZ = ZW - 0.065; // how much wider each side is than the 130 mm the side-mounted parts were first placed for
const FLOOR = 0.021, TOP = 0.095, LID = 0.004; // top of the chassis plate, top of the walls, lid thickness
// shortcut: the lean is read off two side photos, not measured; set it from the car if it looks wrong.
const LEAN = 0.012; // how far the top of the front and back walls sits behind their bottom
const TILT = Math.atan2(LEAN, TOP - FLOOR);
// Shift along x at height y: the bottom moves forward by half the lean and the top back by half, so the length stays 240 mm.
const leanAt = (y: number) => LEAN * (0.5 - Math.min(Math.max(y - FLOOR, 0), TOP - FLOOR) / (TOP - FLOOR));

// Lean the box back: slide each point along x by the shift at its height.
function leanBack(obj: THREE.Mesh) {
  const pos = obj.geometry.getAttribute("position");
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) + leanAt(pos.getY(i)));
  return obj;
}

// Put a part built against the back (s = -1) or front (s = 1) wall at height y onto the leaning wall.
function onWall(part: THREE.Object3D, s: 1 | -1, y: number) {
  part.position.set(-s * X1, -y, 0);
  const pivot = group(part);
  pivot.position.set(s * X1 + leanAt(y), y, 0);
  pivot.rotation.z = TILT;
  return group(pivot);
}

const AXLE_Y = 0.0325, AXLE_X = 0.075, WHEEL_Z = ZW + 0.017; // 65 mm wheels
const TT_Z = ZW - 0.0135; // TT gearbox centre, against the side wall
const DISC_Z = TT_Z - 0.0175; // encoder disc on the inner end of a rear TT motor's shaft
const PCB_Y = FLOOR + 0.035, PCB_W = 0.182, PCB_H = 0.102;
const PB = PCB_Y + 0.0008; // top face of the PCB

// Where the modules sit on the PCB, (x, z) of their centres; the second driver is the RC version's.
const AT = {
  esp32: [0.045, 0.02],
  driver: [[0.005, -0.03], [0.04, -0.03]],
  buck: [-0.055, 0.03],
  bms: [-0.055, -0.033],
} as const;

function extraMaterials() {
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p);
  return {
    shell: std({ color: 0x18191b, roughness: 0.72 }),
    acrylic: phys({ color: srgb(0.95, 0.38, 0.06), roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
    clear: phys({ color: 0xdfe8ee, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.45 }),
    yellow: std({ color: srgb(0.98, 0.76, 0.06), roughness: 0.42 }),
    cell: phys({ color: srgb(0.08, 0.33, 0.85), roughness: 0.28, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    rocker: std({ color: srgb(0.85, 0.1, 0.07), roughness: 0.4 }),
    navy: std({ color: 0x1b2f78, roughness: 0.55 }),
    pcbBlue: std({ color: 0x1d55b5, roughness: 0.5 }),
    pcbRed: std({ color: 0xb0222c, roughness: 0.5 }),
    green: std({ color: 0x1e9e4a, roughness: 0.5 }),
  };
}
type All = Mats & ReturnType<typeof extraMaterials>;

/* ---------- shared by both versions ---------- */

// The black box on its orange acrylic plate. Open at the top: the lid is its own piece.
function body(M: All) {
  const g = group(leanBack(slabY(rrShape(X0 + 0.005, -ZW - 0.003, X1 - 0.005, ZW + 0.003, 0.012), FLOOR - 0.003, 0.003, 0.0006, M.acrylic)));
  const wall = 0.004;
  const shell = rrShape(X0, -ZW, X1, ZW, 0.016);
  shell.holes.push(rrHole(X0 + wall, -ZW + wall, X1 - wall, ZW - wall, 0.012));
  g.add(leanBack(slabY(shell, FLOOR, TOP - FLOOR, 0.0015, M.shell)));
  return g;
}

// Closed lid, with the four clear stand-off mounts on its corners as on the car.
function lid(M: All) {
  const g = group(slabY(rrShape(X0 + leanAt(TOP), -ZW, X1 + leanAt(TOP), ZW, 0.016), TOP, LID, 0.0015, M.shell));
  const at: Vec[] = [];
  for (const x of [-0.1, 0.1]) {
    for (const z of [-(ZW - 0.018), ZW - 0.018]) {
      g.add(rbox([0.022, 0.005, 0.018], 0.002, M.clear, [x, TOP + LID + 0.0025, z]));
      at.push([x, TOP + LID + 0.0053, z]);
    }
  }
  g.add(screws(M.steel, 0.0025, at));
  return g;
}

// TT-style wheel: black tyre with a chevron tread on a yellow six-spoke rim.
function wheel(M: All, x: number, s: 1 | -1) {
  const spin = live(group());
  spin.position.set(x, AXLE_Y, s * WHEEL_Z);
  const profile = [[0.0205, -0.0125], [0.027, -0.013], [0.0302, -0.0118], [0.0315, -0.0085], [0.0315, 0.0085], [0.0302, 0.0118], [0.027, 0.013], [0.0205, 0.0125]];
  spin.add(mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 64).rotateX(Math.PI / 2), M.rubber));
  for (const row of [-1, 1]) {
    const block = new RoundedBoxGeometry(0.0018, 0.0042, 0.011, 1, 0.0006).rotateX(row * 0.5);
    const list = Array.from({ length: 30 }, (_, i) => {
      const a = ((i + (row > 0 ? 0.5 : 0)) / 30) * TAU;
      return { at: [Math.cos(a) * 0.0316, Math.sin(a) * 0.0316, row * 0.006] as Vec, rot: [0, 0, a] as Vec };
    });
    spin.add(instances(block, M.rubber, list));
  }
  const rim = disc(0.0212);
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * TAU + 0.22, a1 = ((i + 1) / 6) * TAU - 0.22;
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.0175, a0, a1, false);
    hole.absarc(0, 0, 0.0085, a1, a0, true);
    rim.holes.push(hole);
  }
  spin.add(slabZ(rim, -0.0105, 0.021, 0.001, M.yellow, 24));
  spin.add(cyl(0.018, 0.002, M.yellow, [0, 0, 0], "z", 32)); // the web behind the spokes
  spin.add(cyl(0.0062, 0.022, M.yellow, [0, 0, 0], "z", 24));
  spin.add(cyl(0.0026, 0.0225, M.black, [0, 0, 0], "z", 12)); // D-hole for the shaft
  spin.add(cyl(0.0022, 0.002, M.steel, [0, 0, s * 0.0115], "z", 16));
  return { object: group(spin), update: (k: number) => void (spin.rotation.z = -s * k * 4) };
}

// The PCB on brass stand-offs from the chassis plate, with its screw terminals and connectors.
function pcb(M: All, lf: boolean, store: THREE.Texture[]) {
  const g = group(
    mesh(new THREE.BoxGeometry(PCB_W, 0.0016, PCB_H), M.fr4, [0, PCB_Y, 0]),
    mesh(new THREE.PlaneGeometry(PCB_W, PCB_H).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: pcbTexture(lf, store), roughness: 0.45, clearcoat: 0.5 }), [0, PB + 0.00005, 0]),
  );
  const corners: Vec[] = [];
  for (const x of [-0.0875, 0.0875]) {
    for (const z of [-0.0475, 0.0475]) {
      g.add(cyl(0.0028, PCB_Y - 0.0008 - FLOOR, M.brass, [x, (FLOOR + PCB_Y - 0.0008) / 2, z], "y", 6));
      corners.push([x, PB + 0.0007, z]);
    }
  }
  g.add(screws(M.steel, 0.0022, corners));
  // Screw terminals: the pack in at the back, one per motor along the right edge.
  const terminal = (x: number, z: number, alongX: boolean) => {
    g.add(rbox(alongX ? [0.01, 0.0095, 0.0076] : [0.0076, 0.0095, 0.01], 0.0008, M.blue, [x, PB + 0.00475, z]));
    const d = 0.0025;
    g.add(screws(M.steel, 0.0016, alongX ? [[x - d, PB + 0.0098, z], [x + d, PB + 0.0098, z]] : [[x, PB + 0.0098, z - d], [x, PB + 0.0098, z + d]]));
  };
  terminal(-0.085, -0.01, false);
  for (const x of lf ? [-0.012, 0] : [-0.012, 0, 0.032, 0.044]) terminal(x, -0.0455, true);
  // JST connectors at the front edge: LCD, then the line sensors or the encoders, then (line follower) the HX711.
  for (const [z, n] of (lf ? [[-0.035, 4], [-0.017, 5], [0.0, 4]] : [[-0.035, 4], [-0.017, 6]]) as [number, number][]) {
    const len = n * 0.0025 + 0.0025;
    g.add(rbox([0.0058, 0.007, len], 0.0005, M.white, [0.083, PB + 0.0035, z]));
    const pins = Array.from({ length: n }, (_, i) => ({ at: [0.083, PB + 0.0045, z - len / 2 + 0.0025 + i * 0.0025] as Vec }));
    g.add(instances(new THREE.BoxGeometry(0.0006, 0.006, 0.0006), M.gold, pins));
  }
  return g;
}

// The board's top face: mask, traces, corner holes, and silkscreen outlines with the reference of each module.
function pcbTexture(lf: boolean, store: THREE.Texture[]) {
  const k = 4000; // px per metre
  const w = Math.round(PCB_W * k), h = Math.round(PCB_H * k);
  const px = (x: number) => (x + PCB_W / 2) * k, pz = (z: number) => (z + PCB_H / 2) * k;
  const marks: [string, number, number, number, number][] = [
    ["U1 ESP32-DEVKITC", AT.esp32[0], AT.esp32[1], 0.0545, 0.0279],
    ["U6 TB6612FNG", AT.driver[0][0], AT.driver[0][1], 0.0205, 0.0152],
    ["U8 LM2596 5V", AT.buck[0], AT.buck[1], 0.043, 0.021],
    ["U7 BMS 3S", AT.bms[0], AT.bms[1], 0.05, 0.022],
  ];
  if (!lf) marks.push(["U3 TB6612FNG", AT.driver[1][0], AT.driver[1][1], 0.0205, 0.0152]);
  return canvasTexture(
    w,
    h,
    (ctx) => {
      ctx.fillStyle = "#1d6a3b";
      ctx.fillRect(0, 0, w, h);
      traces(ctx, w, h, "#2c8a50", 60, lf ? 11 : 12);
      for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) {
        ctx.fillStyle = "#d9b15c";
        ctx.beginPath();
        ctx.arc(x, y, 11, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = ctx.fillStyle = "#e8efe6";
      ctx.lineWidth = 2;
      ctx.font = "bold 13px monospace";
      ctx.textBaseline = "bottom";
      for (const [ref, x, z, mw, md] of marks) {
        const x0 = px(x - mw / 2) - 6, y0 = pz(z - md / 2) - 6;
        ctx.strokeRect(x0, y0, mw * k + 12, md * k + 12);
        ctx.fillText(ref, x0, y0 - 2);
      }
      ctx.font = "bold 18px monospace";
      ctx.fillText(lf ? "MINI AGV  LF" : "MINI AGV  RC", px(-0.028), pz(-0.004));
      ctx.font = "13px monospace";
      ctx.fillText("ILLUSTRATION", px(-0.028), pz(0.002));
    },
    store,
  );
}

// ESP32-DevKitC in two female headers: the WROOM module under its shield, antenna towards the front.
function esp32(M: All, store: THREE.Texture[]) {
  const [x, z] = AT.esp32, W = 0.0545, D = 0.0279;
  const g = group();
  for (const dz of [-0.0127, 0.0127]) g.add(rbox([0.0483, 0.0085, 0.0025], 0.0003, M.black, [x, PB + 0.00425, z + dz]));
  const top = PB + 0.0101;
  g.add(rbox([W, 0.0016, D], 0.0005, M.fr4Black, [x, top - 0.0008, z]));
  const mx = x + W / 2 - 0.01275;
  g.add(rbox([0.0255, 0.0008, 0.018], 0.0003, M.chip, [mx, top + 0.0004, z]));
  const sx = mx - 0.01275 + 0.0093;
  g.add(rbox([0.0175, 0.0024, 0.016], 0.0004, M.zinc, [sx, top + 0.002, z]));
  const mark = canvasTexture(
    140,
    128,
    (ctx) => {
      ctx.fillStyle = "#b4bac1";
      ctx.fillRect(0, 0, 140, 128);
      ctx.fillStyle = "#3b3f45";
      ctx.font = "bold 18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ESP32-", 70, 54);
      ctx.fillText("WROOM-32D", 70, 80);
    },
    store,
  );
  g.add(mesh(new THREE.PlaneGeometry(0.0165, 0.015).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: mark, roughness: 0.35, metalness: 0.6 }), [sx, top + 0.0033, z]));
  g.add(rbox([0.006, 0.003, 0.0078], 0.0005, M.steel, [x - W / 2 + 0.0028, top + 0.0015, z])); // micro USB
  for (const dz of [-0.009, 0.009]) g.add(rbox([0.004, 0.0018, 0.003], 0.0004, M.steel, [x - W / 2 + 0.008, top + 0.0009, z + dz])); // EN, BOOT
  g.add(rbox([0.0065, 0.0016, 0.0035], 0.0003, M.chip, [x - 0.008, top + 0.0008, z - 0.006])); // regulator
  g.add(rbox([0.005, 0.0009, 0.005], 0.0002, M.chip, [x - 0.016, top + 0.0005, z + 0.004])); // USB bridge
  g.add(rbox([0.0016, 0.0008, 0.0008], 0.0002, M.led, [x - 0.02, top + 0.0004, z - 0.009]));
  return g;
}

// TB6612FNG breakout plugged into two eight-pin headers.
function driver(M: All, x: number, z: number) {
  const g = group();
  for (const dz of [-0.00635, 0.00635]) g.add(rbox([0.0203, 0.0085, 0.0025], 0.0003, M.black, [x, PB + 0.00425, z + dz]));
  const top = PB + 0.0126;
  g.add(rbox([0.0205, 0.0016, 0.0152], 0.0004, M.pcbRed, [x, top - 0.0008, z]));
  g.add(rbox([0.0078, 0.0014, 0.0056], 0.0002, M.chip, [x, top + 0.0007, z]));
  for (const dx of [-0.0065, 0.0065]) g.add(rbox([0.0032, 0.0016, 0.0018], 0.0003, M.white, [x + dx, top + 0.0008, z]));
  const pins: { at: Vec }[] = [];
  for (const dz of [-0.00635, 0.00635]) for (let i = 0; i < 8; i++) pins.push({ at: [x - 0.0089 + i * 0.00254, top + 0.0005, z + dz] });
  g.add(instances(new THREE.BoxGeometry(0.0008, 0.002, 0.0008), M.gold, pins));
  return g;
}

// LM2596 buck module: input and output capacitors, the shielded inductor, the regulator and its trimmer.
function buck(M: All, x: number, z: number) {
  const top = PB + 0.0048;
  const g = group(rbox([0.043, 0.0016, 0.021], 0.0005, M.pcbBlue, [x, top - 0.0008, z]));
  for (const dx of [-0.0195, 0.0195]) for (const dz of [-0.0085, 0.0085]) g.add(cyl(0.0006, 0.004, M.gold, [x + dx, PB + 0.002, z + dz], "y", 6));
  for (const [dx, dz] of [[-0.0155, 0.0045], [0.0155, -0.0045]]) {
    g.add(cyl(0.004, 0.0105, M.chip, [x + dx, top + 0.00525, z + dz], "y", 24));
    g.add(cyl(0.0037, 0.0004, M.steel, [x + dx, top + 0.0107, z + dz], "y", 24));
  }
  g.add(cyl(0.0063, 0.0068, M.black, [x - 0.004, top + 0.0034, z - 0.003], "y", 32));
  g.add(rbox([0.0101, 0.0044, 0.0089], 0.0004, M.chip, [x + 0.008, top + 0.0022, z + 0.0058]));
  g.add(rbox([0.0048, 0.006, 0.0048], 0.0005, M.blue, [x + 0.0075, top + 0.003, z - 0.007]));
  g.add(cyl(0.0012, 0.0006, M.brass, [x + 0.0075, top + 0.0063, z - 0.007], "y", 12));
  return g;
}

// 3S protection board on short spacers: MOSFETs, controller and the balance pads along one edge.
function bms(M: All) {
  const [x, z] = AT.bms;
  const top = PB + 0.0041;
  const g = group(rbox([0.05, 0.0012, 0.022], 0.0004, M.navy, [x, top - 0.0006, z]));
  for (const dx of [-0.022, 0.022]) for (const dz of [-0.008, 0.008]) g.add(cyl(0.0015, 0.0029, M.black, [x + dx, PB + 0.00145, z + dz], "y", 8));
  for (let i = 0; i < 4; i++) g.add(rbox([0.005, 0.0015, 0.004], 0.0003, M.chip, [x - 0.012 + i * 0.008, top + 0.00075, z + 0.004]));
  g.add(rbox([0.004, 0.0012, 0.003], 0.0002, M.chip, [x + 0.018, top + 0.0006, z + 0.003]));
  const pads: { at: Vec }[] = [];
  for (let i = 0; i < 4; i++) pads.push({ at: [x - 0.018 + i * 0.012, top + 0.0002, z - 0.0075] });
  for (const dz of [-0.004, 0.004]) pads.push({ at: [x + 0.021, top + 0.0002, z + dz] });
  g.add(instances(new THREE.BoxGeometry(0.0045, 0.0004, 0.0035), M.gold, pads));
  return g;
}

// LCD 16×2 mounted inside the front wall: its bezel sits in a window, so from outside only the screen shows.
function lcd(M: All, lf: boolean, store: THREE.Texture[]) {
  const fx = X1, cy = PCB_Y;
  const g = group(
    rbox([0.0016, 0.036, 0.08], 0.0004, M.fr4, [fx - 0.0081, cy, 0]),
    rbox([0.007, 0.026, 0.071], 0.0008, M.black, [fx - 0.0038, cy, 0]),
    mesh(new THREE.PlaneGeometry(0.068, 0.0178).rotateY(Math.PI / 2), M.black, [fx + 0.0002, cy, 0]), // the window's edge
  );
  for (const y of [cy - 0.0155, cy + 0.0155]) for (const z of [-0.0375, 0.0375]) g.add(cyl(0.0022, 0.0012, M.steel, [fx - 0.0067, y, z], "x", 16));
  const screen = canvasTexture(
    512,
    118,
    (ctx) => {
      ctx.fillStyle = "#b9d81c";
      ctx.fillRect(0, 0, 512, 118);
      // Faint character cells, as on a real panel.
      ctx.fillStyle = "rgba(60, 90, 0, 0.12)";
      for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) ctx.fillRect(10 + c * 31.4, 10 + r * 52, 27, 46);
      ctx.fillStyle = "#24320a";
      ctx.font = "bold 40px monospace";
      ctx.textBaseline = "top";
      const [a, b] = lf ? ["LINE FOLLOW", "LOAD  0.00 kg"] : ["RC  WIFI OK", "MQTT LINKED"];
      ctx.fillText(a, 12, 12);
      ctx.fillText(b, 12, 64);
    },
    store,
  );
  const face = new THREE.MeshStandardMaterial({ map: screen, emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: 0.55, roughness: 0.3 });
  g.add(mesh(new THREE.PlaneGeometry(0.0645, 0.0148).rotateY(Math.PI / 2), face, [fx + 0.0004, cy, 0]));
  return onWall(g, 1, cy);
}

// Holder for three 18650 cells in series across the back, offset to the right as on the car.
function batteryHolder(M: All) {
  const hz = 0.012, len = 0.078, cx = X0 - 0.0115, dy = FLOOR - 0.015; // dy: the floor's rise since this was placed
  const g = group(rbox([0.002, 0.058, len], 0.0006, M.black, [X0 - 0.001, 0.0465 + dy, hz]));
  for (const e of [-1, 1]) g.add(rbox([0.019, 0.058, 0.0025], 0.0006, M.black, [X0 - 0.0105, 0.0465 + dy, hz + e * (len / 2 - 0.00125)]));
  for (const y of [0.0373 + dy, 0.0559 + dy]) g.add(rbox([0.006, 0.0016, len - 0.004], 0.0004, M.black, [X0 - 0.004, y, hz]));
  for (const y of [0.028 + dy, 0.0466 + dy, 0.0652 + dy]) {
    g.add(cyl(0.0091, 0.065, M.cell, [cx, y, hz], "z", 36));
    for (const e of [-1, 1]) {
      g.add(cyl(0.0084, 0.0012, M.zinc, [cx, y, hz + e * 0.0331], "z", 28));
      g.add(cyl(0.004, 0.0034, M.steel, [cx, y, hz + e * 0.0348], "z", 12));
    }
  }
  g.add(wire([[X0 - 0.006, 0.0756 + dy, hz + 0.034], [X0 - 0.009, 0.082 + dy, hz + 0.036], [X0 - 0.004, 0.084 + dy, 0.04]], 0.0009, M.red));
  g.add(wire([[X0 - 0.006, 0.0756 + dy, hz - 0.034], [X0 - 0.009, 0.084 + dy, hz - 0.03], [X0 - 0.003, 0.088 + dy, -0.02]], 0.0009, M.black));
  return onWall(g, -1, 0.0465 + dy);
}

// Red rocker switch through the back wall at the rear right.
function powerSwitch(M: All) {
  const z = 0.045, y = TOP - 0.0082;
  const g = group(
    rbox([0.003, 0.015, 0.021], 0.0008, M.black, [X0 - 0.0015, y, z]),
    rbox([0.018, 0.013, 0.019], 0.001, M.black, [X0 + 0.009, y, z]),
  );
  const rocker = rbox([0.004, 0.011, 0.017], 0.0015, M.rocker, [X0 - 0.0045, y, z]);
  rocker.rotation.z = 0.18;
  g.add(rocker);
  for (const dz of [-0.004, 0.004]) g.add(rbox([0.004, 0.006, 0.0008], 0.0002, M.brass, [X0 + 0.02, y, z + dz]));
  return onWall(g, -1, y);
}

/* ---------- line follower ---------- */

// 25GA310 gear motor on the rear axle: gearbox outside, can towards the middle, on two saddles.
function gearMotor25(M: All, s: 1 | -1) {
  const m = group();
  m.scale.z = s;
  m.position.set(-AXLE_X, AXLE_Y, s * DZ);
  m.add(cyl(0.0125, 0.019, M.zinc, [0, 0, 0.0515], "z", 40));
  m.add(cyl(0.0127, 0.0012, M.darkSteel, [0, 0, 0.0425], "z", 40));
  m.add(cyl(0.012, 0.027, M.steel, [0, 0, 0.0285], "z", 40));
  m.add(cyl(0.0105, 0.003, M.plastic, [0, 0, 0.0135], "z", 32));
  for (const y of [-0.005, 0.005]) m.add(rbox([0.003, 0.0008, 0.004], 0.0002, M.brass, [0, y, 0.0105]));
  m.add(cyl(0.002, 0.018, M.steel, [0, 0, 0.07], "z", 16));
  m.add(screws(M.darkSteel, 0.0018, [[-0.0085, 0, 0.0612], [0.0085, 0, 0.0612]], "z"));
  for (const z of [0.028, 0.05]) m.add(rbox([0.02, 0.0055, 0.012], 0.001, M.alu, [0, FLOOR + 0.00275 - AXLE_Y, z]));
  return group(m);
}

// The front wheels turn free on stub axles.
function frontAxles(M: All) {
  const g = group();
  for (const s of [1, -1]) {
    g.add(rbox([0.016, 0.026, 0.008], 0.001, M.alu, [AXLE_X, FLOOR + 0.013, s * (0.057 + DZ)]));
    g.add(cyl(0.0035, 0.009, M.darkSteel, [AXLE_X, AXLE_Y, s * (0.0615 + DZ)], "z", 20));
    g.add(cyl(0.002, 0.02, M.steel, [AXLE_X, AXLE_Y, s * (0.069 + DZ)], "z", 16));
  }
  return g;
}

// Three TCRT5000 modules on a strip under the front of the chassis plate, looking at the floor.
function lineSensors(M: All) {
  const dx = X1 - 0.1; // the front's move since this was placed
  const g = group(rbox([0.012, 0.002, 0.07], 0.0006, M.black, [0.084 + dx, 0.011, 0]));
  for (const z of [-0.03, 0.03]) g.add(rbox([0.006, FLOOR - 0.015, 0.006], 0.0005, M.black, [0.084 + dx, (0.012 + FLOOR - 0.003) / 2, z]));
  for (const z of [-0.022, 0, 0.022]) {
    g.add(rbox([0.032, 0.0016, 0.011], 0.0004, M.pcbBlue, [0.08 + dx, 0.0092, z]));
    g.add(rbox([0.0058, 0.0055, 0.0102], 0.0006, M.black, [0.092 + dx, 0.0057, z]));
    g.add(cyl(0.0024, 0.001, M.lensBlue, [0.092 + dx, 0.0027, z - 0.0026], "y", 16));
    g.add(cyl(0.0024, 0.001, M.chip, [0.092 + dx, 0.0027, z + 0.0026], "y", 16));
    g.add(rbox([0.0025, 0.0025, 0.0076], 0.0003, M.black, [0.0655 + dx, 0.0072, z])); // header
  }
  return g;
}

// HX711 amplifier on the lid, under the payload plate.
function hx711(M: All) {
  const x = -0.005, z = 0.035, top = TOP + LID + 0.004;
  const g = group(rbox([0.034, 0.0016, 0.021], 0.0004, M.green, [x, top - 0.0008, z]));
  for (const dx of [-0.015, 0.015]) for (const dz of [-0.008, 0.008]) g.add(cyl(0.0014, 0.0032, M.black, [x + dx, TOP + LID + 0.0016, z + dz], "y", 8));
  g.add(rbox([0.01, 0.0015, 0.004], 0.0002, M.chip, [x + 0.002, top + 0.00075, z]));
  const pins = Array.from({ length: 6 }, (_, i) => ({ at: [x + 0.0155, top + 0.003, z - 0.00635 + i * 0.00254] as Vec }));
  g.add(instances(new THREE.BoxGeometry(0.0006, 0.006, 0.0006), M.gold, pins));
  return g;
}

// Bar load cell: fixed to the lid at the back, carrying the payload plate at the front.
function loadCell(M: All) {
  const base = TOP + LID, barY = base + 0.006 + 0.00635;
  const g = group(
    rbox([0.02, 0.006, 0.0127], 0.0008, M.black, [-0.03, base + 0.003, 0]),
    rbox([0.08, 0.0127, 0.0127], 0.0008, M.alu, [0, barY, 0]),
    rbox([0.02, 0.006, 0.0127], 0.0008, M.black, [0.03, barY + 0.00635 + 0.003, 0]),
    rbox([0.012, 0.0012, 0.009], 0.0004, M.white, [0, barY + 0.0068, 0]), // strain gauges under their coating
  );
  for (const dx of [-0.006, 0.006]) g.add(cyl(0.0042, 0.0128, M.chip, [dx, barY, 0], "z", 24));
  g.add(screws(M.steel, 0.0022, [[-0.036, barY + 0.0066, 0], [-0.025, barY + 0.0066, 0]]));
  [M.red, M.black, M.white, M.green].forEach((mat, i) => {
    const dz = i * 0.0013;
    g.add(wire([[-0.04, barY, 0.004 + dz], [-0.036, barY - 0.002, 0.016 + dz], [-0.02, base + 0.004, 0.022 + dz], [-0.0105, base + 0.006, 0.031 + dz]], 0.0005, mat));
  });
  return g;
}

function payloadPlate(M: All) {
  const y = TOP + LID + 0.006 + 0.0127 + 0.006;
  return group(
    slabY(rrShape(-0.085, -0.0575, 0.085, 0.0575, 0.008), y, 0.003, 0.0006, M.clear),
    screws(M.steel, 0.0022, [[0.024, y + 0.0034, 0], [0.036, y + 0.0034, 0]]),
  );
}

/* ---------- remote control ---------- */

// Encoder disc with 20 slots, on the inner end of a TT motor's shaft.
function slottedDisc() {
  const shape = disc(0.0125);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU, c = Math.cos(a), s = Math.sin(a), hw = 0.0006;
    const pts = [[0.0085, -hw], [0.0115, -hw], [0.0115, hw], [0.0085, hw]].map(([r, t]) => new THREE.Vector2(c * r - s * t, s * r + c * t));
    shape.holes.push(new THREE.Path(pts));
  }
  shape.holes.push(circleHole(0, 0, 0.0016));
  return shape;
}

// TT gear motor: yellow gearbox with the shaft across it, can towards the middle of the car. Drawn for the front
// right; `fx` and `s` mirror it to the other corners. The rear two carry an encoder disc.
function ttMotor(M: All, fx: 1 | -1, s: 1 | -1, encoder: boolean) {
  const m = group();
  m.scale.set(fx, 1, s);
  m.position.set(fx * AXLE_X, AXLE_Y, s * TT_Z);
  m.add(rbox([0.037, 0.0225, 0.0188], 0.0015, M.yellow, [-0.0075, 0, 0]));
  m.add(cyl(0.0095, 0.025, M.steel, [-0.0385, 0, 0], "x", 32));
  m.add(cyl(0.0085, 0.003, M.plastic, [-0.0525, 0, 0], "x", 32));
  for (const z of [-0.004, 0.004]) m.add(rbox([0.0008, 0.004, 0.0025], 0.0002, M.brass, [-0.0545, 0, z]));
  m.add(cyl(0.0027, 0.0425, M.white, [0, 0, 0.00175], "z", 16));
  let spinning: THREE.Object3D | undefined;
  if (encoder) {
    spinning = live(slabZ(slottedDisc(), -0.00075, 0.0015, 0.0002, M.black, 40));
    spinning.position.z = DISC_Z - TT_Z;
    m.add(spinning);
  }
  let angle = 0;
  return {
    object: group(m),
    update: (_k: number, dt: number) => {
      if (spinning) spinning.rotation.z = angle += dt * 3;
    },
  };
}

// LM393 slot encoder under the disc, the disc's edge running through the slot.
function encoderModule(M: All, s: 1 | -1) {
  const x = -AXLE_X, z = s * DISC_Z, y = FLOOR + 0.0029;
  const g = group(rbox([0.032, 0.0014, 0.014], 0.0004, M.pcbBlue, [x - 0.012, y, z]));
  for (const dx of [-0.024, 0.0]) g.add(cyl(0.0012, 0.0022, M.black, [x + dx, FLOOR + 0.0011, z], "y", 8));
  for (const dz of [-0.0034, 0.0034]) g.add(rbox([0.006, 0.011, 0.0035], 0.0005, M.black, [x, y + 0.0007 + 0.0055, z + dz]));
  g.add(rbox([0.005, 0.0015, 0.004], 0.0002, M.chip, [x - 0.015, y + 0.0014, z]));
  const pins = Array.from({ length: 3 }, (_, i) => ({ at: [x - 0.026, y + 0.0035, z - 0.00254 + i * 0.00254] as Vec }));
  g.add(instances(new THREE.BoxGeometry(0.0006, 0.006, 0.0006), M.gold, pins));
  return g;
}

/** Builds the Mini AGV as pieces that come apart. `dispose` frees textures and materials; geometry goes with the scene. */
export async function buildMiniAgv(variant: MiniAgvVariant) {
  const M: All = { ...makeMaterials(), ...extraMaterials() };
  const textures: THREE.Texture[] = [];
  const lf = variant === "line-follower";
  const makers: (() => AmrPiece)[] = [
    () => ({ label: "Body", detail: "on an acrylic chassis plate", object: body(M), offset: [0, 0, 0], stage: 0, shell: { above: FLOOR + 0.004 } }),
  ];
  if (lf) {
    makers.push(
      () => ({ label: "Gear motor ×2", detail: "25GA310", object: gearMotor25(M, 1), offset: [0, 0, 0.05], stage: 1 }),
      () => ({ object: gearMotor25(M, -1), offset: [0, 0, -0.05], stage: 1 }),
      () => ({ object: frontAxles(M), offset: [0, 0, 0], stage: 1 }),
      () => ({ label: "Line sensor ×3", detail: "TCRT5000", object: lineSensors(M), offset: [0.06, 0, 0], stage: 1 }),
    );
  } else {
    for (const fx of [1, -1] as const) {
      for (const s of [1, -1] as const) {
        const named = fx === 1 && s === 1 ? { label: "TT gear motor ×4", detail: "1:48" } : {};
        makers.push(() => ({ ...named, ...ttMotor(M, fx, s, fx < 0), offset: [0, 0, s * 0.05], stage: 1 }));
      }
    }
    for (const s of [1, -1] as const) {
      const named = s > 0 ? { label: "Wheel encoder ×2", detail: "LM393" } : {};
      makers.push(() => ({ ...named, object: encoderModule(M, s), offset: [-0.03, 0, s * 0.06], stage: 1 }));
    }
  }
  for (const x of [AXLE_X, -AXLE_X]) {
    for (const s of [1, -1] as const) {
      const named = x > 0 && s === 1 ? { label: "Wheel ×4", detail: "65 mm" } : {};
      makers.push(() => ({ ...named, ...wheel(M, x, s), offset: [0, 0, s * 0.1], stage: 2 }));
    }
  }
  makers.push(
    () => ({ label: "PCB", detail: "illustration", object: pcb(M, lf, textures), offset: [0, 0.1, 0], stage: 3 }),
    () => ({ label: "ESP32 DevKitC", object: esp32(M, textures), offset: [0.02, 0.16, 0.03], stage: 4 }),
    () => ({
      label: lf ? "Motor driver" : "Motor driver ×2",
      detail: "TB6612FNG",
      object: lf ? driver(M, ...AT.driver[0]) : group(driver(M, ...AT.driver[0]), driver(M, ...AT.driver[1])),
      offset: [0.01, 0.15, -0.035],
      stage: 4,
    }),
    () => ({
      label: "Buck converter",
      detail: lf ? "LM2596, 3S to 5 V" : "LM2596, 3S to 5 V for the ESP32 and motors",
      object: buck(M, ...AT.buck),
      offset: [-0.03, 0.155, 0.035],
      stage: 4,
    }),
    () => ({ label: "BMS 3S", detail: "pack protection", object: bms(M), offset: [-0.035, 0.15, -0.035], stage: 4 }),
    () => ({ label: "LCD 16×2", detail: "I2C", object: lcd(M, lf, textures), offset: [0.06, 0.01, 0], stage: 4 }),
    () => ({ label: "Battery holder", detail: "18650 ×3 in series (3S)", object: batteryHolder(M), offset: [-0.07, 0, 0], stage: 4 }),
    () => ({ label: "Power switch", object: powerSwitch(M), offset: [-0.04, 0.03, 0.03], stage: 4 }),
    () => ({ label: "Lid", object: lid(M), offset: [0, 0.24, 0], stage: 5, shell: { above: 0 } }),
  );
  if (lf) {
    makers.push(
      () => ({ label: "HX711", detail: "load cell amplifier", object: hx711(M), offset: [0, 0.27, 0.03], stage: 6 }),
      () => ({ label: "Load cell", object: loadCell(M), offset: [0, 0.3, 0], stage: 6 }),
      () => ({ label: "Payload plate", object: payloadPlate(M), offset: [0, 0.35, 0], stage: 7 }),
    );
  }
  // One piece per task, as for the AMR, so a phone stays free to scroll while the model builds.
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
