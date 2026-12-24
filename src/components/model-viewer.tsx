import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { SceneSkeleton } from "./three/scene-skeleton";
import { useLang } from "../lib/lang";
import { Maximize2 } from "lucide-react";

// Radians per second of idle spin. Negative turns the side facing the viewer towards the left.
const IDLE_SPEED = -0.35;
const KEY_STEP = Math.PI / 12;
// Seconds between one assembly stage and the next starting to move.
const STAGE_GAP = 0.11;
// Spring that moves each piece: stiffness and damping (slightly under critical, so pieces settle with a small give).
const STIFFNESS = 80;
const DAMPING = 2 * 0.78 * Math.sqrt(STIFFNESS);
// How long the pointer must rest, without moving at all, on a taken-apart view before it assembles.
const STILL_MS = 5000;
// Where the section line waits while no pointer is on the model, in normalised screen x: just past the right edge.
const CUT_AWAY = 1.05;

type Mode = "parts" | "expanded";

// The component names the model carries, in Indonesian. Names that read the same in both are left out.
const PART_ID: Record<string, string> = {
  Chassis: "Sasis",
  "Tow hitch": "Pengait derek",
  "motor-driven pin": "pin digerakkan motor",
  "Tow bar": "Batang derek",
  Cart: "Troli",
  "warehouse roll cage": "troli sangkar gudang",
  Goods: "Barang",
  "Caster wheel ×2": "Roda kastor ×2",
  "Drive wheel ×2": "Roda penggerak ×2",
  "DC motor ×2": "Motor DC ×2",
  "with encoder": "dengan encoder",
  "12 V battery ×2": "Baterai 12 V ×2",
  "in series, 24 V to the motors": "seri, 24 V ke motor",
  "12 V battery": "Baterai 12 V",
  "controller supply": "catu daya kontroler",
  "Controller PCB": "PCB kontroler",
  "runs ROS 2": "menjalankan ROS 2",
  "Motor driver ×2": "Driver motor ×2",
  "Battery bay lid": "Tutup ruang baterai",
  Mast: "Tiang",
  "40 × 40 mm profile": "profil 40 × 40 mm",
  "Kinect camera": "Kamera Kinect",
  "2D LiDAR": "LiDAR 2D",
  Body: "Bodi",
  "on an acrylic chassis plate": "di atas pelat sasis akrilik",
  "Gear motor ×2": "Motor gearbox ×2",
  "TT gear motor ×4": "Motor gearbox TT ×4",
  "Line sensor ×3": "Sensor garis ×3",
  "Wheel encoder ×2": "Encoder roda ×2",
  "Wheel ×4": "Roda ×4",
  illustration: "ilustrasi",
  "Motor driver": "Driver motor",
  "Buck converter": "Konverter buck",
  "LM2596, 3S to 5 V": "LM2596, 3S ke 5 V",
  "LM2596, 3S to 5 V for the ESP32 and motors": "LM2596, 3S ke 5 V untuk ESP32 dan motor",
  "pack protection": "proteksi baterai",
  "Battery holder": "Dudukan baterai",
  "18650 ×3 in series (3S)": "18650 ×3 seri (3S)",
  "Power switch": "Saklar daya",
  Lid: "Tutup",
  "load cell amplifier": "penguat load cell",
  "Payload plate": "Pelat muatan",
};

export type ModelId = "amr" | "mini-agv-line-follower" | "mini-agv-remote-control";

// Each model's builder, loaded with three.js only when a viewer of it mounts.
const load = (model: ModelId) =>
  model === "amr"
    ? import("./three/amr-model").then((m) => m.buildAmr)
    : import("./three/mini-agv-model").then(
        (m) => () => m.buildMiniAgv(model === "mini-agv-line-follower" ? "line-follower" : "remote-control"),
      );

/**
 * A robot in 3D, built in code (amr-model.ts, mini-agv-model.ts), shown taken apart with each component named. A click
 * or tap assembles it stage by stage and another takes it apart, and a pointer resting perfectly still on it for 5 s
 * assembles it too. While it is assembled, a hovering mouse (or a finger held on it) cuts its shell open: right of the
 * pointer the shell is only blue edges, and the parts inside are named. The corner button opens a large view to orbit and zoom into, which assembles the same way. While
 * `towing` (the AMR only), a cart is hitched behind it. three.js is loaded only when a viewer mounts, so pages without
 * it do not pay for it.
 */
export default function ModelViewer({ label, model = "amr", towing = false }: { label: string; model?: ModelId; towing?: boolean }) {
  const { t } = useLang();
  const amr = model === "amr";
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  return (
    <>
      <ModelStage
        label={label}
        mode="parts"
        model={model}
        towing={amr && towing}
        onActivate={() => {
          opener.current = document.activeElement as HTMLElement | null;
          setOpen(true);
        }}
      />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          // Opened from code, so the dialog has no trigger of its own to hand the focus back to.
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            opener.current?.focus();
          }}
          className="w-[94vw] max-w-6xl gap-0 rounded-none p-0 sm:rounded-none"
        >
          <DialogTitle className="sr-only">{label}</DialogTitle>
          <DialogDescription className="sr-only">
            {t(
              "Click to assemble the robot or take it apart, or rest the pointer on it for 5 seconds. Drag to orbit, scroll to zoom in on a part.",
              "Klik untuk merakit atau membongkar robot, atau diamkan kursor di atasnya selama 5 detik. Geser untuk memutar, gulir untuk memperbesar satu bagian.",
            )}
          </DialogDescription>
          {open && <ModelStage label={label} mode="expanded" model={model} towing={amr && towing} />}
          <p className="border-t px-5 py-3 text-sm leading-relaxed text-muted-foreground">
            {amr
              ? t(
                  "Click, or rest the pointer still for 5 s, to assemble; click again to take it apart. While it is assembled, hover to see inside. Drag to orbit and scroll over a part to zoom in on it. Drawn in code from the robot's dimensions. Small parts such as the gear trains, and the cart, are illustrations, not measured drawings.",
                  "Klik, atau diamkan kursor 5 detik, untuk merakit; klik lagi untuk membongkar. Saat terakit, arahkan kursor untuk melihat isinya. Geser untuk memutar dan gulir di atas satu bagian untuk memperbesarnya. Digambar lewat kode dari ukuran robotnya. Bagian kecil seperti roda gigi, dan trolinya, adalah ilustrasi, bukan gambar terukur.",
                )
              : t(
                  "Click, or rest the pointer still for 5 s, to assemble; click again to take it apart. While it is assembled, hover to see inside. Drag to orbit and scroll over a part to zoom in on it. Drawn in code from photos of the car. The PCB inside is an illustration: the board's KiCad layout has not been drawn yet, so it shows where the modules would sit, not a real layout.",
                  "Klik, atau diamkan kursor 5 detik, untuk merakit; klik lagi untuk membongkar. Saat terakit, arahkan kursor untuk melihat isinya. Geser untuk memutar dan gulir di atas satu bagian untuk memperbesarnya. Digambar lewat kode dari foto mobilnya. PCB di dalamnya adalah ilustrasi: layout KiCad papannya belum digambar, jadi ini menunjukkan letak modulnya, bukan layout yang sebenarnya.",
                )}
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}

function ModelStage({
  label,
  mode,
  model,
  towing,
  onActivate,
}: {
  label: string;
  mode: Mode;
  model: ModelId;
  towing: boolean;
  onActivate?: () => void;
}) {
  const { lang, t } = useLang();
  const hostRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const activateRef = useRef(onActivate);
  activateRef.current = onActivate;
  // Read by the running scene, so neither towing nor the language rebuilds the model.
  const towRef = useRef(towing);
  towRef.current = towing;
  const langRef = useRef(lang);
  const relabelRef = useRef(() => {});
  useEffect(() => {
    langRef.current = lang;
    relabelRef.current();
  }, [lang]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      let THREE: typeof import("three");
      let RoomEnvironment: typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment;
      let OrbitControls: typeof import("three/examples/jsm/controls/OrbitControls.js").OrbitControls;
      let build: Awaited<ReturnType<typeof load>>;
      try {
        [THREE, { RoomEnvironment }, { OrbitControls }, build] = await Promise.all([
          import("three"),
          import("three/examples/jsm/environments/RoomEnvironment.js"),
          import("three/examples/jsm/controls/OrbitControls.js"),
          load(model),
        ]);
      } catch {
        if (!disposed) setState("error");
        return;
      }
      if (disposed) return;
      const amr = await build();
      // The Mini AGV is a quarter the AMR's size: closer zoom, and its small parts still cast shadows.
      const small = model !== "amr";
      if (disposed) {
        amr.dispose();
        return;
      }

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      // Phones have dense screens and small GPUs: 1.5× is still sharp there and draws far fewer pixels.
      const touch = window.matchMedia("(pointer: coarse)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, touch ? 1.5 : 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.9;
      renderer.shadowMap.enabled = true;
      renderer.localClippingEnabled = true; // for the section through the shell
      // On a phone the shadow pass is a third of each frame; the robot turns slowly, so every third frame is enough.
      renderer.shadowMap.autoUpdate = !touch;
      let shadowFrame = 0;
      renderer.domElement.setAttribute("aria-hidden", "true");
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.6;
      // Unmounting must free the GL context and the model's textures.
      const release = () => {
        amr.dispose();
        pmrem.dispose();
        renderer.forceContextLoss();
        renderer.dispose();
        renderer.domElement.remove();
      };
      cleanup = release;

      const camera = new THREE.PerspectiveCamera(30, 1, small ? 0.005 : 0.02, 50);
      const key = new THREE.DirectionalLight(0xffffff, 1.6);
      key.position.set(1.2, 5, 2);
      key.castShadow = true;
      key.shadow.mapSize.setScalar(touch ? 1024 : 2048);
      key.shadow.radius = 5;
      key.shadow.bias = -0.0004;
      key.shadow.normalBias = 0.002;
      scene.add(key);
      // A cool light from behind picks out the edges of the dark parts.
      const rim = new THREE.DirectionalLight(0xbfd4ff, 0.9);
      rim.position.set(-2, 2.5, -3);
      scene.add(rim);

      const turntable = new THREE.Group();
      const root = new THREE.Group();
      turntable.add(root);
      scene.add(turntable);
      for (const p of amr.pieces) root.add(p.object);
      // Every caster is drawn a second time for the shadow map; parts smaller than a few centimetres cast nothing
      // visible, so only the larger ones do.
      root.traverse((o) => {
        const mesh = o as InstanceType<typeof THREE.Mesh>;
        if (!mesh.isMesh) return;
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        mesh.castShadow = mesh.geometry.boundingSphere!.radius > (small ? 0.008 : 0.03);
        mesh.receiveShadow = true;
      });
      // The section: a plane through the eye along a vertical screen line, so the cut always draws as a straight line.
      // Each shell mesh is clipped where it is both right of that line and above its piece's solid base.
      const keepLeft = new THREE.Plane();
      const keepRight = new THREE.Plane();
      const bases: { plane: InstanceType<typeof THREE.Plane>; sign: 1 | -1; above: number }[] = [];
      const edgeMaterials: InstanceType<typeof THREE.LineBasicMaterial>[] = [];
      const shells: { mesh: InstanceType<typeof THREE.Mesh>; edges: InstanceType<typeof THREE.LineBasicMaterial> }[] = [];
      for (const p of amr.pieces) {
        if (!p.shell) continue;
        const { above, keep } = p.shell;
        const under = new THREE.Plane(new THREE.Vector3(0, -1, 0));
        const over = new THREE.Plane(new THREE.Vector3(0, 1, 0));
        bases.push({ plane: under, sign: 1, above }, { plane: over, sign: -1, above });
        const edges = new THREE.LineBasicMaterial({ color: 0x2f7de0, transparent: true, opacity: 0.6, clippingPlanes: [keepRight, over] });
        edgeMaterials.push(edges);
        p.object.traverse((o) => {
          const mesh = o as InstanceType<typeof THREE.Mesh>;
          const original = mesh.material as InstanceType<typeof THREE.Material>;
          if (!mesh.isMesh || keep?.includes(original)) return;
          // A copy, since pieces that stay whole share the original.
          const cut = original.clone();
          cut.side = THREE.DoubleSide;
          cut.clippingPlanes = [keepLeft, under];
          cut.clipIntersection = cut.clipShadows = true;
          mesh.material = cut;
          shells.push({ mesh, edges });
        });
      }
      // The shell's edges, made the first time they are needed.
      let outlines: InstanceType<typeof THREE.LineSegments>[] | undefined;
      const outline = () =>
        shells.map(({ mesh, edges }) => {
          const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 28), edges);
          mesh.add(lines);
          return lines;
        });
      // Compiling the shaders in the background (where the browser can) keeps the first frame from stalling the page.
      await renderer.compileAsync(scene, camera);
      if (disposed) return;
      // Rest the assembled robot on the floor, centred on the turntable.
      const span = (list: typeof amr.pieces) => list.reduce((b, p) => b.expandByObject(p.object), new THREE.Box3());
      const alone = amr.pieces.filter((p) => !p.cart);
      const box = span(alone);
      const centre = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      root.position.set(-centre.x, -box.min.y, -centre.z);
      turntable.updateMatrixWorld(true);
      // Solid bases are level and the model only turns about the vertical, so their heights are set once.
      for (const b of bases) b.plane.constant = b.sign * (b.above - box.min.y);
      // A part whose middle is inside the shell is one the section uncovers.
      const inside = span(amr.pieces.filter((p) => p.shell));

      // Each piece moves along a curve from where it sits, past `via`, to `offset`, driven by its own spring.
      const lastStage = Math.max(...amr.pieces.map((p) => p.stage));
      const labelLayer = document.createElement("div");
      labelLayer.className = "pointer-events-none absolute inset-0 overflow-hidden";
      labelLayer.setAttribute("aria-hidden", "true");
      // Called out as on an exploded drawing: a dot on the part, and a thin line out to its name at the side.
      // Both only ever change their transform, so a phone moves them without painting anything again.
      const mark = (cls: string) => {
        const el = document.createElement("div");
        el.className = `absolute left-0 top-0 will-change-transform ${cls}`;
        return labelLayer.appendChild(el);
      };
      host.appendChild(labelLayer);
      const cutLine = mark("inset-y-0 w-px opacity-0");
      cutLine.innerHTML =
        '<div class="absolute inset-y-8 left-0 border-l border-dashed border-signal/70"></div>' +
        ["top-2", "bottom-2"].map((at) => `<span class="absolute ${at} left-0 -translate-x-1/2 font-mono text-xs text-signal">A</span>`).join("");
      const pieces = amr.pieces.map((part) => {
        const anchor = new THREE.Box3().setFromObject(part.object).getCenter(new THREE.Vector3());
        const hidden = !part.shell && !part.cart && inside.containsPoint(anchor);
        root.worldToLocal(anchor);
        let tag: HTMLDivElement | undefined, line: HTMLDivElement | undefined, dot: HTMLDivElement | undefined;
        if (part.label) {
          line = mark("-mt-px h-px w-px origin-left bg-signal/50");
          dot = mark("-ml-[3px] -mt-[3px] size-1.5 rounded-full bg-signal");
          tag = mark(
            `whitespace-nowrap bg-background/85 px-1.5 py-0.5 leading-tight text-foreground ${mode === "expanded" ? "text-xs" : "text-xs lg:text-[13px]"}`,
          );
        }
        return {
          ...part,
          end: new THREE.Vector3(...part.offset),
          mid: new THREE.Vector3(...(part.via ?? part.offset.map((v) => v / 2))),
          anchor,
          hidden,
          named: 0, // how far its name is faded in by the section
          // The view opens with the pieces flying in from further out.
          value: 1.5,
          speed: 0,
          tag,
          line,
          dot,
          tagX: NaN, // where the name is now; it glides to its place in the column
          tagY: 0,
          tagWidth: 0,
          tagHeight: 0,
        };
      });
      // On a phone the inline view has room for the names only; the large view carries the details.
      let brief = false;
      const relabel = () => {
        const name = (text: string) => (langRef.current === "id" ? (PART_ID[text] ?? text) : text);
        for (const p of pieces) {
          if (!p.tag) continue;
          p.tag.textContent = name(p.label!);
          if (p.detail && !brief) {
            const detail = document.createElement("span");
            detail.className = "block text-muted-foreground";
            detail.textContent = name(p.detail);
            p.tag.appendChild(detail);
          }
          p.tagWidth = p.tagHeight = 0; // measured again
        }
      };
      relabel();
      relabelRef.current = relabel;
      // Quadratic curve through `mid`; past 1 it carries on along the last direction, so overshoot stays smooth.
      const along = (p: (typeof pieces)[number], v: number, out: InstanceType<typeof THREE.Vector3>) => {
        const t = Math.max(v, 0);
        return out
          .copy(p.mid)
          .multiplyScalar(2 * t * (1 - t))
          .addScaledVector(p.end, t * t);
      };

      // Frame the taken-apart robot, so pieces never leave the picture while it turns: once on its own, and once with
      // the cart, when the pair turns about its own middle. `shift` moves the model there along its length.
      turntable.updateMatrixWorld(true);
      const shifts = [0, -span(amr.pieces).getCenter(new THREE.Vector3()).x];
      for (const p of pieces) {
        along(p, 1, p.object.position);
        p.update?.(1, 0);
      }
      turntable.updateMatrixWorld(true);
      const frames = [alone, amr.pieces].map((list, i) => {
        const b = span(list).translate(new THREE.Vector3(shifts[i], 0, 0));
        const reach = Math.max(Math.abs(b.min.x), Math.abs(b.max.x), Math.abs(b.min.z), Math.abs(b.max.z));
        return { height: b.max.y, radius: reach * 1.05, shift: shifts[i], home: 0 };
      });
      for (const p of pieces) p.object.position.set(0, 0, 0);
      const frameHeight = frames[0].height; // the mast is taller than anything on the cart
      const radius = frames[1].radius;
      // The cart grows from, and shrinks into, a spot on the floor under its middle.
      const cartFoot = span(amr.pieces.filter((p) => p.cart)).getCenter(new THREE.Vector3());
      root.worldToLocal(cartFoot);
      cartFoot.y = 0;

      const floor = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.8, 64), new THREE.ShadowMaterial({ opacity: 0.26 }));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      scene.add(floor);
      key.shadow.camera.left = key.shadow.camera.bottom = -radius * 1.6;
      key.shadow.camera.right = key.shadow.camera.top = radius * 1.6;
      key.shadow.camera.updateProjectionMatrix();

      const lookY = frameHeight * 0.46;
      const projected = new THREE.Vector3();
      const eye = new THREE.Vector3();
      const ray = new THREE.Vector3();
      const normal = new THREE.Vector3();
      const controls = mode === "expanded" ? new OrbitControls(camera, renderer.domElement) : null;
      let framed = false;
      // How far the cart is in, 0 to 1, and the camera distance that frames the robot with that much of it.
      let tow = towRef.current ? 1 : 0;
      const homeNow = () => THREE.MathUtils.lerp(frames[0].home, frames[1].home, tow);
      const place = (d: number) => {
        camera.position.set(0, frameHeight * 0.5 + d * 0.3, d);
        camera.lookAt(0, lookY, 0);
        camera.updateMatrixWorld();
      };
      // Frame the whole model from slightly above, whatever the box's proportions.
      const fit = () => {
        const { clientWidth: w, clientHeight: h } = host;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        if (controls && framed) return; // keep the viewer's own orbit and zoom
        // Closest distance at which every point the turning robot can reach (a cylinder of `radius`) stays in view;
        // near pieces swing towards the camera and grow, so a plain bounding-box fit cuts them off.
        const fits = (d: number, radius: number) => {
          place(d);
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            for (const y of [0, frameHeight]) {
              projected.set(Math.cos(a) * radius, y, Math.sin(a) * radius).project(camera);
              if (Math.abs(projected.x) > 0.96 || Math.abs(projected.y) > 0.94) return false;
            }
          }
          return true;
        };
        for (const f of frames) {
          let near = 0.1, far = 50;
          for (let i = 0; i < 24; i++) {
            const mid = (near + far) / 2;
            if (fits(mid, f.radius)) far = mid;
            else near = mid;
          }
          f.home = far;
        }
        place(homeNow());
        if (controls) {
          controls.target.set(0, lookY, 0);
          controls.minDistance = small ? 0.04 : 0.12;
          controls.maxDistance = frames[1].home * 2;
          controls.update();
        }
        framed = true;
      };
      fit();
      const resize = new ResizeObserver(fit);
      resize.observe(host);

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let resume = 0;
      if (controls) {
        controls.enableDamping = true;
        controls.zoomToCursor = true; // scrolling over a gearbox zooms into the gearbox
        controls.screenSpacePanning = true;
        controls.maxPolarAngle = Math.PI * 0.49; // stay above the floor
        controls.autoRotate = !reduceMotion;
        controls.autoRotateSpeed = 0.8;
        controls.addEventListener("start", () => {
          controls.autoRotate = false;
          clearTimeout(resume);
        });
        // Turning resumes after a pause, unless the viewer has zoomed in to look at something.
        controls.addEventListener("end", () => {
          resume = window.setTimeout(() => (controls.autoRotate = !reduceMotion && controls.getDistance() > homeNow() * 0.8), 3000);
        });
      }

      // A click or tap (or Enter or Space) assembles the robot or takes it apart. So does resting the pointer on it,
      // perfectly still, for STILL_MS: any movement starts the count again. Leaving the panel takes it apart again.
      let toggled = false;
      let still = 0;
      const rest = () => {
        clearTimeout(still);
        still = window.setTimeout(() => (toggled = true), STILL_MS);
      };
      // Where the pointer asks for the section, or null while none does.
      let hover: number | null = null;
      // A finger hides the spot it cuts at, so only touch draws the section line; a mouse pointer shows it by itself.
      let byTouch = false;
      let cut = CUT_AWAY;
      const aim = (e: PointerEvent) => {
        const r = host.getBoundingClientRect();
        byTouch = e.pointerType === "touch";
        hover = onButton(e) ? null : ((e.clientX - r.left) / r.width) * 2 - 1;
      };
      const onButton = (e: Event) => !!(e.target as Element).closest("button");
      turntable.rotation.y = mode === "expanded" ? 0 : -0.6;
      let dragging = false;
      let lastX = 0;
      let pressAt = { x: 0, y: 0 };
      let pressedAt = 0;
      let idleAfter = 0;
      const pause = () => (idleAfter = performance.now() + 2500);

      const enter = (e: PointerEvent) => {
        if (e.pointerType !== "touch") rest();
      };
      const leave = (e: PointerEvent) => {
        hover = null;
        clearTimeout(still);
        // Lifting a finger also counts as leaving, and must not undo the tap that assembled the robot.
        if (mode === "parts" && e.pointerType !== "touch") toggled = false;
      };
      const down = (e: PointerEvent) => {
        if (onButton(e)) return;
        aim(e);
        pressAt = { x: e.clientX, y: e.clientY };
        pressedAt = e.timeStamp;
        if (controls) return;
        dragging = true;
        lastX = e.clientX;
        host.setPointerCapture(e.pointerId);
      };
      const move = (e: PointerEvent) => {
        if (e.pointerType !== "touch" && (e.movementX || e.movementY)) rest();
        aim(e);
        if (!dragging) return;
        turntable.rotation.y += ((e.clientX - lastX) / host.clientWidth) * Math.PI * 1.5;
        lastX = e.clientX;
        pause();
      };
      const up = (e: PointerEvent) => {
        if (e.pointerType === "touch") hover = null;
        if (onButton(e)) return;
        // A finger held down is looking inside, not tapping.
        const held = e.pointerType === "touch" && e.timeStamp - pressedAt > 500;
        const tap = !held && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) < 6;
        if (tap) {
          toggled = !toggled;
          clearTimeout(still); // a click decides; the resting pointer does not undo it
        }
        dragging = false;
        pause();
      };
      const cancel = () => {
        dragging = false;
        hover = null;
      };
      const keydown = (e: KeyboardEvent) => {
        if (onButton(e)) return;
        if (e.key === "Enter" || e.key === " ") {
          toggled = !toggled;
          e.preventDefault();
          return;
        }
        if (controls || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        e.preventDefault();
        turntable.rotation.y += e.key === "ArrowLeft" ? -KEY_STEP : KEY_STEP;
        pause();
      };
      host.addEventListener("pointerenter", enter);
      host.addEventListener("pointerleave", leave);
      host.addEventListener("pointerdown", down);
      host.addEventListener("pointermove", move);
      host.addEventListener("pointerup", up);
      host.addEventListener("pointercancel", cancel);
      host.addEventListener("keydown", keydown);

      let visible = true;
      const watch = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
      watch.observe(host);

      let target = -1;
      let towed = false;
      let changedAt = 0;
      let frame = 0;
      let last = performance.now();
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (!visible) return;

        const want = toggled ? 0 : 1;
        if (want !== target) {
          target = want;
          changedAt = now;
        }
        const t = now / 1000;
        const since = (now - changedAt) / 1000;
        const { clientWidth: w, clientHeight: h } = host;

        // The cart rolls up from behind and the pin drops; the view steps back to take it in. Letting go reverses it.
        const towTo = towRef.current ? 1 : 0;
        if (tow !== towTo || !towed) {
          const before = homeNow();
          tow += (towTo - tow) * (1 - Math.exp(-dt * 5));
          if (reduceMotion || Math.abs(towTo - tow) < 0.002) tow = towTo;
          root.position.x = THREE.MathUtils.lerp(frames[0].shift, frames[1].shift, tow) - centre.x;
          for (const p of pieces) p.tow?.(THREE.MathUtils.smoothstep(tow, 0.7, 1));
          if (controls) camera.position.sub(controls.target).multiplyScalar(homeNow() / before).add(controls.target);
          else place(homeNow());
          towed = true;
        }
        const grown = THREE.MathUtils.smoothstep(tow, 0, 0.5);

        pieces.forEach((p, i) => {
          // Assembling builds from the floor up; taking apart starts at the top.
          const order = target === 0 ? p.stage : lastStage - p.stage;
          if (reduceMotion) p.value = target;
          else if (since > order * STAGE_GAP) {
            for (let left = dt; left > 0; left -= 1 / 120) {
              const step = Math.min(left, 1 / 120);
              p.speed += (STIFFNESS * (target - p.value) - DAMPING * p.speed) * step;
              p.value += p.speed * step;
            }
          }
          const apart = Math.min(Math.max(p.value, 0), 1);
          along(p, p.value, p.object.position);
          if (!reduceMotion) p.object.position.y += Math.sin(t * 1.4 + i * 1.7) * size.y * 0.004 * apart;
          if (p.cart) {
            p.object.visible = grown > 0.01;
            p.object.scale.setScalar(Math.max(grown, 0.01));
            p.object.position.addScaledVector(cartFoot, 1 - grown);
            p.object.position.x -= (1 - tow) * 0.5;
          }
          p.update?.(apart, reduceMotion ? 0 : dt);
        });

        if (controls) controls.update();
        else if (!reduceMotion && !dragging && now > idleAfter) turntable.rotation.y += IDLE_SPEED * dt;
        turntable.updateMatrixWorld();

        // The section follows the pointer while the robot is whole, and slides off to the right otherwise.
        const whole = target === 0 && pieces.every((p) => p.value < 0.04);
        const cutTo = whole && hover !== null ? hover : CUT_AWAY;
        cut = reduceMotion ? cutTo : cut + (cutTo - cut) * (1 - Math.exp(-dt * 8));
        const cutting = cut < 1;
        camera.updateMatrixWorld();
        eye.setFromMatrixPosition(camera.matrixWorld);
        ray.set(cutting ? cut : 3, 0, 0.5).unproject(camera).sub(eye);
        normal.set(0, 1, 0).applyQuaternion(camera.quaternion).cross(ray).negate().normalize(); // to the right of the line
        keepRight.setFromNormalAndCoplanarPoint(normal, eye);
        keepLeft.setFromNormalAndCoplanarPoint(normal.negate(), eye);
        if (cutting) outlines ??= outline();
        outlines?.forEach((o) => (o.visible = cutting));
        cutLine.style.opacity = cutting && byTouch ? "1" : "0";
        cutLine.style.transform = `translateX(${(cut * 0.5 + 0.5) * w}px)`;

        // Labels follow their piece on screen and fade out as the robot closes up.
        // Zoomed in close, labels would crowd the part being looked at, so they fade out.
        const zoomFade = controls ? Math.max(0, Math.min(1, (controls.getDistance() / homeNow() - 0.45) / 0.2)) : 1;
        const narrow = w < 480;
        if (brief !== (narrow && mode === "parts")) {
          brief = !brief;
          relabel();
        }
        const placed: { p: (typeof pieces)[number]; x: number; y: number; at: number; h: number; right: boolean }[] = [];
        for (const p of pieces) {
          if (!p.tag) continue;
          projected.copy(p.anchor).add(p.object.position);
          root.localToWorld(projected).project(camera);
          // No label for an absent cart, or for a piece out of view or behind the camera.
          const shown =
            (!p.cart || towRef.current) && projected.z <= 1 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1;
          const uncovered = cutting && whole && p.hidden && projected.x > cut ? 1 : 0;
          p.named = reduceMotion ? uncovered : p.named + (uncovered - p.named) * (1 - Math.exp(-dt * 10));
          const opacity = shown
            ? Math.max(p.named, Math.min(1, (Math.min(p.value, 1) - 0.55) / 0.4)) * zoomFade * (p.cart ? grown : 1)
            : 0;
          p.tag.style.opacity = p.line!.style.opacity = p.dot!.style.opacity = String(opacity);
          if (!shown) {
            p.tagX = NaN;
            continue;
          }
          // Names that cannot be seen take no room in the columns while the robot is whole.
          if (whole && opacity < 0.01) {
            p.tagX = NaN;
            continue;
          }
          // The text only changes with the language, so its size is read once.
          p.tagWidth ||= p.tag.offsetWidth;
          const y = (-projected.y * 0.5 + 0.5) * h;
          const x = (projected.x * 0.5 + 0.5) * w;
          placed.push({ p, x, y, at: y, h: (p.tagHeight ||= p.tag.offsetHeight), right: x >= w / 2 });
        }
        // Names on the same side never stack on each other: each is pushed below the one above it (the first
        // below the top edge), then any pushed past the bottom edge are pushed back up, so the column stays inside.
        // Where there is a button in the corner, the right column starts below it.
        for (const side of [true, false]) {
          const column = placed.filter((l) => l.right === side).sort((a, b) => a.y - b.y);
          column.forEach((l, i) => {
            l.at = Math.max(l.at, i ? column[i - 1].at + (column[i - 1].h + l.h) / 2 + 3 : l.h / 2 + (side && (narrow || mode === "parts") ? 62 : 4));
          });
          for (let i = column.length - 1; i >= 0; i--) {
            const l = column[i], below = column[i + 1];
            l.at = Math.min(l.at, below ? below.at - (below.h + l.h) / 2 - 3 : h - l.h / 2 - 4);
          }
        }
        // Both columns stand clear of the model, as far as the panel allows.
        const gap = w * (whole ? 0.1 : 0.06); // names of uncovered parts also clear the shell around them
        const leftmost = Math.min(...placed.map((l) => l.x)) - gap;
        const rightmost = Math.max(...placed.map((l) => l.x)) + gap;
        const glide = reduceMotion ? 1 : 1 - Math.exp(-dt * 9);
        for (const { p, x, y, at, right } of placed) {
          const left = right ? Math.min(rightmost, w - p.tagWidth - 4) : Math.max(leftmost - p.tagWidth, 4);
          const step = Number.isNaN(p.tagX) ? 1 : glide;
          p.tagX = step === 1 ? left : p.tagX + (left - p.tagX) * step;
          p.tagY = step === 1 ? at : p.tagY + (at - p.tagY) * step;
          p.tag!.style.transform = `translate(${p.tagX}px, ${p.tagY}px) translateY(-50%)`;
          const end = p.tagX + p.tagWidth / 2 > x ? p.tagX : p.tagX + p.tagWidth;
          const dx = end - x, dy = p.tagY - y;
          p.line!.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(dy, dx)}rad) scaleX(${Math.hypot(dx, dy)})`;
          p.dot!.style.transform = `translate(${x}px, ${y}px)`;
        }
        if (touch) renderer.shadowMap.needsUpdate = shadowFrame++ % 3 === 0;
        renderer.render(scene, camera);
      };
      frame = requestAnimationFrame(tick);
      setState("ready");

      cleanup = () => {
        cancelAnimationFrame(frame);
        clearTimeout(resume);
        clearTimeout(still);
        resize.disconnect();
        watch.disconnect();
        controls?.dispose();
        host.removeEventListener("pointerenter", enter);
        host.removeEventListener("pointerleave", leave);
        host.removeEventListener("pointerdown", down);
        host.removeEventListener("pointermove", move);
        host.removeEventListener("pointerup", up);
        host.removeEventListener("pointercancel", cancel);
        host.removeEventListener("keydown", keydown);
        labelLayer.remove();
        scene.traverse((o) => {
          const mesh = o as InstanceType<typeof THREE.Mesh>;
          mesh.geometry?.dispose();
          if (mesh.isMesh && !Array.isArray(mesh.material)) mesh.material.dispose();
        });
        edgeMaterials.forEach((m) => m.dispose());
        release();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, [mode, model]);

  const hint =
    mode === "parts"
      ? t(
          "Shown taken apart with each component named. Click it, press Enter, or rest the pointer on it for 5 seconds to assemble it; click again to take it apart. While it is assembled, hover over it to see inside.",
          "Ditampilkan terbongkar dengan nama tiap komponen. Klik, tekan Enter, atau diamkan kursor di atasnya selama 5 detik untuk merakitnya; klik lagi untuk membongkarnya. Saat terakit, arahkan kursor ke atasnya untuk melihat isinya.",
        )
      : t(
          "Click or press Enter to assemble it or take it apart, or rest the pointer on it for 5 seconds. Drag to orbit, scroll to zoom.",
          "Klik atau tekan Enter untuk merakit atau membongkarnya, atau diamkan kursor di atasnya selama 5 detik. Geser untuk memutar, gulir untuk memperbesar.",
        );

  return (
    <div
      ref={hostRef}
      // A group in the panel, since it holds the button that opens the large view.
      role={mode === "parts" ? "group" : "img"}
      aria-label={`${label}. ${hint}`}
      tabIndex={0}
      data-view={mode === "parts" ? "robot" : undefined}
      className={`relative w-full select-none [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full ${
        mode === "expanded"
          ? "h-[78vh] cursor-grab touch-none bg-card active:cursor-grabbing"
          : "aspect-[4/5] cursor-pointer touch-pan-y border bg-card md:aspect-video md:max-h-[calc(100svh-7rem)]"
      }`}
    >
      {state === "loading" && <SceneSkeleton kind="robot" model={model} />}
      {mode === "parts" && (
        <button
          type="button"
          onClick={() => activateRef.current?.()}
          aria-label={t("Open a large view of the model", "Buka tampilan besar model ini")}
          className="absolute right-3 top-3 z-10 inline-flex size-11 cursor-pointer items-center justify-center border bg-background transition-colors hover:border-foreground"
        >
          <Maximize2 className="size-4" aria-hidden="true" />
        </button>
      )}
      {state === "error" && (
        <p className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
          {t("The 3D model could not be loaded.", "Model 3D tidak bisa dimuat.")}
        </p>
      )}
    </div>
  );
}
