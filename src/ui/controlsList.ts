/**
 * Every key the game listens for, and what it does.
 *
 * Written out by hand rather than read from the code: the keys live in five
 * different files, and a list that went looking for them would be a worse lie
 * than one somebody keeps up to date. If you add a key, add it here.
 */
export const CONTROLS: readonly { readonly keys: string; readonly does: string }[] = [
  { keys: "W A S D", does: "Walk. The arrow keys do the same. In deep water, swim where you look" },
  { keys: "Shift", does: "Run. In deep water, dive" },
  { keys: "Space", does: "Jump. In deep water, rise to the surface" },
  { keys: "Mouse", does: "Look around" },
  {
    keys: "Left click",
    does: "Swing the sword, dig and throw with the shovel, or eat the food in your hand",
  },
  { keys: "1 – 8", does: "Choose a slot on the bar" },
  { keys: "Wheel", does: "Step along the bar, either way" },
  { keys: "Tab", does: "Open the bag, and close it" },
  { keys: "L", does: "Move the lantern between your hand and your belt" },
  {
    keys: "E",
    does: "Work what is in front of you: shutters, a hearth fire, your bed. In the field, with the right thing in hand: break the ground, sow, water, reap. Fill the bucket at a river or a barrel",
  },
  {
    keys: "B",
    does: "Take off on your broom, and get off it. W flies where you look, Space up, Shift down, A and D sideways, S brakes. Press it in a fall to catch yourself",
  },
  {
    keys: "Alt",
    does: "On the broom: hold to fly three times as fast. To go up, look up: Alt with Space opens a menu of Windows",
  },
  {
    keys: "Alt + Z",
    does: "On the broom: the rocket, up to the speed of sound, until you let go of Alt. Alt + X does the same, where Alt + Z opens the NVIDIA overlay",
  },
  { keys: "F", does: "Bar a door from inside, bolt a window" },
  {
    keys: "C",
    does: "Take the camera out to fly round the world, up to 150 m from you, and back. W A S D fly, Space up, Shift down, the wheel sets the speed",
  },
  { keys: "T", does: "Hold to lift the mini-map to straight overhead" },
  { keys: "M", does: "Open the world map" },
  { keys: "Escape", does: "Pause. Walking into a door opens it; no key needed" },
];
