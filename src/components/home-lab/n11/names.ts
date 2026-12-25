import * as THREE from "three";
import type { Studio } from "../kit/three";
import type { Thing } from "./house";

const AWAY = 8, LINE = 26; // pixels from its part, and from one name to the next
const box = new THREE.Box3(), p = new THREE.Vector3();

/** The names of an open robot's parts: each beside its part, on the side away from the middle, and clear of the others. */
export function name(labels: HTMLElement[], s: Studio, thing: Thing | null) {
  const mine: { el: HTMLElement; x0: number; x1: number; y: number }[] = [];
  const middle = thing ? s.project(thing.root.getWorldPosition(p)).x : 0, W = s.host.clientWidth;
  for (const el of labels) {
    const part = thing?.slug === el.dataset.robot && thing!.robot!.parts.find((q) => q.label?.startsWith(el.dataset.pin!));
    el.style.opacity = part ? "1" : "0";
    if (!part) continue;
    box.setFromObject(part.object);
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const at = s.project(p.set(x, y, z));
      [x0, x1, y0, y1] = [Math.min(x0, at.x), Math.max(x1, at.x), Math.min(y0, at.y), Math.max(y1, at.y)];
    }
    const w = el.offsetWidth;
    const left = (x0 + x1) / 2 < middle - 4;
    const room = left ? x0 - AWAY - w > 8 : x1 + AWAY + w < W - 8;
    // No room beside it: under it, against the edge of the window.
    const from = room ? (left ? x0 - AWAY - w : x1 + AWAY) : left ? 8 : W - 8 - w;
    mine.push({ el, x0: from, x1: from + w, y: room ? (y0 + y1) / 2 : y1 + 14 });
  }
  // From the top down: whoever would lie on one above moves under it.
  mine.sort((a, b) => a.y - b.y);
  mine.forEach((a, i) => {
    for (const b of mine.slice(0, i)) if (a.x0 < b.x1 + 6 && a.x1 > b.x0 - 6 && a.y < b.y + LINE) a.y = b.y + LINE;
    a.el.style.transform = `translate(${a.x0.toFixed(1)}px, ${(a.y - 10).toFixed(1)}px)`;
  });
}
