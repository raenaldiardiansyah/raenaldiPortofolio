import { lazy, Suspense, type ComponentProps } from "react";
import { SceneSkeleton } from "./three/scene-skeleton";

// three.js comes with this panel, so it is split off: no page waits for it before showing its text.
const RobotViews = lazy(() => import("./robot-views").then((m) => ({ default: m.RobotViews })));

export function RobotPanel(props: ComponentProps<typeof RobotViews>) {
  return (
    <Suspense
      fallback={
        <div>
          <div className="h-11" />
          <div data-view="robot" className="relative aspect-[4/5] w-full md:aspect-video">
            <SceneSkeleton kind="robot" />
          </div>
        </div>
      }
    >
      <RobotViews {...props} />
    </Suspense>
  );
}
