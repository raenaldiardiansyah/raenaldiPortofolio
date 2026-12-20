/**
 * Where the home page starts. A link back from a project page (/#work) lands on that section; a reload
 * or a fresh visit starts at the top, even if the address still carries a hash from an earlier click.
 */
export function landHome() {
  history.scrollRestoration = "manual";
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const fromThisSite = document.referrer.startsWith(location.origin);
  const target = location.hash && document.getElementById(location.hash.slice(1));
  if (target && nav?.type === "navigate" && fromThisSite) {
    target.scrollIntoView();
    return;
  }
  if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
  window.scrollTo(0, 0);
}
