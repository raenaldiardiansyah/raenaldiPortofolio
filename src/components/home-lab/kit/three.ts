// The 3D kit's scene side: import from here in scene.ts only, never in a page's index.tsx.
export type { KitScene, SceneBuilder } from "./index";
export { scrollProgress, span } from "./index";
export { ACCENT, flatMaterial, type Studio } from "./studio";
export * from "./robots";
export * from "./camera";
export * from "./drive";
export * from "./clip";
export { block, carton, clipBelow, laptop, monitor, pallet, panel, pedestal, phone, rack, slab, studioMaterials } from "./props";
export * from "./box";
export * from "./board";
export * from "./points";
