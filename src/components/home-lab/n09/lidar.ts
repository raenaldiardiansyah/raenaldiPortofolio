// The LiDAR for a camera a hand's width away: the kit's one is made for the whole robot. Same place, same size, but
// turned with real edges, polished window, coated lenses, brushed plate, and its own reflections, which can travel.
import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Robot, Studio } from "../kit/three";

const TAU = Math.PI * 2;
type P = [r: number, y: number, fillet?: number];

/** A turned part from its corner points, each corner rounded; flats stay flat because the normals only bend in the fillet. */
function turned(points: P[], material: THREE.Material) {
  const out: THREE.Vector2[] = [];
  points.forEach(([r, y, f = 0], i) => {
    const at = new THREE.Vector2(r, y);
    if (!f) return void out.push(at);
    const a = new THREE.Vector2(...(points[i - 1] as unknown as [number, number])).sub(at);
    const b = new THREE.Vector2(...(points[i + 1] as unknown as [number, number])).sub(at);
    const p = at.clone().addScaledVector(a.normalize(), f), q = at.clone().addScaledVector(b.normalize(), f);
    out.push(p.clone().addScaledVector(a, 1e-5));
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      out.push(new THREE.Vector2(
        (1 - t) ** 2 * p.x + 2 * t * (1 - t) * at.x + t * t * q.x,
        (1 - t) ** 2 * p.y + 2 * t * (1 - t) * at.y + t * t * q.y,
      ));
    }
    out.push(q.clone().addScaledVector(b, 1e-5));
  });
  return new THREE.Mesh(new THREE.LatheGeometry(out, 192), material);
}

/** The room a product photographer would build for one black, shiny thing: dark, with long soft strips. */
function strips(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene();
  const card = (w: number, h: number, angle: number, y: number, level: number, r = 6) => {
    // Brightest in the middle, gone at the edges: a softbox, not a window.
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide, transparent: true, depthWrite: false,
        uniforms: { level: { value: level } },
        vertexShader: "varying vec2 v; void main(){ v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: "uniform float level; varying vec2 v; void main(){ float a = smoothstep(1.0, 0.55, abs(v.x)) * smoothstep(1.0, 0.6, abs(v.y)); gl_FragColor = vec4(vec3(0.97, 0.985, 1.0) * level, a); }",
      }),
    );
    m.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    m.lookAt(0, y * 0.4, 0);
    room.add(m);
  };
  // Walls: nearly black at eye level, paler towards the white floor, without a horizon.
  room.add(new THREE.Mesh(new THREE.SphereGeometry(12, 32, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: "varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying float h; void main(){ gl_FragColor = vec4(mix(vec3(0.05, 0.055, 0.065), vec3(0.62, 0.65, 0.7), smoothstep(-0.05, -0.85, h)), 1.0); }",
  })));
  card(1.5, 9, 0.35, 1, 11);
  card(0.5, 9, 0.95, 1, 5);
  card(3.4, 8, 2.35, 1.5, 3.2);
  card(0.9, 9, 3.6, 1, 9);
  card(2.6, 7, 4.9, 1.5, 4);
  card(0.35, 9, 5.5, 1, 7);
  const top = new THREE.Mesh(new THREE.CircleGeometry(4, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 4.6, 4.8) }));
  top.position.set(-1.5, 7, 1);
  room.add(top);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(room, 0.012);
  room.traverse((o) => {
    (o as THREE.Mesh).geometry?.dispose();
    ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose();
  });
  pmrem.dispose();
  return map;
}

/** Fine parallel scratches, for brushed metal. */
function brushed() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#808080";
  g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 2600; i++) {
    const v = 90 + Math.random() * 90;
    g.fillStyle = `rgba(${v},${v},${v},.35)`;
    g.fillRect(Math.random() * 256 - 80, Math.random() * 1024, 60 + Math.random() * 260, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 16;
  return t;
}

export function heroLidar(s: Studio, amr: Robot) {
  const env = strips(s.renderer);
  const grain = brushed();
  s.onDispose(() => {
    env.dispose();
    grain.dispose();
  });
  const materials: THREE.MeshPhysicalMaterial[] = [];
  const mat = (p: THREE.MeshPhysicalMaterialParameters) => {
    const m = new THREE.MeshPhysicalMaterial({ envMap: env.texture, ...p });
    materials.push(m);
    return m;
  };
  const satin = mat({ color: 0x0d0e10, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  const cap = mat({ color: 0x17181b, roughness: 0.3, metalness: 0.75 });
  const pane = mat({ color: 0x030406, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.015, ior: 1.7 });
  const steel = mat({ color: 0x8d939c, roughness: 0.16, metalness: 1 });
  const dark = mat({ color: 0x050506, roughness: 0.6 });
  const optic = mat({ color: 0x050a1c, roughness: 0.015, clearcoat: 1, clearcoatRoughness: 0.01, ior: 1.9, iridescence: 0.7, iridescenceIOR: 1.7, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 260, envMapIntensity: 1.5 });
  const alu = mat({ color: 0xb9bdc4, roughness: 0.42, metalness: 1, roughnessMap: grain, bumpMap: grain, bumpScale: 0.15, envMapIntensity: 0.95 });

  const kit = amr.part("2D LiDAR").object;
  const middle = new THREE.Vector3(0.195, 0, 0); // the mast's middle, in the model's coordinates
  const plate = kit.children[0] as THREE.Mesh;
  const at = plate.position.clone();
  middle.x = at.x;
  kit.children.forEach((c) => (c.visible = false));
  const root = new THREE.Group();
  root.position.copy(middle);
  kit.add(root);

  // Plate: rounded corners, a real chamfer, brushed across.
  const square = (h: number, r: number) => {
    const p = new THREE.Shape();
    p.absarc(h - r, h - r, r, 0, Math.PI / 2);
    p.absarc(-h + r, h - r, r, Math.PI / 2, Math.PI);
    p.absarc(-h + r, -h + r, r, Math.PI, Math.PI * 1.5);
    p.absarc(h - r, -h + r, r, Math.PI * 1.5, TAU);
    return p;
  };
  const up = (shape: THREE.Shape, y: number, h: number, bevel: number, m: THREE.Material, steps = 5) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: steps, curveSegments: 40 });
    // Scaled up and back: the crease search rounds positions to a hundredth of a unit.
    const o = new THREE.Mesh(toCreasedNormals(g.rotateX(-Math.PI / 2).scale(1000, 1000, 1000), 0.5).scale(0.001, 0.001, 0.001), m);
    o.position.y = y + bevel;
    root.add(o);
    return o;
  };
  grain.repeat.set(16, 11);
  up(square(0.05, 0.0045), 1.2, 0.008, 0.0009, alu);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const screw = turned([[0, 0.0034], [0.0014, 0.0034, 0.0001], [0.0015, 0.0024], [0.0016, 0.0034, 0.0001], [0.0027, 0.0034, 0.0005], [0.0029, 0.0003, 0.0002], [0.0036, 0]], steel);
    const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.00155, 0.00155, 0.0002, 6), dark);
    hex.position.y = 0.0034;
    screw.add(hex);
    screw.position.set(x * 0.04, 1.208, z * 0.04);
    root.add(screw);
  }

  // Base: a stadium with the motor at its back.
  const stadium = (inset: number) => {
    const p = new THREE.Shape(), r = 0.0345 - inset;
    p.absarc(0.0005, 0, r, -Math.PI / 2, Math.PI / 2);
    p.absarc(-0.0275, 0, r, Math.PI / 2, Math.PI * 1.5);
    return p;
  };
  up(stadium(0.0012), 1.208, 0.0012, 0.0001, dark, 1);
  up(stadium(0), 1.2092, 0.0125, 0.0022, satin, 8);

  // The head.
  const head = new THREE.Group();
  head.position.y = 1.2222;
  const body = [
    turned([[0.031, 0], [0.0338, 0, 0.0005], [0.0338, 0.0112, 0.0007], [0.0326, 0.0112]], satin),
    turned([[0.0326, 0.0108], [0.0326, 0.0118], [0.0332, 0.0118, 0.0002], [0.0332, 0.0282, 0.0002], [0.0326, 0.0282], [0.0326, 0.0292]], pane),
    turned([[0.0326, 0.0288], [0.0338, 0.0288, 0.0005], [0.0338, 0.036, 0.0009], [0.0282, 0.0408, 0.0009], [0.025, 0.0408, 0.0002], [0.0247, 0.0402, 0.0002], [0, 0.0402]], cap),
    // A thin steel line at each edge of the window.
    turned([[0.0325, 0.0113], [0.0335, 0.0113], [0.0335, 0.0117], [0.0325, 0.0117]], steel),
  ];
  head.add(...body);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    const screw = turned([[0, 0.0007], [0.0011, 0.0007, 0.0002], [0.0014, 0.0002]], steel);
    screw.position.set(Math.cos(a) * 0.021, 0.0401, Math.sin(a) * 0.021);
    head.add(screw);
  }
  // Two lenses, transmitter and receiver, sunk in turned barrels.
  for (const z of [-1, 1]) {
    const eye = new THREE.Group();
    eye.add(
      turned([[0.0066, -0.004], [0.0066, 0.0016, 0.0005], [0.0058, 0.0022, 0.0003], [0.005, 0.0022, 0.0002], [0.0047, -0.001]], cap),
      turned([[0.0049, 0.0021], [0.0049, 0.0004], [0.0044, 0.0004], [0.0044, -0.0006], [0.004, -0.0006]], steel),
    );
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 48, 24, 0, TAU, 0, 0.78), optic);
    glass.position.y = -0.0045;
    eye.add(glass);
    const a = z * 0.33;
    eye.position.set(Math.cos(a) * 0.0332, 0.02, Math.sin(a) * 0.0332);
    eye.rotation.set(0, -a, 0);
    eye.rotateZ(-Math.PI / 2);
    head.add(eye);
  }
  root.add(head);
  s.shadows(root, 0.004);

  // The same reflections on the camera and the mast below, so they belong to one picture.
  for (const name of ["Kinect", "Mast"]) amr.part(name).object.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshPhysicalMaterial | undefined;
    if (!m || materials.includes(m) || !(m.isMeshPhysicalMaterial || m.metalness > 0.8)) return;
    m.envMap = env.texture;
    // The mast stays in one even grey: a strip crossing its broad faces would bleach it into the page.
    if (name === "Mast") m.envMapRotation.y = 1.4;
    else materials.push(m);
  });

  return {
    materials,
    /** `turn` is the head's angle; `light` carries the strips round the thing, radians. */
    pose(turn: number, light: number) {
      head.rotation.y = turn;
      for (const m of materials) m.envMapRotation.y = light;
    },
    level(k: number) {
      for (const m of materials) m.envMapIntensity = (m.userData.full ??= m.envMapIntensity) * k;
    },
    /** Height of the lenses above the robot's floor. */
    eye: 1.2222 + 0.02,
  };
}
