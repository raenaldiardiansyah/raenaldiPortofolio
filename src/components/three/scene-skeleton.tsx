import { Skeleton } from "../ui/skeleton";
import { cn } from "../../lib/utils";

/**
 * What a 3D view shows while its model, map or shaders load: the rough shape of what is coming, pulsing.
 * `robot` is the AMR (with label stubs when `labels`), `map` the corridor map of the navigation view, and
 * `nodes` any other scene.
 */
export function SceneSkeleton({ kind = "nodes", labels = false }: { kind?: "robot" | "map" | "nodes"; labels?: boolean }) {
  const bone = "absolute motion-reduce:animate-none";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {kind === "robot" && (
        <>
          <div className="absolute left-1/2 top-[14%] h-[72%] w-[46%] max-w-72 -translate-x-1/2">
            <Skeleton className={cn(bone, "left-[42%] top-0 h-[6%] w-[16%]")} />
            <Skeleton className={cn(bone, "left-[47%] top-[7%] h-[60%] w-[6%] rounded-sm")} />
            <Skeleton className={cn(bone, "left-[26%] top-[16%] h-[5%] w-[18%]")} />
            <Skeleton className={cn(bone, "bottom-[10%] left-0 h-[22%] w-full rounded-xl")} />
            <Skeleton className={cn(bone, "bottom-0 left-[10%] aspect-square w-[17%] rounded-full")} />
            <Skeleton className={cn(bone, "bottom-0 right-[10%] aspect-square w-[17%] rounded-full")} />
          </div>
          {labels &&
            [
              "left-[8%] top-[24%]",
              "left-[8%] top-[44%]",
              "left-[8%] top-[64%]",
              "right-[8%] top-[34%]",
              "right-[8%] top-[54%]",
              "right-[8%] top-[74%]",
            ].map((at) => <Skeleton key={at} className={cn(bone, at, "h-3 w-[18%] max-w-24 rounded-sm")} />)}
        </>
      )}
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
