// Draws one shot: set, crowd, props and cast in depth order, foreground, then the camera and the light over it all.
import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { PlacedShot } from "@lore/shared";
import { cameraAt, cameraTransform, throughCamera } from "../camera";
import { gradeFor } from "../light";
import { stagePoint, STAGE } from "../stage";
import type { ResolvedPack } from "../resolve";
import type { LightGrade, ShotContext } from "../types";

const FONT = `"Arial Black", "Helvetica Neue", Arial, sans-serif`;
const DEFAULT_CHARACTER: [number, number] = [460, 760];
const DEFAULT_PROP: [number, number] = [240, 240];
const DEFAULT_HELD: [number, number] = [140, 140];

const Placed: React.FC<{ at: readonly [number, number]; size: readonly [number, number]; children: React.ReactNode }> = ({ at, size, children }) => {
  const p = stagePoint(at);
  return (
    <div
      style={{
        position: "absolute", left: p.x - size[0] / 2, top: p.y - size[1], width: size[0], height: size[1],
        transformOrigin: "50% 100%", transform: `scale(${p.scale})`, zIndex: p.order,
      }}
    >
      {children}
    </div>
  );
};

const Grade: React.FC<{ grade: LightGrade }> = ({ grade }) => (
  <>
    {grade.tint && (
      <AbsoluteFill style={{ background: grade.tint.color, opacity: grade.tint.opacity, mixBlendMode: grade.tint.blend ?? "normal", pointerEvents: "none" }} />
    )}
    {grade.vignette ? (
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 48%, transparent 45%, rgba(0,0,0,${grade.vignette}) 100%)`, pointerEvents: "none" }} />
    ) : null}
  </>
);

export const ShotView: React.FC<{ placed: PlacedShot; pack: ResolvedPack }> = ({ placed, pack }) => {
  const frame = useCurrentFrame();
  const { shot } = placed;
  const duration = Math.max(1, placed.b - placed.a);
  const { width, height } = STAGE;
  const grade = gradeFor(pack.lights, shot.light);
  const ctx: ShotContext = { shot, light: grade, frame, durationInFrames: duration };

  const setDef = pack.sets.get(shot.set);
  const crowdDef = shot.crowd ? pack.crowds.get(shot.crowd) : undefined;

  // The camera looks at the cast (or the first prop), at about chest height.
  const focusPoints = (shot.cast.length ? shot.cast.map((c) => ({ at: c.at, h: (pack.characters.get(c.char)?.size ?? DEFAULT_CHARACTER)[1] })) : (shot.props ?? []).slice(0, 1).map((p) => ({ at: p.at, h: 120 })))
    .map(({ at, h }) => {
      const p = stagePoint(at);
      return { x: p.x / width, y: (p.y - h * p.scale * 0.6) / height };
    });
  const focus = focusPoints.length
    ? { x: focusPoints.reduce((a, p) => a + p.x, 0) / focusPoints.length, y: focusPoints.reduce((a, p) => a + p.y, 0) / focusPoints.length }
    : { x: 0.5, y: 0.5 };
  const move = pack.moves.get(shot.camera.move);
  const cam = cameraAt({
    move: move ?? (() => ({ zoom: 0, panX: 0, panY: 0, roll: 0 })),
    framing: shot.camera.framing,
    intensity: shot.camera.intensity,
    // Alternates inside each part, so a body shot looks the same under every hook.
    side: placed.partIndex % 2 ? -1 : 1,
    t: frame / Math.max(1, duration - 1),
    focus,
    width,
    height,
  });

  // A whip pan: the picture slides in from the side with a blur for the first 6 frames.
  const whip = shot.transition === "whip" && placed.partIndex > 0 ? interpolate(frame, [0, 6], [1, 0], { extrapolateRight: "clamp" }) : 0;
  const whipDir = placed.partIndex % 2 ? -1 : 1;

  const sign = shot.text?.find((t) => t.kind === "sign");
  const title = shot.text?.find((t) => t.kind === "title");
  const label = shot.text?.find((t) => t.kind === "label");
  const labelAt = shot.cast[0] ? stagePoint(shot.cast[0].at) : undefined;
  const labelPos = labelAt ? throughCamera({ x: labelAt.x, y: labelAt.y - (pack.characters.get(shot.cast[0]!.char)?.size ?? DEFAULT_CHARACTER)[1] * labelAt.scale - 30 }, cam) : { x: width / 2, y: height * 0.3 };

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ filter: [grade.filter, whip ? `blur(${(whip * 18).toFixed(1)}px)` : ""].filter(Boolean).join(" ") || undefined, transform: whip ? `translateX(${(whip * whipDir * 14).toFixed(2)}%)` : undefined }}>
        <AbsoluteFill style={cameraTransform(cam)}>
          {setDef ? <setDef.Component {...ctx} width={width} height={height} /> : <Missing what="set" id={shot.set} />}
          {crowdDef && <AbsoluteFill><crowdDef.Component {...ctx} width={width} height={height} /></AbsoluteFill>}
          {(shot.props ?? []).map((p, i) => {
            const def = pack.props.get(p.id);
            const size = def?.size ?? DEFAULT_PROP;
            return (
              <Placed key={`p${i}`} at={p.at} size={size}>
                {def ? <def.Component {...ctx} width={size[0]} height={size[1]} /> : <Missing what="prop" id={p.id} />}
              </Placed>
            );
          })}
          {shot.cast.map((c, slot) => {
            const def = pack.characters.get(c.char);
            const size = def?.size ?? DEFAULT_CHARACTER;
            const heldDef = c.holds ? pack.props.get(c.holds) : undefined;
            const heldSize = heldDef?.size ?? DEFAULT_HELD;
            const held = heldDef ? <heldDef.Component {...ctx} width={heldSize[0]} height={heldSize[1]} /> : undefined;
            return (
              <Placed key={`c${slot}`} at={c.at} size={size}>
                {def ? (
                  <def.Component {...ctx} pose={c.pose} face={c.face} held={held} slot={slot} width={size[0]} height={size[1]} {...(c.action ? { action: c.action } : {})} />
                ) : (
                  <Missing what="character" id={c.char} />
                )}
              </Placed>
            );
          })}
          {setDef?.Foreground && <AbsoluteFill style={{ zIndex: 100_000, pointerEvents: "none" }}><setDef.Foreground {...ctx} width={width} height={height} /></AbsoluteFill>}
          {sign && (
            <div style={{ position: "absolute", left: "18%", right: "18%", top: "16%", zIndex: 99_000, background: "#5b3a22", border: "10px solid #2e1d10", borderRadius: 18, padding: "20px 28px", textAlign: "center", color: "#fff6dc", fontFamily: FONT, fontWeight: 800, fontSize: 64, lineHeight: 1.1, boxShadow: "0 12px 0 rgba(0,0,0,.3)" }}>
              {sign.words}
            </div>
          )}
        </AbsoluteFill>
        <Grade grade={grade} />
      </AbsoluteFill>
      {title && (
        <div style={{ position: "absolute", left: "7%", right: "7%", top: "9%", textAlign: "center", fontFamily: FONT, fontWeight: 800, fontSize: 92, lineHeight: 1.1, color: "#fff", WebkitTextStroke: "9px #0b0a0c", paintOrder: "stroke fill", textShadow: "0 6px 14px rgba(0,0,0,.45)" }}>
          {title.words}
        </div>
      )}
      {label && (
        <div style={{ position: "absolute", left: labelPos.x, top: Math.max(40, labelPos.y), transform: "translate(-50%, -100%)", background: "#fffdf4", color: "#241726", border: "6px solid #241726", borderRadius: 22, padding: "10px 26px", fontFamily: FONT, fontWeight: 800, fontSize: 52, whiteSpace: "nowrap", boxShadow: "0 8px 0 rgba(36,23,38,.35)" }}>
          {label.words}
        </div>
      )}
    </AbsoluteFill>
  );
};

/** Only seen when a ShotList uses an id the pack does not have; a valid ShotList never does. Loud on purpose. */
const Missing: React.FC<{ what: string; id: string }> = ({ what, id }) => (
  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,0,200,.35)", color: "#fff", fontSize: 40, fontFamily: "monospace" }}>
    missing {what} "{id}"
  </div>
);
