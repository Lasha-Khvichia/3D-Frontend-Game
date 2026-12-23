import { smoothStep } from "../world/blend";
import { PLAYER_HEIGHT } from "../player/createPlayerBean";
import type { World } from "./buildWorld";

/** Metres up at which the shadows begin to leave the player, and at which they are all on the ground. */
const LEAVES_FROM = 3;
const ON_THE_GROUND = 30;
/** Metres ahead of a flier they are laid, at most: where the flier looks. */
const AHEAD = 20;

/**
 * Keeps the sky light's shadows where they are seen. On Low and High they
 * cover 48 m round one point. That was the player, and from a broom the ground
 * below had none: the shadows of high flight lay far down-sun. So as the
 * player rises, the point goes down to the ground and out in front.
 */
export function aimShadows({ eye, player, shadowFocus, winterGround }: World): void {
  const ground = winterGround.heightAt(eye.x, eye.z);
  const above = Math.max(0, eye.y - PLAYER_HEIGHT / 2 - ground);
  const share = smoothStep(LEAVES_FROM, ON_THE_GROUND, above);
  const ahead = Math.min(AHEAD, above / 2) * share;
  const yaw = player.controller.bean.rotation.y;
  shadowFocus.set(
    eye.x + Math.sin(yaw) * ahead,
    eye.y - above * share,
    eye.z + Math.cos(yaw) * ahead,
  );
}
