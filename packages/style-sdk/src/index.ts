// @lore/style-sdk: everything a style needs at runtime (it ends up inside the render). The tools that read, check and
// pack a style live in "@lore/style-sdk/node" and are never part of a render.
export { defineStylePack, definitionProblems, StyleDefinitionError, MIN_CATALOG, GUIDE_LIMITS, type DefinedStylePack } from "./define";
export { DEFAULT_FACES, DEFAULT_LIGHTS, DEFAULT_POSES, DEFAULT_CAMERA_MOVES } from "./defaults";
export { DEFAULT_CAMERA_MOVE_DEFS, FRAMING_SCALE, cameraAt, cameraTransform, throughCamera, type CameraState } from "./camera";
export { FACE_PARAMS, POSE_PARAMS, faceParams, poseParams, useBreath, type FaceParams, type PoseParams } from "./face-pose";
export { STAGE, stagePoint, depthScale, type StagePoint } from "./stage";
export { StoryShort, compositionMetadata, type StoryShortProps } from "./compose/StoryShort";
export { PackRoot } from "./compose/PackRoot";
export { makeCues, type Cue, type Word } from "./compose/Captions";
export { sampleShotLists, structuralProblems, STRUCTURAL_RULES, type SampleShotList, type SampleInput } from "./samples";
export { HOOK_LETTERS, validateShotList } from "@lore/shared";
export { catalogOf } from "./resolve";
export type * from "./types";
