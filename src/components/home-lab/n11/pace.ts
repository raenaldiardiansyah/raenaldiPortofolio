import type { Studio } from "../kit/three";

/** How sharp the 3D is, against full sharpness, and in every how many frames its shadows are drawn. Text is HTML and
 *  always sharp. */
const LEVELS = [
  { sharp: 1, shadows: 1 },
  { sharp: 1, shadows: 2 },
  { sharp: 0.8, shadows: 2 },
  { sharp: 0.62, shadows: 2 },
];
const SLOW = 19; // ms a frame: under about 53 pictures a second
const LEAST = 0.75; // canvas pixels to a CSS pixel

/** Everybody begins with full quality; a machine that keeps being slow steps down until it is not. A step that makes the
 *  picture less sharp but not faster is taken back: there the processor is slow, not the graphics. After a smooth while
 *  one step up is tried once, as something else may have kept the machine busy. */
export function pace(s: Studio) {
  const full = s.renderer.getPixelRatio();
  let level = 0, last = 0, sum = 0, times: number[] = [];
  let slow = 0, calm = 0, before = 0, lowest = LEVELS.length - 1, again = true;
  const set = (n: number) => {
    level = n;
    slow = calm = 0;
    s.renderer.setPixelRatio(Math.max(Math.min(LEAST, full), full * LEVELS[n].sharp));
    s.shadowsEvery(LEVELS[n].shadows);
    s.host.dataset.pace = String(n);
  };
  const judge = (mean: number) => {
    if (before && mean > before * 0.92) {
      before = 0;
      return set((lowest = level - 1));
    }
    before = 0;
    if (mean > SLOW) {
      calm = 0;
      if (level < lowest && ++slow === 2) {
        set(level + 1);
        if (LEVELS[level].sharp < LEVELS[level - 1].sharp) before = mean;
      }
    } else {
      slow = 0;
      if (level && again && ++calm > 12) {
        again = false;
        set(level - 1);
      }
    }
  };
  /** Every frame, with the seconds since the first: the start is busy on any machine. */
  return (t: number) => {
    const now = performance.now(), ms = now - last;
    last = now;
    if (t < 1 || ms > 1000) return; // or a hidden tab
    times.push(ms);
    if ((sum += ms) < 700 || times.length < 8) return;
    // Without the worst tenth: a single hitch says nothing about the machine.
    const kept = times.sort((a, b) => a - b).slice(0, Math.ceil(times.length * 0.9));
    times = [];
    sum = 0;
    judge(kept.reduce((a, b) => a + b) / kept.length);
  };
}
