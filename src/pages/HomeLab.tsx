// Review page for the ten home page options: /lab/home lists them, /lab/home/n01 opens one (n = round 2; round 1, o01 to o10, still opens by address). Not linked from the site.
// Each option is a whole page: src/components/home-lab/<id>/index.tsx, default export, no props.
import { Suspense, lazy, type ComponentType } from "react";
import { useParams } from "wouter";

const files = import.meta.glob<{ default: ComponentType }>("../components/home-lab/*/index.tsx");
const options = Object.fromEntries(
  Object.entries(files).map(([path, load]) => [path.split("/").at(-2)!, lazy(load)]),
);

const thumbs = import.meta.glob<string>("../components/home-lab/thumbs/*.jpg", { eager: true, import: "default" });
const names: Record<string, string> = {
  n01: "Perakitan", n02: "Rute", n03: "Gudang", n04: "Pindai", n05: "Sorot",
  n06: "Pilih robot", n07: "Meja", n08: "Papan", n09: "Kamera", n10: "Kotak", n11: "Kombinasi",
};

export default function HomeLab() {
  const { id = "" } = useParams<{ id: string }>();
  const Option = options[id];
  if (Option)
    return (
      <Suspense fallback={null}>
        <Option />
      </Suspense>
    );
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="text-2xl font-medium">Opsi homepage</h1>
      <ul className="mt-6 grid gap-x-6 gap-y-8 sm:grid-cols-2">
        {Object.keys(options).filter((k) => k in names).sort().map((k) => (
          <li key={k}>
            <a className="block" href={`/lab/home/${k}`}>
              <img className="w-full border" src={thumbs[`../components/home-lab/thumbs/${k}.jpg`]} alt="" width={720} height={450} />
              <span className="mt-2 block">{k.slice(1)} {names[k]}</span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
