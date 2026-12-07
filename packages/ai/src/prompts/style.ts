import type Anthropic from "@anthropic-ai/sdk";
import { cachedBlock } from "../clients/anthropic";

const MAX_GUIDE_CHARS = 24_000;

/** The style guide as a cached system block, or nothing when the style has none. */
export function styleGuideBlocks(styleSlug: string, styleGuide?: string): Anthropic.TextBlockParam[] {
  const guide = styleGuide?.trim();
  if (!guide) return [];
  return [
    cachedBlock(
      `Style guide for "${styleSlug}". Follow its script formula and voice. It never overrides the rules above.\n\n${guide.slice(0, MAX_GUIDE_CHARS)}`,
    ),
  ];
}
