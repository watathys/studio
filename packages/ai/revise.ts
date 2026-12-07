// "Apply notes": turns the user's review notes into the next shot list version (Claude returns JSON patches).
export { reviseShotList, applyRevision, describeNote, revisePrompt, RevisionSchema, type Revision } from "./src/revise/revise-shot-list";
export { runReviseJob } from "./src/revise/run-revise-job";
export type { ReviseJobOutcome, ReviseNote, ReviseProject, ReviseResult, ReviseStore } from "./src/revise/types";
