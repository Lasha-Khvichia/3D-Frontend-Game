import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { BUCKET_HOLDS } from "../items/itemKinds";
import { lookAtGround } from "../player/aim/lookAtGround";
import { squarelyAt } from "../player/aim/squarelyAt";
import { SEA_LEVEL } from "../world/terrain/terrainConstants";
import type { World } from "./buildWorld";

/** Metres from the eye a barrel is dipped into, and how squarely it must be looked at. */
const BARREL_REACH = 1.5;
const FACING_IT = 0.5;
/** Metres along the ground the bucket reaches out over a bank. */
const BANK_REACH = 2.2;
/** Water this shallow does not cover the bucket's lip. */
const DEEP_ENOUGH = 0.08;
/** A river this little above the sea is the sea come up it. */
const FRESH_ABOVE = 0.05;

const bank = new Vector3();

/**
 * The bucket at a river, or at a barrel by any house: `E` fills it. Returns
 * the line to show, or an empty string away from water: on the press too, so
 * the same press does not go on to water the crop beside the barrel. The
 * nearest river is 500 m from the village, so without the barrels a village
 * field would mean a four-minute walk for every bucket.
 */
export function fillBucket(world: World, facing: Vector3, pressed: boolean): string {
  const { carrying } = world;
  const held = carrying.inventory.mainHand;
  const full = held?.id === "water-bucket" && held.count >= BUCKET_HOLDS;
  if (full || (held?.id !== "bucket" && held?.id !== "water-bucket")) return "";
  const refusal = atWater(world, facing);
  if (refusal !== "") return refusal ?? "";
  if (pressed) {
    carrying.turnHeldInto("water-bucket", BUCKET_HOLDS);
    carrying.dip();
    world.sound.deed("fill");
  }
  return "E  fill the bucket";
}

/** "" at fresh water, why not at any other, and null where there is none. */
function atWater({ barrels, terrain, winterGround, eye }: World, facing: Vector3): string | null {
  const barrel = barrels.inReach(eye, BARREL_REACH);
  if (barrel && squarelyAt(eye, facing, barrel) > FACING_IT) return "";
  const aim = lookAtGround(eye, facing, terrain, BANK_REACH, bank);
  if (!aim || terrain.waterDepthAt(aim.x, aim.z) < DEEP_ENOUGH) return null;
  const isSea = terrain.waterSurfaceAt(aim.x, aim.z) < SEA_LEVEL + FRESH_ABOVE;
  if (winterGround.heightAt(aim.x, aim.z) > terrain.heightAt(aim.x, aim.z)) {
    return isSea ? "The sea is frozen" : "The river is frozen";
  }
  return isSea ? "Sea water would kill the crops" : "";
}
