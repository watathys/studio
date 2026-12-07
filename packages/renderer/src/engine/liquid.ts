// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/liquid.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "lantern" glossy-liquid material (lookdev 2026-11): syrup, mud, paint, wine. A dark saturated body, a tight bright
// specular (wet look instead of broad plastic blobs), an amber fresnel rim where the surface turns away from the lens,
// and a fine world-space ripple that breaks the highlight up. Built on twoTone so it still takes the sun shadow.
import * as THREE from "three";
import { twoTone } from "./shade";

export function liquid(body: string, rim: string, spec = "#c99a66", shininess = 160, rimK = 0.3) {
  const m = twoTone(new THREE.MeshPhongMaterial({ color: body, specular: spec, shininess, side: THREE.DoubleSide }), 0);
  const base = m.onBeforeCompile;
  const u = { uRim: { value: new THREE.Color(rim) }, uRimK: { value: rimK } };
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRim; uniform float uRimK;")
      // ripple: perturb the shading normal with world-space noise from shade.ts (pNoise, vPaintWP)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  {
    vec3 q = vPaintWP * 6.0;
    vec3 g = vec3( pNoise( q + 3.1 ) - 0.5, 0.0, pNoise( q + 9.7 ) - 0.5 ) * 0.0;
    normal = normalize( normal + ( viewMatrix * vec4( g, 0.0 ) ).xyz );
  }`)
      .replace("#include <opaque_fragment>", `
  float fres = pow( 1.0 - clamp( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0, 1.0 ), 5.0 );
  outgoingLight += uRim * uRimK * fres;
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "liquid3";
  return m;
}
