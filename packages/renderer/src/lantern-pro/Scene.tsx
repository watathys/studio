// The 3D half of the pack: for the current frame, show the shot's set, stand the cast and crowd in it, put the camera
// where the plan says, and run the engine's post stack (ink -> lens blur -> whip blur -> bloom -> glow -> tone -> grade).
// Mirrors the compositing pattern of the engine's own compositions (Lawson.tsx / ProTest.tsx).
import React, { useMemo } from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, NOINK } from "../engine/ink";
import { LensBlur } from "../engine/lensblur";
import { GradeEffect, GRADES, gradeFor } from "../engine/grade";
import { CHAR } from "../engine/shade";
import { CARD_K } from "../engine/cardshade";
import { WhipBlur, hfov } from "../engine/moves";
import { drawPuppet, type Lighting, type Pose } from "../engine/puppet";
import { perform, type Role } from "../engine/perform";
import { crowdOutfit } from "./crowd-outfits";
import { PROP_BUILDERS } from "./prop-builders";
import { visibleCrowd } from "./layout";
import { FOG_RANGE, LIGHT_LOOKS } from "./lighting";
import { stateAt, type Plan } from "./plan";
import { World } from "./world";
import type { ResolvedCast } from "./types";

const GLOW = 0.12;
const fixedMip = (b: BloomEffect) => {
  const mip = b.mipmapBlurPass, s = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => s(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
const q = (v: number) => Math.round(v * 100);

/** The performance of one cast member: face, gesture, who they look at. Voice-over words do not move mouths. */
export function roleFor(c: ResolvedCast, all: ResolvedCast[]): Role {
  const others = all.filter((o) => o.slot !== c.slot);
  const nearest = others.sort((a, b) => Math.abs(a.at[0] - c.at[0]) - Math.abs(b.at[0] - c.at[0]))[0];
  const toward = nearest ? Math.sign(nearest.at[0] - c.at[0]) : 0;
  const rightmost = all.length > 1 && all.every((o) => o.at[0] <= c.at[0]);
  const side = (c.pose.side ? (rightmost ? -c.pose.side : c.pose.side) : 1) as -1 | 1;
  return {
    seed: c.look.seed + c.slot * 7,
    energy: 1,
    exprs: [{ t: -1, e: c.face.expr, ease: 0.01 }],
    gest: c.pose.gesture === "rest" ? [] : [{ t: 0.2 + 0.12 * c.slot, d: 999, g: c.pose.gesture, side, amp: c.pose.amp ?? 1 }],
    looks: [{ t: -1, x: toward * 0.55, y: 0 }],
    turns: [{ t: -1, v: toward * 0.3 }],
  };
}

export const Scene: React.FC<{ plan: Plan }> = ({ plan }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const world = useMemo(() => new World(scene), [scene]);
  const whip = useMemo(() => new WhipBlur(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, { widthNear: 3.4, widthFar: 2.0, distNear: 4, distFar: 60 } as never),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: fixedMip(new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.8, luminanceThreshold: 1.0, luminanceSmoothing: 0.25, mipmapBlur: true, levels: 7, radius: 0.8 })),
    glow: fixedMip(new BloomEffect({ blendFunction: BlendFunction.SCREEN, intensity: GLOW, luminanceThreshold: 0.72, luminanceSmoothing: 0.3, mipmapBlur: true, levels: 7, radius: 0.85 })),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, 1),
  }), [scene, cam]);
  const fogs = useMemo(() => new Map<string, THREE.Fog>(), []);

  const S = stateAt(plan, f);
  const L = S.layout, look = LIGHT_LOOKS[L.light];

  // ---- the set, props, sign ----
  const inst = world.show(L);
  inst.update?.(S.t);
  const fogKey = `${L.light}|${L.set.indoor}`;
  if (!fogs.has(fogKey)) { const [n, fa] = FOG_RANGE[L.set.indoor ? "indoor" : "outdoor"]; fogs.set(fogKey, new THREE.Fog(look.fog, n, fa)); }
  scene.fog = fogs.get(fogKey)!;
  scene.background = new THREE.Color(L.set.background ?? look.background);

  // ---- camera ----
  const c = S.camera;
  cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.near = 0.1; cam.far = 3000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); cam.layers.enable(NOINK);
  whip.setFromYaw(S.whipSpeed, hfov(c.fov));

  // ---- light on the cards ----
  const [tr, tg, tb] = look.char.tint, [sr, sg, sb] = look.char.sideTint;
  CHAR.uCharTint.value.set(tr, tg, tb); CHAR.uCharShade.value = look.char.shade; CHAR.uGrad.value = look.char.grad; CHAR.uBodyGrad.value = look.char.bodyGrad; CHAR.uSideTint.value.set(sr, sg, sb);
  CARD_K.uGradK.value = 1.0; CARD_K.uGradKB.value = 0.5; CARD_K.uTintK.value = 0.7; CARD_K.uNorm.value = 0.35; CARD_K.uGain.value = look.gain; CARD_K.uBack.value = 0; CARD_K.uRimK.value = 0; CARD_K.uRimW.value = 3;
  const sun = inst.sun;
  const sd = new THREE.Vector3(0.4, 1, 0.8).normalize();
  if (sun) { sun.getWorldPosition(tmpA); sun.target.getWorldPosition(tmpB); sd.copy(tmpA.sub(tmpB)).normalize(); }
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), upv = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  const lighting: Lighting = {
    light: Math.atan2(-sd.dot(upv) - 0.35, sd.dot(right) + 0.15 * Math.sign(sd.dot(right) || 1)),
    amb: look.amb, rim: look.rim, rimK: look.rimK,
  };
  const light2D = Math.round(Math.atan2(-sd.y, sd.dot(right)) / (Math.PI / 4)) * (Math.PI / 4);

  // ---- the cast: puppets ----
  const stage = world.stage;
  for (const m of L.cast) {
    const Po: Pose = perform(roleFor(m, L.cast), S.t);
    if (m.holds) {
      const b = PROP_BUILDERS[m.holds.id]?.hold;
      if (b) {
        // hold the object in the arm the gesture is not using
        const ONE_SIDED = ["point", "raise", "chest", "wave", "present"];
        const gestSide = ONE_SIDED.includes(m.pose.gesture) ? (roleFor(m, L.cast).gest?.[0]?.side ?? 1) : 0;
        const idx = gestSide === 1 ? 0 : 1;
        Po.arms[idx] = { sh: b.sh, el: b.el, hand: b.hand, prop: b.draw };
      }
    }
    stage.person({
      o: { jacket: m.look.coat, pants: "#000", boots: "#000" }, key: `p${L.index}_${m.slot}`, x: m.at[0], y: m.at[1], z: m.at[2], seed: m.look.seed, blob: 1, shadow: false, sx: 1, sy: 1,
      pp: { key: `${f}|${q(lighting.light)}`, draw: (g) => drawPuppet(g, m.look, Po, lighting) },
    });
  }
  // ---- the crowd: toon cards, never closer than 2.6 m to the camera ----
  if (L.crowdDef) {
    const def = L.crowdDef;
    visibleCrowd(L, S.t, c.pos).forEach(({ person, at }, i) => {
      stage.person({
        o: crowdOutfit(def.outfits, person.seed + i), key: `c_${person.key}`, x: at[0], y: 0, z: at[2], seed: (person.seed % 7) + 1, mirror: person.mirror,
        fo: { mode: person.mode === "stroll" ? "stroll" : "stand", phase: (S.t * 0.7 + person.phase) % 1, expr: "neutral", look: 0, blink: false },
      });
    });
  }
  stage.flush(cam, light2D, look.contact);

  // ---- lens focus on the subject ----
  const fw = new THREE.Vector3(); cam.getWorldDirection(fw);
  const fp = new THREE.Vector3(...L.camera.focus);
  fx.lens.focus = Math.max(0.02, fp.sub(cam.position).dot(fw));
  fx.lens.cInf = L.camera.dof;
  gradeFor(fx.grade, look.grade);

  return (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={whip} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.glow} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  );
};
