// The one 3D moment under the projects: built when the page comes near it, stopped off screen (the Stage does that), and
// a picture for reduced motion and for a page without WebGL.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Stage, type StageProps } from "../kit";

/** `early`: build it as soon as the page stands still, however far away it is, so that never happens in the middle of a scroll. */
export function Moment({ scene, still, early, className = "", children }: { scene: StageProps<unknown>["scene"]; still: string; early?: boolean; className?: string; children?: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const watch = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "100% 0px" });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!early || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let quiet = 0;
    const wait = () => {
      clearTimeout(quiet);
      quiet = window.setTimeout(() => setNear(true), 500);
    };
    wait();
    window.addEventListener("scroll", wait, { passive: true });
    return () => {
      clearTimeout(quiet);
      window.removeEventListener("scroll", wait);
    };
  }, [early]);
  // shortcut: as in shared-b/moment.tsx, a stage the page jumped to can take itself for off screen and never draw; moving it
  // away for a moment makes it look again. Drop this once three-canvas.tsx reads the last visibility report, not the first.
  useEffect(() => {
    if (!near) return;
    const again = setInterval(() => {
      const stage = box.current?.querySelector<HTMLElement>("[data-stage]");
      if (!stage || stage.dataset.stage !== "loading") return clearInterval(again);
      const r = stage.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) return;
      stage.style.transform = "translateX(-300vw)";
      setTimeout(() => (stage.style.transform = ""), 120);
    }, 1500);
    return () => clearInterval(again);
  }, [near]);
  const picture = <img src={still} alt="" loading="lazy" />;
  return (
    <div ref={box} className={`sa-moment ${className}`} aria-hidden="true">
      {near ? (
        <Stage className="sa-moment-stage" scene={scene} fallback={picture}>
          {children}
        </Stage>
      ) : (
        picture
      )}
    </div>
  );
}
