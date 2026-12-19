// Shaders of the palette-knife engine: every mark is one instanced stroke, painted as colour and paint height, then the
// height is lit by a raking light. Ported from Lemo-Opuscar's impasto demo engine (impasto.js), MIT, (c) 2026
// SecondFirst Pty Ltd, trading as LemoLab; see THIRD_PARTY_NOTICES.md. Its grey-to-colour reveal is left out.

export const STROKE_VERT = `#version 300 es
layout(location=0) in vec2 aC;
layout(location=1) in vec4 a0; // x y ang len
layout(location=2) in vec4 a1; // wid r g b
layout(location=3) in vec4 a2; // r2 g2 b2 seed
layout(location=4) in vec4 a3; // type app alpha hgt
layout(location=5) in vec4 a4; // bend skew - -
uniform mat3 uM; uniform vec4 uCam; uniform vec2 uView;
out vec2 vUV; out vec2 vPx;
flat out vec3 vC1; flat out vec3 vC2; flat out vec4 vP; flat out vec2 vQ;
void main(){
  float u = aC.x, v = aC.y, len = a0.w, wid = a1.x, bend = a4.x;
  float ext = min(wid * .35, len * .5) + 1.5, el = len + 2. * ext, s = (u - .5) * el;
  vec2 d = vec2(cos(a0.z), sin(a0.z)), n = vec2(-d.y, d.x);
  float k = s / max(len, 1e-3), off = bend * len * (.25 - k * k);
  vec2 tn = normalize(d + n * (-2. * bend * k)), nn = vec2(-tn.y, tn.x);
  float margin = 1.3;
  vec2 p = a0.xy + d * s + n * off + nn * v * wid * .5 * margin;
  vec2 sp = (uM * vec3(p, 1.)).xy;
  float sc = uCam.z, cr = cos(uCam.w), sr = sin(uCam.w);
  vec2 q = sp - uCam.xy; q = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) * sc + uView * .5;
  gl_Position = vec4(q / uView * 2. - 1., 0., 1.); gl_Position.y = -gl_Position.y;
  float pxs = sc * sqrt(abs(uM[0][0] * uM[1][1] - uM[0][1] * uM[1][0]));
  vUV = vec2(s / max(len, 1e-3) + .5, v * margin); vPx = vec2(len, wid) * pxs;
  vC1 = a1.yzw; vC2 = a2.xyz; vP = vec4(a2.w, a3.x, a3.y, a3.z); vQ = vec2(a3.w, a4.y);
}`;

export const STROKE_FRAG = `#version 300 es
precision highp float;
in vec2 vUV; in vec2 vPx;
flat in vec3 vC1; flat in vec3 vC2; flat in vec4 vP; flat in vec2 vQ;
uniform float uT, uAppear, uAppDur, uAlpha, uWet;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
void main(){
  float u = vUV.x, v = vUV.y, seed = vP.x; int type = int(vP.y + .5);
  float L = max(vPx.x, 1.), W = max(vPx.y, 1.), alpha = vP.w * uAlpha, hgt = vQ.x, skew = vQ.y;
  if (uT < uAppear + vP.z) discard;
  float lay = (uAppDur <= 0. ? 1. : clamp((uT - uAppear - vP.z) / uAppDur, 0., 1.)) * 1.25;
  float av = abs(v), us = u + skew * v * W / L * .5, cov = 0., h = 0., mixT = 0., aa = 1.2;
  if (type == 0) { // palette knife: flat, sharp-edged, the paint runs out towards the end
    float ew = (n1(us * L / 16. + seed * 17.) - .5) * .16 + (n1(us * L / 5. + seed * 3.) - .5) * .05;
    float side = (1. + ew - av) * W * .5, st = (us - (n1(v * 2.3 + seed * 5.) * .05)) * L, load = .78 + h1(seed * 9.1) * .5;
    float streak = n2(vec2(v * W / 9. + seed * 31., us * L / 110.)) * .7 + n2(vec2(v * W / 4. + seed * 3., us * L / 60.)) * .3;
    float fine = n2(vec2(v * W / 2.2 + seed * 7., us * L / 30.));
    float runout = smoothstep(load - .35, load + .12, us), en = (1. - us) * L + (streak - .5) * W * .5;
    cov = clamp(side / aa + .5, 0., 1.) * clamp(st / aa + .5, 0., 1.) * clamp(en / aa + .5, 0., 1.);
    cov *= step(runout * .95, streak * .7 + fine * .35);
    mixT = smoothstep(.25, .85, streak * .75 + us * .4) * .9;
    float sideR = smoothstep(.7, .97, v * sign(h1(seed * 3.3) - .5)) * (1. - smoothstep(.97, 1.08, av)) * .28;
    float lip = smoothstep(load - .25, load, us) * (1. - smoothstep(load, load + .1, us)) * .35;
    float pile = smoothstep(0., .02, us) * (1. - smoothstep(.02, .09, us)) * .22;
    h = .5 + sideR + lip + pile + (streak - .5) * .34 + (fine - .5) * .05 - us * .12;
  } else if (type == 1) { // bristle brush
    float along = (us - .5) * L, hw = W * .5, x = max(abs(along) - max(L * .5 - hw, 0.), 0.);
    float dist = length(vec2(x, abs(v) * W * .5));
    float br = n2(vec2(v * W / 2.4 + seed * 13., us * L / 90.)), br2 = n2(vec2(v * W / 1.1 + seed * 5., us * L / 30.));
    cov = clamp((hw * (.92 + (br - .5) * .18) - dist) / aa + .5, 0., 1.) * step(smoothstep(.55, 1.02, us) * (.6 + h1(seed) * .5), br * .8 + br2 * .3);
    mixT = smoothstep(.3, .8, br) * .8;
    h = .45 + (br - .5) * .45 + (br2 - .5) * .2 + (1. - smoothstep(0., .12, us)) * .25;
  } else if (type == 2) { // dab
    vec2 q = vec2((us - .5) * L, v * W * .5); float r = length(q / vec2(L * .5, W * .5));
    cov = clamp((1. + (n1(atan(q.y, q.x) * 2. + seed * 11.) - .5) * .18 - r) * min(L, W) * .5 / aa + .5, 0., 1.);
    float tex = n2(q / 3. + seed * 7.); mixT = smoothstep(.2, .9, tex * .6 + (1. - r) * .5);
    h = .55 + smoothstep(.55, .85, r) * (1. - smoothstep(.85, 1.05, r)) * .5 + (tex - .5) * .25;
  } else { // thin line
    float x = max(abs((us - .5) * L) - L * .5, 0.), dist = length(vec2(x, abs(v) * W * .5));
    cov = clamp((W * .5 - dist) / max(aa, W * .35) + .5, 0., 1.) * smoothstep(0., .25, us) * (1. - smoothstep(.7, 1., us) * .7);
    mixT = us; h = .25;
  }
  cov *= smoothstep(lay, lay - .08, u);
  float a = cov * alpha; if (a < .004) discard;
  oC = vec4(mix(vC1, vC2, mixT), a); oH = vec4(h * hgt, uWet, 0., a);
}`;

export const LIGHT_VERT = `#version 300 es
layout(location=0) in vec2 p; out vec2 vUV;
void main(){ vUV = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

export const LIGHT_FRAG = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 o;
uniform sampler2D uC, uH; uniform vec2 uTex; uniform vec3 uL, uGround, uLightCol;
uniform float uNorm, uAmb, uDif, uSpec, uShin, uAO, uSat, uVig, uContrast;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float H(vec2 uv){ return texture(uH, uv).r; }
void main(){
  vec2 uv = vUV, t = uTex; vec4 c = texture(uC, uv);
  float hl = H(uv - vec2(t.x, 0)), hr = H(uv + vec2(t.x, 0)), hu = H(uv - vec2(0, t.y)), hd = H(uv + vec2(0, t.y));
  float hl2 = H(uv - vec2(3. * t.x, 0)), hr2 = H(uv + vec2(3. * t.x, 0)), hu2 = H(uv - vec2(0, 3. * t.y)), hd2 = H(uv + vec2(0, 3. * t.y));
  vec2 gr = vec2(hr - hl, hu - hd) * .7 + vec2(hr2 - hl2, hu2 - hd2) * .18; // texture rows run bottom up
  vec3 N = normalize(vec3(-gr * uNorm, 1.)), L = normalize(uL);
  float ao = clamp(1. - ((hl2 + hr2 + hu2 + hd2) * .25 - H(uv)) * uAO, .55, 1.08), dif = max(dot(N, L), 0.);
  float sp = pow(max(reflect(-L, N).z, 0.), uShin) * uSpec * (.35 + texture(uH, uv).g);
  vec2 px = uv / t; float weave = (sin(px.x * .9) * sin(px.y * .9) * .5 + .5) * .5 + h2(floor(px * .5)) * .5;
  vec3 col = mix(uGround * (.88 + weave * .24), c.rgb, c.a) * (uAmb + uDif * dif) * ao + sp * uLightCol;
  col = (col - .5) * uContrast + .5;
  col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, uSat);
  vec2 q = vUV - .5; q.x *= .75;
  o = vec4(clamp(col * (1. - uVig * smoothstep(.3, .8, length(q))), 0., 1.), 1.);
}`;

export const UNDER_VERT = `#version 300 es
layout(location=0) in vec2 p;
uniform mat3 uM; uniform vec4 uCam; uniform vec2 uView, uSize; out vec2 vUV; out vec2 vS;
void main(){ vUV = p; vS = p * uSize; vec2 sp = (uM * vec3(vS, 1.)).xy;
  float cr = cos(uCam.w), sr = sin(uCam.w); vec2 q = sp - uCam.xy; q = vec2(cr * q.x - sr * q.y, sr * q.x + cr * q.y) * uCam.z + uView * .5;
  gl_Position = vec4(q / uView * 2. - 1., 0., 1.); gl_Position.y = -gl_Position.y; }`;

export const UNDER_FRAG = `#version 300 es
precision highp float;
in vec2 vUV; in vec2 vS; uniform sampler2D uImg; uniform float uAlpha, uThick;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oH;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){ vec4 c = texture(uImg, vUV); float a = c.a * uAlpha; if (a < .02) discard;
  oC = vec4(c.rgb, a); oH = vec4(uThick + h2(floor(vS * .7)) * .06, .1, 0., a * (uThick > .2 ? .0 : 1.)); }`;
