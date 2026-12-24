// The 3D kit's page side. Nothing here imports three at run time, so a page paints its text first; the scene module and
// three arrive together afterwards. Scene side: ./three. How to use it: KIT.md.
import { lazy, Suspense, useEffect, useState, type MutableRefObject, type ReactNode } from "react";
import { cn } from "../../../lib/utils";
import type { Studio } from "./studio";

export type { Studio };

export interface KitScene<Api = unknown> {
  /** Seconds since the scene became visible (0 throughout under reduced motion), and seconds since the last frame. */
  update: (t: number, dt: number) => void;
  api?: Api;
  dispose?: () => void;
}
export type SceneBuilder<Api = unknown> = (s: Studio) => KitScene<Api> | Promise<KitScene<Api>>;

export interface StageProps<Api> {
  /** `() => import("./scene")`: a module whose default export builds the scene. */
  scene: () => Promise<{ default: SceneBuilder<Api> }>;
  /** Give it a size here or in your style.css (`position` may be relative, absolute, sticky or fixed). */
  className?: string;
  /** Shown while loading, and for good when WebGL is missing or the scene fails. */
  fallback?: ReactNode;
  onReady?: () => void;
  apiRef?: MutableRefObject<Api | null>;
  /** HTML over the canvas. */
  children?: ReactNode;
}

const StageCanvas = lazy(() => import("./canvas")) as unknown as <Api>(
  p: StageProps<Api> & { onState: (s: "ready" | "fallback") => void },
) => ReactNode;

let webgl: boolean | undefined;
function hasWebgl() {
  if (webgl !== undefined) return webgl;
  const gl = document.createElement("canvas").getContext("webgl2");
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return (webgl = !!gl);
}

/** One live 3D scene with HTML over it. `data-stage` on its element says loading, ready or fallback. */
export function Stage<Api = unknown>({ className, children, ...props }: StageProps<Api>) {
  const [state, setState] = useState<"loading" | "ready" | "fallback">("loading");
  // The canvas mounts after the page's first paint.
  const [mount, setMount] = useState(false);
  useEffect(() => {
    if (hasWebgl()) setMount(true);
    else setState("fallback");
  }, []);
  const { fallback, onReady } = props;
  return (
    <div className={cn("relative isolate", className)} data-stage={state}>
      {fallback && state !== "ready" && (
        <div className="absolute inset-0" aria-hidden="true">
          {fallback}
        </div>
      )}
      {mount && state !== "fallback" && (
        <Suspense fallback={null}>
          <StageCanvas
            {...props}
            onState={(s) => {
              setState(s);
              if (s === "ready") onReady?.();
            }}
          />
        </Suspense>
      )}
      {children}
    </div>
  );
}

/** How far the page has scrolled through a tall section that holds a sticky stage: 0 when its top meets the top of the
 *  window, 1 when its bottom meets the bottom. Call it inside a scene's `update`. */
export function scrollProgress(section: Element) {
  const r = section.getBoundingClientRect();
  return Math.min(1, Math.max(0, -r.top / Math.max(r.height - window.innerHeight, 1)));
}

/** Eased 0..1 as `v` goes from `a` to `b`: cuts one scroll or time value into overlapping moves. */
export function span(v: number, a: number, b: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

