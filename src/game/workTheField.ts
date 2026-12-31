import type { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { dateAt } from "../world/calendar/calendar";
import { BURIED_UNDER, canTillAt } from "../world/farm/canTillAt";
import type { Crop } from "../world/farm/crops/CropField";
import { cropOfSeed, CROPS, isSowingMonth, type CropId } from "../world/farm/crops/cropKinds";
import { harvestOf } from "../world/farm/crops/harvestOf";
import { THIRSTY } from "../world/farm/crops/growCrop";
import type { AimedSquare } from "../world/farm/Farming";
import type { World } from "./buildWorld";

/** In these hands nobody is farming: a growing crop is not talked about. */
const NOT_FARMING = new Set(["sword", "shovel", "lantern"]);
/** Metres round a trunk that are all root. A forest is planted as far as this from any broken ground. */
const ROOTS = 2.9;
/** Damper than this it needs no water. */
const WELL_WATERED = 0.85;

const nameOf = (kind: CropId): string => CROPS[kind].name.toLowerCase();

/**
 * One step of work on the square of field the player aims at, with whatever
 * is in hand: the hoe breaks it, seed is sown, the bucket waters, the sickle
 * reaps. One press of `E` does one thing. Returns the line to show.
 */
export function workTheField(world: World, facing: Vector3, pressed: boolean): string {
  const { farming, crops, carrying, eye, terrain } = world;
  const held = carrying.inHand;
  const square = farming.aim(eye, facing, (x, z) => world.snow.standsAt(x, z));
  const crop = square && crops.at(square.key);
  const seed = cropOfSeed(held);
  if (!square || (!crop && held !== "hoe" && !seed)) {
    farming.mark(null, false);
    return "";
  }
  if (!square.tilled && held === "hoe") {
    if (world.forest.trunkWithin(square.x, square.z, ROOTS)) {
      farming.mark(square, false);
      return "Too close to a tree: its roots are in the way";
    }
    const line = farming.hoe(square, pressed, eye);
    if (pressed && line === "") carrying.dip();
    return line;
  }
  if (square.snow > BURIED_UNDER) {
    farming.mark(null, false);
    return square.tilled && !NOT_FARMING.has(held ?? "") ? "Dig the snow away first" : "";
  }
  if (crop) return workCrop(world, square, crop, pressed);
  if (!seed) {
    farming.mark(null, false);
    return "";
  }
  if (square.tilled) return sow(world, square, seed, pressed);
  farming.mark(null, false);
  return canTillAt(terrain, square.x, square.z, square.snow)
    ? "Break the ground with the hoe first"
    : "";
}

function sow(world: World, square: AimedSquare, seed: CropId, pressed: boolean): string {
  const kind = CROPS[seed];
  const inSeason = isSowingMonth(kind, dateAt(world.dayNight.totalHours).month);
  world.farming.mark(square, inSeason);
  if (!inSeason) return kind.sowing.advice;
  if (!pressed) return `E  sow ${nameOf(seed)}`;
  if (world.crops.sow(square.key, seed)) {
    world.carrying.useUp();
    world.carrying.dip();
    world.sound.deed("sow");
  }
  return "";
}

/** A square with something growing on it, whatever is in hand. */
function workCrop(world: World, square: AimedSquare, crop: Crop, pressed: boolean): string {
  const { farming, crops, carrying } = world;
  const held = carrying.inHand;
  const kind = CROPS[crop.kind];
  const [dead, ripe] = [crop.now.health <= 0, crop.now.grown >= 1];
  if (dead || ripe) {
    const needsSickle = kind.needsSickle && !dead;
    const canTake = !needsSickle || held === "sickle";
    farming.mark(square, canTake);
    if (!canTake) return `Ripe ${nameOf(crop.kind)}: cut it with the sickle`;
    const does = dead ? "clear away the dead" : needsSickle ? "reap the" : "pull the";
    return pressed ? gather(world, square, crop, needsSickle) : `E  ${does} ${nameOf(crop.kind)}`;
  }
  if (NOT_FARMING.has(held ?? "")) {
    farming.mark(null, false);
    return "";
  }
  const water = crops.waterOf(crop);
  const grown = `${kind.name}, ${Math.floor(crop.now.grown * 100)}% grown`;
  const canWater = held === "water-bucket" && water < WELL_WATERED;
  farming.mark(square, canWater);
  if (!canWater) return water < THIRSTY ? `${grown}. Dry: it needs water` : grown;
  if (!pressed) return `E  water it. ${grown}`;
  crops.water(square.key);
  carrying.useUp(1, "bucket");
  carrying.dip();
  world.sound.deed("pour");
  return "";
}

/** Takes a crop up and puts what it gives in the bag; it stays where it is if the bag is full. */
function gather(world: World, square: AimedSquare, crop: Crop, cut: boolean): string {
  if (!world.carrying.stow(harvestOf(crop))) return "Your bag is full";
  world.crops.take(square.key);
  world.carrying.dip();
  world.sound.deed(cut ? "reap" : "pull");
  return "";
}
