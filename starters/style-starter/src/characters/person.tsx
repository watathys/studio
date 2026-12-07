import React from "react";
import { faceParams, poseParams, useBreath, type CharacterDef, type CharacterProps } from "@lore/style-sdk";
import { INK } from "../art";

/** The look of one person. Everything else about drawing a person is the same for all of them. */
interface Look {
  skin: string;
  hair: string;
  hairStyle: "short" | "bun" | "cap";
  top: string;
  bottom: string;
  shoes: string;
}

// The box a character is drawn in: 460 x 760, feet on the bottom edge, centred.
const BW = 460;
const SHOULDER = { l: { x: 168, y: 330 }, r: { x: 292, y: 330 } } as const;
const UPPER = 108;
const FORE = 100;

/** Where an arm ends up: shoulder, elbow and hand, from the pose's angles. `side` is 1 for the screen's right arm. */
function arm(side: 1 | -1, angle: number, bend: number, lift: number) {
  const s = side === 1 ? SHOULDER.r : SHOULDER.l;
  const sy = s.y - lift * 16;
  const a = (angle * Math.PI) / 180;
  const ex = s.x + side * UPPER * Math.sin(a);
  const ey = sy + UPPER * Math.cos(a);
  const b = ((angle - bend) * Math.PI) / 180;
  return { sx: s.x, sy, ex, ey, hx: ex + side * FORE * Math.sin(b), hy: ey + FORE * Math.cos(b) };
}

const Person = (look: Look): React.FC<CharacterProps> => ({ pose, face, held, slot, width, height }) => {
  const p = poseParams(pose);
  const f = faceParams(face);
  const breath = useBreath(slot);
  const left = arm(-1, p.left.angle, p.left.bend, p.shoulders);
  const right = arm(1, p.right.angle, p.right.bend, p.shoulders);
  const eye = Math.max(0.05, f.eyeOpen * breath.blink);
  const mouth = (f.mouthCurve * 20) | 0;
  const smirk = f.smirk * 8;
  const sleeve = (a: ReturnType<typeof arm>) => (
    <g>
      <polyline points={`${a.sx},${a.sy} ${a.ex},${a.ey} ${a.hx},${a.hy}`} fill="none" stroke={look.top} strokeWidth={36} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={a.hx} cy={a.hy} r={20} fill={look.skin} />
    </g>
  );
  return (
    <div style={{ position: "relative", width, height }}>
      <svg width={width} height={height} viewBox={`0 0 ${BW} 760`} style={{ overflow: "visible" }}>
        <ellipse cx={230} cy={752} rx={120} ry={16} fill={INK} opacity={0.18} />
        <g transform={`translate(0 ${breath.dy}) rotate(${p.lean + breath.sway} 230 740)`}>
          {/* legs and shoes */}
          <rect x={178} y={520} width={46} height={200} rx={20} fill={look.bottom} />
          <rect x={236} y={520} width={46} height={200} rx={20} fill={look.bottom} />
          <ellipse cx={196} cy={730} rx={44} ry={20} fill={look.shoes} />
          <ellipse cx={264} cy={730} rx={44} ry={20} fill={look.shoes} />
          {/* body */}
          <rect x={150} y={296} width={160} height={260} rx={64} fill={look.top} />
          {sleeve(left)}
          {sleeve(right)}
          {/* head */}
          <rect x={212} y={246} width={36} height={46} rx={14} fill={look.skin} />
          <circle cx={230} cy={180} r={78} fill={look.skin} />
          {look.hairStyle === "short" && <path d="M152,176 Q150,96 230,96 Q310,96 308,176 Q290,130 230,128 Q172,130 152,176 Z" fill={look.hair} />}
          {look.hairStyle === "bun" && <g><circle cx={230} cy={84} r={34} fill={look.hair} /><path d="M152,180 Q148,98 230,100 Q312,98 308,180 Q290,134 230,132 Q172,134 152,180 Z" fill={look.hair} /></g>}
          {look.hairStyle === "cap" && <g><path d="M148,170 Q150,90 230,90 Q310,90 312,170 Z" fill={look.hair} /><rect x={150} y={160} width={190} height={20} rx={10} fill={look.hair} /></g>}
          {/* face */}
          {[-1, 1].map((s) => {
            const cx = 230 + s * 28;
            return (
              <g key={s}>
                <ellipse cx={cx} cy={192} rx={11} ry={14 * eye} fill="#fff" />
                <circle cx={cx} cy={193} r={7 * f.pupil * Math.min(1, eye + 0.2)} fill={INK} />
                <line x1={cx - 15} y1={170 - f.browLift * 12 + s * -f.brow * 0.15} x2={cx + 15} y2={170 - f.browLift * 12 + s * f.brow * 0.15} stroke={INK} strokeWidth={6} strokeLinecap="round" transform={`rotate(${s * -f.brow * 0.3} ${cx} 170)`} />
                {f.blush > 0 && <circle cx={230 + s * 46} cy={216} r={11} fill="#e8736a" opacity={f.blush * 0.4} />}
              </g>
            );
          })}
          {f.mouthOpen > 0.05 ? (
            <path d={`M${206},${232} Q230,${232 + mouth + 16 * f.mouthOpen} ${254},${232} Q230,${232 + 30 * f.mouthOpen + mouth} ${206},${232} Z`} fill="#6b2f3a" />
          ) : (
            <path d={`M206,${236 + smirk * -0.3} Q230,${236 + mouth} 254,${236 - smirk}`} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          )}
        </g>
      </svg>
      {/* what the character holds is drawn by its own prop component; put it in the hand */}
      {held ? <div style={{ position: "absolute", left: (right.hx / BW) * width - 70, top: ((right.hy + breath.dy) / 760) * height - 90, width: 140, height: 140 }}>{held}</div> : null}
    </div>
  );
};

export const person = (id: string, description: string, look: Look): CharacterDef => ({ id, description, Component: Person(look), size: [460, 760] });
