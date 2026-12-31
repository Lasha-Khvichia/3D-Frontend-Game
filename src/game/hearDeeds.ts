import type { SoundScape } from "../audio/SoundScape";
import type { Boars } from "../world/creatures/Boars";
import type { Farming } from "../world/farm/Farming";
import type { VillageFires } from "../world/fire/VillageFires";
import type { VillageOpenings } from "../world/openings/VillageOpenings";
import type { Villagers } from "../world/people/Villagers";
import type { SnowGround } from "../world/weather/snow/SnowGround";

type Heard = {
  readonly openings: VillageOpenings;
  readonly fires: VillageFires;
  readonly boars: Boars;
  readonly villagers: Villagers;
  readonly farming: Farming;
  readonly snow: SnowGround;
};

/**
 * What happens out in the world and is heard once: doors, shutters, fires, boars, an axe,
 * broken ground and snow coming down. What the player's own hands do is told
 * to the sound where it is done, in `fight` and `shovelSnow`.
 */
export function hearDeeds(
  sound: SoundScape,
  { openings, fires, boars, villagers, farming, snow }: Heard,
): void {
  openings.onSound((what, at) => sound.deed(what, 1, at));
  fires.onTended((lit, at) => sound.deed(lit ? "kindle" : "douse", 1, at));
  boars.onCry((what, strength, at) => sound.deed(what, strength, at));
  villagers.onBlow((at) => sound.deed("chop", 1, at));
  farming.onBroken((at) => sound.deed("hoe", 1, at));
  snow.onHeaped((at) => sound.deed("heap", 1, at));
}
