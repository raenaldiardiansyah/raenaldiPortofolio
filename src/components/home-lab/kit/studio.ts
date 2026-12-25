import * as THREE from "three";
import type { SceneContext } from "../../three/three-canvas";

/** The site's accent, hsl(214 70% 45%). */
export const ACCENT = new THREE.Color("hsl(214, 70%, 45%)");
/** Things on this layer are seen by the camera but leave no contact shadow (lines on the floor, points, glows). */
const NO_CONTACT = 1;

export type PointSource = THREE.Vector3 | (() => THREE.Vector3);
export interface LightLevels {
  /** The key light (casts the shadow). */
  key?: number;
  /** The cool light from behind. */
  rim?: number;
  /** The studio all round: fill and reflections. */
  env?: number;
  /** Strength of the shadows on the floor. */
  shadow?: number;
}

export type Studio = ReturnType<typeof createStudio>["api"];

// A photo studio in greys, seen only in reflections: an overhead softbox, two strips, a bright sweep below, and dark
// flags at the horizon. The flags are what draws an edge round white things standing on white.
function studioRoom() {
  const room = new THREE.Scene();
  const box = new THREE.BoxGeometry();
  const card = (level: number, size: THREE.Vector3Tuple, at: THREE.Vector3Tuple) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(level, level, level * 1.01), side: THREE.DoubleSide }));
    m.scale.set(...size);
    m.position.set(...at);
    room.add(m);
  };
  card(0.38, [20, 14, 20], [0, 5, 0]); // walls
  card(0.75, [20, 0.1, 20], [0, -1.6, 0]); // the white sweep
  card(11, [6, 0.1, 4], [-2, 9, 2.5]); // overhead softbox
  card(1.6, [16, 0.1, 14], [0, 11, 0]); // and the ceiling round it
  card(20, [0.2, 6, 1.2], [-8.5, 4, 6]); // strip, front left
  card(5, [0.2, 6, 3], [9, 4, 4]); // fill, right
  card(14, [4, 3, 0.2], [3, 6, -9]); // back light
  card(6, [1.4, 6, 0.2], [5, 4, 9.4]); // strip, front
  card(2.2, [6, 3, 0.2], [-2, 5, 9.4]);
  card(0.02, [0.2, 4.2, 6], [-8, 0.6, -3]); // flags
  card(0.02, [0.2, 3.4, 5], [8, 0.2, -5]);
  card(0.03, [5, 2.6, 0.2], [-4, 0, 9]);
  card(0.03, [6, 2, 0.2], [-3, 0, -9]);
  return room;
}

// The floor's soft shadow: more taps than three's own five, so a wide blur stays free of grain.
function softShadowMaterial() {
  const m = new THREE.ShadowMaterial({ color: 0x0a101c, transparent: true, depthWrite: false });
  m.onBeforeCompile = (shader) => {
    const pars = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
      /shadow = \([\s\S]*?\) \* 0\.2;/, // the first is getShadow for directional and spot lights
      `shadow = 0.0;
       for (int i = 0; i < 20; i++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, 20, phi) * radius * 3.2, shadowCoord.z));
       shadow *= 0.05;`,
    );
    shader.vertexShader = shader.vertexShader.replace("void main() {", "varying vec2 vFloor;\nvoid main() {\n vFloor = uv - 0.5;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <shadowmap_pars_fragment>", pars)
      .replace("void main() {", "varying vec2 vFloor;\nvoid main() {")
      .replace("#include <tonemapping_fragment>", "gl_FragColor.a *= smoothstep(0.5, 0.3, length(vFloor));");
  };
  return m;
}

/** Unlit, see-through and tone-free: floor lines, points, soft shadows. Thins out in the scene's fog. */
export function flatMaterial(uniforms: Record<string, THREE.IUniform>, vertex: string, fragment: string) {
  const end = /}\s*$/;
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
    vertexShader: `varying float vFogAt;\n${vertex.replace(end, " vFogAt = gl_Position.w;\n}")}`,
    fragmentShader: `varying float vFogAt;\n#ifdef USE_FOG\nuniform float fogNear; uniform float fogFar;\n#endif\n${fragment.replace(
      end,
      "\n#ifdef USE_FOG\n gl_FragColor.a *= 1.0 - smoothstep(fogNear, fogFar, vFogAt);\n#endif\n#include <colorspace_fragment>\n}",
    )}`,
  });
}

/** Lights, floor and per-frame bookkeeping of one scene. `before` and `after` go round the scene's own update. */
export function createStudio(ctx: SceneContext) {
  const { scene, camera, renderer, pointer, reduceMotion } = ctx;
  const host = ctx.host.parentElement as HTMLDivElement; // the Stage element, which also holds the HTML overlay
  const touch = window.matchMedia("(pointer: coarse)").matches;
  if (touch) renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.localClippingEnabled = true;
  renderer.setClearAlpha(0);
  camera.layers.enable(NO_CONTACT);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = studioRoom();
  const env = pmrem.fromScene(room, 0.02);
  scene.environment = env.texture;
  room.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose());

  const key = new THREE.DirectionalLight(0xfffaf3, 1);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  key.shadow.radius = 4;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xd5e3ff, 1);
  scene.add(rim, rim.target);

  /* ---------- floor ---------- */
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const cast = new THREE.Mesh(plane, softShadowMaterial());
  cast.receiveShadow = true;
  cast.renderOrder = -2;
  // Contact shadow: the scene seen from just under a surface, darker the closer a thing is to it, blurred.
  const SIZE = touch ? 256 : 512;
  const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending });
  depth.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      /gl_FragColor = vec4\( vec3\( 1\.0 - fragCoordZ \), opacity \);/,
      "float near = 1.0 - fragCoordZ; gl_FragColor = vec4(0.0, 0.0, 0.0, near * near * near);",
    );
  };
  const blur = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, step: { value: new THREE.Vector2() } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform vec2 step; varying vec2 vUv;
      void main() {
        float a = 0.0, w = 0.0;
        for (int i = -7; i <= 7; i++) { float g = exp(-float(i * i) / 22.0); a += texture2D(map, vUv + step * float(i)).a * g; w += g; }
        gl_FragColor = vec4(0.0, 0.0, 0.0, a / w);
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
  const quadScene = new THREE.Scene();
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur));
  const strength = { value: 1 };

  function makeContact(round: boolean) {
    const [rtA, rtB] = [0, 1].map(() => new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: true }));
    const under = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
    under.rotation.x = Math.PI / 2;
    const material = flatMaterial(
      { map: { value: rtA.texture }, opacity: strength, own: { value: 1 } },
      "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      `uniform sampler2D map; uniform float opacity, own; varying vec2 vUv;
      void main() {
        float a = texture2D(map, vec2(vUv.x, 1.0 - vUv.y)).a;
        gl_FragColor = vec4(0.004, 0.006, 0.012, a * opacity * own ${round ? "* smoothstep(0.5, 0.36, length(vUv - 0.5))" : ""});
      }`,
    );
    const mesh = new THREE.Mesh(plane, material);
    mesh.renderOrder = -1;
    mesh.layers.set(NO_CONTACT);
    scene.add(mesh);
    return {
      mesh,
      own: material.uniforms.own,
      place(x: number, y: number, z: number, w: number, d: number, reach: number) {
        mesh.position.set(x, y, z);
        mesh.scale.set(w, 1, d);
        under.position.set(x, y, z);
        under.right = w / 2;
        under.left = -w / 2;
        under.top = d / 2;
        under.bottom = -d / 2;
        under.far = reach;
        under.updateProjectionMatrix();
      },
      draw() {
        const { environment, fog } = scene;
        scene.overrideMaterial = depth;
        scene.environment = scene.fog = null;
        renderer.setRenderTarget(rtA);
        renderer.clear();
        renderer.render(scene, under);
        scene.overrideMaterial = null;
        scene.environment = environment;
        scene.fog = fog;
        const square = mesh.scale.x / mesh.scale.z;
        for (const wide of [2.2, 1]) {
          for (const [from, to, x, y] of [[rtA, rtB, 1 / Math.max(square, 1), 0], [rtB, rtA, 0, Math.min(square, 1)]] as const) {
            blur.uniforms.map.value = from.texture;
            blur.uniforms.step.value.set((x * wide) / SIZE, (y * wide) / SIZE);
            renderer.setRenderTarget(to);
            renderer.render(quadScene, under);
          }
        }
        renderer.setRenderTarget(null);
      },
      dispose() {
        mesh.removeFromParent();
        material.dispose();
        rtA.dispose();
        rtB.dispose();
      },
    };
  }
  const floorContact = makeContact(true);
  const contacts = new Set([floorContact]);
  cast.layers.set(NO_CONTACT);
  scene.add(cast);

  let radius = 0;
  /** Lights, shadows and floor cover a circle of `r` metres round `at`. Cheap enough to follow a robot every frame. */
  function extent(r: number, at: { x: number; z: number } = { x: 0, z: 0 }) {
    // Whole texels only, or the shadow's edge crawls as the area moves.
    const texel = (r * 3.2) / key.shadow.mapSize.x;
    const x = Math.round(at.x / texel) * texel, z = Math.round(at.z / texel) * texel;
    key.target.position.set(x, 0, z);
    key.position.set(x - 1.1 * r, 3.4 * r, z + 1.5 * r);
    rim.target.position.set(x, 0, z);
    rim.position.set(x - 1.5 * r, 2 * r, z - 2.4 * r);
    cast.position.set(x, 0, z);
    floorContact.place(x, 0, z, r * 3, r * 3, r * 0.16);
    floorContact.mesh.position.y = 0.0006 * r;
    if (r === radius) return;
    radius = r;
    cast.scale.set(r * 4.6, 1, r * 4.6);
    const c = key.shadow.camera;
    c.left = c.bottom = -r * 1.6;
    c.right = c.top = r * 1.6;
    c.near = r * 0.5;
    c.far = r * 7;
    c.updateProjectionMatrix();
    key.shadow.bias = -0.00025;
    key.shadow.normalBias = 0.0022 * r;
  }
  extent(1.4);

  function drawContact() {
    const lit = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.needsUpdate = false;
    contacts.forEach((c) => c.draw());
    renderer.shadowMap.needsUpdate = lit;
  }

  /* ---------- levels ---------- */
  const level = { key: 1, rim: 1, env: 1, shadow: 1 };
  const goal = { ...level };
  let glide = 0;
  const applyLevels = () => {
    key.intensity = level.key * 1.9;
    rim.intensity = level.rim * 1.3;
    scene.environmentIntensity = level.env * 0.72;
    (cast.material as THREE.ShadowMaterial).opacity = level.shadow * 0.2;
    strength.value = level.shadow * 0.62;
  };
  applyLevels();

  /* ---------- HTML that follows 3D, and picking ---------- */
  const screen = new THREE.Matrix4();
  const pins = new Set<() => void>();
  const v = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const cleanups: (() => void)[] = [];
  const ticks = new Set<(dt: number) => void>();
  let gone = false;
  let frame = 0, every = touch ? 3 : 1;

  const api = {
    scene,
    camera,
    renderer,
    /** The Stage element (canvas and HTML overlay). */
    host,
    pointer,
    reduceMotion,
    touch,
    key,
    rim,
    extent,
    /** Soft contact shadows on a second surface: a table top, a board, the panels of a box. `reach` is how far above it a
     *  thing still darkens it. Costs one more pass over the scene. */
    contact({ y, x = 0, z = 0, w, d, reach = 0.12, strength: own = 1 }: { y: number; x?: number; z?: number; w: number; d: number; reach?: number; strength?: number }) {
      const c = makeContact(false);
      c.place(x, y + 0.003, z, w, d, reach); // seen from just above the surface, which must not darken itself
      c.mesh.position.y = y + 0.0004;
      c.own.value = own;
      contacts.add(c);
      return {
        set strength(v: number) {
          c.own.value = v;
          c.mesh.visible = v > 0;
        },
        remove() {
          contacts.delete(c);
          c.dispose();
        },
      };
    },
    /** Draws the shadows in every n-th frame only, for a slow machine. */
    shadowsEvery(n: number) {
      if (!touch) every = n;
    },
    /** Runs a function every frame, before the scene's own update. Returns stop. */
    onFrame(fn: (dt: number) => void) {
      ticks.add(fn);
      return () => void ticks.delete(fn);
    },
    /** Glides the light levels there (1 = studio default). `{ key: .1, env: .15 }` is a dark moment. */
    light(to: LightLevels, seconds = 0.8) {
      Object.assign(goal, to);
      glide = reduceMotion ? 0 : seconds / 3;
      if (!glide) {
        Object.assign(level, goal);
        applyLevels();
      }
    },
    /** World point to CSS pixels inside the stage. */
    project(point: THREE.Vector3) {
      v.copy(point).project(camera);
      return { x: (v.x * 0.5 + 0.5) * host.clientWidth, y: (0.5 - v.y * 0.5) * host.clientHeight, visible: v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1 };
    },
    /** Moves an HTML element with a 3D point, by transform only. The element's top left corner lands on the point; add
     *  your own translate through `offset` ("-50%, -100%"). Out of view it gets `visibility: hidden`. Returns unpin. */
    pin(element: HTMLElement, point: PointSource, offset = "-50%, -50%") {
      element.style.position = "absolute";
      element.style.left = element.style.top = "0";
      const place = () => {
        const p = api.project(typeof point === "function" ? point() : point);
        element.style.visibility = p.visible ? "" : "hidden";
        if (p.visible) element.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(${offset})`;
      };
      pins.add(place);
      return () => void pins.delete(place);
    },
    /** Lays an HTML element on the floor: its box covers width x depth metres from the corner (x, z), reading along
     *  `angle` (degrees; 0 reads along +X with +Z towards the reader, 90 along -Z, which suits a camera at azimuth 0).
     *  Put the element behind the canvas (z-index -1) and the robot stands on it. Returns remove. */
    lay(element: HTMLElement, { x, z, width, depth, angle = 0 }: { x: number; z: number; width: number; depth: number; angle?: number }) {
      element.style.position = "absolute";
      element.style.left = element.style.top = "0";
      element.style.transformOrigin = "0 0";
      const c = Math.cos((angle * Math.PI) / 180), k = Math.sin((angle * Math.PI) / 180);
      const m = new THREE.Matrix4();
      const place = () => {
        const w = element.offsetWidth || 1, h = element.offsetHeight || 1;
        const [W, H] = [host.clientWidth / 2, host.clientHeight / 2];
        // Element pixels to the floor, through the camera, to stage pixels: one 4 x 4 matrix, which is what matrix3d takes.
        m.set((c * width) / w, (k * depth) / h, 0, x, 0, 0, 0, 0, (-k * width) / w, (c * depth) / h, 0, z, 0, 0, 0, 1);
        m.premultiply(camera.matrixWorldInverse).premultiply(camera.projectionMatrix);
        m.premultiply(screen.set(W, 0, 0, W, 0, -H, 0, H, 0, 0, 0, 0, 0, 0, 0, 1));
        m.elements[10] = 1;
        element.style.transform = `matrix3d(${m.elements.map((e) => +e.toFixed(7)).join()})`;
      };
      pins.add(place);
      return () => void pins.delete(place);
    },
    /** The nearest of `objects` whose bounding box is under the pointer. Boxes, not triangles: cheap on every move. */
    pick<T extends THREE.Object3D>(event: { clientX: number; clientY: number }, objects: T[]): T | null {
      const r = host.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(((event.clientX - r.left) / r.width) * 2 - 1, 1 - ((event.clientY - r.top) / r.height) * 2), camera);
      let best: T | null = null, near = Infinity;
      const box = new THREE.Box3();
      for (const o of objects) {
        const hit = raycaster.ray.intersectBox(box.setFromObject(o), v);
        const d = hit ? hit.distanceTo(raycaster.ray.origin) : Infinity;
        if (d < near) [best, near] = [o, d];
      }
      return best;
    },
    /** Marks an object as seen but shadowless: floor drawings, points, glows. */
    noShadow<T extends THREE.Object3D>(o: T): T {
      o.traverse((c) => {
        c.layers.set(NO_CONTACT);
        c.castShadow = false;
      });
      return o;
    },
    /** Casting and receiving for every mesh under `o`; meshes smaller than `min` metres cast nothing. */
    shadows<T extends THREE.Object3D>(o: T, min = 0): T {
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh || m.layers.mask !== 1) return;
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        m.castShadow = m.geometry.boundingSphere!.radius > min;
        m.receiveShadow = true;
      });
      return o;
    },
    /** Runs when the stage goes away (at once, if it already has). */
    onDispose(fn: () => void) {
      if (gone) fn();
      else cleanups.push(fn);
    },
  };

  if (import.meta.env.DEV) {
    // For shot.mjs: which GPU, how much is drawn, and how long a frame really takes on it.
    const gl = renderer.getContext();
    (window as unknown as { __stage: unknown }).__stage = () => {
      const px = new Uint8Array(4);
      const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const draw = () => {
        renderer.shadowMap.needsUpdate = true;
        drawContact();
        renderer.info.reset();
        renderer.render(scene, camera);
      };
      draw();
      flush();
      const from = performance.now();
      for (let i = 0; i < 40; i++) draw();
      flush();
      const ms = (performance.now() - from) / 40;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        gpu: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
        ms: +ms.toFixed(2),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        buffer: renderer.domElement.width + "x" + renderer.domElement.height,
      };
    };
  }

  return {
    api,
    before(dt: number) {
      ticks.forEach((fn) => fn(dt));
      if (glide) {
        const k = 1 - Math.exp(-dt / glide);
        for (const n of ["key", "rim", "env", "shadow"] as const) level[n] += (goal[n] - level[n]) * k;
        applyLevels();
      }
    },
    after() {
      camera.updateMatrixWorld();
      // Two shadow passes are half of a frame; a phone does them every third frame.
      if (frame % every === 0) {
        renderer.shadowMap.needsUpdate = true;
        drawContact();
      }
      frame++;
      pins.forEach((place) => place());
    },
    dispose() {
      gone = true;
      cleanups.forEach((fn) => fn());
      pins.clear();
      env.dispose();
      pmrem.dispose();
      key.shadow.map?.dispose();
      contacts.forEach((c) => c.dispose());
      for (const x of [depth, blur, plane]) x.dispose();
    },
  };
}
