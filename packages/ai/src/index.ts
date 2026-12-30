// Every model call goes through this package. Nothing else imports provider SDKs.
//
export { createAnthropicClient, SONNET_MODEL, OPUS_MODEL, type ModelClient } from "./clients/anthropic";
export { GenerationError, generateJson } from "./generate-json";

export { generateScript, type GenerateScriptOptions } from "./script/generate-script";
export { regenerateLine, type RegenerateLineOptions } from "./script/regenerate-line";
export { validateScript, targetBodyWords } from "./script/validate";

export { generateHooks, type GenerateHooksOptions } from "./hooks/generate-hooks";
export { regenerateHook, type RegenerateHookOptions } from "./hooks/regenerate-hook";
export { writeHook, type WriteHookOptions } from "./hooks/write-hook";
export {
  HookPlaybookSchema,
  MIN_TESTED_HOOKS,
  playbookIsActive,
  rankFormulas,
  type HookPlaybook,
} from "./hooks/playbook";

export { HOOK_FORMULAS, HOOK_RUBRIC, FORMULA_NAMES, getFormula, type HookFormula } from "../hookFormulas";

export { scanLogos, logoCheckFindings, logoContent, LogoScanSchema, LogoFindingSchema, LOGO_BATCH, LOGO_ERROR_CONFIDENCE, type LogoImage, type LogoFinding, type LogoScan } from "./brands/scan-logos";

export * from "../voice";
export * from "../planner";

export * from "../sound";

export * from "../revise";

export * from "./brand-mode";
export { sourcingFor, type Sourcing } from "./script/generate-script";

export * from "../fact-check";

export * from "./site-film";

export * from "./site-tour";

export * from "./spec-ad";
