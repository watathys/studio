import type { ImageInput, ReviseNote } from "@lore/ai";
import { FPS, RENDER_BUCKET } from "@lore/shared";
import { frameJpeg, type createServiceClient } from "@lore/worker-render/revise";

const URL_TTL_S = 600;
/** What a pin without a circle points at: a small box around it. */
const PIN_SIZE = { w: 0.2, h: 0.12 } as const;

/** The frame of the draft a note was written on, with a red box around what the user circled. */
export const stillFromDraft =
  (db: ReturnType<typeof createServiceClient>) =>
  async (note: ReviseNote): Promise<ImageInput | null> => {
    const { data: render } = await db.from("renders").select("path").eq("id", note.renderId).maybeSingle();
    if (!render?.path) return null;
    const { data: link } = await db.storage.from(RENDER_BUCKET).createSignedUrl(render.path, URL_TTL_S);
    if (!link) return null;
    const area = { x: note.x, y: note.y, w: note.w ?? PIN_SIZE.w, h: note.h ?? PIN_SIZE.h };
    // The middle of the frame, so rounding can never land on a neighbour.
    return { mediaType: "image/jpeg", data: await frameJpeg(link.signedUrl, (note.frame + 0.5) / FPS, area) };
  };
