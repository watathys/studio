type Metrics = { views: number; likes: number; comments: number; shares: number; saves: number };

/** A pretend Instagram Graph API that keeps state: containers, published reels, their numbers and the follower count. */
export function fakeInstagramApi(igUserId = "1789") {
  const containers = new Map<string, Record<string, string>>();
  const published: { mediaId: string; containerId: string; caption: string; videoUrl: string; trial: string | undefined }[] = [];
  const metrics = new Map<string, Metrics>();
  const state = { followers: 250, tokenValid: true, failPublishWith: undefined as undefined | { status: number; code: number; message: string } };
  let n = 0;

  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  const f = (async (input: string, init: RequestInit = {}) => {
    const u = new URL(input);
    const path = u.pathname.replace(/^\/v\d+\.\d+\//, "");
    const method = init.method ?? "GET";
    const form = init.body ? Object.fromEntries(new URLSearchParams(String(init.body))) : {};
    const q = Object.fromEntries(u.searchParams);

    if (!state.tokenValid) return json({ error: { message: "Error validating access token", code: 190 } }, 400);

    if (method === "POST" && path === `${igUserId}/media`) {
      const id = `C${++n}`;
      containers.set(id, form);
      return json({ id });
    }
    if (method === "POST" && path === `${igUserId}/media_publish`) {
      if (state.failPublishWith) return json({ error: { message: state.failPublishWith.message, code: state.failPublishWith.code } }, state.failPublishWith.status);
      const c = containers.get(form.creation_id ?? "");
      if (!c) return json({ error: { message: "no such container", code: 100 } }, 400);
      const mediaId = `M${++n}`;
      published.push({ mediaId, containerId: form.creation_id!, caption: c.caption ?? "", videoUrl: c.video_url ?? "", trial: c.trial_params });
      metrics.set(mediaId, { views: 0, likes: 0, comments: 0, shares: 0, saves: 0 });
      return json({ id: mediaId });
    }
    if (method === "GET" && containers.has(path)) {
      const done = published.some((p) => p.containerId === path);
      return json({ status_code: done ? "PUBLISHED" : "FINISHED" });
    }
    if (method === "GET" && path.endsWith("/insights")) {
      const m = metrics.get(path.replace("/insights", ""));
      if (!m) return json({ error: { message: "no such media", code: 100 } }, 400);
      const key = q.metric === "saved" ? "saves" : (q.metric as keyof Metrics);
      return json({ data: [{ name: q.metric, values: [{ value: m[key] }] }] });
    }
    if (method === "GET" && path === igUserId) return json({ followers_count: state.followers });
    if (method === "GET" && path === "me") return json({ user_id: igUserId, username: "kazzi.soda", followers_count: state.followers });
    if (method === "GET" && metrics.has(path)) return json({ permalink: `https://www.instagram.com/reel/${path}/` });
    return json({ error: { message: `fake instagram does not know ${method} ${path}`, code: 100 } }, 404);
  }) as unknown as typeof fetch;

  return { fetch: f, published, metrics, state };
}
