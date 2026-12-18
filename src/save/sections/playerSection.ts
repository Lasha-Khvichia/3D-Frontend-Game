import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { defineSection } from "../saveSection";
import { isFiniteNumber, isPlainObject } from "../shapeChecks";

type PlayerData = { readonly x: number; readonly z: number; readonly yaw: number };

const facing = new Vector3();

/** Where the player stands and which way they face. Their height comes from the ground. */
export const playerSection = defineSection<PlayerData>({
  key: "player",
  version: 1,
  upgrades: {},
  fits: (data: unknown): data is PlayerData =>
    isPlainObject(data) &&
    isFiniteNumber(data.x) &&
    isFiniteNumber(data.z) &&
    isFiniteNumber(data.yaw),
  collect: (world) => {
    const { bean, camera } = world.player.controller;
    camera.getDirectionToRef(Vector3.Forward(), facing);
    return { x: bean.position.x, z: bean.position.z, yaw: Math.atan2(facing.x, facing.z) };
  },
  restore: (world, data) => world.player.controller.teleportTo(data.x, data.z, data.yaw),
});
