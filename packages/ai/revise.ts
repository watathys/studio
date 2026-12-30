// "Regenerate": works the user's notes into the next shot list version (Claude returns JSON, never code).
export { applyRevision, revisePrompt, RevisionSchema, shotStage, type Revision } from "./src/revise/revise-shot-list";
export { describeNote } from "./src/revise/context";
export { reviseNotes } from "./src/revise/revise-notes";
export { ReviseError, runReviseJob, type ReviseJobDeps } from "./src/revise/run-revise-job";
export { lineSpans } from "./src/revise/script-locate";
export { DELIVERIES } from "./src/revise/types";
export type { Delivery, LineEdit, RedrawCount, RespokenPart, ReviseDeps, ReviseJobOutcome, ReviseNote, ReviseProject, ReviseResult, ReviseStore, ReviseVoice, StageResult } from "./src/revise/types";
