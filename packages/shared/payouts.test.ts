import { describe, expect, it } from "vitest";
import { accountState, runPayouts, type PayoutCandidate, type PayoutDeps, type PayoutRow } from "./payouts";

const PERIOD = "2026-11-01";
const row = (id: string, creatorId: string, over: Partial<PayoutRow> = {}): PayoutRow => ({
  id,
  creatorId,
  period: PERIOD,
  amountCents: 2500,
  currency: "usd",
  status: "pending",
  ...over,
});

function fake(opts: {
  candidates: PayoutCandidate[];
  created?: Record<string, PayoutRow | null>;
  unpaid?: Record<string, PayoutRow[]>;
  existingTransfers?: Record<string, string>;
  transferFails?: Set<string>;
}) {
  const calls = { transfer: [] as string[], finish: [] as [string, string][], fail: [] as [string, string][], create: [] as string[] };
  const deps: PayoutDeps = {
    listCandidates: async () => opts.candidates,
    createPayout: async (creatorId) => {
      calls.create.push(creatorId);
      return opts.created?.[creatorId] ?? null;
    },
    listUnpaid: async (creatorId) => opts.unpaid?.[creatorId] ?? [],
    findTransfer: async (id) => opts.existingTransfers?.[id] ?? null,
    transfer: async ({ payoutId, accountId }) => {
      calls.transfer.push(`${payoutId}->${accountId}`);
      if (opts.transferFails?.has(payoutId)) throw new Error("insufficient funds");
      return `tr_${payoutId}`;
    },
    finish: async (id, t) => void calls.finish.push([id, t]),
    fail: async (id, e) => void calls.fail.push([id, e]),
  };
  return { deps, calls };
}

const ready = (creatorId: string): PayoutCandidate => ({ creatorId, stripeAccountId: `acct_${creatorId}`, payoutsEnabled: true });

describe("runPayouts", () => {
  it("pays a creator once and records the transfer", async () => {
    const { deps, calls } = fake({ candidates: [ready("a")], created: { a: row("p1", "a") } });
    const s = await runPayouts(deps, PERIOD);
    expect(calls.transfer).toEqual(["p1->acct_a"]);
    expect(calls.finish).toEqual([["p1", "tr_p1"]]);
    expect(s.paid).toEqual([{ payoutId: "p1", creatorId: "a", amountCents: 2500 }]);
  });

  it("leaves creators without a payable Stripe account waiting and creates nothing for them", async () => {
    const { deps, calls } = fake({
      candidates: [
        { creatorId: "a", stripeAccountId: null, payoutsEnabled: false },
        { creatorId: "b", stripeAccountId: "acct_b", payoutsEnabled: false },
      ],
    });
    const s = await runPayouts(deps, PERIOD);
    expect(s.waiting).toEqual(["a", "b"]);
    expect(calls.create).toEqual([]);
    expect(calls.transfer).toEqual([]);
  });

  it("does nothing for a creator under the minimum", async () => {
    const { deps, calls } = fake({ candidates: [ready("a")], created: { a: null } });
    const s = await runPayouts(deps, PERIOD);
    expect(calls.transfer).toEqual([]);
    expect(s.paid).toEqual([]);
  });

  it("never sends a payout that is already paid", async () => {
    const { deps, calls } = fake({ candidates: [ready("a")], created: { a: row("p1", "a", { status: "paid" }) } });
    await runPayouts(deps, PERIOD);
    expect(calls.transfer).toEqual([]);
    expect(calls.finish).toEqual([]);
  });

  it("does not pay twice when Stripe already has the transfer", async () => {
    const { deps, calls } = fake({
      candidates: [ready("a")],
      created: { a: row("p1", "a") },
      existingTransfers: { p1: "tr_old" },
    });
    await runPayouts(deps, PERIOD);
    expect(calls.transfer).toEqual([]);
    expect(calls.finish).toEqual([["p1", "tr_old"]]);
  });

  it("marks a failed transfer and carries on with the next creator", async () => {
    const { deps, calls } = fake({
      candidates: [ready("a"), ready("b")],
      created: { a: row("p1", "a"), b: row("p2", "b") },
      transferFails: new Set(["p1"]),
    });
    const s = await runPayouts(deps, PERIOD);
    expect(calls.fail).toEqual([["p1", "insufficient funds"]]);
    expect(s.failed).toEqual([{ payoutId: "p1", creatorId: "a", error: "insufficient funds" }]);
    expect(s.paid.map((p) => p.payoutId)).toEqual(["p2"]);
  });

  it("retries earlier unpaid payouts first, and counts the same row once", async () => {
    const earlier = row("p0", "a", { period: "2026-10-01", status: "failed" });
    const current = row("p1", "a");
    const { deps, calls } = fake({
      candidates: [ready("a")],
      created: { a: current },
      unpaid: { a: [current, earlier] },
    });
    await runPayouts(deps, PERIOD);
    expect(calls.transfer).toEqual(["p0->acct_a", "p1->acct_a"]);
  });

  it("survives a creator whose database step throws", async () => {
    const { deps, calls } = fake({ candidates: [ready("a"), ready("b")], created: { b: row("p2", "b") } });
    deps.createPayout = async (id) => {
      if (id === "a") throw new Error("db down");
      return row("p2", "b");
    };
    const s = await runPayouts(deps, PERIOD);
    expect(s.failed).toEqual([{ payoutId: "", creatorId: "a", error: "db down" }]);
    expect(calls.finish).toEqual([["p2", "tr_p2"]]);
  });
});

describe("accountState", () => {
  it("is payable only when payouts are on and the transfers capability is active", () => {
    expect(accountState({ details_submitted: true, payouts_enabled: true, capabilities: { transfers: "active" } })).toEqual({ details_submitted: true, payouts_enabled: true });
    expect(accountState({ details_submitted: true, payouts_enabled: true, capabilities: { transfers: "pending" } }).payouts_enabled).toBe(false);
    expect(accountState({ details_submitted: true, payouts_enabled: false, capabilities: { transfers: "active" } }).payouts_enabled).toBe(false);
    expect(accountState({ payouts_enabled: true }).payouts_enabled).toBe(false);
    expect(accountState({})).toEqual({ details_submitted: false, payouts_enabled: false });
  });
});
