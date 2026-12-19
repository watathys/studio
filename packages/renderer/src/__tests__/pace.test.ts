import { describe, expect, it } from "vitest";
import { CALM_STYLES } from "@lore/shared";
import { FIRST_PARTY_STYLE_DATA } from "../style-data";
import { buildFlatPlan, type FlatStyle } from "../flat/plan";
import { midCenturyStory, rubberHoseStory, watercolorStory } from "../samples";
import { STYLE as MID_CENTURY } from "../midcentury/style";
import { STYLE as RUBBER_HOSE } from "../rubberhose/style";
import { STYLE as WATERCOLOR } from "../watercolor/style";

const HOOKS = ["A", "B", "C", "D", "E"] as const;
const FRAME_S = 1 / 30;
const LOUD = new Set(["whip_x", "whip_y", "slam", "split", "strips", "fall", "spin", "bars", "portal"]);

describe.each([["rubber-hose", RUBBER_HOSE, rubberHoseStory], ["watercolor", WATERCOLOR, watercolorStory]] as const)("%s is peaceful", (slug, style, list) => {
  const shots = HOOKS.flatMap((h) => buildFlatPlan(style, list, h).shots);

  it("never tilts, and slides slowly between its quiet cuts", () => {
    for (const s of shots) {
      let cuts = 0;
      for (let t = s.a; t + FRAME_S < s.b; t += FRAME_S) {
        const [p, q] = [s.cam(t), s.cam(t + FRAME_S)];
        expect(q.roll).toBe(0);
        const speed = (Math.hypot(p.x - q.x, p.y - q.y) * q.zoom) / FRAME_S;
        if (speed > 1200 || Math.abs(q.zoom / p.zoom - 1) > 0.1) cuts++;
        else expect(speed, `${s.placed.shot.id} at ${(t - s.a).toFixed(2)} s`).toBeLessThan(700);
      }
      expect(cuts, s.placed.shot.id).toBeLessThanOrEqual(1);
    }
  });

  it("changes place softly and nobody drops, skids or spins in", () => {
    for (const s of shots) {
      expect(LOUD.has(s.trans?.kind ?? ""), s.trans?.kind).toBe(false);
      for (const c of s.cast) {
        expect(["there", "walk"]).toContain(c.part.entrance);
        for (const b of c.part.beats) expect(["hop", "double", "shake"]).not.toContain(b.do);
      }
    }
  });

  it("tells the planner the same", () => {
    const data = FIRST_PARTY_STYLE_DATA.find((s) => s.slug === slug)!;
    expect(data.guideMd).toMatch(/peaceful style/);
    expect(data.guideMd).not.toMatch(/whips, a slammed card|land hard/);
    expect(data.catalog.cameraMoves.map((m) => m.description).join(" ")).not.toMatch(/fast|snap|shake|whip/i);
  });
});

it("only the calm styles are calm", () => {
  expect(buildFlatPlan(MID_CENTURY, midCenturyStory, "A").pace).toBe("lively");
  for (const s of FIRST_PARTY_STYLE_DATA) expect(/peaceful style/.test(s.guideMd), s.slug).toBe(CALM_STYLES.includes(s.slug));
});
