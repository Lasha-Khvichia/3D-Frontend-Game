import type { Forecast } from "../weather/forecast";
import type { Hour, Task } from "./day/dayRules";

/**
 * What the woodcutter says. Drafts, for Nick to read before anybody else does:
 * short, dry, and never about the story.
 */
const AT_WORK: Partial<Record<Task, readonly string[]>> = {
  chop: [
    "Ash splits clean. Elm never does.",
    "Mind the halves. They fly where they like.",
    "Every hearth on this row burns my wood. You can count them by the smoke.",
  ],
  visit: ["The oven eats more than I do. I bring it wood, it gives me bread."],
  bench: ["Best hour there is. Nobody wants wood before dark."],
  tendFire: ["Fire first. Then a man can talk."],
  eat: ["Bread, cheese, and nobody asking for firewood. Let me have it."],
};
const KEPT_IN = {
  snow: "The snow is over the block. I split nothing till it melts.",
  wet: "Not in this. Wet hands and an axe, and you count fingers.",
  cold: "Too cold to be out. The axe would crack before the log.",
  night: "It is late. The bar goes on the door soon.",
} as const;
const COLD_NIGHTS = "Keep your fire in at night. The cold gathers at the floor.";

const GREETINGS = [
  [11, "Morning."],
  [17, "Good day to you."],
  [24, "Evening."],
] as const;

/** What tomorrow's weather is called in the forecast, and what he makes of it. */
const TOMORROW = [
  [/blizzard|snow/i, "Snow tomorrow. Get your wood in today."],
  [/thunder|hail/i, "There is a storm in tomorrow. Bolt your shutters."],
  [/rain|downpour|drizzle|sleet/i, "Rain tomorrow. My knee says so, and it does not lie."],
  [/fog|mist/i, "Fog tomorrow. Keep to the road."],
  [/purple/i, "I have seen the sky go purple before. Do not ask me why."],
  [/./, "Dry tomorrow. You will hear my axe."],
] as const;

/** The things he has to say now, in the order he says them if you keep asking. */
export function sayingsNow(
  task: Task,
  hour: Hour,
  tomorrow: Forecast,
  inHisHouse: boolean,
): string[] {
  const greeting = GREETINGS.find(([until]) => hour.hour < until)![1];
  const own = AT_WORK[task] ?? [keptIn(hour)];
  const sky = TOMORROW.find(([name]) => name.test(tomorrow.name))![1];
  return [
    inHisHouse ? `${greeting} You are in my house. I hope you wiped your boots.` : greeting,
    ...own,
    sky,
    ...(hour.temperature < 3 ? [COLD_NIGHTS] : []),
  ];
}

function keptIn({ snow, falling, thunder, temperature }: Hour): string {
  if (thunder || falling > 0.08) return KEPT_IN.wet;
  if (snow > 0.3) return KEPT_IN.snow;
  return temperature < -12 ? KEPT_IN.cold : KEPT_IN.night;
}
