import { logger, task, tasks } from "@trigger.dev/sdk";
import { createServiceClient } from "@lore/worker-render/voice";
import { makeSpecAd } from "./plan/ad";

export type SpecAdTaskPayload = { projectId: string };

/**
 * An approved spec ad: what it should cover > SPEC-AD > sound > render > qa > notify. It has no voice, so this stands where voice and
 * plan stand for other videos: it films the product, designs the ad around it, looks at it, and `pipeline` does the rest.
 * No automatic retries: a re-run would film and spend model credits again.
 */
export const specAdTask = task({
  id: "spec-ad",
  // Filming, designing, and waiting for the stills worker (up to 12 minutes).
  maxDuration: 3600,
  retry: { maxAttempts: 1 },
  run: async ({ projectId }: SpecAdTaskPayload) => {
    const db = createServiceClient();
    const made = await makeSpecAd(db, projectId, (message, data) => logger.info(message, data));
    try {
      await tasks.trigger("pipeline", { projectId });
    } catch (e) {
      // The plan is saved. With the project failed, "Try again" only draws it.
      const { error } = await db.from("projects").update({ status: "failed" }).eq("id", projectId);
      if (error) logger.error("could not mark the project as failed", { error: error.message });
      throw e;
    }
    return made;
  },
});
