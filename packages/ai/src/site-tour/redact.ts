/**
 * Takes personal details out of text read from a client's site. A demo account should have none, but what a page says
 * can end up in a public video, so shapes we can recognise never reach a model. Names cannot be recognised by shape:
 * the notes are told to leave those out.
 */
const SHAPES: readonly [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/\b(?:\d[ -]?){13,19}\b/g, "[number]"],
  [/(?<![\w.])\+?\(?\d{1,4}\)?[ .-]\(?\d{2,4}\)?[ .-]\d{3,4}(?:[ .-]\d{2,4})?(?![\w])/g, "[number]"],
  [/(?<![\w.])\+\d{8,15}\b/g, "[number]"],
  [/(?<![\w.,$€£])[2-9]\d{9}\b/g, "[number]"],
  [/\b(?:gh[pousr]_|github_pat_|xox[abprs]-|AKIA|AIza)[A-Za-z0-9_-]{12,}/g, "[key]"],
  [/\b(?:sk|rk|pk)[_-][A-Za-z0-9_-]{16,}\b/g, "[key]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[key]"],
];

export const redactPersonal = (text: string): string => SHAPES.reduce((t, [shape, instead]) => t.replace(shape, instead), text);
