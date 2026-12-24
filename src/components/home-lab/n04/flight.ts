import * as THREE from "three";
import { ACCENT, flatMaterial, type Studio } from "../kit/three";

/** Where every point stands: x and y in CSS pixels of the stage, then its colour and how much of it shows. */
export interface Shape {
  at: Float32Array;
  tint: Float32Array;
}

/**
 * The points between two projects. They live on the page, in CSS pixels, so a picture, a robot and the next picture are
 * all the same points in another order. `fly` starts from wherever they are at that moment.
 */
export function flight(s: Studio) {
  const [cols, rows] = s.host.clientWidth < 900 ? [120, 70] : [210, 122];
  const n = cols * rows;
  const blank = (): Shape => ({ at: new Float32Array(n * 2), tint: new Float32Array(n * 4) });
  let from = blank(), to = blank();
  const geometry = new THREE.BufferGeometry();
  const own = (name: string, size: number) => {
    const a = new THREE.BufferAttribute(new Float32Array(n * size), size);
    geometry.setAttribute(name, a);
    return a;
  };
  own("position", 3);
  const seed = own("aSeed", 1), a0 = own("aFrom", 2), a1 = own("aTo", 2), c0 = own("aTint0", 4), c1 = own("aTint1", 4);
  for (let i = 0; i < n; i++) seed.array[i] = Math.random();
  const uniforms = { size: { value: new THREE.Vector2(1, 1) }, k: { value: 1 }, line: { value: 1e6 }, dot: { value: 2 }, all: { value: 0 }, blue: { value: ACCENT } };
  const points = new THREE.Points(
    geometry,
    flatMaterial(
      uniforms,
      `attribute float aSeed; attribute vec2 aFrom, aTo; attribute vec4 aTint0, aTint1;
       uniform vec2 size; uniform float k, line, dot, all; varying vec4 vTint; varying float vNew;
       void main() {
         float own = clamp(k * 1.35 - aSeed * 0.35, 0.0, 1.0);
         own = own * own * (3.0 - 2.0 * own);
         vec2 way = aTo - aFrom;
         vec2 p = mix(aFrom, aTo, own) + vec2(-way.y, way.x) / max(length(way), 1.0) * sin(own * 3.14159) * (aSeed - 0.5) * 90.0;
         vTint = mix(aTint0, aTint1, own);
         vNew = line < 0.0 ? 0.0 : exp(-max(p.y - line, 0.0) / 9.0);
         vTint.a *= all * smoothstep(-1.0, 1.0, p.y - line);        /* above the line the real thing stands */
         gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0);
         gl_PointSize = dot;
       }`,
      `uniform vec3 blue; varying vec4 vTint; varying float vNew;
       void main() {
         float a = vTint.a * (1.0 - smoothstep(0.3, 0.5, length(gl_PointCoord - 0.5)));
         if (a < 0.02) discard;
         gl_FragColor = vec4(mix(vTint.rgb, blue, vNew), a);
       }`,
    ),
  );
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.visible = false;
  s.scene.add(s.noShadow(points));

  const pixels = new Map<string, Uint8ClampedArray>();
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [cols, rows];
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  return {
    uniforms,
    points,
    blank,
    /** Reads a picture's pixels, once. */
    async read(src: string) {
      if (pixels.has(src)) return;
      const image = await new THREE.ImageLoader().loadAsync(src);
      ctx.clearRect(0, 0, cols, rows);
      ctx.drawImage(image, 0, 0, cols, rows);
      pixels.set(src, ctx.getImageData(0, 0, cols, rows).data);
    },
    /** A picture as points: its own colours a little darker, the white of it thinned out. */
    picture(src: string, box: { x: number; y: number; w: number; h: number }) {
      const shape = blank(), px = pixels.get(src);
      for (let i = 0; i < n; i++) {
        const u = i % cols, v = Math.floor(i / cols);
        shape.at.set([box.x + ((u + 0.5) / cols) * box.w, box.y + ((v + 0.5) / rows) * box.h], i * 2);
        const [r, g, b] = px ? [px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255] : [0.6, 0.65, 0.7];
        const pale = Math.min(r, g, b) > 0.9;
        const c = new THREE.Color().setRGB(r * 0.75, g * 0.75, b * 0.75, THREE.SRGBColorSpace);
        shape.tint.set([c.r, c.g, c.b, pale ? (seed.array[i] < 0.2 ? 0.8 : 0) : 1], i * 4);
      }
      return shape;
    },
    /** A robot's own points as they stand on the page now. */
    robot(cloud: THREE.Points) {
      const shape = blank(), seat = cloud.geometry.getAttribute("position"), extra = cloud.geometry.getAttribute("aExtra");
      const m = new THREE.Matrix4().multiplyMatrices(s.camera.projectionMatrix, s.camera.matrixWorldInverse).multiply(cloud.matrixWorld);
      const v = new THREE.Vector3(), w = s.host.clientWidth, h = s.host.clientHeight;
      const dark = new THREE.Color("#10151c"), c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const j = Math.floor(((i * 0.618034) % 1) * seat.count);
        v.fromBufferAttribute(seat, j).applyMatrix4(m);
        shape.at.set([(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h], i * 2);
        c.copy(dark).lerp(ACCENT, 0.35 + 0.65 * extra.getW(j));
        shape.tint.set([c.r, c.g, c.b, 0.75], i * 4);
      }
      return shape;
    },
    /** To the next shape; without `start` from wherever the points are at this moment. */
    fly(next: Shape, start?: Shape) {
      if (start) from = start;
      else {
        const now = blank(), k = uniforms.k.value;
        for (let i = 0; i < n; i++) {
          let own = Math.min(1, Math.max(0, k * 1.35 - seed.array[i] * 0.35));
          own = own * own * (3 - 2 * own);
          for (let j = 0; j < 2; j++) now.at[i * 2 + j] = from.at[i * 2 + j] + (to.at[i * 2 + j] - from.at[i * 2 + j]) * own;
          for (let j = 0; j < 4; j++) now.tint[i * 4 + j] = from.tint[i * 4 + j] + (to.tint[i * 4 + j] - from.tint[i * 4 + j]) * own;
        }
        from = now;
      }
      to = next;
      (a0.array as Float32Array).set(from.at);
      (a1.array as Float32Array).set(to.at);
      (c0.array as Float32Array).set(from.tint);
      (c1.array as Float32Array).set(to.tint);
      [a0, a1, c0, c1].forEach((a) => (a.needsUpdate = true));
      uniforms.k.value = 0;
    },
    /** The points as they would stand if they had just been scattered over a box: the very first arrival. */
    dust(box: { x: number; y: number; w: number; h: number }) {
      const shape = blank();
      for (let i = 0; i < n; i++) shape.at.set([box.x + Math.random() * box.w, box.y + Math.random() * box.h], i * 2);
      return shape;
    },
    update() {
      points.visible = uniforms.all.value > 0;
      const w = s.host.clientWidth, h = s.host.clientHeight;
      uniforms.size.value.set(w, h);
      uniforms.dot.value = (w < 900 ? 2.4 : 2.3) * (s.renderer.domElement.height / Math.max(h, 1));
    },
  };
}
