// Hosts one kit scene: ThreeCanvas owns the renderer, the resize, the loop that stops off screen, and the clean-up.
import { useMemo, useRef } from "react";
import { ThreeCanvas, type SceneSetup } from "../../three/three-canvas";
import type { KitScene, StageProps } from "./index";
import { createStudio } from "./studio";

export default function StageCanvas<Api>({
  scene: load,
  apiRef,
  onState,
}: StageProps<Api> & { onState: (s: "ready" | "fallback") => void }) {
  const live = useRef({ apiRef, onState });
  live.current = { apiRef, onState };
  const loader = useRef(load);
  const setup = useMemo<SceneSetup>(
    () => (ctx) => {
      const studio = createStudio(ctx);
      let scene: KitScene<Api> | undefined;
      let gone = false;
      let t = 0;
      let frames = 0;
      const ready = (async () => {
        const { default: build } = await loader.current();
        const built = await build(studio.api);
        if (gone) return built.dispose?.();
        built.update(0, 0); // so the first shaders compiled are the ones the first frame needs
        await ctx.renderer.compileAsync(ctx.scene, ctx.camera);
        if (gone) return built.dispose?.();
        scene = built;
        if (live.current.apiRef) live.current.apiRef.current = built.api ?? null;
      })();
      ready.catch((e) => {
        if (gone) return;
        console.error(e);
        live.current.onState("fallback");
      });
      return {
        ready,
        update(_t, dt) {
          if (!scene) return;
          if (!ctx.reduceMotion) t += dt;
          studio.before(dt);
          scene.update(t, dt);
          studio.after();
          if (++frames === 2) live.current.onState("ready"); // the first frame is on screen by now
        },
        dispose() {
          gone = true;
          scene?.dispose?.();
          studio.dispose();
          if (live.current.apiRef) live.current.apiRef.current = null;
        },
      };
    },
    [],
  );
  return <ThreeCanvas setup={setup} className="absolute inset-0" skeleton={null} />;
}
