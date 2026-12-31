import type { Scene } from "@babylonjs/core/scene";
import { Bed } from "../bed/Bed";
import type { House } from "../houses/buildHouse";
import type { HouseName } from "../houses/houseShapes";
import { createBodyMaterials } from "./body/bodyMaterials";
import { loadBody } from "./body/loadBody";
import { PersonBody } from "./body/PersonBody";
import { Woodyard, type Spot } from "./yard/Woodyard";

/** Who he is. The name is a placeholder, as every name in the design plan is. */
export const WOODCUTTER = { id: "woodcutter", name: "Jost Harke" } as const;
/** The small cottage at the west end of the street, and the house whose oven he brings wood to. */
export const WOODCUTTER_HOME: HouseName = "cottageWest";
const VISITS: HouseName = "bakehouse";

const [EAST, SOUTH, NORTH] = [Math.PI / 2, Math.PI, 0];

/** Metres his chopping block is off his west wall, where the street sees him work. */
const YARD_OUT = 5.1;
/** The bench stands left of his door, its back to the wall. */
const BENCH_ALONG = 1.95;
const BENCH_OUT = 0.24;

/**
 * The woodcutter's things: his body, his bed, his yard and his bench. Built
 * with the village, because the grass has to keep off them and his own fire has
 * to throw his shadow. What he does with them is worked out later, when there is weather.
 */
export function buildWoodcutter(
  scene: Scene,
  houses: readonly House[],
  heightAt: (x: number, z: number) => number,
) {
  const named = (name: HouseName): House => houses.find((house) => house.blueprint.name === name)!;
  const [home, oven] = [named(WOODCUTTER_HOME), named(VISITS)];
  const { width, depth } = home.blueprint;
  const work: Spot = {
    x: home.centreX - width / 2 - YARD_OUT,
    z: home.centreZ + 0.1,
    heading: EAST,
  };
  const bench: Spot = {
    x: home.centreX - BENCH_ALONG,
    z: home.centreZ + depth / 2 + BENCH_OUT,
    heading: NORTH,
  };
  // Before the bakehouse, to one side of its door.
  const visit: Spot = {
    x: oven.centreX - 1.1,
    z: oven.centreZ + oven.blueprint.depth / 2 + 1.3,
    heading: SOUTH,
  };
  const { id } = WOODCUTTER;
  const body = new PersonBody(scene, id, createBodyMaterials(scene, id));
  const arrives = async (): Promise<boolean> => {
    try {
      body.arrive(await loadBody(`models/${id}.glb`));
      return true;
    } catch (error) {
      console.warn("The woodcutter did not load; his house stands empty.", error);
      return false;
    }
  };
  const bed = new Bed(scene, houses, WOODCUTTER_HOME);
  const yard = new Woodyard(scene, work, bench, heightAt);
  const arrived = arrives();
  return {
    ...{ home, body, bed, yard, bench, visit, arrived },
    /** Settles once he and all his things are here, or have failed to come. */
    ready: Promise.all([arrived, bed.ready, yard.ready]),
  };
}
