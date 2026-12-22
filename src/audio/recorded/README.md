# src/audio/recorded

Sounds played from recordings, where there is one: footsteps on each ground,
wading, swimming strokes and splashes. Whatever has no recording is made in
code, so the game is whole with an empty folder.

## How it works

1. `takes/` holds the recordings, named `<what>-<number>.mp3`, for example
   `stone-1.mp3`. `RecordedSounds` finds every file there by itself.
2. As the game loads, `cutTake` cuts each file into its separate sounds: a
   recording of eight steps gives eight. All are brought to one level.
3. Each time, one is picked at random, never the same twice running.

What can be recorded: `grass`, `dirt`, `sand`, `stone`, `wood`, `snow`, `ice`,
`water`, `mud` (soaked grass and dirt), `stroke` and `splash`.

## `takes/` is not in git

The files are made with ElevenLabs. Its terms forbid sharing them as separate
sound files, and this repository is public. A fresh copy of the repository has
none and uses the sounds made in code.

To make one, ask ElevenLabs sound effects for, in these words: "Footsteps
walking on <ground>, leather boots, slow even pace, eight separate steps,
close-mic". Save it here under its name and reload.

## Who reaches what

Nobody chooses between the two: a recording is used as soon as its file is
there. The Sound volume setting covers both.

## Start reading

`RecordedSounds.ts`, then `cutTake.ts`. Who plays them: `FootstepSound.ts` and
`SoundScape.water`.
