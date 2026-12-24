import * as THREE from "three";
import { block, group, lying, picture, ratio, studioMaterials } from "./props";
import type { Studio } from "./studio";

const { smoothstep } = THREE.MathUtils;

/**
 * A white paper box, `w` deep (X) by `d` wide (Z), front towards +X. The lid lifts from the front; `unfold` then lays all
 * four walls flat. Blue light inside.
 */
export async function foldBox(
  s: Studio,
  { w, h, d, print, printOn = "front", wall = 0.012, lip = Math.min(0.07, h * 0.3) }: { w: number; h: number; d: number; print?: string; printOn?: "front" | "lid"; wall?: number; lip?: number },
) {
  const m = studioMaterials(s);
  const lining = new THREE.MeshStandardMaterial({ color: 0x3f82dc, roughness: 0.8, emissive: 0x2f7de0 });
  const tint = lining.color.clone();
  const seam = new THREE.MeshBasicMaterial({ color: "hsl(214, 92%, 64%)", toneMapped: false, transparent: true });
  const root = new THREE.Group();
  const r = Math.min(0.004, wall / 2.1);
  root.add(
    block(w - wall * 2 - 0.001, wall, d - wall * 2 - 0.001, m.paper, [0, wall / 2, 0], r),
    block(w - wall * 2 - 0.004, 0.001, d - wall * 2 - 0.004, lining, [0, wall, 0], 0.0003),
  );

  // Each wall stands in a frame of its own with +X outwards, and falls about its outer bottom edge.
  const side = (reach: number, width: number, turn: number) => {
    const hinge = group(block(wall, h, width, m.paper, [-wall / 2, h / 2, 0], r), block(0.001, h - 0.008, width - wall * 2, lining, [-wall, h / 2, 0], 0.0003));
    hinge.position.x = reach;
    const frame = group(hinge);
    frame.rotation.y = turn;
    root.add(frame);
    return hinge;
  };
  const inner = w - wall * 2 - 0.0012;
  const front = side(w / 2, d, 0), back = side(w / 2, d, Math.PI);
  const left = side(d / 2, inner, -Math.PI / 2), right = side(d / 2, inner, Math.PI / 2);

  // The lid hangs on the back wall and goes down with it. In that wall's frame -X is the box's front.
  const over = 0.003 + wall;
  const lid = group(
    block(w + over * 2, wall, d + over * 2, m.paper, [-w / 2, wall / 2 + 0.001, 0], r),
    block(wall, lip, d + over * 2, m.paper, [-w - over + wall / 2, -lip / 2 + wall / 2, 0], r),
    block(w + over * 2, lip, wall, m.paper, [-w / 2, -lip / 2 + wall / 2, d / 2 + over - wall / 2], r),
    block(w + over * 2, lip, wall, m.paper, [-w / 2, -lip / 2 + wall / 2, -d / 2 - over + wall / 2], r),
    block(w - wall * 2, 0.001, d - wall * 2, lining, [-w / 2, 0.0005, 0], 0.0003),
  );
  lid.position.y = h;
  back.add(lid);
  const line = block(w + over * 1.2, 0.005, d + over * 1.2, seam, [-w / 2, -lip + wall / 2 - 0.003, 0], 0.002);
  lid.add(line);

  if (print) {
    const t = await picture(s, print);
    const flat = printOn === "lid";
    const k = Math.min((d * 0.84) / ratio(t), flat ? w * 0.8 : (h - lip) * 0.8);
    // Unlit, a little under full, so the picture keeps its colours beside the white paper.
    const ink = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: new THREE.Color(0.82, 0.825, 0.84) });
    const p = new THREE.Mesh(flat ? lying(k * ratio(t), k).rotateY(Math.PI) : new THREE.PlaneGeometry(k * ratio(t), k).rotateY(Math.PI / 2), ink);
    if (flat) p.position.set(-w / 2, wall + 0.0018, 0);
    else p.position.set(0.0008, (h - lip) / 2, 0);
    (flat ? lid : front).add(p);
  }
  const lamp = new THREE.PointLight(0x4f97ff, 0, Math.max(w, d) * 1.8);
  lamp.position.set(0, h * 0.6, 0);
  s.shadows(root);
  root.add(lamp);
  s.noShadow(line);

  let lifted = 0, laid = 0, lit = 1;
  const pose = () => {
    const up = lifted * 1.05;
    lid.rotation.z = -(up + (Math.PI / 2 - up) * smoothstep(laid, 0, 0.5));
    // Laid flat it rests on the floor, no longer hanging from its edge.
    lid.position.x = -(wall + 0.0012) * smoothstep(laid, 0.3, 1);
    // The front falls first, the sides after it, the back last.
    [front, left, right, back].forEach((q, i) => {
      const from = [0.12, 0.24, 0.24, 0.32][i];
      q.rotation.z = (-Math.PI / 2) * smoothstep(laid, from, from + 0.68);
    });
    const light = lit * (1 - smoothstep(laid, 0.2, 0.8));
    lining.emissiveIntensity = 0.55 * light;
    lining.color.copy(m.paper.color).lerp(tint, light);
    lamp.intensity = light * Math.min(1, lifted * 3) * w * d * 2.2;
    seam.opacity = lit * (1 - Math.min(1, lifted * 2.5)) * (laid ? 0 : 1);
    line.visible = seam.opacity > 0.01;
  };
  pose();
  return {
    root,
    /** Height of the floor inside, and of the panels once laid flat. */
    floor: wall,
    /** Lifts the lid: .06 is a crack of light, 1 is 60 degrees. */
    lid(v: number) {
      lifted = v;
      pose();
    },
    /** Lays the box out flat, 0..1. The lid opens by itself on the way. */
    unfold(v: number) {
      laid = v;
      pose();
    },
    /** Strength of the light inside and of the line under the lid. */
    glow(v: number) {
      lit = v;
      pose();
    },
  };
}
