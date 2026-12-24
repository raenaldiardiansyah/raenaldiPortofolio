import * as THREE from "three";
import type { SceneSetup } from "./three-canvas";
import { purePursuit, type Pose } from "./pure-pursuit";
import { trail } from "./trailer";

// The site's palette on its white ground: walls in ink, the plan in grey, whatever is live in the site's blue.
export const GREY = new THREE.Color("#8a93a1");
export const SIGNAL = new THREE.Color("#2f7de0");
const INK = new THREE.Color("#16181d");
const PALE = new THREE.Color("#dfe4ea"); // the walls on a dark page

/* ------------------------------------------------------------------ */
/* Navigation: the AMR driving the building corridor it really mapped (its SLAM occupancy grid), steering
   with pure pursuit while its LiDAR uncovers the map. The lookahead circle, goal point and steering arc are drawn. */

const RANGE = 9;
const LOOKAHEAD = 2;
// The occupancy grid, 1000 × 775 px at slam_toolbox's default 0.05 m per pixel, and 1.5 scene units per metre
// (the robot's scale too), so one pixel is 0.075 units. The map is centred on the origin.
const MAP = { src: "/images/amr-map.webp", w: 1000, h: 775 };
const PX = 0.05 * 1.5;
const toWorld = (px: number, py: number) => new THREE.Vector3((px - MAP.w / 2) * PX, 0.03, (py - MAP.h / 2) * PX);
// Down the long corridor, round the corner and along the cross corridor, on the centre lines read off the map.
const ROUTE = new THREE.CatmullRomCurve3(
  [[254, 85], [258, 180], [262, 300], [266, 420], [270, 510], [267, 555], [281, 584], [315, 590], [365, 587], [450, 584], [550, 581], [650, 579], [760, 580], [815, 580]].map(
    ([x, y]) => toWorld(x, y),
  ),
).getSpacedPoints(500);
// Scene units per metre. The hitch pin and the cart's fixed axle, behind the drive axle (see amr-model.ts).
const SCALE = 1.5;
const HITCH = 0.285 * SCALE;
const CART_AXLE = 0.725 * SCALE;
// The grid the LiDAR uncovers, in 4 px cells (0.3 units).
const CELL = 4;
const GW = Math.ceil(MAP.w / CELL), GH = Math.ceil(MAP.h / CELL);

/** What the navigation view reads off the simulation a few times a second. */
export interface NavStats {
  /** Share of the warehouse's surfaces on the map so far, 0..1. */
  mapped: number;
  /** Pure pursuit's curvature towards the goal point, 1/units; the sign is the turn direction. */
  curvature: number;
  /** How far along the route the robot is, 0..1. */
  progress: number;
}
export interface NavControl {
  paused: boolean;
  /** Whether the robot pulls the cart. Switched off mid-run, it drops the cart where it is and drives on. */
  towing: boolean;
  /** The page under the map is dark. */
  dark?: boolean;
  report?: (stats: NavStats) => void;
}

/**
 * The navigation simulation, looking down on the robot from above, framed for a small portrait panel.
 * It can be paused and read through `control`.
 */
export const navigationScene =
  (control: NavControl): SceneSetup =>
  ({ scene, camera, renderer, host, pointer, reduceMotion }) => {
  const uniforms = {
    uSweep: { value: 0 },
    uHeading: { value: 0 },
    uOrigin: { value: new THREE.Vector3() },
    uPixel: { value: renderer.getPixelRatio() },
    uGrey: { value: GREY },
    uSignal: { value: SIGNAL },
  };
  const range = RANGE.toFixed(1);

  // What the robot has seen so far, one byte per cell; and what each cell is: 0 unknown, 1 free, 2 wall.
  const seen = new Uint8Array(GW * GH);
  const cells = new Uint8Array(GW * GH);
  let known = 1;
  const seenTex = new THREE.DataTexture(seen, GW, GH, THREE.RedFormat);
  seenTex.magFilter = seenTex.minFilter = THREE.LinearFilter;
  // Wall points and the cell each sits in, filled once the map has loaded.
  let pointCell = new Uint32Array(0);
  let pointSeen: THREE.BufferAttribute | undefined;

  // The map on the floor: walls dark, free floor a faint tint, unknown left out; only what has been seen shows.
  const mapTex = new THREE.TextureLoader().load(MAP.src);
  scene.add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(MAP.w * PX, MAP.h * PX).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: { uMap: { value: mapTex }, uSeen: { value: seenTex }, uGrey: { value: GREY }, uInk: { value: control.dark ? PALE : INK } },
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uMap; uniform sampler2D uSeen; uniform vec3 uGrey; uniform vec3 uInk;
          varying vec2 vUv;
          void main() {
            float l = texture2D(uMap, vUv).r;
            float s = texture2D(uSeen, vec2(vUv.x, 1.0 - vUv.y)).r;
            float wall = smoothstep(0.45, 0.2, l);
            float free = smoothstep(0.9, 0.97, l);
            gl_FragColor = vec4(mix(uGrey, uInk, wall), (wall * 0.85 + free * 0.16) * s);
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );

  let disposed = false;
  const mapReady = (async () => {
    const image = await new THREE.ImageLoader().loadAsync(MAP.src);
    if (disposed) return;
    const canvas = document.createElement("canvas");
    canvas.width = MAP.w;
    canvas.height = MAP.h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    const px = ctx.getImageData(0, 0, MAP.w, MAP.h).data;
    // A cell is a wall if any pixel in it is dark, free if any is white, otherwise unknown.
    const points: number[] = [];
    const rand: number[] = [];
    const owner: number[] = [];
    for (let y = 0; y < MAP.h; y++) {
      for (let x = 0; x < MAP.w; x++) {
        const v = px[(y * MAP.w + x) * 4];
        const c = Math.floor(y / CELL) * GW + Math.floor(x / CELL);
        if (v < 100) {
          cells[c] = 2;
          // Walls stand up as LiDAR returns, two points per wall pixel.
          for (let k = 0; k < 2; k++) {
            const p = toWorld(x + Math.random(), y + Math.random());
            points.push(p.x, Math.random() * 1.6, p.z);
            rand.push(Math.random());
            owner.push(c);
          }
        } else if (v > 240 && !cells[c]) cells[c] = 1;
      }
    }
    known = cells.reduce((n, c) => n + (c ? 1 : 0), 0);
    pointCell = Uint32Array.from(owner);
    const cloud = new THREE.BufferGeometry();
    cloud.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    cloud.setAttribute("aRand", new THREE.Float32BufferAttribute(rand, 1));
    pointSeen = new THREE.BufferAttribute(new Float32Array(rand.length), 1);
    cloud.setAttribute("aSeen", pointSeen);
    scene.add(
      new THREE.Points(
        cloud,
        new THREE.ShaderMaterial({
          uniforms,
          transparent: true,
          depthWrite: false,
          vertexShader: /* glsl */ `
            uniform float uSweep; uniform float uHeading; uniform vec3 uOrigin; uniform float uPixel;
            attribute float aRand; attribute float aSeen;
            varying float vGlow; varying float vAlpha;
            void main() {
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vec3 d = position - uOrigin;
              // The beam turns with the robot, so its world angle is the sweep plus the heading.
              float since = mod(uSweep + uHeading - atan(d.z, d.x), 6.2831853);
              // Only walls in the LiDAR's line of sight light up.
              vGlow = exp(-since * 1.4) * smoothstep(${range}, ${range} - 2.5, length(d.xz)) * aSeen;
              // Mapped points stay on, dimly; the beam lights up whatever it is hitting now.
              vAlpha = aSeen * 0.32 + vGlow;
              gl_PointSize = (1.6 + vGlow * 2.6 + aRand * 0.9) * uPixel * (18.0 / -mv.z);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: /* glsl */ `
            uniform vec3 uGrey; uniform vec3 uSignal;
            varying float vGlow; varying float vAlpha;
            void main() {
              float m = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
              gl_FragColor = vec4(mix(uGrey, uSignal, vGlow), m * vAlpha);
              #include <colorspace_fragment>
            }`,
        }),
      ),
    );
    if (reduceMotion) reveal(true);
  })().catch(() => {}); // Without the map the robot still drives its route.

  // The LiDAR's view: rays out from the robot to the first wall, or to the edge of what was ever mapped.
  const RAYS = 240;
  function reveal(all = false) {
    let grew = false;
    if (all) {
      seen.fill(255);
      grew = true;
    } else {
      const ox = pose.x / PX + MAP.w / 2, oy = pose.z / PX + MAP.h / 2;
      const steps = Math.ceil(RANGE / (CELL * PX)) * 2;
      for (let r = 0; r < RAYS; r++) {
        const a = (r / RAYS) * Math.PI * 2;
        const dx = (Math.cos(a) * CELL) / 2, dy = (Math.sin(a) * CELL) / 2;
        for (let s = 0; s <= steps; s++) {
          const cx = Math.floor((ox + dx * s) / CELL), cy = Math.floor((oy + dy * s) / CELL);
          if (cx < 0 || cy < 0 || cx >= GW || cy >= GH) break;
          const c = cy * GW + cx;
          if (!cells[c]) break;
          if (!seen[c]) {
            seen[c] = 255;
            grew = true;
          }
          if (cells[c] === 2) break;
        }
      }
    }
    if (!grew) return;
    seenTex.needsUpdate = true;
    if (pointSeen) {
      const a = pointSeen.array as Float32Array;
      for (let i = 0; i < a.length; i++) a[i] = seen[pointCell[i]] ? 1 : 0;
      pointSeen.needsUpdate = true;
    }
  }

  // The planned route, drawn on the floor.
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(ROUTE),
      new THREE.LineBasicMaterial({ color: GREY, transparent: true, opacity: 0.6 }),
    ),
  );

  // The robot carries its LiDAR beam and range rings, and pure pursuit's lookahead circle.
  const robot = new THREE.Group();
  const placeholder = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.2, 0.45, 0.8).translate(0, 0.25, 0)),
    new THREE.LineBasicMaterial({ color: GREY }),
  );
  robot.add(placeholder);
  const floorGeo = new THREE.CircleGeometry(RANGE, 128);
  floorGeo.rotateX(-Math.PI / 2);
  robot.add(
    new THREE.Mesh(
      floorGeo,
      new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec3 vPos;
          void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uSweep; uniform vec3 uGrey; uniform vec3 uSignal;
          varying vec3 vPos;
          void main() {
            float r = length(vPos.xz);
            float d = mod(uSweep - atan(vPos.z, vPos.x), 6.2831853);
            float fade = smoothstep(${range}, 1.0, r);
            float beam = (exp(-d * 5.0) * 0.3 + exp(-d * 60.0) * 0.5) * fade;
            float ring = smoothstep(0.485, 0.5, abs(fract(r * 0.25) - 0.5)) * 0.35 * fade;
            float a = beam + ring;
            gl_FragColor = vec4(mix(uGrey, uSignal, beam / max(a, 0.0001)), a);
            #include <colorspace_fragment>
          }`,
      }),
    ),
  );
  robot.add(
    new THREE.Mesh(
      new THREE.RingGeometry(LOOKAHEAD - 0.025, LOOKAHEAD + 0.025, 128).rotateX(-Math.PI / 2).translate(0, 0.04, 0),
      new THREE.MeshBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0.6, depthWrite: false }),
    ),
  );
  scene.add(robot);

  // The same AMR as the Hardware view, assembled. Its origin is the drive axle, so it turns about the axle as a
  // differential drive does; 1.5 scene units to the metre keeps its 0.79 m chassis near the 1.2 outline.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9ced6, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(3, 10, 4);
  scene.add(sun);
  // The cart turns about the hitch pin on its own, so it sits beside the robot in the scene, not inside it.
  const cart = new THREE.Group();
  cart.visible = false;
  scene.add(cart);
  let movePin = (_down: number) => {};
  const modelReady = (async () => {
    const { buildAmr, HITCH_X } = await import("./amr-model");
    const amr = await buildAmr();
    if (disposed) return amr.dispose();
    const model = new THREE.Group();
    const load = new THREE.Group();
    for (const p of amr.pieces) (p.cart ? load : model).add(p.object);
    model.scale.setScalar(SCALE);
    load.scale.setScalar(SCALE);
    load.position.x = -HITCH_X * SCALE;
    cart.add(load);
    movePin = (down) => amr.pieces.forEach((p) => p.tow?.(down));
    robot.remove(placeholder);
    placeholder.geometry.dispose();
    (placeholder.material as THREE.Material).dispose();
    robot.add(model);
  })().catch(() => {}); // If the model fails to build, the outline stays.

  // Pure pursuit's goal point and the arc the robot is steering along to reach it.
  const goalMark = new THREE.Mesh(
    new THREE.CircleGeometry(0.14, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: SIGNAL, depthWrite: false }),
  );
  scene.add(goalMark);
  const ARC = 32;
  const arcPos = new THREE.Float32BufferAttribute(new Float32Array((ARC + 1) * 3), 3);
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setAttribute("position", arcPos),
      new THREE.LineBasicMaterial({ color: SIGNAL, transparent: true, opacity: 0.8 }),
    ),
  );

  const start = (): Pose => ({ x: ROUTE[0].x, z: ROUTE[0].z, heading: Math.atan2(ROUTE[5].z - ROUTE[0].z, ROUTE[5].x - ROUTE[0].x) });
  let pose = start();
  let along = 0;
  let lastT = 0;
  let clock = 0; // stands still while paused
  let lastReport = -1;
  let finishedAt = -1;
  const focus = { x: pose.x, z: pose.z };

  const axle = { x: 0, z: 0 };
  let coupled = false;
  let pin = 0;
  const hitchAt = () => ({ x: pose.x - Math.cos(pose.heading) * HITCH, z: pose.z - Math.sin(pose.heading) * HITCH });
  // Stands the cart straight behind the robot, coupled to it.
  const couple = () => {
    const hitch = hitchAt();
    axle.x = hitch.x - Math.cos(pose.heading) * CART_AXLE;
    axle.z = hitch.z - Math.sin(pose.heading) * CART_AXLE;
    cart.visible = coupled = true;
  };

  // Drag to look around. The turn and tilt are clamped so the corridor and robot stay framed, and the view
  // settles back to its own framing a moment after letting go.
  const YAW = 0.5;
  const drag = { yaw: 0, tilt: 0, yawGoal: 0, tiltGoal: 0, id: -1, x: 0, y: 0, released: 0 };
  host.style.cursor = "grab";
  host.style.touchAction = "pan-y"; // a vertical swipe still scrolls the page on touch screens
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    Object.assign(drag, { id: e.pointerId, x: e.clientX, y: e.clientY });
    host.setPointerCapture(e.pointerId);
    host.style.cursor = "grabbing";
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    const r = host.getBoundingClientRect();
    drag.yawGoal = THREE.MathUtils.clamp(drag.yawGoal - ((e.clientX - drag.x) / r.width) * 2 * YAW, -YAW, YAW);
    drag.tiltGoal = THREE.MathUtils.clamp(drag.tiltGoal + ((e.clientY - drag.y) / r.height) * 2, -1, 1);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== drag.id) return;
    drag.id = -1;
    drag.released = performance.now();
    host.style.cursor = "grab";
  };
  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointercancel", onUp);

  return {
    ready: Promise.all([mapReady, modelReady]),
    update(t, frameDt) {
      if (drag.id < 0 && performance.now() - drag.released > 2000) drag.yawGoal = drag.tiltGoal = 0;
      const follow = Math.min(1, frameDt * 6);
      drag.yaw += (drag.yawGoal - drag.yaw) * follow;
      drag.tilt += (drag.tiltGoal - drag.tilt) * follow;

      const dt = control.paused ? 0 : Math.min(Math.max(t - lastT, 0), 0.05);
      lastT = t;
      clock += dt;
      t = clock;

      // At the end of the corridor, hold a moment, then start a fresh exploration with an empty map.
      if (finishedAt >= 0 && t - finishedAt > 1.5) {
        pose = start();
        along = 0;
        finishedAt = -1;
        focus.x = pose.x;
        focus.z = pose.z;
        cart.visible = coupled = false;
        if (!reduceMotion) {
          seen.fill(0);
          seenTex.needsUpdate = true;
          if (pointSeen) {
            (pointSeen.array as Float32Array).fill(0);
            pointSeen.needsUpdate = true;
          }
        }
      }
      // About 1.7 m/s, quicker than the real robot, so a run down both corridors takes half a minute.
      const step = purePursuit(pose, ROUTE, along, LOOKAHEAD, 2.6, finishedAt >= 0 ? 0 : dt);
      along = step.nearest;
      if (step.done && finishedAt < 0) finishedAt = t;

      robot.position.set(pose.x, 0, pose.z);
      robot.rotation.y = -pose.heading;

      // Towing: the cart follows the pin. Not towing: the pin is up and the cart stays where it was dropped.
      if (!control.towing) coupled = false;
      else if (!coupled) couple();
      if (coupled) {
        const hitch = hitchAt();
        cart.rotation.y = -trail(axle, hitch, CART_AXLE);
        cart.position.set(hitch.x, 0, hitch.z);
      }
      pin += ((coupled ? 1 : 0) - pin) * Math.min(1, frameDt * 8);
      movePin(pin);

      const goal = ROUTE[step.goal];
      goalMark.position.set(goal.x, 0.05, goal.z);

      // The steering arc: tangent to the heading, curving by pure pursuit's curvature, ending at the goal.
      const k = step.curvature;
      const chord = Math.hypot(goal.x - pose.x, goal.z - pose.z);
      const length = Math.abs(k) < 1e-4 ? chord : (2 * Math.asin(Math.min(1, (chord * Math.abs(k)) / 2))) / Math.abs(k);
      const [c, sn] = [Math.cos(pose.heading), Math.sin(pose.heading)];
      for (let j = 0; j <= ARC; j++) {
        const s = (length * j) / ARC;
        const fwd = Math.abs(k) < 1e-4 ? s : Math.sin(k * s) / k;
        const left = Math.abs(k) < 1e-4 ? 0 : (1 - Math.cos(k * s)) / k;
        arcPos.setXYZ(j, pose.x + c * fwd - sn * left, 0.05, pose.z + sn * fwd + c * left);
      }
      arcPos.needsUpdate = true;

      uniforms.uSweep.value = t * 2.4 + 1.2;
      uniforms.uHeading.value = pose.heading;
      uniforms.uOrigin.value.set(pose.x, 0, pose.z);

      // Mapping: whatever the LiDAR has had in sight stays on the map.
      if (!reduceMotion) reveal();

      if (control.report && (t - lastReport > 0.2 || lastReport < 0)) {
        lastReport = t;
        let count = 0;
        for (let i = 0; i < seen.length; i++) if (seen[i] && cells[i]) count++;
        control.report({ mapped: count / known, curvature: step.curvature, progress: along / (ROUTE.length - 1) });
      }

      // From above and a little behind, following the robot; the cursor leans the view a little.
      // Dragging orbits around the robot's stretch of corridor: up to 0.5 rad either way, 1 to 24 deg off vertical.
      const lag = Math.min(1, dt * 2);
      focus.x += (pose.x - focus.x) * lag;
      focus.z += (pose.z - focus.z) * lag;
      const polar = 0.22 + drag.tilt * 0.2;
      const [ox, oz] = [Math.sin(polar) * Math.sin(drag.yaw), Math.sin(polar) * Math.cos(drag.yaw)];
      camera.position.set(focus.x + ox * 22 + pointer.x * 1.2, Math.cos(polar) * 22, focus.z + oz * 22 + pointer.y * 1.2);
      camera.lookAt(focus.x, 0, focus.z);
    },
    dispose() {
      disposed = true;
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
    },
  };
};
