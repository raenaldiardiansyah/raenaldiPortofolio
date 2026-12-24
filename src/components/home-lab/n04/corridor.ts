import * as THREE from "three";
import { ACCENT, flatMaterial, pointScale, type Studio } from "../kit/three";

// slam_toolbox's occupancy grid of the building corridor: 0.05 m a pixel. The robot stands at ROBOT and looks down the
// picture; the camera in front of it looks up the long corridor. The map is flat: how high the walls stand is made up.
const MAP = { src: "/images/amr-map.webp", w: 1000, h: 775, metres: 0.05 };
const ROBOT = { x: 266, y: 430 };
export const WALL = 2.3;
const TURN = Math.PI * 2;

/**
 * Points of the walls the corridor's own LiDAR sees, standing up as the beam passes, blue while it is fresh. Most of them
 * go where the camera at `eye` looks: `half` is how far to each side of the way to `to`, in radians.
 */
export async function corridor(s: Studio, { count, eye, to, half }: { count: number; eye: { x: number; z: number }; to: { x: number; z: number }; half: number }) {
  const image = await new THREE.ImageLoader().loadAsync(MAP.src);
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [MAP.w, MAP.h];
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  const px = ctx.getImageData(0, 0, MAP.w, MAP.h).data;
  const tone = (x: number, y: number) => (x < 0 || y < 0 || x >= MAP.w || y >= MAP.h ? 0 : px[(y * MAP.w + x) * 4]);

  /** The first wall pixel on a ray, in pixels of the map. */
  const ray = (x: number, y: number, angle: number, range: number) => {
    const dx = -Math.sin(angle), dy = Math.cos(angle);
    for (let d = 1; d < range; d += 0.5) {
      const u = Math.round(x + dx * d), v = Math.round(y + dy * d);
      if (tone(u, v) < 100) return { u, v, d };
    }
    return null;
  };
  // Seen from places all along the corridor, so what lies behind its walls stays out of the picture.
  const seen = new Set<number>();
  for (let y = 70; y <= 560; y += 14) {
    for (let i = 0; i < 1400; i++) {
      const hit = ray(ROBOT.x - (430 - y) * 0.02, y, (i / 1400) * TURN, 420);
      if (!hit) continue;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (tone(hit.u + u, hit.v + v) < 100) seen.add((hit.v + v) * MAP.w + hit.u + u);
    }
  }
  // A wall has neighbours; a lone pixel is a stray echo.
  const walls = Array.from(seen).filter((c) => {
    let near = 0;
    for (let v = -3; v <= 3; v++) for (let u = -3; u <= 3; u++) if (seen.has(c + v * MAP.w + u)) near++;
    return near > 7;
  });
  const ahead = Math.atan2(to.z - eye.z, to.x - eye.x);
  const aside = (x: number, z: number) => {
    const a = Math.atan2(z - eye.z, x - eye.x) - ahead;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  };
  const cells = walls.map((c) => ({ x: (Math.floor(c / MAP.w) - ROBOT.y) * MAP.metres, z: (ROBOT.x - (c % MAP.w)) * MAP.metres }))
    .map((c) => ({ ...c, far: Math.hypot(c.x - eye.x, c.z - eye.z), side: aside(c.x, c.z) }))
    .filter((c) => c.far > 1.9 && c.x < eye.x + 0.5);
  // Near walls fill more of the picture and get more points; far ones keep enough to close the corridor.
  const weight = ({ far, side }: { far: number; side: number }) => (side < half ? 1 : 0.12) / Math.max(far, 2.4) ** 1.15;
  const whole = cells.reduce((sum, c) => sum + weight(c), 0);
  const at: number[] = [], rand: number[] = [];
  for (const c of cells) {
    const n = (count * weight(c)) / whole;
    for (let i = 0; i < Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); i++) {
      // The line on the floor is the map itself, so it is the densest part; the wall above it is even, with a clean top.
      const r = Math.random();
      const y = r < 0.17 ? Math.random() ** 2 * 0.05 : r < 0.24 ? WALL - Math.random() ** 2 * 0.04 : Math.random() * WALL;
      at.push(c.x + (Math.random() - 0.5) * 0.05, y, c.z + (Math.random() - 0.5) * 0.05);
      rand.push(Math.random());
    }
  }
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  cloud.setAttribute("aRand", new THREE.Float32BufferAttribute(rand, 1));
  const uniforms = {
    ink: { value: new THREE.Color("#10151c") }, blue: { value: ACCENT }, scale: { value: 1 }, start: { value: 0 },
    turned: { value: 0 }, rise: { value: 1 }, fade: { value: 1 }, up: { value: 1 },
  };
  const points = new THREE.Points(
    cloud,
    flatMaterial(
      uniforms,
      `attribute float aRand; uniform float scale, start, turned, rise, fade, up; varying float vNew, vA;
       void main() {
         float own = mod(atan(position.z, position.x) - start, 6.2831853);
         float since = turned - own;                       /* how far the beam has turned since it first passed */
         float k = clamp((since - aRand * 0.12) / rise, 0.0, 1.0);
         k = (1.0 - pow(1.0 - k, 3.0)) * up;
         vNew = since > 0.0 ? exp(-mod(since, 6.2831853) / fade) : 0.0;
         vec3 p = vec3(position.x, position.y * k, position.z);
         vec4 eye = modelViewMatrix * vec4(p, 1.0);
         float far = -eye.z;
         vA = step(0.0, since) * k * mix(0.78, 0.3, smoothstep(3.0, 19.0, far)) * mix(0.4, 1.0, smoothstep(2.2, 4.0, far)) /* the nearest wall is only grain */ * (0.65 + 0.35 * aRand);
         gl_Position = projectionMatrix * eye;
         gl_PointSize = clamp((0.0095 + 0.004 * aRand + 0.004 * vNew) * scale / far, 1.25, 3.0 * scale / 1140.0 + 0.6);
       }`,
      `uniform vec3 ink, blue; varying float vNew, vA;
       void main() {
         float d = length(gl_PointCoord - 0.5);
         float a = (1.0 - smoothstep(0.34, 0.5, d)) * min(1.0, vA + vNew * 0.35);
         if (a < 0.01) discard;
         gl_FragColor = vec4(mix(ink, blue, smoothstep(0.04, 0.45, vNew)), a);
       }`,
    ),
  );
  points.frustumCulled = false;
  s.scene.add(s.noShadow(points));
  return {
    uniforms,
    points,
    /** Metres to the wall from the robot, in a direction of the world. */
    reach(angle: number, most: number) {
      const hit = ray(ROBOT.x, ROBOT.y, angle, most / MAP.metres);
      return hit ? hit.d * MAP.metres : most;
    },
    update() {
      uniforms.scale.value = pointScale(s);
    },
  };
}

/** The beam: a thin upright sheet of light from the robot to the wall, with a fan behind it on the floor. */
export function beam(s: Studio, height: number, reach: (angle: number, most: number) => number) {
  const uniforms = { blue: { value: ACCENT }, opacity: { value: 0 } };
  const glow = (fragment: string) =>
    flatMaterial(uniforms, "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragment);
  // From the robot's axis outward, one unit long, stretched to the wall.
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1, WALL).translate(0.5, WALL / 2, 0),
    glow(
      `uniform vec3 blue; uniform float opacity; varying vec2 vUv;
       void main() {
         float edge = smoothstep(0.985, 1.0, vUv.x) * 0.5;
         float level = exp(-pow((vUv.y - ${(height / WALL).toFixed(4)}) * 260.0, 2.0)) * 0.7;            /* the ray itself, at the LiDAR's height */
         float body = 0.05 + 0.13 * vUv.x;
         float ends = smoothstep(1.0, 0.9, vUv.y);
         gl_FragColor = vec4(blue, opacity * smoothstep(0.02, 0.16, vUv.x) * max(max(body, edge) * ends, level));
       }`,
    ),
  );
  const RAYS = 48, BACK = 0.75;
  const fan = new THREE.BufferGeometry();
  const spots = new Float32Array((RAYS + 1) * 6), uv = new Float32Array((RAYS + 1) * 4);
  const index: number[] = [];
  for (let i = 0; i <= RAYS; i++) {
    uv.set([0, i / RAYS, 1, i / RAYS], i * 4);
    if (i < RAYS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  fan.setAttribute("position", new THREE.BufferAttribute(spots, 3));
  fan.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  fan.setIndex(index);
  const floor = new THREE.Mesh(
    fan,
    glow(
      `uniform vec3 blue; uniform float opacity; varying vec2 vUv;
       void main() { gl_FragColor = vec4(blue, opacity * 0.3 * pow(1.0 - vUv.y, 1.8) * smoothstep(0.0, 0.2, vUv.x)); }`,
    ),
  );
  floor.frustumCulled = false;
  s.scene.add(s.noShadow(sheet), s.noShadow(floor));
  return (angle: number, opacity: number, trail = 1) => {
    uniforms.opacity.value = opacity;
    sheet.visible = floor.visible = opacity > 0.004;
    if (!sheet.visible) return;
    sheet.rotation.y = -angle;
    sheet.scale.x = reach(angle, 13);
    for (let i = 0; i <= RAYS; i++) {
      const a = angle - (i / RAYS) * BACK * trail, r = reach(a, 13);
      spots.set([Math.cos(a) * 0.3, 0.004, Math.sin(a) * 0.3, Math.cos(a) * r, 0.004, Math.sin(a) * r], i * 6);
    }
    fan.attributes.position.needsUpdate = true;
  };
}
