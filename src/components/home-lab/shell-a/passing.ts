/** How far an element is on its way through the window: 0 as its top comes in below, 1 as its bottom leaves above. */
export function passing(e: Element) {
  const r = e.getBoundingClientRect();
  return Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
}
