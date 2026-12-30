import { createServiceClient } from "../supabase"; const db = createServiceClient(); const p = "20cbedc7-2d49-4595-bc20-0a9bbe7e7630";
const sl = await db.from("shot_lists").select("version, json").eq("project_id", p).order("version"); for (const v of sl.data!) console.log(v.version, (v.json as any).style, Object.keys(v.json as any).join());
const v = await db.from("style_versions").select("*").order("created_at"); const st = (await db.from("styles").select("id, slug")).data!;
for (const x of v.data!) console.log((x as any).id, st.find((s) => s.id === (x as any).style_id)?.slug, (x as any).version, (x as any).status);
