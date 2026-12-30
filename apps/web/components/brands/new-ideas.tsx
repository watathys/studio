"use client";

import { useState } from "react";
import type { IdeasRequest } from "@lore/shared";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-helpers";
import { PurposePicker } from "./purpose-picker";

type Props = {
  save: (request: IdeasRequest) => Promise<ActionResult>;
  isWriting: boolean;
  hasIdeas: boolean;
};

/** The top of Video ideas: its title, and what the next videos are for. With no ideas left, that question is the page. */
export function NewIdeas({ save, isWriting, hasIdeas }: Props) {
  const [asked, setAsked] = useState(false);
  const isOpen = !isWriting && (asked || !hasIdeas);
  return (
    <>
      <PageHeader
        title="Video ideas"
        description={hasIdeas ? "Approve the ideas you like and they move to Video generation. Reject the rest and they go away." : "Start with what your next videos are for. The ideas follow from that."}
        actions={
          hasIdeas && !isOpen ? (
            <Button type="button" variant="outline" disabled={isWriting} onClick={() => setAsked(true)}>
              {isWriting ? "Writing more ideas…" : "Get more ideas"}
            </Button>
          ) : null
        }
      />
      {isOpen ? (
        <div className="mb-8">
          <PurposePicker save={save} onDone={() => setAsked(false)} onCancel={hasIdeas ? () => setAsked(false) : undefined} />
        </div>
      ) : null}
    </>
  );
}
