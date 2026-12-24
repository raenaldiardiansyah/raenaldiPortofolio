import { Skeleton } from "../ui/skeleton";
import { cn } from "../../lib/utils";

// The outline of each model as its viewer first shows it, so the robot arrives in its own place.
const OUTLINE = { amr: "amr", "mini-agv-line-follower": "agv-line-follower", "mini-agv-remote-control": "rc-iot" };

/**
 * What a 3D view shows while its model, map or shaders load: the rough shape of what is coming, with a light passing over
 * it. `robot` is the outline of `model`, `map` the corridor map of the navigation view, and `nodes` any other scene.
 */
export function SceneSkeleton({ kind = "nodes", model = "amr" }: { kind?: "robot" | "map" | "nodes"; model?: keyof typeof OUTLINE }) {
  const bone = "absolute motion-reduce:animate-none";
  const outline = `url(/skeleton/${OUTLINE[model]}.webp)`;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {kind === "robot" && <div className="outline-bone absolute inset-0" style={{ maskImage: outline, WebkitMaskImage: outline }} />}
      {kind === "map" && (
        <>
          <Skeleton className={cn(bone, "left-[34%] top-0 h-[66%] w-[14%] rounded-sm")} />
          <Skeleton className={cn(bone, "left-[34%] top-[54%] h-[12%] w-[66%] rounded-sm")} />
          <Skeleton className={cn(bone, "left-[41%] top-[30%] aspect-square w-[22%] -translate-x-1/2 rounded-full")} />
        </>
      )}
      {kind === "nodes" && (
        <div className="absolute left-1/2 top-1/2 aspect-square h-[70%] -translate-x-1/2 -translate-y-1/2">
          <Skeleton className={cn(bone, "left-1/2 top-1/2 aspect-square w-[30%] -translate-x-1/2 -translate-y-1/2 rounded-full")} />
          {["left-[6%] top-[14%]", "right-[4%] top-[20%]", "bottom-[8%] left-[12%]", "bottom-[4%] right-[14%]"].map((at) => (
            <Skeleton key={at} className={cn(bone, at, "aspect-square w-[14%] rounded-full")} />
          ))}
        </div>
      )}
    </div>
  );
}
