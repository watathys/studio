import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Lore Studio" };

/** Everything under /app needs a signed-in user. The shell (side rail) and the project screens add their own chrome. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // The proxy already guards /app/*; this is defence in depth.
  if (!user) redirect("/login");
  return children;
}
