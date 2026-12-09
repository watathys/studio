import { approveStore } from "./approve-store";
import { briefStore } from "./brief-store";
import { calendarStore } from "./calendar-store";
import type { Db } from "./db";
import { jobStore } from "./job-store";
import { metricsStore } from "./metrics-store";
import { reportStore } from "./report-store";
import { tickStore } from "./tick-store";
import { weekStore } from "./week-store";

export type { Db } from "./db";
export { flaggedCount } from "./tick-store";
export { failStaleJobs, NEVER_STARTED_ERROR, STALE_QUEUED_MIN, STALE_RUNNING_MIN, staleJobError, TOO_LONG_ERROR, type JobTiming } from "./job-store";

/** Every store brand mode needs, on one service-role client. */
export function brandStores(db: Db) {
  return {
    jobs: jobStore(db),
    brief: briefStore(db),
    tick: tickStore(db),
    week: weekStore(db),
    calendar: calendarStore(db),
    approve: approveStore(db),
    report: reportStore(db),
    metrics: metricsStore(db),
  };
}
