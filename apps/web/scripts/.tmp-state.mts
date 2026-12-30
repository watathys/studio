import { serviceDb } from "../trigger/brand/deps";
const db = serviceDb(); const B="a83079ea-5f24-4e1d-b4ab-680fe66b716f";
const f = await db.from("brand_finds").select("id").limit(1); console.log("brand_finds:", f.error?.message ?? "exists");
console.log((await db.from("brand_items").select("id,slot,kind,status,title,created_at,note").eq("brand_id",B).order("slot")).data?.map(i=>`${i.slot} ${i.status} ${i.kind} ${i.title} ${i.note??""}`).join("\n"));
console.log((await db.from("brand_jobs").select("kind,status,created_at,error").eq("brand_id",B).order("created_at",{ascending:false}).limit(5)).data);
