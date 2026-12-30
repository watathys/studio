// Turns the clean canvas picture into gouache on paper: edges redrawn on threes, pigment pooled at the rims, uneven
// drying and a raised lip of paint. One fragment shader over the finished frame.
// Ported to TypeScript from code-animation-skill (kit/scenes/folk_art/post.js), MIT, (c) 2026 krisuuu2; see
// THIRD_PARTY_NOTICES.md.
import { FRAME } from "../flat/camera";

const VERTEX = `#version 300 es
void main(){ vec2 v = vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position = vec4(v,0.,1.); }`;

const FRAGMENT = `#version 300 es
precision highp float; uniform sampler2D s; uniform float k; out vec4 o; const vec2 R = vec2(${FRAME.w}.,${FRAME.h}.);
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y)*2.-1.; }
float fbm(vec2 p){ return (vn(p)+.5*vn(p*2.03+7.1)+.25*vn(p*4.1+3.7))/1.75; }
vec3 T(vec2 p){ return texture(s, p/R).rgb; } float L(vec3 c){ return dot(c, vec3(.3,.59,.11)); }
void main(){
  vec2 w = vec2(gl_FragCoord.x, R.y-gl_FragCoord.y);
  vec2 q = w + vec2(vn(w*.055+k*17.3), vn(w*.055+50.+k*9.1))*.85 + vec2(vn(w*.27+k*5.), vn(w*.27+9.+k*3.))*.38;
  vec3 c = T(q), a = vec3(0.);
  for (int i=0;i<8;i++){ float g = float(i)*.7854; a += T(q+vec2(cos(g),sin(g))*3.2); }
  a /= 8.;
  float e = smoothstep(.03,.30,length(c-a)), l = L(c);
  c *= 1. - .20*e*smoothstep(.05,.3,l); // pigment pools at the rim
  float lip = L(T(q+vec2(1.5,1.7))) - L(T(q-vec2(1.5,1.7)));
  c += c*clamp(lip,-.4,.4)*.16; // a lip of thick paint, lit from the top left
  float wash = fbm(w*.016+3.), gr = vn(w*.42)*.5+vn(w*.95)*.5, tooth = smoothstep(.35,.95,vn(w*.55+20.)+.4*vn(w*.19));
  c *= 1. + .10*wash + .055*gr;
  c = mix(c, c*.80+.012, tooth*.30*smoothstep(.08,.4,l));
  vec2 u = w/R-.5;
  c *= 1.-.32*smoothstep(.30,.80,length(u*vec2(1.,1.05)));
  o = vec4(c,1.);
}`;

function build(): (picture: CanvasImageSource & TexImageSource, k: number) => OffscreenCanvas {
  const canvas = new OffscreenCanvas(FRAME.w, FRAME.h);
  const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error("folk-art: this browser has no WebGL2, which the gouache finish needs");
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("folk-art: could not make a shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`folk-art: ${gl.getShaderInfoLog(shader) ?? "shader failed"}`);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`folk-art: ${gl.getProgramInfoLog(program) ?? "program failed"}`);
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value);
  const at = gl.getUniformLocation(program, "k");
  return (picture, k) => {
    if (gl.isContextLost()) throw new Error("folk-art: the graphics context was lost");
    gl.viewport(0, 0, FRAME.w, FRAME.h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.uniform1f(at, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  };
}

let ready: ReturnType<typeof build> | null = null;
/** The noise repeats after this many drawings, so its numbers stay small. */
const LOOP = 97;
export function gouache(ctx: CanvasRenderingContext2D, f: number): void {
  ready ??= build();
  ctx.drawImage(ready(ctx.canvas, Math.floor(f / 3) % LOOP), 0, 0);
}
