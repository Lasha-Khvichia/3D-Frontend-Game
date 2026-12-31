/**
 * Loads one real save of every layout and version the game has ever written,
 * and fails if any of them can no longer be read — or if a damaged or newer
 * file is not refused. Run by `npm run check:saves`, which `npm run build`
 * runs too.
 *
 * When a section's version is raised, add a file written by the build before
 * it to `examples/`: that is the save the new upgrade must still read.
 */
import beforeFarming from "./examples/format-1-before-farming.json";
import format1 from "./examples/format-1.json";
import format2 from "./examples/format-2.json";
import dugSnow from "./examples/format-2-dug-snow.json";
import chilled from "./examples/format-2-chilled.json";
import fireOut from "./examples/format-2-fire-out.json";
import tilled from "./examples/format-2-tilled.json";
import { readSaveFile } from "./readSaveFile";
import { RETIRED_SECTIONS, SAVE_SECTIONS } from "./saveSections";

const MUST_LOAD: Record<string, unknown> = {
  "format 1": format1,
  "format 1, before farming": beforeFarming,
  "format 2": format2,
  "format 2, with dug snow and a held week": dugSnow,
  "format 2, with a fire put out": fireOut,
  "format 2, chilled and wet": chilled,
  "format 2, with broken ground and nothing sown": tilled,
};

const MUST_REFUSE: Record<string, unknown> = {
  "not a save": { hello: "world" },
  "a newer layout": { ...format2, format: 99 },
  "a part this build does not know": {
    ...format2,
    sections: { ...format2.sections, crops: { version: 1, data: {} } },
  },
  "a newer section": {
    ...format2,
    sections: { ...format2.sections, farm: { version: 99, data: {} } },
  },
  "a damaged section": {
    ...format2,
    sections: { ...format2.sections, player: { version: 1, data: { x: "here" } } },
  },
  "snow cut short": {
    ...dugSnow,
    sections: {
      ...dugSnow.sections,
      snow: {
        version: 2,
        data: { filled: 0, settled: 0, blocks: [{ column: 0, row: 0, levels: "AAAA" }] },
      },
    },
  },
  "a fire with no name": {
    ...fireOut,
    sections: { ...fireOut.sections, fires: { version: 1, data: { out: [5] } } },
  },
  "a crop nobody knows": {
    ...tilled,
    sections: {
      ...tilled.sections,
      farm: {
        version: 2,
        data: { tilled: [1], sown: [{ square: 1, kind: "weeds", sownAt: 9, watered: [] }] },
      },
    },
  },
  "a kit with no names": {
    ...tilled,
    sections: {
      ...tilled.sections,
      carrying: { version: 2, data: { ...tilled.sections.carrying.data, given: [7] } },
    },
  },
  "a warmth that is no number": {
    ...chilled,
    sections: { ...chilled.sections, warmth: { version: 1, data: { warmth: "hot", wet: 0 } } },
  },
  "a damaged clock": { ...format2, totalHours: "noon" },
};

const failures: string[] = [];

for (const [name, raw] of Object.entries(MUST_LOAD)) {
  const read = readSaveFile(raw, SAVE_SECTIONS, RETIRED_SECTIONS);
  if (!read.ok) failures.push(`${name} must load, but: ${read.reason}`);
  else console.log(`loads:   ${name} (${[...read.sections.keys()].join(", ")})`);
}
for (const [name, raw] of Object.entries(MUST_REFUSE)) {
  const read = readSaveFile(raw, SAVE_SECTIONS, RETIRED_SECTIONS);
  if (read.ok) failures.push(`${name} must be refused, but it loaded`);
  else console.log(`refuses: ${name}`);
}

// Every section can be brought up from version 1, one step at a time.
const keys = new Set<string>();
for (const section of SAVE_SECTIONS) {
  if (keys.has(section.key)) failures.push(`two sections are called "${section.key}"`);
  if (RETIRED_SECTIONS.includes(section.key)) failures.push(`"${section.key}" is also retired`);
  keys.add(section.key);
  for (let version = 1; version < section.version; version += 1) {
    if (!section.upgrades[version])
      failures.push(`"${section.key}" has no upgrade from ${version}`);
  }
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`FAILED: ${failure}`);
  process.exit(1);
}
console.log("Every save example reads as it should.");
