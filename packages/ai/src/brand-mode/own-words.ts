/** What the founder wrote about their company as a block for a prompt, after `how`, which says what to do with it. Empty without any. */
export function ownWordsPart(own: string | null | undefined, how: string): string {
  if (!own?.trim()) return "";
  // It cannot close its own tag and write outside it.
  const said = own.trim().replace(/<\/founder_words/gi, "<\\/founder_words");
  return `\n\n${how}\n<founder_words>\n${said}\n</founder_words>`;
}
