import { logger, task } from "@trigger.dev/sdk";
import {
  createServiceClient,
  runSoundJob,
  supabaseSoundLibrary,
  supabaseSoundProjectStore,
} from "@lore/worker-render/sound";

export type SoundTaskPayload = { projectId: string };

/**
 * Pipeline step: script > voice > plan > SOUND > render > qa > notify.
 * Claude Sonnet picks the music and the sound effects for the latest shot list (new sounds from ElevenLabs
 * when the library has none) and saves them as the next shot list version; then the five finished mixes
 * (mix_A..E.wav) are made with ffmpeg and stored in the `renders` bucket. No automatic retries: it spends
 * model and sound credits, and the run says what failed.
 */
export const soundTask = task({
  id: "sound",
  maxDuration: 1800,
  retry: { maxAttempts: 1 },
  run: async (payload: SoundTaskPayload) => {
    const db = createServiceClient();
    const library = supabaseSoundLibrary(db);

    // An empty library is a setup step, not a failure of this project.
    if ((await library.listMusic()).length === 0) {
      logger.warn("sound skipped: there are no music tracks in the library (run `pnpm sound:seed music <folder>`)");
      return { status: "skipped" as const, reason: "no music tracks in the library" };
    }

    const result = await runSoundJob(payload.projectId, { library, project: supabaseSoundProjectStore(db) });
    if (result.planned?.skipped.length) logger.warn("some sound effects could not be made", { skipped: result.planned.skipped });
    return { status: "done" as const, shotListVersion: result.shotListVersion, mixes: result.mix.paths };
  },
});
