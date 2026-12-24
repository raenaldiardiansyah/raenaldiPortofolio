import type { Robot } from "../kit/three";

const INSIDE = /Gearbox|motor|V battery|PCB|Raspberry|driver|encoder|ESP32|converter|BMS|holder/i;

/** While a robot is whole, nobody sees its boards, gears and batteries: not drawing them halves its cost. Every pass of
 *  the kit (shadow, contact, picture) gains. Call with false before it comes apart. */
export function shut(robot: Robot, on: boolean) {
  let name = "";
  for (const p of robot.parts) {
    // A part's twin on the other side carries no label of its own; it follows the labelled one.
    name = p.label ?? (robot.kind === "amr" && p.stage === 4 ? "driver plate" : robot.kind === "amr" && p.stage > 5 ? "" : name);
    p.object.visible = !(on && INSIDE.test(name));
  }
}
