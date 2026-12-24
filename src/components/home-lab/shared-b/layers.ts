// What is inside each project: the layers a reader can turn to, what each shows and the one line it says.
import type { Project } from "../../../data/projects";

export type Text = { en: string; id: string };
export interface Layer {
  name: Text;
  line: (p: Project) => string;
  /** The robot comes apart. */
  parts?: string[];
  /** A picture on a monitor that comes up beside the robot. */
  image?: string;
  /** The camera goes into the device's own screen: x, y (from the top left), width, height, as fractions of the picture. */
  crop?: [number, number, number, number];
}
const same = (s: string): Text => ({ en: s, id: s });
const h = (i: number) => (p: Project) => p.highlights[i];
const caption = (p: Project) => p.image!.caption;

export const LAYERS: Record<string, Layer[]> = {
  amr: [
    { name: same("Robot"), line: h(4) },
    { name: { en: "Parts", id: "Komponen" }, line: h(0), parts: ["2D LiDAR", "Kinect camera", "Raspberry Pi 5", "Controller PCB", "Motor driver", "12 V battery ×2"] },
    { name: { en: "Map", id: "Peta" }, line: caption, image: "/images/amr-map.webp" },
  ],
  "kai-rams": [
    { name: { en: "Overview", id: "Ringkasan" }, line: caption },
    { name: { en: "Risk", id: "Risiko" }, line: h(0), crop: [0.045, 0.07, 0.475, 0.38] },
    { name: { en: "Fleet map", id: "Peta armada" }, line: h(3), crop: [0.52, 0.07, 0.465, 0.38] },
    { name: { en: "Reports", id: "Laporan" }, line: h(2) },
  ],
  gizantara: [
    { name: { en: "Phases", id: "Fase" }, line: caption },
    { name: { en: "Portals", id: "Portal" }, line: h(0), crop: [0.2, 0.3, 0.6, 0.55] },
    { name: { en: "Contract", id: "Kontrak" }, line: h(2) },
  ],
  tautin: [
    { name: { en: "Overview", id: "Ringkasan" }, line: caption },
    { name: { en: "Evidence", id: "Bukti" }, line: h(1), crop: [0.52, 0.22, 0.42, 0.7] },
    { name: { en: "AI hub", id: "Pusat AI" }, line: h(0), crop: [0.05, 0.3, 0.42, 0.55] },
  ],
  "rw25-cimahi": [
    { name: { en: "Start", id: "Mulai" }, line: caption },
    { name: { en: "Residents", id: "Warga" }, line: h(2), crop: [0, 0.5, 1, 0.5] },
    { name: { en: "Admin", id: "Pengurus" }, line: h(1) },
  ],
  "bojong-travel": [
    { name: { en: "Map", id: "Peta" }, line: caption },
    { name: { en: "Simulation", id: "Simulasi" }, line: h(0), crop: [0, 0.35, 0.2, 0.37] },
    { name: same("BojongBot"), line: h(1), crop: [0.69, 0.16, 0.29, 0.82] },
  ],
  "agv-line-follower": [
    { name: { en: "Vehicle", id: "Kendaraan" }, line: h(1) },
    { name: { en: "Parts", id: "Komponen" }, line: h(0), parts: ["PCB", "ESP32 DevKitC", "Motor driver", "Line sensor", "Load cell", "Battery holder"] },
    { name: { en: "Schematic", id: "Skema" }, line: h(2), image: "/images/mini-agv-line-follower.webp" },
    { name: same("Dashboard"), line: caption, image: "/images/agv-dashboard.webp" },
  ],
  "rc-iot": [
    { name: { en: "Vehicle", id: "Kendaraan" }, line: h(1) },
    { name: { en: "Parts", id: "Komponen" }, line: h(0), parts: ["PCB", "ESP32 DevKitC", "Motor driver", "Wheel encoder", "TT gear motor"] },
    { name: { en: "Schematic", id: "Skema" }, line: h(3), image: "/images/mini-agv-rc.webp" },
    { name: same("Dashboard"), line: caption, image: "/images/rc-iot-dashboard.webp" },
  ],
};

/** The device a web project is shown on. */
export const DEVICE: Record<string, "monitor" | "laptop" | "phone"> = {
  "kai-rams": "monitor", gizantara: "laptop", tautin: "laptop", "rw25-cimahi": "phone", "bojong-travel": "monitor",
};
export const PICTURE: Record<string, string> = {
  "kai-rams": "/images/kai-rams.webp", gizantara: "/images/gizantara-landing.webp", tautin: "/images/tautin-landing.webp",
  "rw25-cimahi": "/images/pharmindo.webp", "bojong-travel": "/images/bojong-travel.webp",
};

// Part names as the 3D models carry them; the pairs are model-viewer.tsx's. Names that read the same are left out.
const PART_ID: Record<string, string> = {
  "2D LiDAR": "LiDAR 2D", "Kinect camera": "Kamera Kinect", "Controller PCB": "PCB kontroler", "Motor driver ×2": "Driver motor ×2", "Motor driver": "Driver motor",
  "12 V battery ×2": "Baterai 12 V ×2", "Line sensor ×3": "Sensor garis ×3", "Battery holder": "Dudukan baterai", "Wheel encoder ×2": "Encoder roda ×2",
  "TT gear motor ×4": "Motor gearbox TT ×4", illustration: "ilustrasi", "Drive wheel ×2": "Roda penggerak ×2", "DC motor ×2": "Motor DC ×2",
};
export const partName = (label: string, detail?: string) => {
  const say = (x: string) => (document.documentElement.lang === "id" ? (PART_ID[x] ?? x) : x);
  // The board of the small robots is not drawn yet: its label says so.
  return say(label) + (detail === "illustration" ? `, ${say(detail)}` : "");
};
