// The eight boxes that come out of the big one: where each stands, its size, and the print on it.
import * as THREE from "three";
import { block, foldBox, studioMaterials, type Studio } from "../kit/three";
import { CARD } from "./card";

type Spec = { w: number; h: number; d: number; x: number; z: number; image?: string; on: "front" | "lid"; crop?: [number, number, number, number] };
const I = "/images/";
/** In the order of the data. x runs towards the reader, z to the reader's left; before the shelf's own scale. */
const WIDE: Spec[] = [
  { w: 0.38, h: 0.2, d: 0.64, x: -0.48, z: 0.98, on: "front" } /* the robot itself looks out of this one */,
  { w: 0.14, h: 0.36, d: 0.62, x: -0.44, z: 0.27, image: "kai-rams", on: "front" },
  { w: 0.36, h: 0.09, d: 0.54, x: -0.48, z: -0.38, image: "gizantara-landing", on: "lid" },
  { w: 0.36, h: 0.09, d: 0.54, x: -0.48, z: -0.98, image: "tautin-landing", on: "lid" },
  { w: 0.14, h: 0.4, d: 0.24, x: 0.64, z: 0.93, image: "pharmindo", on: "front" },
  { w: 0.14, h: 0.32, d: 0.54, x: 0.64, z: 0.44, image: "bojong-travel", on: "front" },
  { w: 0.36, h: 0.2, d: 0.48, x: 0.54, z: -0.18, image: "agv-dashboard", on: "lid" },
  { w: 0.36, h: 0.2, d: 0.48, x: 0.54, z: -0.8, image: "rc-iot-dashboard", on: "lid" },
];
// In a window taller than wide two stand side by side, the tall ones at the back.
const NARROW = [[-1.34, 0.35], [-0.3, 0.35], [0.4, 0.35], [0.4, -0.35], [-1.23, -0.35], [-0.3, -0.35], [1.26, 0.35], [1.26, -0.35]];

export async function shelf(s: Studio, tall: boolean) {
  const edge = new THREE.MeshBasicMaterial({ color: 0xcfd4dc, toneMapped: false });
  return Promise.all(
    WIDE.map(async ({ image, on, crop, ...size }, i) => {
      if (tall) [size.x, size.z] = NARROW[i];
      const { w, h, d } = size;
      const lip = Math.min(0.05, h * 0.4);
      const box = await foldBox(s, { w, h, d, wall: 0.008, lip });
      box.root.children.find((o) => (o as THREE.PointLight).isPointLight)!.removeFromParent(); // eight lamps would slow every material
      const lining = (box.root.children[1] as THREE.Mesh).material as THREE.MeshStandardMaterial;
      lining.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", `totalEmissiveRadiance += vec3(${CARD}) * step(0.7, diffuseColor.r);`);
      };
      if (!image) return { ...size, box };
      const map = await new THREE.TextureLoader().loadAsync(`${I}${image}.webp`);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      s.onDispose(() => map.dispose());
      // Fills its place from the top left, as a sticker cut to size would.
      const lid = on === "lid", W = d - 0.03, H = (lid ? w : h - lip) - 0.03, c = crop ?? [0, 0, 1, 1];
      const own = (map.image.width * c[2]) / (map.image.height * c[3]), want = W / H;
      const u = own > want ? (c[2] * want) / own : c[2], v = own > want ? c[3] : (c[3] * own) / want;
      map.repeat.set(u, v);
      map.offset.set(c[0], 1 - c[1] - v);
      const print = new THREE.Group();
      const line = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.004, H + 0.004), edge);
      const ink = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
      ink.position.z = 0.0006;
      print.add(line, ink);
      // The kit's box: floor, lining, then the front's and the back's hinge; the lid is the last thing on the back wall.
      const front = box.root.children[2].children[0], back = box.root.children[3].children[0];
      const holder = new THREE.Group().add(print);
      if (lid) {
        print.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        holder.rotation.y = Math.PI;
        holder.position.set(-w / 2, 0.008 + 0.0024, 0);
        back.children.at(-1)!.add(holder);
      } else {
        print.rotation.y = Math.PI / 2;
        holder.position.set(0.0014, (h - lip) / 2, 0);
        front.add(holder);
      }
      s.noShadow(holder);
      return { ...size, box };
    }),
  );
}

/** What makes the big box a made thing: a groove under the lid's edge, and the name, small, on its front. */
export async function finish(s: Studio, root: THREE.Object3D, { w, h, d, wall }: { w: number; h: number; d: number; wall: number }) {
  const groove = new THREE.MeshStandardMaterial({ color: 0x8f959f, roughness: 1 });
  const lid = root.children[3].children[0].children.at(-1)!;
  const over = 0.003 + wall, y = -0.004;
  lid.add(
    block(0.002, 0.0028, d + over * 2 - 0.004, groove, [-w - over + 0.0004, y, 0]),
    block(w + over * 2 - 0.004, 0.0028, 0.002, groove, [-w / 2, y, d / 2 + over - 0.0004]),
    block(w + over * 2 - 0.004, 0.0028, 0.002, groove, [-w / 2, y, -d / 2 - over + 0.0004]),
  );
  // The cut edge of the card, a little darker than its faces, all the way round the opening.
  const core = new THREE.MeshStandardMaterial({ color: 0xb9c0cb, roughness: 1 });
  s.onDispose(() => (core.dispose(), groove.dispose()));
  root.children.slice(2, 6).forEach((side, i) => side.children[0].add(block(wall - 0.005, 0.0012, (i < 2 ? d : w - wall * 2) - 0.005, core, [-wall / 2, h + 0.0002, 0])));
  await document.fonts.load("600 64px Switzer").catch(() => null);
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.font = '600 92px Switzer, "Helvetica Neue", Arial, sans-serif';
  g.letterSpacing = "-2px";
  g.fillStyle = "#15181e";
  g.textBaseline = "middle";
  g.fillText("Raenaldi A. S.", 4, 66);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  s.onDispose(() => map.dispose());
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.035).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
  mark.position.set(0.0012, 0.05, d / 2 - 0.05 - 0.105);
  root.children[2].children[0].add(s.noShadow(mark));
}
