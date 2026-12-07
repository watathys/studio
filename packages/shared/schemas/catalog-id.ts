import { z } from "zod";

/**
 * A catalog id is what Claude writes into a ShotList and what the renderer
 * looks up. Lowercase, so it survives being typed back in a JSON string.
 */
export const CatalogIdSchema = z.string().regex(/^[a-z][a-z0-9_-]*$/, "use lowercase letters, digits, _ or -");
