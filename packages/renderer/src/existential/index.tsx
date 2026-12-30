// The existential StylePack: Thys's approved template, driven by a shot list. Every picture is one SVG group
// (its layers slide at their own rates); a transition stacks two of them. Then dust, the vignette and the words.
import React, { useEffect, useId, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, useCurrentFrame } from "remotion";
import { captionsFor } from "../timeline";
import { actAt, extraAt, type Actor } from "../flat/act";
import { FRAME, layerCam, LAYERS, toScreen, type FlatCam } from "../flat/camera";
import { paint, tone } from "../flat/color";
import { loadFlatFonts, ROUND } from "../flat/fonts";
import { marksFor, type Mark } from "../flat/fx";
import { easeInOut, hash, svgPath } from "../flat/geom";
import { flatPack, type FilmProps } from "../flat/pack";
import { castBox, flatShotIndexAt, type FlatShot } from "../flat/plan";
import { outgoing, transitionAt, type TransFrame, type TransLayer } from "../flat/transitions";
import { clothed, looksLike } from "../flat/dress";
import { wearOf } from "../flat/wear";
import { CAST_BY_ID, EXTRAS, type PersonLook } from "./cast";
import type { WorldPerson } from "@lore/shared";
import { FadeTitle, GlowSign, Karaoke } from "./Lettering";
import { Clock, Glows, MindHead, TallyWall, WindowSky, Zs } from "./Mind";
import { Person } from "./Person";
import { asleep, seated, sleeps } from "../flat/posture";
import { ChartWall, City, Cone, Field, Hills, LampLight, Moon, Pavement, Shapes, Sky, SpotRoom, StreetLamp, Sun } from "./Places";
import { CATALOG, GUIDE_MD, STYLE } from "./style";
import { C, glow, LAMP, PALETTE, TONES } from "./theme";

const DEPTH = { sky: 0.3, far: 0.6, city: LAYERS.back, back: LAYERS.back, mid: LAYERS.mid } as const;
const SUN = { x: 735, y: 720 } as const;
/** This style's own change of place: the lights go slowly down, and come up somewhere else. How dark it is, `u` = 0..1 along. */
const dimmed = (u: number): number => easeInOut((1 - Math.abs(2 * u - 1)) ** 2); // squared: black only for a moment, since somebody is talking
const NEAR_LIGHT = 0.5; // a desk with a lamp on it, or a bed by the window, is not as dark as the wall behind
const TALLY_WORDS = 150; // how much of the counting wall is for its words
const SETTLED = 20; // seconds: the same head goes on, so what fell into place stays there
const DRAW_SECONDS = 1.1; // the chart line

function Layer({ cam, depth = 1, children }: { cam: FlatCam; depth?: number; children: React.ReactNode }) {
  const c = layerCam(cam, depth);
  return <g transform={`translate(${FRAME.w / 2} ${FRAME.h / 2}) rotate(${(c.roll * 180) / Math.PI}) scale(${c.zoom}) translate(${-c.x} ${-c.y})`}>{children}</g>;
}

const middle = (s: FlatShot): number => (s.cast.length ? s.cast.reduce((n, c) => n + c.x, 0) / s.cast.length : FRAME.w / 2);

/** Everything behind the people. */
function Place({ shot: s, cam, frame, fps }: { shot: FlatShot; cam: FlatCam; frame: number; fps: number }) {
  const { set, light } = s;
  const since = frame - s.placed.a;
  const night = light === "night";
  const color = set.id === "night_grid" ? C.gold : night ? C.cyan : C.gold;
  const bare = set.bg.length === 0;
  const sign = s.sign && set.board && s.signShown(frame / fps) ? <GlowSign words={s.sign} board={set.board} since={s.enter === "match" ? 99 : since} color={color} framed={!bare} /> : null;
  switch (set.id) {
    case "spotlight":
      return <><Layer cam={cam} depth={DEPTH.back}><SpotRoom floorY={set.floorY} light={light} />{sign}</Layer><Layer cam={cam}><Cone x={middle(s)} y={set.feetY} spread={s.cast.length > 1 ? 110 : 0} light={light} /></Layer></>;
    case "dusk_field":
      return <><Layer cam={cam} depth={DEPTH.sky}><Sky light={light} />{night ? <Moon x={SUN.x} y={SUN.y} /> : <Sun x={SUN.x} y={light === "dusk" ? SUN.y + 330 : SUN.y} turn={Math.sin(frame / 120) * 2.5} />}</Layer><Layer cam={cam} depth={DEPTH.back}>{sign}</Layer><Layer cam={cam} depth={DEPTH.far}><Hills y={set.floorY} light={light} /></Layer><Layer cam={cam} depth={DEPTH.mid}><Field y={set.floorY} light={light} sunX={SUN.x} /></Layer></>;
    case "night_street": {
      const sky = light === "day" ? "dusk" : light;
      return <><Layer cam={cam} depth={DEPTH.sky}><Sky light={sky} /><Moon x={250} y={720} r={58} /></Layer>
        <Layer cam={cam} depth={DEPTH.far}><City seed={3} base={set.floorY} low={260} high={520} color={night ? "#1c1b34" : "#3a2438"} lit={0.12} /></Layer>
        <Layer cam={cam} depth={DEPTH.city}><City seed={9} base={set.floorY} low={130} high={360} color={night ? "#12111f" : "#221626"} lit={0.36} />{sign}</Layer>
        <Layer cam={cam} depth={DEPTH.mid}><Pavement y={set.floorY} /><StreetLamp x={800} ground={set.floorY + 50} top={560} flick={0.96 + 0.04 * Math.sin(frame / 3.1) * Math.sin(frame / 7.3)} /></Layer></>;
    }
    case "night_grid":
      return <Layer cam={cam} depth={DEPTH.back}><ChartWall light={light} k={Math.min(1, s.enter === "match" ? 1 : 0.02 + since / (30 * DRAW_SECONDS))} />{sign}</Layer>;
    case "mind":
      return <Layer cam={cam}><MindHead light={light} seconds={since / fps + (s.placed.shot.transition === "match" ? SETTLED : 0)} /></Layer>;
    case "tally_wall":
      return <Layer cam={cam} depth={DEPTH.back}><TallyWall sign={s.sign} since={s.enter === "match" ? 99 : since / fps} floorY={set.floorY} />{s.sign && set.board && <GlowSign words={s.sign} board={{ ...set.board, h: TALLY_WORDS }} since={since} color={C.gold} framed={false} />}</Layer>;
    default:
      return (
        <>
          <Layer cam={cam} depth={DEPTH.back}><Shapes shapes={set.bg} light={light} />{set.panes?.map((p, i) => <WindowSky key={i} pane={p} light={light} />)}<Shapes shapes={set.back} light={light} />{set.clock && <Clock at={set.clock} light={light} seconds={frame / fps} />}{sign ?? (set.board && <Shapes shapes={set.board.idle ?? []} light={light} />)}</Layer>
          <Layer cam={cam} depth={DEPTH.mid}><Shapes shapes={set.mid} light={light} k={set.front ? NEAR_LIGHT : 1} /><LampLight set={set} light={light} /></Layer>
        </>
      );
  }
}

function Marks({ marks }: { marks: readonly Mark[] }) {
  return <>{marks.map((m, i) => m.len > 1 && <rect key={i} x={-m.len / 2} y={-m.wid / 2} width={m.len} height={m.wid} rx={m.round ? Math.min(m.len, m.wid) / 2 : m.wid * 0.3} fill={paint(PALETTE, m.c)} opacity={m.alpha} transform={`translate(${m.x} ${m.y}) rotate(${(m.a * 180) / Math.PI})`} />)}</>;
}

const CUT = { tshirt: "shirt", shirt: "shirt", suit: "suit", lab_coat: "labcoat", jacket: "coat", dress: "dress", vest: "shirt", apron: "apron" } as const;
/** The clothes a video asks for, on this style's people. */
function dressed({ hat: _hat, hatColor: _hatColor, under: _under, tie, ...own }: PersonLook, w: WorldPerson): PersonLook {
  const color = paint(PALETTE, w.color);
  return { ...own, outfit: CUT[w.outfit], color: w.outfit === "lab_coat" ? "#ece8e0" : color, ...(w.outfit === "lab_coat" ? { under: color } : {}), ...(w.outfit === "suit" ? { tie: tie ?? C.coral } : {}), ...(w.hat ? { hat: w.hat, hatColor: w.hatColor ? paint(PALETTE, w.hatColor) : w.hat === "chef" ? "#f4ece0" : color } : {}), ...wearOf(w) };
}

const posed = (s: FlatShot, c: FlatShot["cast"][number], time: number): Actor => {
  const a = actAt(c.part, time);
  return c.lies ? asleep(a, c.face) : s.set.posture === "sit" ? seated(a) : a;
};
const BREATH = { seconds: 4.4, size: 0.022, from: 1290 } as const;
/** The covers of a bed rise and fall with whoever is under them. */
const breath = (s: FlatShot, time: number): string | undefined => s.set.posture === "lie" && s.cast[0] ? `translate(0 ${BREATH.from}) scale(1 ${1 + BREATH.size * Math.sin((time * Math.PI * 2) / BREATH.seconds)}) translate(0 ${-BREATH.from})` : undefined;

function People({ shot: s, cam, frame, fps }: { shot: FlatShot; cam: FlatCam; frame: number; fps: number }) {
  const time = frame / fps - s.a;
  const rim = s.light === "night" && s.set.id !== "night_street" ? C.rimCool : C.rim;
  const t = TONES[s.light];
  const things = s.props.map((p, i) => <g key={`p${i}`} transform={`translate(${p.x} ${p.y}) scale(${p.k})`}>{p.def.draw().map((q, n) => <path key={n} d={svgPath(q.p)} fill={q.lit ? paint(PALETTE, q.c) : tone(paint(PALETTE, q.c), t, 0.55)} />)}</g>);
  return (
    <Layer cam={cam}>
      {s.extras.map((e, i) => <Person key={`e${i}`} look={EXTRAS[e.who]!} x={e.x} y={e.y} h={e.h} a={extraAt(e, time)} rim={tone(C.rim, t)} rimSide={1} />)}
      {s.cast.map((c) => {
        const def = CAST_BY_ID[looksLike(c)];
        return def && <Person key={c.slot} look={clothed(def.look, c, dressed)} x={c.x} y={c.y} h={c.h} a={posed(s, c, time)} lies={!!c.lies} {...(c.thing ? { holds: c.thing } : {})} rim={rim} rimSide={1} />;
      })}
      {!s.set.surface && things}
      {s.set.front && <g transform={breath(s, time)}><Shapes shapes={s.set.front} light={s.light} k={NEAR_LIGHT} /></g>}
      {s.set.surface && things}
      {s.set.glows && <Glows of={s.set.glows} light={s.light} moon={s.set.posture === "lie"} />}
      {s.cast.map((c) => c.lies ? sleeps(c.face) && <Zs key={`z${c.slot}`} x={c.x} y={c.y - c.h * 0.895} seconds={time} /> : <Marks key={`m${c.slot}`} marks={marksFor(c.part, c.x, c.y, time)} />)}
    </Layer>
  );
}

/** One whole shot at one moment. */
function Picture({ shot, frame, fps }: { shot: FlatShot; frame: number; fps: number }) {
  const cam = shot.cam(frame / fps);
  return <><Place shot={shot} cam={cam} frame={frame} fps={fps} />{shot.set.id !== "mind" && <People shot={shot} cam={cam} frame={frame} fps={fps} />}</>;
}

const sitting = ({ x, y, s, a }: TransLayer["sit"]): string => `translate(${FRAME.w / 2 + x} ${FRAME.h / 2 + y}) rotate(${(a * 180) / Math.PI}) scale(${s}) translate(${-FRAME.w / 2} ${-FRAME.h / 2})`;

/** The old and the new picture, as transitions.ts lays them out. */
function Change({ t, pic }: { t: TransFrame; pic: (which: "from" | "to") => React.ReactNode }) {
  const id = useId().replace(/:/g, "");
  return (
    <g>
      <defs>
        <clipPath id={`${id}f`}><rect width={FRAME.w} height={FRAME.h} /></clipPath>
        {t.layers.map((l, i) => l.clip && <clipPath key={i} id={`${id}c${i}`}><path d={svgPath(l.clip)} /></clipPath>)}
        {t.layers.map((l, i) => <filter key={i} id={`${id}b${i}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={`${Math.abs(l.smear?.[0] ?? 0) / 5 + (l.swirl ?? 0) * 60} ${Math.abs(l.smear?.[1] ?? 0) / 5 + (l.swirl ?? 0) * 60}`} /></filter>)}
      </defs>
      {t.layers.map((l, i) => (
        <g key={i} opacity={l.alpha ?? 1} {...(l.clip ? { clipPath: `url(#${id}c${i})` } : {})}>
          <g transform={sitting(l.sit)} {...(l.smear || (l.swirl ?? 0) > 0.01 ? { filter: `url(#${id}b${i})` } : {})}>
            <g clipPath={`url(#${id}f)`}>{pic(l.pic)}</g>
          </g>
        </g>
      ))}
      {t.deco.map((d, i) => <path key={i} d={svgPath(d.p)} fillRule="evenodd" fill={paint(PALETTE, d.c)} />)}
    </g>
  );
}

/** Specks drifting up through the light. */
function Dust({ frame, light }: { frame: number; light: FlatShot["light"] }) {
  return (
    <g fill={`rgb(${LAMP[light]})`}>
      {Array.from({ length: 34 }, (_, i) => {
        const r = (k: number) => hash(i, k, 21);
        const y = 1900 - ((r(1) * 1900 + frame * (0.8 + r(2) * 2.2)) % 1900);
        return <circle key={i} cx={r(3) * 1080 + Math.sin(frame / 24 + i) * 22} cy={y} r={1.6 + r(4) * 3.4} opacity={(0.14 + r(5) * 0.4) * (0.6 + 0.4 * Math.sin(frame / 13 + i * 1.7))} />;
      })}
    </g>
  );
}

/** How far a hat stands above the head, as a share of the person's height. */
const HAT_RISE: Readonly<Record<string, number>> = { hardhat: 0.06, chef: 0.13 };

function Label({ shot: s, cam, time }: { shot: FlatShot; cam: FlatCam; time: number }) {
  const lead = s.cast[0];
  const [x, y] = lead ? toScreen(cam, castBox(lead, time).x + lead.h * (lead.lies ? 0.13 : 0.19), castBox(lead, time).y - lead.h * (HAT_RISE[(lead.wears ? lead.wears : CAST_BY_ID[lead.char]?.look)?.hat ?? ""] ?? 0)) : [FRAME.w / 2, 560];
  return <div style={{ opacity: easeInOut(Math.min(1, Math.max(0, time / 0.6))), position: "absolute", left: Math.min(860, Math.max(220, x)), top: Math.max(330, y - 46), transform: "translate(-50%, -100%)", fontFamily: ROUND, fontWeight: 600, fontSize: 46, letterSpacing: "0.14em", textTransform: "uppercase", whiteSpace: "nowrap", lineHeight: 1, color: C.cyan, textShadow: glow(C.cyan) }}>{s.label}</div>;
}

function Film({ plan, shotList, hook, audioUrl }: FilmProps) {
  const frame = useCurrentFrame();
  const [handle] = useState(() => delayRender("Loading the existential fonts"));
  const words = useMemo(() => captionsFor(shotList, hook), [shotList, hook]);
  useEffect(() => {
    loadFlatFonts().then(() => continueRender(handle)).catch((err: unknown) => cancelRender(err));
  }, [handle]);
  const at = flatShotIndexAt(plan, frame);
  const s = plan.shots[at]!;
  const prev = plan.shots[at - 1];
  const since = frame - s.placed.a;
  const time = frame / plan.fps - s.a;
  const t = s.trans && prev ? transitionAt(s.trans, since) : null;
  const own = t && s.trans?.kind === "signature";
  const blackout = own ? Math.ceil(s.trans!.frames / 2) : 0;
  const black = own ? dimmed(t!.u) : 0;
  const pic = (which: "from" | "to") => which === "from" && prev && s.trans ? <Picture shot={prev} frame={outgoing(s.trans, s.placed.a, frame)} fps={plan.fps} /> : <Picture shot={s} frame={frame} fps={plan.fps} />;
  return (
    <AbsoluteFill style={{ backgroundColor: "#07050c" }}>
      <svg viewBox={`0 0 ${FRAME.w} ${FRAME.h}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
        {t && !own ? <Change key={`t${at}`} t={t} pic={pic} /> : <g key={own && since < blackout ? at - 1 : at}>{pic(own && since < blackout ? "from" : "to")}</g>}
        <Dust frame={frame} light={s.light} />
      </svg>
      <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse 74% 54% at 50% 50%, rgba(5,3,9,0) 38%, rgba(5,3,9,0.34) 74%, rgba(5,3,9,0.64) 100%)" }} />
      {s.label && <Label shot={s} cam={s.cam(frame / plan.fps)} time={time} />}
      {s.title && <FadeTitle text={s.title} since={since} />}
      {black > 0 && <AbsoluteFill style={{ background: `rgba(0,0,0,${black})` }} />}
      {words.length > 0 && <Karaoke words={words} style={shotList.captionStyle} />}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
}

export const existential = flatPack({ style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, Film });
