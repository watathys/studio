const TYPE_S = 0.045;
/** How long typing a text takes, so that the keys can be heard. It is done well before it goes. */
export const typingSeconds = (text: string, stays: number): number => Math.min(text.length * TYPE_S, stays * 0.62);
