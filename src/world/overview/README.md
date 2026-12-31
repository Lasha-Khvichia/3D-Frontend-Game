# src/world/overview

The whole land as it is seen from high up on the broom.

The world is built only round the player and ends in fog at 1,200 m. From among the
clouds, 1,400 m up and more, there was nothing below. This draws the far land there,
from a picture, on one dome round the eye.

## Main flows

1. After loading, `serveLandBelow` paints a picture of the land in idle moments
   (`paintLandPicture`): its colour and its relief, with houses and trees as dots
   (`dotHousesAndTrees`), and the forests as dark crowns (`coverWithCrowns`). `map/afterLoading` holds it back until the game is open.
2. Each step `LandBelow` asks how high the player is over the ground. The picture
   begins to show at 110 m of air and shows whole at 420 m. On foot the dome is not
   drawn at all.
3. The shader walks each ray to the relief, so mountains stand up and hide what is
   behind them. It adds the season, the snow, the ice on the sea, the light, the mountains' shade and
   the clouds' shadows (`bindLandBelow`).
4. The real ground near the player goes over into the picture through the fog.

## Rules that fail silently

- **The shader is written twice**, `landBelowGlsl` and `landBelowWgsl`. The numbers they
  share are in `landBelowLook`, once.
- **Its place in the drawing order is `LAND_BELOW`** (`sky/seeThroughOrder.ts`): over the
  sea, under the clouds when the eye is among them.

## Who reaches what

The player on the broom, on both maps. On foot, on any mountain, nothing of it shows.

## Start reading

`LandBelow.ts`, `paintLandPicture.ts`, then one of the two shaders. The clouds
themselves: the root `README.md`, "Sky and clouds".
