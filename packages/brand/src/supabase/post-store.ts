import { RENDER_BUCKET } from "@lore/shared";
import type { PostFacts, PostStore } from "../engine/store";
import { loadAccount, type RefreshTokens } from "./account-tokens";
import { asPost, expireAccount, must, type Db } from "./db";

/** More than will ever be due at once; a cap so the scheduler never loads everything. */
const MAX_POSTS = 500;

export function postStore(db: Db, refresh?: RefreshTokens): PostStore {
  return {
    async listPosts(): Promise<PostFacts[]> {
      const posts = must("list posts", await db.from("brand_item_posts").select("*").in("status", ["scheduled", "posting"]).order("updated_at").limit(MAX_POSTS)).map(asPost);
      if (!posts.length) return [];
      const [items, brands] = await Promise.all([
        db.from("brand_items").select("id, title, caption, status, scheduled_for, final_render_id").in("id", [...new Set(posts.map((p) => p.item_id))]),
        db.from("brands").select("id, post_trial").in("id", [...new Set(posts.map((p) => p.brand_id))]),
      ]);
      const itemById = new Map(must("load items", items).map((i) => [i.id, i]));
      const trialOf = new Map(must("load brands", brands).map((b) => [b.id, b.post_trial]));
      return posts.flatMap((post) => {
        const item = itemById.get(post.item_id);
        return item ? [{ post, item, trial: trialOf.get(post.brand_id) ?? false }] : [];
      });
    },

    async claimPost(postId, staleBefore) {
      const rows = must("claim post", await db.rpc("claim_brand_post", { p_post: postId, p_stale_before: staleBefore.toISOString() }));
      return rows[0] ? asPost(rows[0]) : null;
    },

    async changePost(postId, from, patch, attempt) {
      const change = db.from("brand_item_posts").update(patch).eq("id", postId).eq("status", from);
      return must("update post", await (attempt === undefined ? change : change.eq("attempts", attempt)).select("id")).length > 0;
    },

    async signedVideoUrl(renderId, expiresInS) {
      const render = must("load render", await db.from("renders").select("path").eq("id", renderId).maybeSingle());
      if (!render?.path) throw new Error("The video file is not there.");
      const signed = await db.storage.from(RENDER_BUCKET).createSignedUrl(render.path, expiresInS);
      if (signed.error || !signed.data) throw new Error(`could not sign the video link: ${signed.error?.message ?? "no link"}`);
      return signed.data.signedUrl;
    },

    loadAccount: (accountId) => loadAccount(db, accountId, refresh),
    expireAccount: (accountId) => expireAccount(db, accountId),

    async recordPost({ postId, renderId, externalId, isTrial, postedAt }) {
      must("record post", await db.rpc("record_brand_post", { p_post: postId, p_render: renderId, p_external_id: externalId, p_is_trial: isTrial, p_posted_at: postedAt.toISOString() }));
    },
  };
}
