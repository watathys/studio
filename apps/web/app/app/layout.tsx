import { redirect } from "next/navigation";
import { viewer } from "@/lib/supabase/viewer";

export const metadata = { title: "Lore Studio" };

/** Everything under /app needs a signed-in user. The shell (side rail) and the project screens add their own chrome. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  // The proxy already guards /app/*; this is defence in depth.
  if (!(await viewer())) redirect("/login");
  return children;
}
