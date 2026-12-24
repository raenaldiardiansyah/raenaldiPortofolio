// The one live 3D scene further down the page. It is built when the reader comes near it; the kit stops drawing it off
// screen. `still` stands in for it without WebGL.
import { useEffect, useRef, useState } from "react";
import { Stage, type StageProps } from "../kit";

export function Moment({ scene, still, className }: { scene: StageProps<unknown>["scene"]; still: string; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && (setNear(true), watch.disconnect()), { rootMargin: "900px 0px" });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  // shortcut: ThreeCanvas reads the first of several visibility reports, so a stage the page jumped to can take itself
  // for off screen and never draw. Moving it away for a moment makes it look again; drop this once three-canvas.tsx reads the last.
  useEffect(() => {
    if (!near) return;
    const again = setInterval(() => {
      const stage = box.current?.querySelector<HTMLElement>("[data-stage]");
      if (!stage || stage.dataset.stage !== "loading") return clearInterval(again);
      const r = stage.getBoundingClientRect();
      if (r.top > window.innerHeight || r.bottom < 0) return;
      stage.style.transform = "translateX(-300vw)";
      setTimeout(() => (stage.style.transform = ""), 120);
    }, 1500);
    return () => clearInterval(again);
  }, [near]);
  return (
    <div ref={box} className={`moment ${className}`} aria-hidden="true">
      {near && <Stage scene={scene} className="moment-stage" fallback={<img src={still} alt="" loading="lazy" />} />}
    </div>
  );
}
