import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Boxes, Pause, Play, Route } from "lucide-react";
import ModelViewer from "./model-viewer";
import { ThreeCanvas } from "./three/three-canvas";
import { SceneSkeleton } from "./three/scene-skeleton";
import { Switch } from "./ui/switch";
import { useLang } from "../lib/lang";
import { GREY, SIGNAL, navigationScene, type NavControl, type NavStats } from "./three/scenes";

// The legend and readouts use the scene's own colours, so they match it on any page theme.
const grey = `#${GREY.getHexString()}`;
const signal = `#${SIGNAL.getHexString()}`;

type View = "hardware" | "navigation";
const VIEWS: { id: View; label: { en: string; id: string }; icon: ReactNode }[] = [
  { id: "hardware", label: { en: "Hardware", id: "Perangkat keras" }, icon: <Boxes className="size-4" aria-hidden="true" /> },
  { id: "navigation", label: { en: "Navigation", id: "Navigasi" }, icon: <Route className="size-4" aria-hidden="true" /> },
];

/**
 * The robot two ways: its hardware taken apart, and its navigation loop running (LiDAR SLAM building the
 * map while pure pursuit steers along the route). Tabs switch between them; only the open one is on the GPU.
 * In both, a switch hitches a cart of goods behind the robot or lets it go.
 */
export function RobotViews({ model }: { model: { label: string } }) {
  const { lang, t } = useLang();
  const [towing, setTowing] = useState(false);
  const [view, setView] = useState<View>("hardware");
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  // Left and right move between the tabs, as in any tab list.
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (VIEWS.findIndex((v) => v.id === view) + step + VIEWS.length) % VIEWS.length;
    setView(VIEWS[next].id);
    tabs.current[next]?.focus();
  };

  return (
    <figure>
      <div className="border border-b-0 sm:flex sm:justify-between">
        <div
          role="tablist"
          aria-label={t("How to look at the robot", "Cara melihat robot")}
          onKeyDown={onKey}
          className="grid grid-cols-2 sm:flex"
        >
          {VIEWS.map((v, i) => {
            const on = v.id === view;
            return (
              <button
                key={v.id}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                id={`robot-tab-${v.id}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={`robot-panel-${v.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setView(v.id)}
                className={`relative inline-flex h-11 cursor-pointer items-center justify-center gap-2 px-5 text-sm transition-colors duration-150 ${
                  on ? "text-background" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {on && (
                  <motion.span
                    layoutId="robot-view"
                    aria-hidden="true"
                    className="absolute inset-0 bg-foreground"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.4 }}
                  />
                )}
                <span className="relative inline-flex items-center gap-2">
                  {v.icon}
                  {v.label[lang]}
                </span>
              </button>
            );
          })}
        </div>
        <label className="flex h-11 cursor-pointer items-center justify-between gap-3 border-t px-4 text-sm sm:border-t-0">
          {t("Tow a cart", "Derek troli")}
          <Switch checked={towing} onCheckedChange={setTowing} className="data-[state=checked]:bg-signal" />
        </label>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          id={`robot-panel-${view}`}
          role="tabpanel"
          aria-labelledby={`robot-tab-${view}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {view === "hardware" ? <ModelViewer label={model.label} towing={towing} /> : <NavigationView towing={towing} />}
        </motion.div>
      </AnimatePresence>

      {/* The hardware view needs no caption; the navigation one says it is a simulation, not a recording. */}
      {view !== "hardware" && (
        <figcaption className="max-w-2xl pt-3 text-sm leading-relaxed text-muted-foreground">
          {t(
            "The navigation loop on the robot's own SLAM map of a building corridor: the LiDAR uncovers the map while pure pursuit steers towards a goal point on the route. The drive is simulated on the recorded map, not a recording. Drag to turn the view.",
            "Loop navigasi di atas peta SLAM koridor gedung yang dibuat robot ini sendiri: LiDAR membuka peta sementara pure pursuit mengarahkan robot ke titik tujuan di rute. Perjalanannya simulasi di atas peta hasil rekaman, bukan rekaman. Geser untuk memutar tampilan.",
          )}
        </figcaption>
      )}
    </figure>
  );
}

function NavigationView({ towing }: { towing: boolean }) {
  const { t } = useLang();
  const still = useReducedMotion() ?? false;
  const [paused, setPaused] = useState(false);
  const [stats, setStats] = useState<NavStats>({ mapped: 0, curvature: 0, progress: 0 });
  // Seen from above with the aisle running left to right, a positive curvature turns the robot to its right.
  // The scene reads `paused` and `towing` every frame and reports a few times a second; one object for the life of the view.
  const control = useRef<NavControl>({ paused: false, towing, report: setStats }).current;
  control.towing = towing;
  const setup = useMemo(() => navigationScene(control), [control]);

  const toggle = () => {
    control.paused = !paused;
    setPaused(!paused);
  };
  const pct = Math.round(stats.mapped * 100);

  return (
    <div className="relative aspect-[4/5] w-full border bg-card md:aspect-video md:max-h-[calc(100svh-7rem)]">
      <ThreeCanvas setup={setup} className="absolute inset-0" skeleton={<SceneSkeleton kind="map" />} />

      {/* Readouts: what the robot knows right now. */}
      <dl className="pointer-events-none absolute left-3 top-3 w-44 space-y-2 border bg-background/90 p-3 text-xs">
        <div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t("SLAM map", "Peta SLAM")}</dt>
            <dd className="tabular-nums">{pct}%</dd>
          </div>
          <div className="mt-1 h-1" style={{ background: `${grey}40` }} aria-hidden="true">
            <div className="h-full" style={{ width: `${pct}%`, background: signal }} />
          </div>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{t("Route", "Rute")}</dt>
          <dd className="tabular-nums">{Math.round(stats.progress * 100)}%</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">{t("Steering", "Kemudi")}</dt>
          <dd className="tabular-nums">
            {Math.abs(stats.curvature) < 0.02
              ? t("straight", "lurus")
              : `${stats.curvature > 0 ? t("right", "kanan") : t("left", "kiri")} ${Math.abs(stats.curvature).toFixed(2)}`}
          </dd>
        </div>
      </dl>

      {!still && (
        <button
          type="button"
          onClick={toggle}
          aria-label={paused ? t("Play the simulation", "Jalankan simulasi") : t("Pause the simulation", "Jeda simulasi")}
          className="absolute right-3 top-3 inline-flex size-11 cursor-pointer items-center justify-center border bg-background transition-colors hover:border-foreground"
        >
          {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
        </button>
      )}

      {/* Legend: a shape and a word for every mark, so colour is never the only cue. */}
      <ul className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap gap-x-3 gap-y-1.5 border bg-background/90 px-3 py-2 text-xs text-muted-foreground sm:right-auto">
        <Key label={t("Route", "Rute")}>
          <line x1="1" y1="6" x2="13" y2="6" stroke={grey} strokeWidth="1.5" />
        </Key>
        <Key label={t("Lookahead", "Jarak pandang")}>
          <circle cx="7" cy="6" r="4.5" fill="none" stroke={signal} strokeWidth="1.2" />
        </Key>
        <Key label={t("Goal", "Titik tujuan")}>
          <circle cx="7" cy="6" r="2.5" fill={signal} />
        </Key>
        <Key label={t("Map points", "Titik peta")}>
          <circle cx="3" cy="4" r="1" fill={grey} />
          <circle cx="7" cy="8" r="1" fill={grey} />
          <circle cx="11" cy="5" r="1" fill={signal} />
        </Key>
      </ul>
    </div>
  );
}

function Key({ label, children }: { label: string; children: ReactNode }) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <svg width="14" height="12" viewBox="0 0 14 12" aria-hidden="true">
        {children}
      </svg>
      {label}
    </li>
  );
}
