import { FPS, type ShotList } from "@lore/shared";
import type { StereoClip } from "../../voice/audio/ffmpeg";
import { compose } from "./compose";
import { SR } from "./synth";

export { compose, shapeOf, type SongPlan } from "./compose";

/** The song of a spec ad, exactly as long as the ad. */
export function songOf(list: ShotList): StereoClip {
  if (!list.ad) throw new Error("only a spec ad has a song of its own");
  const moments = list.shots.flatMap((s) => (s.ad ? [{ beats: s.ad.beats, press: s.ad.tap !== undefined }] : []));
  const seconds = list.shots.reduce((sum, s) => sum + (s.end - s.start), 0);
  const { left, right } = compose({ look: list.ad, moments, length: Math.round((Math.round(seconds * FPS) * SR) / FPS) });
  return { mid: left.map((l, i) => (l + right[i]!) / 2), side: left.map((l, i) => (l - right[i]!) / 2) };
}
