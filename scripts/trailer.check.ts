// Self-check: the cart stays on its tow bar, follows straight behind on a straight, cuts inside on a turn, and never
// slides sideways. Run with `node scripts/trailer.check.ts`.
import assert from "node:assert";
import { trail } from "../src/components/three/trailer.ts";

const L = 1.1;
const axle = { x: -L, z: 0.4 };
let heading = 0;
for (let x = 0; x <= 12; x += 0.02) heading = trail(axle, { x, z: 0 }, L);
assert(Math.abs(axle.z) < 1e-3 && Math.abs(heading) < 1e-3, "not straight behind after a straight");

// A circle of radius 3: the axle settles on the smaller circle of radius √(3² − L²).
for (let a = 0; a < Math.PI * 6; a += 0.005) {
  const before = { ...axle };
  const hitch = { x: 12 + Math.sin(a) * 3, z: 3 - Math.cos(a) * 3 };
  heading = trail(axle, hitch, L);
  assert(Math.abs(Math.hypot(hitch.x - axle.x, hitch.z - axle.z) - L) < 1e-9, "tow bar changed length");
  const side = -Math.sin(heading) * (axle.x - before.x) + Math.cos(heading) * (axle.z - before.z);
  assert(Math.abs(side) < 2e-4, `slid ${side} sideways in one step`);
}
const radius = Math.hypot(axle.x - 12, axle.z - 3);
assert(Math.abs(radius - Math.sqrt(9 - L * L)) < 0.01, `turning radius ${radius}`);
console.log(`ok: follows straight, turns on ${radius.toFixed(2)} inside the robot's 3.00`);
