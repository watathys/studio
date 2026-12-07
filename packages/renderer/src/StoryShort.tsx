// <StoryShort shotList pack audioUrl hook>: the style-independent composition. It asks the pack for a plan (which
// sequences the shots by time, offsets the body by hookLength[hook], and applies the transitions), draws the plan's
// scene in one ThreeCanvas, and lays on the voice-over audio, the captions from shotList.captions, and any title or
// label text. Everything style-specific lives in the pack.
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import type { HookLetter, ShotList } from "@lore/shared";
import { Captions } from "./engine/captions";
import { FRAME_H, FRAME_W, projectView } from "./hitmap";
import { captionsFor } from "./timeline";
import type { RenderablePack } from "./types";

export interface StoryShortProps {
  shotList: ShotList;
  pack: RenderablePack;
  /** the voice-over for this hook variant (hook + body already joined); silent when omitted */
  audioUrl?: string;
  hook: HookLetter;
}

const FONT = `LanternCaption, "Arial Black", "Helvetica Neue", sans-serif`;

const Overlays: React.FC<{ plan: ReturnType<RenderablePack["plan"]> }> = ({ plan }) => {
  const f = useCurrentFrame();
  const view = plan.viewAt(Math.min(f, plan.totalFrames - 1));
  const title = view.text.find((t) => t.kind === "title");
  const label = view.text.find((t) => t.kind === "label");
  const target = label ? projectView(view).objects.filter((o) => o.kind === "character").sort((a, b) => a.depth - b.depth)[0] ?? projectView(view).objects[0] : undefined;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {title && (
        <div style={{ position: "absolute", left: "7%", right: "7%", top: "9%", textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 92, lineHeight: 1.1, color: "#fff",
          WebkitTextStroke: "9px #0b0a0c", paintOrder: "stroke fill", textShadow: "0 6px 14px rgba(0,0,0,.45)" }}>{title.words}</div>
      )}
      {label && (
        <div style={{ position: "absolute", left: target ? target.box.x + target.box.w / 2 : FRAME_W / 2, top: target ? Math.max(40, target.box.y - 24) : FRAME_H * 0.3, transform: "translate(-50%, -100%)",
          background: "#fffdf4", color: "#241726", border: "6px solid #241726", borderRadius: 22, padding: "10px 26px", fontFamily: FONT, fontWeight: 800, fontSize: 52, whiteSpace: "nowrap", boxShadow: "0 8px 0 rgba(36,23,38,.35)" }}>{label.words}</div>
      )}
    </AbsoluteFill>
  );
};

export const StoryShort: React.FC<StoryShortProps> = ({ shotList, pack, audioUrl, hook }) => {
  const plan = useMemo(() => pack.plan(shotList, hook), [pack, shotList, hook]);
  const words = useMemo(() => captionsFor(shotList, hook), [shotList, hook]);
  const { Scene } = plan;
  return (
    <AbsoluteFill style={{ background: "#0a0c14" }}>
      <ThreeCanvas width={FRAME_W} height={FRAME_H} shadows={{ type: THREE.PCFSoftShadowMap }}
        gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }} camera={{ fov: 38, near: 0.1, far: 3000 }}>
        <Scene />
      </ThreeCanvas>
      <Overlays plan={plan} />
      {words.length > 0 && <Captions words={words} style={shotList.captionStyle} />}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
};
