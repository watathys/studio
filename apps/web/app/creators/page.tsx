import Link from "next/link";
import { DEFAULT_CREATOR_SHARE, formatUsd, MIN_PAYOUT_CENTS } from "@lore/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/creators/form-bits";
import { getUser, loadAcceptance, loadCreator } from "@/lib/creators/session";
import { percent } from "@/lib/creators/terms";

const STEPS = [
  ["Build it", "Make a style pack in code with the style SDK. The starter repo has a complete example and a test that renders three sample stories."],
  ["Upload it", "Zip your repo and upload it. We build it in a sandbox, render the samples and scan for brand logos."],
  ["Get reviewed", "A person looks at every pack before it goes live. You see exactly what the checks found."],
  ["Earn", `Every time someone spends credits on a video in your style, ${percent(DEFAULT_CREATOR_SHARE)} of what they paid is yours, paid monthly through Stripe.`],
] as const;

async function Status() {
  const { supabase, user } = await getUser();
  if (!user) {
    return (
      <Button asChild size="lg">
        <Link href="/login?next=%2Fcreators%2Fapply">Apply as a creator</Link>
      </Button>
    );
  }
  const creator = await loadCreator(supabase, user.id);
  if (!creator) {
    return (
      <Button asChild size="lg">
        <Link href="/creators/apply">Apply as a creator</Link>
      </Button>
    );
  }
  if (creator.status === "applied") {
    return (
      <Card>
        <p className="font-bold">Your application is being reviewed.</p>
        <p className="mt-1 text-muted-foreground">Check back on this page: the decision will show up here.</p>
      </Card>
    );
  }
  if (creator.status === "rejected" || creator.status === "suspended") {
    return (
      <Card>
        <p className="font-bold">{creator.status === "rejected" ? "We could not accept your application." : "Your creator account is paused."}</p>
        {creator.review_note ? <p className="mt-1">{creator.review_note}</p> : null}
      </Card>
    );
  }
  const accepted = await loadAcceptance(user.id);
  return accepted ? (
    <div className="flex flex-wrap gap-3">
      <Button asChild size="lg">
        <Link href="/creators/styles">My styles</Link>
      </Button>
      <Button asChild size="lg" variant="outline">
        <Link href="/creators/dashboard">Earnings</Link>
      </Button>
    </div>
  ) : (
    <Card>
      <p className="font-bold">You are in. One last step.</p>
      <p className="mt-1 text-muted-foreground">Read and accept the partner terms before your first upload.</p>
      <Button asChild className="mt-4">
        <Link href="/creators/terms">Read the terms</Link>
      </Button>
    </Card>
  );
}

export default function CreatorsPage() {
  return (
    <>
      <h1 className="text-5xl font-black leading-none tracking-tight sm:text-6xl">Make a style. Get paid when it is used.</h1>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        Lore Studio turns an idea into a vertical animated story. Every story is drawn in a style pack. If you make
        good ones, you keep {percent(DEFAULT_CREATOR_SHARE)} of the revenue they bring in.
      </p>
      <div className="mt-8">
        <Status />
      </div>

      <ol className="mt-14 grid gap-4 sm:grid-cols-2">
        {STEPS.map(([title, body], i) => (
          <li key={title} className="rounded-lg border-2 border-foreground p-5">
            <p className="text-sm font-bold text-brand">Step {i + 1}</p>
            <p className="mt-1 text-xl font-black">{title}</p>
            <p className="mt-2 text-muted-foreground">{body}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-muted-foreground">
        Payouts run once a month for amounts of {formatUsd(MIN_PAYOUT_CENTS)} or more. Smaller amounts carry over.
      </p>
    </>
  );
}
