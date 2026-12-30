import { redirect } from "next/navigation";

/** The approval queue became Video generation. Old links and notifications still come here. */
export default async function QueuePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/app/brands/${id}/generate`);
}
