import { briefStore } from "./brief-store";
import { findsStore } from "./finds-store";
import { ideasStore } from "./ideas-store";
import type { RefreshTokens } from "./account-tokens";
import type { Db } from "./db";
import { jobStore } from "./job-store";
import { metricsStore } from "./metrics-store";
import { reportStore } from "./report-store";
import { moveStore } from "./move-store";
import { postStore } from "./post-store";
import { scheduleStore } from "./schedule-store";
import { scriptsStore } from "./scripts-store";
import { videoStore } from "./video-store";

export type { Db } from "./db";
export { loadAccount, saveTokens, type RefreshTokens } from "./account-tokens";
export { brandsToWrite, isWaiting } from "./waiting-scripts";
export { flaggedCount } from "./move-store";
export { failStaleJobs, NEVER_STARTED_ERROR, STALE_QUEUED_MIN, STALE_RUNNING_MIN, staleJobError, TOO_LONG_ERROR, type JobTiming } from "./job-store";

/** Every store brand mode needs, on one service-role client. `refresh` renews sign-ins; without it they just run out. */
export function brandStores(db: Db, refresh?: RefreshTokens) {
  return {
    jobs: jobStore(db),
    brief: briefStore(db),
    ideas: ideasStore(db),
    finds: findsStore(db),
    scripts: scriptsStore(db),
    video: videoStore(db),
    move: moveStore(db),
    schedule: scheduleStore(db),
    posts: postStore(db, refresh),
    report: reportStore(db),
    metrics: metricsStore(db, refresh),
  };
}
