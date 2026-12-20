import { lazy, Suspense, type ComponentProps } from "react";
import { Skeleton } from "./ui/skeleton";

// three.js comes with this panel, so it is split off: no page waits for it before showing its text.
const RobotViews = lazy(() => import("./robot-views").then((m) => ({ default: m.RobotViews })));

export function RobotPanel(props: ComponentProps<typeof RobotViews>) {
  return (
    <Suspense fallback={<Skeleton className="aspect-[4/5] w-full rounded-none md:aspect-video" />}>
      <RobotViews {...props} />
    </Suspense>
  );
}
