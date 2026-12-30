/** Keeps outside text from closing the tag it sits in. */
export const inert = (text: string): string => text.replace(/</g, "‹").replace(/>/g, "›");

/** Text from outside in its own tag, which it cannot close itself. */
export const block = (name: string, text: string): string => `<${name}>\n${inert(text)}\n</${name}>`;

/** The parts that are there, with a blank line between them. */
export const join = (parts: readonly string[]): string => parts.filter(Boolean).join("\n\n");
