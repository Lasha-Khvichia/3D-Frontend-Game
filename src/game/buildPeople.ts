import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import type { Scene } from "@babylonjs/core/scene";
import type { Footprint } from "../world/footprint";
import { villageTrunks } from "../world/forest/villageTrees";
import { houseEvening } from "../world/nightLights/houseEvenings";
import { homePlaces } from "../world/people/day/homePlaces";
import { WalkGrid } from "../world/people/paths/walkGrid";
import { Villager } from "../world/people/Villager";
import { Villagers } from "../world/people/Villagers";
import { WOODCUTTER, WOODCUTTER_HOME } from "../world/people/woodcutter";
import { villageStreet } from "../world/roads/villageStreet";
import type { Land } from "./buildLand";
import type { Village } from "./buildVillage";
import type { WorldWeather } from "./buildWeather";

/** Metres past the street's ends and its houses' backs that its people walk. */
const ROUND_THE_STREET = 16;
const BEHIND_THE_HOUSES = 24;
/** Metres round a lantern's post, and what a trunk's bark adds to its size. */
const POST = 0.08;
const BARK = 0.1;

/** The ground a mesh stands on, as a box: a hearth's, its chimney outside included. */
function groundUnder(mesh: AbstractMesh): Footprint {
  const { minimumWorld, maximumWorld } = mesh.getBoundingInfo().boundingBox;
  return {
    ...{ minX: minimumWorld.x, maxX: maximumWorld.x },
    ...{ minZ: minimumWorld.z, maxZ: maximumWorld.z },
  };
}

/**
 * Who lives in the village, and what they walk among: the houses with their doors, and
 * everything that stands about. One villager so far, the woodcutter.
 */
export function buildPeople(
  scene: Scene,
  { terrain }: Land,
  village: Village,
  weather: WorldWeather,
) {
  const { houses, openings, fires, barrels, lanterns, woodcutter } = village;
  const { home, bed, yard, bench, visit, body } = woodcutter;
  const street = villageStreet();
  const area = {
    minX: street.westX - ROUND_THE_STREET,
    maxX: street.eastX + ROUND_THE_STREET,
    minZ: street.centreZ - street.halfWidth - BEHIND_THE_HOUSES,
    maxZ: street.centreZ + street.halfWidth + BEHIND_THE_HOUSES,
  };
  const near = ({ x, z }: { x: number; z: number }): boolean =>
    x > area.minX && x < area.maxX && z > area.minZ && z < area.maxZ;
  const round = [
    ...barrels.places.map(({ x, z, scale }) => ({ x, z, radius: 0.36 * scale })),
    ...lanterns.places.filter(({ wall }) => !wall).map(({ x, z }) => ({ x, z, radius: POST })),
    ...villageTrunks().map(({ x, z, radius }) => ({ x, z, radius: radius + BARK })),
    ...yard.solid.round,
  ].filter(near);
  const grid = new WalkGrid(
    area,
    houses.filter(({ centreX, centreZ }) => near({ x: centreX, z: centreZ })),
    round,
    [
      ...yard.solid.boxes,
      ...fires.hearths.map(({ stonework }) => groundUnder(stonework)),
      ...[village.bed.place, bed.place].map(({ low, high }) => ({
        ...{ minX: low.x, maxX: high.x, minZ: low.z, maxZ: high.z },
      })),
    ].filter((box) => near({ x: box.minX, z: box.minZ })),
  );
  const own = (opening: { houseName: string }) => opening.houseName === WOODCUTTER_HOME;
  const door = openings.doors.find((each) => own(each.opening))!;
  const hearth = fires.hearths.find(own)!;
  const jost = new Villager(
    WOODCUTTER.name,
    homePlaces(home, door, hearth, bed.place, yard.work, bench, visit),
    yard,
    {
      ...{ ground: terrain, grid, openings, fires },
      snowAt: (x, z) => weather.snow.standsAt(x, z),
    },
  );
  const villagers = new Villagers(scene, [{ villager: jost, body }]);
  // He goes to bed when his windows go dark.
  const { bedtime } = houseEvening(WOODCUTTER_HOME);
  return { villagers, bedtimeOf: () => bedtime };
}
