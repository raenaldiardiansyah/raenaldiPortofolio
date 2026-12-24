/** The film's stops, in order: what each one says, and the parts it names. Stop 0 is the opening with the name, stop 5 the
 *  work of this month, stop 6 all eight projects. */
export const STOPS = [
  null,
  { title: { en: "Computer vision", id: "Computer vision" }, highlight: 2, side: "left", pins: [] },
  { title: { en: "Boards and firmware", id: "Papan dan firmware" }, highlight: 0, side: "left", pins: ["Raspberry Pi 5", "Controller PCB", "Motor driver"] },
  { title: { en: "Power", id: "Daya" }, highlight: 5, side: "right", pins: ["12 V battery ×2"] },
  { title: { en: "Drive", id: "Penggerak" }, highlight: 4, side: "right", pins: ["Drive wheel", "Gearbox", "DC motor"] },
  { now: true, side: "left", pins: [] },
  { lineup: true, side: "left", pins: [] },
] as const;
/** Window heights of scroll from one stop to the next. */
export const STEP = 0.9;
/** Screens of scroll in which the other seven come in, after the last stop. */
export const ARRIVE = 0.7;
