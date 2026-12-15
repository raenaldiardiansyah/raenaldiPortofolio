type Point = { x: number; z: number };

/**
 * Pulls a trailer along by its tow bar: the fixed axle stays `length` behind the hitch and rolls towards it, never
 * sideways. Moves `axle` in place and returns the trailer's heading. Because the axle takes the shortest way, the
 * trailer cuts each corner a little inside the robot's own path, as a real one does.
 */
export function trail(axle: Point, hitch: Point, length: number) {
  const heading = Math.atan2(hitch.z - axle.z, hitch.x - axle.x);
  axle.x = hitch.x - Math.cos(heading) * length;
  axle.z = hitch.z - Math.sin(heading) * length;
  return heading;
}
