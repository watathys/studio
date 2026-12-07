/** The four steps of making a video, in order. The script step has its own sub-pages. */
export const WIZARD_STEPS = [
  { id: "idea", label: "Idea" },
  { id: "script", label: "Script" },
  { id: "style", label: "Style" },
  { id: "voice", label: "Voice" },
] as const;

export type WizardStepId = (typeof WIZARD_STEPS)[number]["id"];

export const stepHref = (projectId: string, step: WizardStepId, sub?: string) =>
  `/app/projects/${projectId}/${step}${sub ? `/${sub}` : ""}`;

/** Index in WIZARD_STEPS of the step a path belongs to, or -1 on the results and review pages. */
export function stepIndexOf(pathname: string, projectId: string): number {
  const rest = pathname.split(`/app/projects/${projectId}`)[1] ?? "";
  const first = rest.split("/").filter(Boolean)[0];
  return WIZARD_STEPS.findIndex((s) => s.id === first);
}
