// The existential StylePack: Thys's approved template, driven by a shot list. Every picture is one SVG group
// (its layers slide at their own rates); a transition stacks two of them. Then dust, the vignette and the words.
import React, { useEffect, useId, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, useCurrentFrame } from "remotion";
import { captionsFor } from "../timeline";
import { actAt, extraAt } from "../flat/act";
import { FRAME, layerCam, LAYERS, signPop, toScreen, type FlatCam } from "../flat/camera";
import { paint, tone } from "../flat/color";
import { loadFlatFonts, ROUND } from "../flat/fonts";
import { foregroundOf, foregroundSlide } from "../flat/foreground";
import { marksFor, type Mark } from "../flat/fx";
import { hash, svgPath } from "../flat/geom";
import { flatPack, type FilmProps } from "../flat/pack";
import { castBox, flatShotIndexAt, type FlatShot } from "../flat/plan";
import { outgoing, transitionAt, type TransFrame, type TransLayer } from "../flat/transitions";
import { CAST_BY_ID, EXTRAS } from "./cast";
import { GlowSign, Karaoke, SlamTitle } from "./Lettering";
import { Person } from "./Person";
import { ChartWall, City, Cone, Field, Hills, LampLight, Moon, Pavement, Shapes, Sky, SpotRoom, StreetLamp, Sun } from "./Places";
import { CATALOG, GUIDE_MD, STYLE } from "./style";
import { C, glow, LAMP, PALETTE, TONES } from "./theme";

const DEPTH = { sky: 0.3, far: 0.6, city: LAYERS.back, back: LAYERS.back, mid: LAYERS.mid } as const;
const SUN = { x: 735, y: 720 } as const;
/** This style's own change of place: the lights stutter out, and come back on somewhere else. How black each frame is. */
const LIGHTS_OUT = [0.35, 0.05, 0.7, 0.94, 1] as const;
const LIGHTS_ON = [0.95, 0.3, 0.75, 0.2, 0.4, 0] as const;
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
    default:
      return (
        <>
          <Layer cam={cam} depth={DEPTH.back}><Shapes shapes={set.bg} light={light} /><Shapes shapes={set.back} light={light} />{sign ?? (set.board && <Shapes shapes={set.board.idle ?? []} light={light} />)}</Layer>
          <Layer cam={cam} depth={DEPTH.mid}><Shapes shapes={set.mid} light={light} /><LampLight set={set} light={light} /></Layer>
        </>
      );
  }
}

function Marks({ marks }: { marks: readonly Mark[] }) {
  return <>{marks.map((m, i) => m.len > 1 && <rect key={i} x={-m.len / 2} y={-m.wid / 2} width={m.len} height={m.wid} rx={m.round ? Math.min(m.len, m.wid) / 2 : m.wid * 0.3} fill={paint(PALETTE, m.c)} opacity={m.alpha} transform={`translate(${m.x} ${m.y}) rotate(${(m.a * 180) / Math.PI})`} />)}</>;
}

function People({ shot: s, cam, frame, fps }: { shot: FlatShot; cam: FlatCam; frame: number; fps: number }) {
  const time = frame / fps - s.a;
  const rim = s.light === "night" && s.set.id !== "night_street" ? C.rimCool : C.rim;
  const t = TONES[s.light];
  return (
    <Layer cam={cam}>
      {s.extras.map((e, i) => <Person key={`e${i}`} look={EXTRAS[e.who]!} x={e.x} y={e.y} h={e.h} a={extraAt(e, time)} rim={tone(C.rim, t)} rimSide={1} />)}
      {s.cast.map((c) => {
        const def = CAST_BY_ID[c.char];
        return def && <Person key={c.slot} look={def.look} x={c.x} y={c.y} h={c.h} a={actAt(c.part, time)} {...(c.holds ? { holds: c.holds } : {})} rim={rim} rimSide={1} />;
      })}
      {s.props.map((p, i) => {
        const pop = signPop(s.trans ? time + 0.02 : 9, i, s.seed);
        return pop.on && <g key={`p${i}`} transform={`translate(${p.x} ${p.y}) rotate(${(pop.a * 90) / Math.PI}) scale(${p.k * (2 - pop.k)} ${p.k * pop.k})`}>{p.def.draw().map((q, n) => <path key={n} d={svgPath(q.p)} fill={q.lit ? paint(PALETTE, q.c) : tone(paint(PALETTE, q.c), t, 0.55)} />)}</g>;
      })}
      {s.cast.map((c) => <Marks key={`m${c.slot}`} marks={marksFor(c.part, c.x, c.y, time)} />)}
    </Layer>
  );
}

/** Black shapes close to the lens, out of focus. */
function Near({ shot: s, cam }: { shot: FlatShot; cam: FlatCam }) {
  const id = useId().replace(/:/g, "");
  const side = s.seed % 2 ? 1 : -1;
  const shapes = useMemo(() => foregroundOf(s.set, side, s.seed, !!(s.sign || s.title)), [s, side]);
  if (!shapes.length) return null;
  const n = foregroundSlide(cam, s.cam(s.a + (s.b - s.a) * 0.4), side);
  return (
    <g transform={sitting({ x: n.x, y: n.y, s: n.s, a: n.a })} filter={`url(#${id})`}>
      <defs><filter id={id} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" /></filter></defs>
      {shapes.map((q, i) => <path key={i} d={svgPath(q.p)} fill={q.lit ? paint(PALETTE, q.c) : "#08060d"} opacity={q.lit ? 0.6 : 1} />)}
    </g>
  );
}

/** One whole shot at one moment. */
function Picture({ shot, frame, fps }: { shot: FlatShot; frame: number; fps: number }) {
  const cam = shot.cam(frame / fps);
  return <><Place shot={shot} cam={cam} frame={frame} fps={fps} /><People shot={shot} cam={cam} frame={frame} fps={fps} /><Near shot={shot} cam={cam} /></>;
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
        <g key={i} {...(l.clip ? { clipPath: `url(#${id}c${i})` } : {})}>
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
  const [x, y] = lead ? toScreen(cam, castBox(lead, time).x + lead.h * 0.19, castBox(lead, time).y - lead.h * (HAT_RISE[CAST_BY_ID[lead.char]?.look.hat ?? ""] ?? 0)) : [FRAME.w / 2, 560];
  const pop = signPop(time - 0.1, 0, s.seed);
  return <div style={{ opacity: pop.on ? 1 : 0, scale: String(pop.k || 1), rotate: `${pop.a}rad`, position: "absolute", left: Math.min(860, Math.max(220, x)), top: Math.max(330, y - 46), transform: "translate(-50%, -100%)", fontFamily: ROUND, fontWeight: 600, fontSize: 46, letterSpacing: "0.14em", textTransform: "uppercase", whiteSpace: "nowrap", lineHeight: 1, color: C.cyan, textShadow: glow(C.cyan) }}>{s.label}</div>;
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
  const blackout = LIGHTS_OUT.length;
  const black = !own ? 0 : since < blackout ? LIGHTS_OUT[since]! : LIGHTS_ON[since - blackout] ?? 0;
  const pic = (which: "from" | "to") => which === "from" && prev && s.trans ? <Picture shot={prev} frame={outgoing(s.trans, s.placed.a, frame)} fps={plan.fps} /> : <Picture shot={s} frame={frame} fps={plan.fps} />;
  return (
    <AbsoluteFill style={{ backgroundColor: "#07050c" }}>
      <svg viewBox={`0 0 ${FRAME.w} ${FRAME.h}`} width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
        {t && !own ? <Change key={`t${at}`} t={t} pic={pic} /> : <g key={own && since < blackout ? at - 1 : at}>{pic(own && since < blackout ? "from" : "to")}</g>}
        <Dust frame={frame} light={s.light} />
      </svg>
      <AbsoluteFill style={{ pointerEvents: "none", background: "radial-gradient(ellipse 74% 54% at 50% 50%, rgba(5,3,9,0) 38%, rgba(5,3,9,0.34) 74%, rgba(5,3,9,0.64) 100%)" }} />
      {s.label && <Label shot={s} cam={s.cam(frame / plan.fps)} time={time} />}
      {s.title && <SlamTitle text={s.title} since={since} />}
      {black > 0 && <AbsoluteFill style={{ background: `rgba(0,0,0,${black})` }} />}
      {words.length > 0 && <Karaoke words={words} style={shotList.captionStyle} />}
      {audioUrl ? <Audio src={audioUrl} /> : null}
    </AbsoluteFill>
  );
}

export const existential = flatPack({ style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, Film });
