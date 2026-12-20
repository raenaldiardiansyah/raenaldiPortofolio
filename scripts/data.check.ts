// Self-check: every project has an Indonesian text that lines up with the English one. Run with
// `node scripts/data.check.ts` after editing a project.
import assert from "node:assert";
import { existsSync } from "node:fs";
import { CATEGORY, indonesian, projectsIn, STATUS } from "../src/data/projects.id.ts";
import { projects } from "../src/data/projects.ts";

for (const p of projects) {
  const t = indonesian[p.slug];
  assert(t, `${p.slug}: no Indonesian text`);
  for (const list of ["overview", "highlights", "log"] as const) {
    assert.equal(t[list]?.length ?? 0, p[list]?.length ?? 0, `${p.slug}: ${list} differs in length`);
  }
  assert.equal(!!t.image, !!p.image, `${p.slug}: image text`);
  assert.equal(!!t.model, !!p.model, `${p.slug}: model text`);
  assert(STATUS[p.status] && CATEGORY[p.category], `${p.slug}: status or category`);
  for (const v of p.versions ?? []) {
    assert(existsSync(`public${v.schematic.src}`), `${p.slug}/${v.id}: schematic file missing`);
    assert(v.parts.length > 0, `${p.slug}/${v.id}: no parts`);
  }
}
assert.deepEqual(Object.keys(indonesian).sort(), projects.map((p) => p.slug).sort(), "a translation without a project");
for (const p of projectsIn("id")) assert(!/\b(May|Aug|Oct|Dec|now)\b/.test(p.timeline), `${p.slug}: date not translated`);
console.log(`ok: ${projects.length} projects in both languages`);
