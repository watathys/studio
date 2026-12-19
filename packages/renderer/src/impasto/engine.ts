// The palette-knife painter (WebGL2): strokes go into a colour target and a paint-height target at twice the frame's
// size, then one light pass rakes across the height and grades. Ported to TypeScript from Lemo-Opuscar's impasto demo
// engine (impasto.js), MIT, (c) 2026 SecondFirst Pty Ltd, trading as LemoLab; see THIRD_PARTY_NOTICES.md.
import { LIGHT_FRAG, LIGHT_VERT, STROKE_FRAG, STROKE_VERT, UNDER_FRAG, UNDER_VERT } from "./shaders";

const FLOATS = 20; // per stroke
export const KNIFE = 0;
export const BRUSH = 1;
export const DAB = 2;
export const LINE = 3;

export type Rgb = readonly [number, number, number];
/** x' = a x + c y + e, y' = b x + d y + f */
export type Affine = readonly [number, number, number, number, number, number];
export const IDENTITY: Affine = [1, 0, 0, 1, 0, 0];
export interface GlCam { x: number; y: number; zoom: number; roll: number }

export interface Stroke { x: number; y: number; ang?: number; len: number; wid: number; c: Rgb; c2?: Rgb; seed: number; type?: number; /** seconds after the plate starts to appear */ app?: number; alpha?: number; hgt?: number; bend?: number; skew?: number }

/** A growing list of strokes, packed for the GPU. */
export class Strokes {
  private a: Float32Array;
  count = 0;
  constructor(capacity = 1024) { this.a = new Float32Array(capacity * FLOATS); }
  push(s: Stroke): void {
    const i = this.count++ * FLOATS;
    if (i + FLOATS > this.a.length) { const grown = new Float32Array(this.a.length * 2); grown.set(this.a); this.a = grown; }
    this.a.set([s.x, s.y, s.ang ?? 0, s.len, s.wid, ...s.c, ...(s.c2 ?? s.c), s.seed, s.type ?? KNIFE, s.app ?? 0, s.alpha ?? 1, s.hgt ?? 1, s.bend ?? 0, s.skew ?? 0, 0, 0], i);
  }
  data(): Float32Array { return this.a.subarray(0, this.count * FLOATS); }
  clear(): void { this.count = 0; }
}

export interface Batch { vao: WebGLVertexArrayObject; buf: WebGLBuffer; count: number; capacity: number }
export interface DrawOptions { m?: Affine; cam: GlCam; t?: number; /** start laying the strokes down at this time (else they are all there) */ appear?: number; alpha?: number; wet?: number }
export interface Lighting { light: Rgb; norm: number; amb: number; dif: number; spec: number; shin: number; ao: number; ground: Rgb; sat: number; vig: number; contrast: number; lightCol: Rgb }
export const LIGHTING: Lighting = { light: [-0.55, 0.6, 0.7], norm: 3.4, amb: 0.8, dif: 0.3, spec: 0.22, shin: 28, ao: 1.2, ground: [0.46, 0.4, 0.33], sat: 1.06, vig: 0.26, contrast: 1.05, lightCol: [1, 0.97, 0.9] };

interface Program { p: WebGLProgram; u: Record<string, WebGLUniformLocation> }
const SEGMENTS = 10; // a stroke is a strip of this many quads, so it can bend
const STROKE_SECONDS = 0.14;

function program(gl: WebGL2RenderingContext, vert: string, frag: string): Program {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`impasto shader: ${gl.getShaderInfoLog(s)}`);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`impasto program: ${gl.getProgramInfoLog(p)}`);
  const u: Program["u"] = {};
  for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
    const name = gl.getActiveUniform(p, i)!.name;
    u[name] = gl.getUniformLocation(p, name)!;
  }
  return { p, u };
}

export class Impasto {
  private readonly gl: WebGL2RenderingContext;
  private readonly strokes: Program;
  private readonly light: Program;
  private readonly underlay: Program;
  private readonly strip: WebGLBuffer;
  private readonly screen: WebGLBuffer;
  private readonly unit: WebGLBuffer;
  private readonly color: WebGLTexture;
  private readonly height: WebGLTexture;
  private readonly target: WebGLFramebuffer;
  private live: Batch;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, private readonly w: number, private readonly h: number, private readonly ss = 2) {
    const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true, alpha: false }) as WebGL2RenderingContext | null;
    if (!gl) throw new Error("impasto needs WebGL2");
    if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("impasto needs EXT_color_buffer_float");
    this.gl = gl;
    this.strokes = program(gl, STROKE_VERT, STROKE_FRAG);
    this.light = program(gl, LIGHT_VERT, LIGHT_FRAG);
    this.underlay = program(gl, UNDER_VERT, UNDER_FRAG);
    const buffer = (data: number[]) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b; };
    this.strip = buffer(Array.from({ length: SEGMENTS + 1 }, (_, i) => [i / SEGMENTS, -1, i / SEGMENTS, 1]).flat());
    this.screen = buffer([-1, -1, 1, -1, -1, 1, 1, 1]);
    this.unit = buffer([0, 0, 1, 0, 0, 1, 1, 1]);
    const texture = (internal: number, type: number) => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w * ss, h * ss, 0, gl.RGBA, type, null);
      this.smooth();
      return t;
    };
    this.color = texture(gl.RGBA8, gl.UNSIGNED_BYTE);
    this.height = texture(gl.RGBA16F, gl.HALF_FLOAT);
    this.target = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.color, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.height, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("impasto: incomplete framebuffer");
    this.live = this.batch(new Float32Array(FLOATS * 2048));
  }

  private smooth(): void {
    const { gl } = this;
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }

  batch(data: Float32Array): Batch {
    const { gl } = this;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.strip);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
    const count = data.length / FLOATS;
    return { vao, buf, count, capacity: count };
  }

  texture(source: OffscreenCanvas): WebGLTexture {
    const { gl } = this;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    this.smooth();
    return t;
  }

  free(b: Batch): void { this.gl.deleteVertexArray(b.vao); this.gl.deleteBuffer(b.buf); }
  freeTexture(t: WebGLTexture): void { this.gl.deleteTexture(t); }

  begin(ground: Rgb = LIGHTING.ground): void {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
    gl.viewport(0, 0, this.w * this.ss, this.h * this.ss);
    gl.clearBufferfv(gl.COLOR, 0, [...ground, 0]);
    gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private place(p: Program, o: DrawOptions): void {
    const { gl } = this;
    const m = o.m ?? IDENTITY;
    gl.useProgram(p.p);
    gl.uniform2f(p.u.uView!, this.w, this.h);
    gl.uniformMatrix3fv(p.u.uM!, false, [m[0], m[1], 0, m[2], m[3], 0, m[4], m[5], 1]);
    gl.uniform4f(p.u.uCam!, o.cam.x, o.cam.y, o.cam.zoom, o.cam.roll);
    gl.uniform1f(p.u.uAlpha!, o.alpha ?? 1);
  }

  draw(b: Batch, o: DrawOptions, count = b.count): void {
    if (!count) return;
    const { gl, strokes: p } = this;
    this.place(p, o);
    gl.uniform1f(p.u.uT!, o.t ?? 0);
    gl.uniform1f(p.u.uAppear!, o.appear ?? -1e6);
    gl.uniform1f(p.u.uAppDur!, o.appear === undefined ? 0 : STROKE_SECONDS);
    gl.uniform1f(p.u.uWet!, o.wet ?? 0.3);
    gl.bindVertexArray(b.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, count);
    gl.bindVertexArray(null);
  }

  /** Strokes that change every frame (rain, a blink). */
  drawNow(s: Strokes, o: DrawOptions): void {
    if (!s.count) return;
    const { gl } = this;
    if (s.count > this.live.capacity) { this.free(this.live); this.live = this.batch(new Float32Array(FLOATS * Math.ceil(s.count * 1.5))); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.live.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data());
    this.draw(this.live, o, s.count);
  }

  /** A picture laid in thinly: under the strokes so no canvas shows, or `over` them to keep lettering and eyes readable. */
  under(tex: WebGLTexture, w: number, h: number, o: DrawOptions, over = false): void {
    const { gl, underlay: p } = this;
    this.place(p, o);
    gl.uniform2f(p.u.uSize!, w, h);
    gl.uniform1f(p.u.uThick!, over ? 0.5 : 0.12);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.u.uImg!, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.unit);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  finish(l: Lighting = LIGHTING): void {
    const { gl, light: { p, u } } = this;
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.w, this.h);
    gl.useProgram(p);
    for (const [i, name, t] of [[0, "uC", this.color], [1, "uH", this.height]] as const) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u[name]!, i);
    }
    gl.uniform2f(u.uTex!, 1 / (this.w * this.ss), 1 / (this.h * this.ss));
    for (const [name, v] of [["uL", l.light], ["uGround", l.ground], ["uLightCol", l.lightCol]] as const) gl.uniform3f(u[name]!, ...v);
    for (const [name, v] of [["uNorm", l.norm], ["uAmb", l.amb], ["uDif", l.dif], ["uSpec", l.spec], ["uShin", l.shin], ["uAO", l.ao], ["uSat", l.sat], ["uVig", l.vig], ["uContrast", l.contrast]] as const) gl.uniform1f(u[name]!, v);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.screen);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  dispose(): void { this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
