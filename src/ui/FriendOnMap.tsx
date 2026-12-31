import { friendPlace } from "../online/friendPlace";
import { useGameStats } from "./useGameStats";

type FriendOnMapProps = {
  toPixel: (x: number, z: number) => { px: number; py: number };
  /** Keeps it the same size on the screen however far the map is zoomed. */
  upright: string;
};

/** Where the friend is on the big map, and which way they face. Drawn again whenever the stats are. */
export function FriendOnMap({ toPixel, upright }: FriendOnMapProps) {
  const { online } = useGameStats();
  if (online.stage !== "together" || !friendPlace.isHere) return null;
  const { px: left, py: top } = toPixel(friendPlace.x, friendPlace.z);
  return (
    <>
      <span
        className="world-map__label is-settlement"
        style={{ left, top, transform: `${upright} translateY(1.5em)` }}
      >
        {friendPlace.name}
      </span>
      <svg
        className="world-map__you is-friend"
        viewBox="-12 -12 24 24"
        style={{ left, top, transform: `${upright} rotate(${friendPlace.yaw}rad)` }}
      >
        <path d="M0 -10 L7 8 L0 4 L-7 8 Z" />
      </svg>
    </>
  );
}
