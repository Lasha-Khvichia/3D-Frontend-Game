import type { SoundGroup } from "../SoundMixer";
import type { Deed } from "./deedRecipes";

/** What is done out in the world: all but the menu's click, which has a volume of its own. */
export type WorldDeed = Exclude<Deed, "click">;

/** Whose volume each deed follows. */
export const DEED_GROUPS: Readonly<Record<WorldDeed, SoundGroup>> = {
  door: "houses",
  shut: "houses",
  shutter: "houses",
  bar: "houses",
  bolt: "houses",
  douse: "houses",
  kindle: "houses",
  sword: "tools",
  cut: "tools",
  chop: "tools",
  hoe: "tools",
  scoop: "tools",
  toss: "tools",
  heap: "tools",
  sow: "tools",
  pour: "tools",
  fill: "tools",
  reap: "tools",
  pull: "tools",
  eat: "tools",
  sleep: "houses",
  mount: "tools",
  thump: "tools",
  ignite: "tools",
  boom: "tools",
  grunt: "animals",
  squeal: "animals",
};
