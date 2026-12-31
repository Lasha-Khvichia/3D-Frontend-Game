# src/core

The engine, the scene and the loop. Nothing else in the game creates any of them.

## Main flows

**Starting.** `createEngine` asks for WebGPU, then for WebGL2. `GameRuntime` owns the
engine and the scene. `main.ts` gives it the simulation step and the frame update.

**One drawn frame** (`FrameRunner.run`).

1. Paused: particles are held (`ParticleFreeze`), the world is drawn, and no step runs.
2. `AutoResolution.frame` judges the frames and may change the resolution. **This is
   before anything is drawn.** A new resolution throws the screen's picture away. Done
   after the drawing, WebGPU refused that whole frame, with a warning about a destroyed
   texture, each time the resolution changed.
3. `FixedStepLoop` runs the steps the clock owes, 60 a second, at most 5 at once.
4. The frame update places the camera and what is held between the last two steps, and
   the scene is drawn.
5. `StatsReporter` counts the frame for the stats panel.

**When a frame is drawn** (`FramePacer`). It asks the browser for frames in the engine's
place. With the menu's Steady frames on, a fast screen draws every second or third
refresh, always the same number apart and never under 60 a second. Babylon's own `maxFPS`
is not used: 60 on a 144 Hz screen would draw after two refreshes, then three, and shake.

**The resolution comes back** (`AutoResolution`). It steps down after a second slower than
18 ms, and up after three seconds under 13.5 ms. A 60 Hz screen never draws faster than
16.7 ms, so there it also tries a step up after 20 seconds of holding 60. If that proves
too much within 10 seconds, the next try waits twice as long, up to 320 seconds.

**Fast drawing** (`setFastDrawing`, WebGPU only). Babylon keeps the commands that drew a
mesh and plays them again. It does not notice three things, and `keptDrawing.ts` is there
for them:

| What changes while playing                          | Use                  | Without it                            |
| --------------------------------------------------- | -------------------- | ------------------------------------- |
| A buffer of instances is replaced by another        | `setInstances`       | WebGPU throws the whole frame away    |
| Fewer or more triangles of a mesh are drawn         | `setDrawnCorners`    | the old number is drawn, no error     |
| Particles are drawn to the screen, then to the rays | `neverKeepParticles` | the frame is lost, or smoke misplaced |

Never call `thinInstanceSetBuffer` on a mesh that already has one, and never write
`indexCount`, anywhere else. Changing the contents of a buffer in place is safe.

**What else is here.** `WorldEntity` is the base of every object in the world: an `id`
and `dispose`. `toggleInspector` opens Babylon's inspector.

## Who reaches what

The player, through the menu's resolution settings, Performance (Fast drawing, Steady
frames) and the pause. No system may draw or
run a loop of its own.

## Start reading

`GameRuntime.ts`, then `FrameRunner.ts` and `FixedStepLoop.ts`. The frame budget is in the
root `README.md`, "Frame rate".
