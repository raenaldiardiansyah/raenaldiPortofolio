import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { cutaway } from "./clip";
import { pointScale } from "./drive";
import type { Robot } from "./robots";
import { ACCENT, flatMaterial, type Studio } from "./studio";

/**
 * A robot as a point cloud that comes together out of the room and then turns solid, from the floor up. Call it with the
 * robot whole and in its place; the points follow its root.
 */
export function pointCloud(robot: Robot, s: Studio, { count = 60_000, reach = 1.4, color = ACCENT }: { count?: number; reach?: number; color?: THREE.Color } = {}) {
  const n = s.touch ? Math.round(count * 0.45) : count;
  robot.root.updateWorldMatrix(true, true);
  const home = robot.root.matrixWorld.clone().invert();

  // Points by area, so the cloud is even; the small parts get a little more than their share, or they vanish.
  const meshes: { sampler: MeshSurfaceSampler; matrix: THREE.Matrix4; share: number; tone: number }[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  robot.root.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    if (!mesh.isMesh || !mesh.visible || (mesh.material.transparent && mesh.material.opacity < 0.2)) return;
    const matrix = home.clone().multiply(mesh.matrixWorld);
    const p = mesh.geometry.getAttribute("position"), index = mesh.geometry.index;
    let area = 0;
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      const [u, v, w] = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
      a.fromBufferAttribute(p, u).applyMatrix4(matrix);
      b.fromBufferAttribute(p, v).applyMatrix4(matrix).sub(a);
      c.fromBufferAttribute(p, w).applyMatrix4(matrix).sub(a);
      area += b.cross(c).length() / 2;
    }
    if (area < 1e-7) return;
    const { r, g, b: blue } = mesh.material.color ?? new THREE.Color(1, 1, 1);
    meshes.push({ sampler: new MeshSurfaceSampler(mesh).build(), matrix, share: area ** 0.8, tone: Math.max(r, g, blue) });
  });
  const whole = meshes.reduce((sum, m) => sum + m.share, 0);
  const seat = new Float32Array(n * 3), normal = new Float32Array(n * 3), extra = new Float32Array(n * 4);
  const box = new THREE.Box3();
  let at = 0;
  meshes.forEach(({ sampler, matrix, share, tone }, i) => {
    const turn = new THREE.Matrix3().getNormalMatrix(matrix);
    const until = i === meshes.length - 1 ? n : Math.min(n, at + Math.round((share / whole) * n));
    for (; at < until; at++) {
      sampler.sample(a, b);
      a.applyMatrix4(matrix).toArray(seat, at * 3);
      b.applyMatrix3(turn).normalize().toArray(normal, at * 3);
      box.expandByPoint(a);
      extra.set([Math.random(), Math.random(), Math.random(), tone], at * 4);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seat, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("aExtra", new THREE.BufferAttribute(extra, 4));

  const uniforms = {
    uForm: { value: 0 }, uTime: { value: 0 }, uLine: { value: -1 }, uTall: { value: box.max.y }, uReach: { value: reach },
    uScale: { value: 1 }, uSize: { value: 0.0052 }, uColor: { value: color }, uAlpha: { value: 1 },
  };
  const points = new THREE.Points(
    geometry,
    flatMaterial(
      uniforms,
      `attribute vec4 aExtra;
       uniform float uForm, uTime, uLine, uTall, uReach, uScale, uSize;
       varying float vTone, vAlpha, vNew;
       void main() {
         /* Each point has its own start, lower ones first, and glides home along a slow turn. */
         float own = aExtra.x * 0.45 + 0.25 * position.y / uTall;
         float k = clamp((uForm * 1.7 - own) / 1.0, 0.0, 1.0);
         k = 1.0 - pow(1.0 - k, 3.0);
         float away = 1.0 - k;
         float turn = away * (1.2 + aExtra.y * 1.4);
         float far = away * uReach * (0.35 + aExtra.z);
         vec3 p = position + normal * far * 0.25;
         vec2 out2 = normalize(position.xz + vec2(aExtra.y - 0.5, aExtra.z - 0.5) * 0.6 + 1e-4);
         p.xz += out2 * far;
         p.y = mix(p.y, aExtra.y * uTall * 1.15, away * 0.85) + away * 0.05 * sin(uTime * 0.7 + aExtra.x * 40.0);
         float cs = cos(turn), sn = sin(turn);
         p.xz = mat2(cs, sn, -sn, cs) * p.xz;
         vec4 eye = modelViewMatrix * vec4(p, 1.0);
         vec3 n = normalize(normalMatrix * normal);
         float faces = smoothstep(-0.05, 0.35, dot(n, normalize(-eye.xyz)));      /* the far side stays dark, so it reads as a body */
         vTone = aExtra.w;
         vAlpha = mix(0.55, 0.16 + 0.84 * faces, k) * smoothstep(0.0, 0.12, uForm + 0.04);
         float line = (position.y - uLine) / 0.05;
         vAlpha *= uLine < 0.0 ? 1.0 : smoothstep(-0.12, 0.0, line);              /* below the line the robot is solid */
         vNew = uLine < 0.0 ? 0.0 : exp(-max(line, 0.0) * 1.4);
         gl_Position = projectionMatrix * eye;
         gl_PointSize = max(uSize * uScale / gl_Position.w * (1.0 + vNew * 0.6), 1.6);
       }`,
      `uniform vec3 uColor; uniform float uAlpha; varying float vTone, vAlpha, vNew;
       void main() {
         float d = length(gl_PointCoord - 0.5);
         float dot_ = 1.0 - smoothstep(0.32, 0.5, d);
         vec3 c = mix(vec3(0.09, 0.12, 0.17), uColor, 0.35 + 0.65 * smoothstep(0.02, 0.5, vTone));
         gl_FragColor = vec4(mix(c, uColor, vNew), dot_ * vAlpha * uAlpha);
       }`,
    ),
  );
  points.frustumCulled = false;
  s.noShadow(points);
  robot.root.add(points);

  const cut = cutaway(robot, s, { whole: true, color });
  const down = new THREE.Vector3(0, 1, 0), height = new THREE.Vector3();
  const meshRoots = robot.parts.map((p) => p.object);
  let formed = 0, solidBy = 0;
  const pose = () => {
    uniforms.uForm.value = formed;
    const y = solidBy * (box.max.y + 0.06) - 0.01;
    uniforms.uLine.value = solidBy > 0 ? Math.max(y, 0) : -1;
    points.visible = solidBy < 1;
    meshRoots.forEach((o) => (o.visible = solidBy > 0));
    if (solidBy >= 1) cut.off();
    else cut.plane(down, height.set(0, robot.root.position.y + y * robot.root.scale.y, 0));
  };
  pose();
  return {
    points,
    /** 0 spread through the room, 1 every point in its place on the robot. */
    form(v: number) {
      formed = v;
      pose();
    },
    /** 0 points only, 1 the solid robot; a line climbs from the floor in between. */
    solid(v: number) {
      solidBy = v;
      pose();
    },
    /** Lets the waiting points drift; call it every frame. */
    update(t: number) {
      uniforms.uTime.value = t;
      uniforms.uScale.value = pointScale(s);
    },
  };
}
