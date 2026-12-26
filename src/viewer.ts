// Shows a room as a 360° view and lays the chosen tiles on its real surfaces.
// Each room is three pre-rendered images (light, reflections, masks) plus its geometry, so the phone only
// draws one rectangle. See rooms/kit.py for how the images are made.

export type Zone = 'sol' | 'mur' | 'mur2'
export const ZONES: Zone[] = ['sol', 'mur', 'mur2']

/** Kitchen fittings that take a colour: lower cupboards, upper cupboards, worktop. */
export type Part = 'bas' | 'haut' | 'plan'
export interface PartColors { bas: string; haut: string; plan: { image: string; w: number; h: number } }

interface Surface { axis: 'x' | 'y' | 'z'; pos: number; face: number; u: [number, number]; z: [number, number]; group: Zone; arch?: number[] }
export interface Room {
  id: string; title: string; second: string; camera: [number, number, number]; yaw: number; pitch: number
  heights: number[]; parts?: Part[]; surfaces: Surface[]; mirrors: Omit<Surface, 'group'>[]
}

export interface Covering {
  image: string
  /** Centimetres. */
  w: number; h: number
  finish: Finish
  motif: Motif
  laying: Laying
  jointMm: number
  jointColor: string
  split?: Rows
}
/** A wall made of several pieces: rows from `from` upwards, whose cells name a piece (c is the covering itself). */
export interface Rows {
  pieces: Partial<Record<'f' | 'd' | 'l', { image: string; w: number; h: number; finish: Finish; motif: Motif }>>
  rows: { y: number; h: number; cells: string }[]
  from: number; period: number
  /** Heights between which a listel also runs down both sides of each wall and along the top. */
  frame: [number, number] | null
  shares: Record<'c' | 'f' | 'd' | 'l', number>
  /** Tiles changed in one place only. */
  singles: { wall: number; row: number; cell: number; kind: 'c' | 'f' | 'd' }[]
}
export type Finish = 'brillant' | 'satine' | 'mat'
export type Motif = 'identique' | 'rosace' | 'varie'
export type Laying = 'droite' | 'decalee' | 'diagonale'

const MAX = 12, ROWS = 64, SINGLES = 48
/** Pictures of the pieces: floor, walls, second wall, then foncé, décor and listel of each wall. */
const EXTRA = ['mur', 'mur2'].flatMap(z => ['f', 'd', 'l'].map(k => ({ z: z as Zone, k: k as 'f' | 'd' | 'l' }))), SLOTS = 3 + EXTRA.length
const VERT = `#version 300 es
in vec2 p; out vec2 q; void main(){ q = p; gl_Position = vec4(p, 0., 1.); }`

const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 q; out vec4 o;
uniform sampler2D base, refl, mask, parts, top, ${Array.from({ length: SLOTS }, (_, i) => `t${i}`).join(', ')};
uniform highp sampler2D rows;   // one line per zone; each texel: start, height, listel or not, cells in base 4
uniform vec4 split[3];          // number of rows, height where they start, cells before they repeat
uniform vec2 frame[3];
uniform int singles; uniform vec4 single[${SINGLES}];   // one tile in one place: surface, row, cell, piece
uniform mat3 view; uniform vec2 tanF, px; uniform vec3 cam;
uniform int n; uniform vec4 sA[${MAX}], sR[${MAX}], sH[${MAX}];
uniform vec4 mA, mR; uniform int mirrors;
uniform vec4 size[${SLOTS}];    // tile width and height, joint, laying
uniform vec4 look[${SLOTS}];    // gloss, reflection blur, motif, tile present
uniform vec3 joint[3], mean[3]; uniform vec3 paint; uniform float wallTop;
uniform vec3 front[2]; uniform vec2 topSize; uniform bool fitted;
const float PI = 3.14159265, ALB = .75;

vec2 pano(vec3 d){ return vec2(atan(d.x, d.y) / (2. * PI) + .5, .5 - asin(clamp(d.z, -1., 1.)) / PI); }
vec3 light(vec3 e){ return pow(e, vec3(2.4)) * 3.; }
float hash(vec2 c){ return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }

vec2 place(vec4 a, vec3 p){            // metres along the surface, as seen from its front
  if (a.x > 1.5) return p.xy;
  return a.x > .5 ? vec2(-a.z * p.x, p.z) : vec2(a.z * p.y, p.z);
}
int axisOf(vec4 a){ return int(a.x + .5); }

float cut(vec4 a, vec4 r, vec4 h, vec3 from, vec3 d){   // distance to a surface, or -1
  int i = axisOf(a); float s = d[i];
  if (s * a.z > -1e-5) return -1.;
  float t = (a.y - from[i]) / s; if (t < 1e-3) return -1.;
  vec3 p = from + d * t; vec2 c = i == 2 ? p.xy : vec2(i == 1 ? p.x : p.y, p.z);
  if (c.x < r.x || c.x > r.y || c.y < r.z || c.y > r.w) return -1.;
  if (h.y > 0. && ((c.y < h.z && abs(c.x - h.x) < h.y) || distance(c, h.xz) < h.w)) return -1.;
  return t;
}
int nearest(vec3 from, vec3 d, out float t){
  int best = -1; t = 1e9;
  for (int i = 0; i < n; i++){ float k = cut(sA[i], sR[i], sH[i], from, d); if (k > 0. && k < t){ t = k; best = i; } }
  return best;
}

vec3 pick(int z, vec2 uv, vec2 dx, vec2 dy){
  ${Array.from({ length: SLOTS - 1 }, (_, i) => `if (z == ${i}) return textureGrad(t${i}, uv, dx, dy).rgb;`).join('\n  ')}
  return textureGrad(t${SLOTS - 1}, uv, dx, dy).rgb;
}
mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// Colour of the covering at a point; dx, dy are the steps to the neighbouring pixels, in metres.
// side is the distance to the nearer end of the wall, s the index of the surface.
vec3 cover(int z, int s, bool isWall, vec2 p, vec2 dx, vec2 dy, float side, out float gloss){
  gloss = 0.;
  if (look[z].w < .5) return paint;
  if (isWall && z == 1 && p.y > wallTop) return paint;
  int slot = z; vec2 wh = size[z].xy, cell, id, f; float j = size[z].z, lay = size[z].w;
  if (z > 0 && split[z].x > .5){
    int l = 3 * z + 2; vec2 lw = size[l].xy; float y = p.y - split[z].y, t = lw.y + j; vec2 fr = frame[z];
    bool within = y >= fr.x && y < fr.y, over = within && y > fr.y - t, beside = within && !over && side < t && y > fr.x + t;
    if (over){ slot = l; wh = lw; cell = vec2(wh.x + j, t); id = vec2(floor(p.x / cell.x), 90.); f = vec2(p.x - id.x * cell.x, y - fr.y + t); }
    else if (beside){ slot = l; wh = lw; cell = vec2(wh.x + j, t); id = vec2(floor(y / cell.x), 91.); f = vec2(y - id.x * cell.x, side); dx = dx.yx; dy = dy.yx; }
    else {
      int lo = 0, hi = int(split[z].x) - 1;
      for (int k = 0; k < 6; k++){ int mid = (lo + hi + 1) / 2; if (texelFetch(rows, ivec2(mid, z), 0).x <= y) lo = mid; else hi = mid - 1; if (hi <= lo) break; }
      vec4 r = texelFetch(rows, ivec2(lo, z), 0); bool thin = r.z > .5;
      if (thin){ slot = l; wh = lw; }
      cell = vec2(wh.x + j, r.y); float g = p.x / cell.x; if (!thin && lay > .5 && lay < 1.5) g += .5 * mod(float(lo), 2.);
      id = vec2(floor(g), lo); f = vec2((g - id.x) * cell.x, mod(y - r.x, r.y));
      if (!thin){
        int k = int(mod(floor(r.w / pow(4., mod(id.x, split[z].z)) + .001), 4.));
        for (int i = 0; i < singles; i++){ vec4 one = single[i]; if (int(one.x) == s && int(one.y) == lo && abs(one.z - id.x) < .5){ k = int(one.w); break; } }
        if (k > 0) slot = 3 * z + k - 1;
      }
    }
  } else {
    if (lay > 1.5){ mat2 r = turn(PI / 4.); p = r * p; dx = r * dx; dy = r * dy; }
    cell = wh + j; vec2 g = p / cell;
    if (lay > .5 && lay < 1.5) g.x += .5 * mod(floor(g.y), 2.);
    id = floor(g); f = (g - id) * cell;                    // metres from the lower left of this cell
  }
  vec4 lk = look[slot]; gloss = lk.x;
  vec2 uv = f / wh, ux = dx / wh, uy = dy / wh;
  float a = 0.;
  if (lk.z > .5 && lk.z < 1.5){ vec2 m = mod(id, 2.); a = m.y < .5 ? (m.x < .5 ? 1. : 2.) : (m.x < .5 ? 0. : 3.); }
  if (lk.z > 1.5) a = hash(id) > .5 ? 2. : 0.;
  vec2 c = uv - .5;
  if (a > .5){ mat2 r = turn(-a * PI / 2.); c = r * c; ux = r * ux; uy = r * uy; }
  vec3 col = pick(slot, vec2(c.x + .5, .5 - c.y), vec2(ux.x, -ux.y), vec2(uy.x, -uy.y));
  col *= 1. + (hash(id + 7.) - .5) * (lk.z > 1.5 ? .07 : .025);
  vec2 w = max(abs(dx) + abs(dy), vec2(1e-5));             // pixel size on the surface
  vec2 e = max(f - wh, -f); vec2 k = clamp((e + w * .5) / w, 0., 1.) ;
  k = min(k, vec2(1.)); vec2 near = min(f, wh - f);
  float edge = max(k.x, k.y);
  col *= 1. - .22 * exp(-max(min(near.x, near.y), 0.) / .0016) * clamp(.004 / max(w.x, w.y), 0., 1.);
  float soft = clamp(max(w.x, w.y) / (j * 1.5) - .4, 0., 1.);  // far away the joint is thinner than a pixel
  edge = mix(edge, 1. - (wh.x * wh.y) / (cell.x * cell.y), soft);
  gloss *= 1. - edge;
  return mix(col, joint[z], edge);
}

vec3 shade(int i, vec3 from, vec3 d, vec3 dX, vec3 dY, float t, out float gloss){
  vec4 a = sA[i]; int ax = axisOf(a); vec3 p = from + d * t;
  vec2 c = place(a, p);
  vec2 cx = place(a, from + dX * (a.y - from[ax]) / dX[ax]) - c, cy = place(a, from + dY * (a.y - from[ax]) / dY[ax]) - c;
  float at = ax == 1 ? p.x : p.y; return cover(int(a.w + .5), i, ax != 2, c, cx, cy, min(at - sR[i].x, sR[i].y - at), gloss);
}

vec3 tone(vec3 c){                      // Khronos PBR Neutral: keeps product colours true
  float x = min(c.r, min(c.g, c.b)), off = x < .08 ? x - 6.25 * x * x : .04; c -= off;
  float pk = max(c.r, max(c.g, c.b)), s = .8 - .04; if (pk < s) return c;
  float e = 1. - s, np = 1. - e * e / (pk + e - s); c *= np / pk;
  return mix(c, vec3(np), 1. - 1. / (.15 * (pk - np) + 1.));
}

void main(){
  vec3 d0 = view * vec3(q.x * tanF.x, 1., q.y * tanF.y);
  vec3 dX = view * vec3((q.x + px.x) * tanF.x, 1., q.y * tanF.y), dY = view * vec3(q.x * tanF.x, 1., (q.y + px.y) * tanF.y);
  vec3 d = normalize(d0); vec2 e = pano(d);
  vec3 m = textureLod(mask, e, 0.).rgb, col = light(textureLod(base, e, 0.).rgb);
  float t, g; int i = nearest(cam, d, t);
  if (m.r > .02 && i >= 0){
    vec3 c = shade(i, cam, d, normalize(dX), normalize(dY), t, g);
    vec3 k = col * c / ALB;
    if (g > 0.){
      vec4 a = sA[i]; int ax = axisOf(a); int z = int(a.w + .5);
      vec3 r = d; r[ax] = -r[ax];
      vec3 s = light(textureLod(refl, e, look[z].y).rgb); float hit = textureLod(mask, e, 0.).b;
      if (hit > .05){ float t2; int i2 = nearest(cam + d * t, r, t2);
        if (i2 >= 0){ int z2 = int(sA[i2].w + .5); vec3 mc = look[z2].w > .5 ? mean[z2] : paint; vec3 p2 = cam + d * t + r * t2;
          if (z2 == 1 && p2.z > wallTop) mc = paint; s *= mix(vec3(1.), mc / ALB, hit); } }
      float f = .04 + .96 * pow(1. - abs(d[ax]), 5.); f *= g;
      k = k * (1. - f) + s * f;
    }
    col = mix(col, k, m.r);
  } else if (m.g > .02 && mirrors > 0){
    int ax = axisOf(mA); float tm = (mA.y - cam[ax]) / d[ax]; vec3 p = cam + d * tm;
    vec3 r = d, rx = normalize(dX), ry = normalize(dY); r[ax] = -r[ax]; rx[ax] = -rx[ax]; ry[ax] = -ry[ax];
    vec3 from = cam; from[ax] = 2. * mA.y - cam[ax];       // the camera's image behind the mirror
    float best = 1e9; int j = -1;
    for (int k = 0; k < n; k++){ float h = cut(sA[k], sR[k], sH[k], p, r); if (h > 0. && h < best){ best = h; j = k; } }
    if (j >= 0) col = mix(col, col * shade(j, from, r, rx, ry, tm + best, g) / ALB, m.g);
  }
  if (fitted){                         // cupboards and worktop are pictured in neutral grey and coloured here
    vec3 f = textureLod(parts, e, 0.).rgb;
    if (f.r + f.g > .02) col *= mix(vec3(1.), front[0] / .5, f.r) * mix(vec3(1.), front[1] / .5, f.g);
    if (f.b > .02){
      vec3 nX = normalize(dX), nY = normalize(dY); float z = .89 - cam.z;
      vec2 p = d.xy * z / min(d.z, -.02), ux = nX.xy * z / min(nX.z, -.02) - p, uy = nY.xy * z / min(nY.z, -.02) - p;
      col *= mix(vec3(1.), textureGrad(top, (cam.xy + p) / topSize, ux / topSize, uy / topSize).rgb / ALB, f.b);
    }
  }
  col = tone(col * 1.06);
  o = vec4(mix(col * 12.92, 1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, step(.0031308, col)), 1.);
}`

/** Loads a picture that WebGL may read. Going through a blob keeps this true when the page runs in a sandboxed frame. */
export async function loadImage(src: string): Promise<HTMLImageElement> {
  const im = new Image()
  if (src.startsWith('blob:')) { im.src = src; await im.decode(); return im }
  const r = await fetch(src); if (!r.ok) throw new Error(`Image introuvable : ${src.slice(0, 80)}`)
  im.src = URL.createObjectURL(await r.blob())
  try { await im.decode() } finally { URL.revokeObjectURL(im.src) }
  return im
}

const linear = (hex: string): number[] => [1, 3, 5].map(i => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
})

/** Average colour of an image, linear, for the soft reflections of one surface in another. */
const averages = new WeakMap<HTMLImageElement, number[]>()
function average(im: HTMLImageElement): number[] {
  const known = averages.get(im); if (known) return known
  const c = document.createElement('canvas'); c.width = c.height = 8
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, 8, 8)
  const d = x.getImageData(0, 0, 8, 8).data, s = [0, 0, 0]
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k]! += (d[i + k]! / 255) ** 2.2 / 64
  averages.set(im, s); return s
}

/** The map of the fittings at a size that is quick to read back. */
function smallCopy(im: HTMLImageElement): ImageData {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, 1024, 512); return x.getImageData(0, 0, 1024, 512)
}

const AXIS = { x: 0, y: 1, z: 2 }, FINISH = { brillant: [1, 0], satine: [0.55, 2.5], mat: [0.12, 4] }
const LAYING = { droite: 0, decalee: 1, diagonale: 2 }, MOTIF = { identique: 0, rosace: 1, varie: 2 }

export class Viewer {
  yaw = 0; pitch = 0; fov = 1.25
  /** `at` is the point of the wall that was touched: metres along it and above the floor, then the index of the surface. */
  onTap: (place: Zone | Part, at?: [number, number, number]) => void = () => {}
  onMove: () => void = () => {}
  room: Room | null = null
  private canvas: HTMLCanvasElement
  private gl: WebGL2RenderingContext
  private prog!: WebGLProgram
  private at = new Map<string, WebGLUniformLocation | null>()
  private tex: Record<string, WebGLTexture> = {}
  private covers: Partial<Record<Zone, Covering>> = {}
  private means: Record<Zone, number[]> = { sol: [0.75, 0.75, 0.75], mur: [0.75, 0.75, 0.75], mur2: [0.75, 0.75, 0.75] }
  private laid = new Map<string, string>()                   // the picture each slot holds
  private images = new Map<string, HTMLImageElement>()
  private roomImages: HTMLImageElement[] = []
  private asked: Partial<Record<Zone, Covering>> = {}
  private wallTop = 9; private paint = '#f2ede2'
  private fittings: PartColors | null = null; private topImage: HTMLImageElement | null = null; private partMap: ImageData | null = null
  private frame = 0; private speed = 0; private off = new AbortController()
  private seen: ResizeObserver

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('webgl')
    this.gl = gl
    this.setup(); this.gestures()
    this.seen = new ResizeObserver(() => this.draw()); this.seen.observe(canvas)
    const o = { signal: this.off.signal }
    canvas.addEventListener('webglcontextlost', e => e.preventDefault(), o)
    canvas.addEventListener('webglcontextrestored', () => this.restore(), o)
  }

  private setup() {
    const gl = this.gl, sh = (type: number, src: string) => {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      return s
    }
    const p = this.prog = gl.createProgram()
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p); gl.useProgram(p)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0)
    this.at.clear(); this.tex = {}; this.laid.clear()
    ;['base', 'refl', 'mask', 't0', 't1', 't2', 'parts', 'top', ...EXTRA.map((_, i) => `t${i + 3}`), 'rows'].forEach((n, i) => gl.uniform1i(this.u(n), i))
  }

  private restore() {
    this.setup()
    this.uploadTop(); if (this.roomImages.length) this.uploadRoom()
    for (const z of ZONES) { const c = this.covers[z]; if (c) this.uploadCover(z, c) }
    this.draw()
  }

  private u(name: string) {
    if (!this.at.has(name)) this.at.set(name, this.gl.getUniformLocation(this.prog, name))
    return this.at.get(name)!
  }

  private upload(name: string, unit: number, im: HTMLImageElement, srgb: boolean, mips: boolean, wrap: number, wrapT: number = this.gl.CLAMP_TO_EDGE) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0 + unit)
    if (this.tex[name]) gl.deleteTexture(this.tex[name])
    gl.bindTexture(gl.TEXTURE_2D, this.tex[name] = gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT)
    if (mips) {
      gl.generateMipmap(gl.TEXTURE_2D)
      const an = gl.getExtension('EXT_texture_filter_anisotropic')
      if (an && srgb) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    }
  }

  private uploadRoom() {
    const gl = this.gl, room = this.room!, [b, r, m] = this.roomImages as [HTMLImageElement, HTMLImageElement, HTMLImageElement]
    this.upload('base', 0, b, false, false, gl.REPEAT); this.upload('refl', 1, r, false, true, gl.REPEAT); this.upload('mask', 2, m, false, false, gl.REPEAT)
    if (this.roomImages[3]) this.upload('parts', 6, this.roomImages[3], false, false, gl.REPEAT)
    const s = room.surfaces, flat = (f: (x: Surface) => number[]) => new Float32Array(s.flatMap(f))
    gl.uniform1i(this.u('n'), s.length); gl.uniform3fv(this.u('cam'), room.camera)
    gl.uniform4fv(this.u('sA'), flat(x => [AXIS[x.axis], x.pos, x.face, ZONES.indexOf(x.group)]))
    gl.uniform4fv(this.u('sR'), flat(x => [...x.u, ...x.z])); gl.uniform4fv(this.u('sH'), flat(x => x.arch ?? [0, 0, 0, 0]))
    const mi = room.mirrors[0]; gl.uniform1i(this.u('mirrors'), mi ? 1 : 0)
    if (mi) gl.uniform4f(this.u('mA'), AXIS[mi.axis], mi.pos, mi.face, 0)
  }

  async setRoom(room: Room, folder: string) {
    this.wanted = room.id
    const images = await Promise.all(['base', 'refl', 'mask', ...(room.parts ? ['parts'] : [])].map(k => loadImage(`${folder}/${room.id}-${k}.webp`)))
    if (this.wanted !== room.id || this.off.signal.aborted) return
    this.room = room; this.roomImages = images; this.yaw = room.yaw; this.pitch = room.pitch; this.speed = 0
    this.partMap = images[3] ? smallCopy(images[3]) : null
    this.uploadRoom(); this.draw()
  }
  private wanted = ''

  /** Puts the pictures of a covering in their slots, those that are not there yet, and its rows in their line. */
  private uploadCover(z: Zone, c: Covering) {
    const put = (slot: number, src: string) => { const n = `t${slot}`; if (this.laid.get(n) !== src) { this.upload(n, slot < 3 ? 3 + slot : 5 + slot, this.images.get(src)!, true, true, this.gl.CLAMP_TO_EDGE); this.laid.set(n, src) } }
    const s = c.split, at = ZONES.indexOf(z); put(at, c.image); this.means[z] = average(this.images.get(c.image)!)
    if (!s) return
    EXTRA.forEach((e, i) => { const p = e.z === z && s.pieces[e.k]; if (p) put(3 + i, p.image) })
    this.means[z] = [0, 1, 2].map(i => (['c', 'f', 'd', 'l'] as const).reduce((sum, k) => { const im = this.images.get(k === 'c' ? c.image : s.pieces[k]?.image ?? ''); return im ? sum + s.shares[k] * average(im)[i]! : sum }, 0))
    const d = new Float32Array(ROWS * 4), code = { c: 0, f: 1, d: 2, l: 0 } as Record<string, number>
    s.rows.forEach((r, i) => d.set([r.y, r.h, r.cells[0] === 'l' ? 1 : 0, Array.from({ length: s.period }, (_, k) => code[r.cells[k % r.cells.length]!]! * 4 ** k).reduce((a, b) => a + b, 0)], i * 4))
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + 8 + EXTRA.length)
    if (!this.tex.rows) {
      gl.bindTexture(gl.TEXTURE_2D, this.tex.rows = gl.createTexture()); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, ROWS, 3)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, at, ROWS, 1, gl.RGBA, gl.FLOAT, d)
  }

  async setCover(z: Zone, c: Covering | undefined) {
    this.asked[z] = c
    if (c) {
      await Promise.all([c.image, ...Object.values(c.split?.pieces ?? {}).map(p => p.image)].map(async src => { if (!this.images.has(src)) this.images.set(src, await loadImage(src)) }))
      if (this.asked[z] !== c || this.off.signal.aborted) return
      this.uploadCover(z, c)
    }
    this.covers[z] = c; this.draw()
  }

  /** Colours of the kitchen fittings. Rooms without any ignore them. */
  async setFittings(f: PartColors | null) {
    this.fittings = f; this.draw(); if (!f) return
    const im = this.images.get(f.plan.image) ?? await loadImage(f.plan.image); this.images.set(f.plan.image, im)
    if (this.fittings !== f || this.off.signal.aborted) return
    this.topImage = im; this.uploadTop(); this.draw()
  }

  private uploadTop() { if (this.topImage) this.upload('top', 7, this.topImage, true, true, this.gl.MIRRORED_REPEAT, this.gl.MIRRORED_REPEAT) }

  setWalls(top: number, paint: string) { this.wallTop = top; this.paint = paint; this.draw() }

  draw() { if (!this.frame && !this.off.signal.aborted) this.frame = requestAnimationFrame(() => { this.frame = 0; this.render() }) }

  private basis(): number[] {   // columns: right, forward, up
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch)
    return [cy, -sy, 0, sy * cp, cy * cp, sp, -sy * sp, -cy * sp, cp]
  }

  /** Half-angles: the wider side of the screen always shows `fov`. */
  private tans(): [number, number] {
    const a = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight), t = Math.tan(this.fov / 2)
    return a > 1 ? [t, t / a] : [t * a * 1.12, t * 1.12]
  }

  render(scale = Math.min(devicePixelRatio || 1, 2)) {
    const gl = this.gl, c = this.canvas
    if (!this.room || gl.isContextLost()) return
    const w = Math.round(c.clientWidth * scale), h = Math.round(c.clientHeight * scale)
    if (!w || !h) return
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h }
    if (Math.abs(this.speed) > 0.0004) { this.yaw += this.speed; this.speed *= 0.93; this.draw() }
    gl.viewport(0, 0, w, h)
    gl.uniformMatrix3fv(this.u('view'), false, this.basis()); gl.uniform2fv(this.u('tanF'), this.tans()); gl.uniform2f(this.u('px'), 2 / w, 2 / h)
    gl.uniform1f(this.u('wallTop'), this.wallTop); gl.uniform3fv(this.u('paint'), linear(this.paint))
    const get = (z: Zone) => this.covers[z], fit = this.fittings
    gl.uniform1i(this.u('fitted'), this.roomImages[3] && this.topImage ? 1 : 0)
    gl.uniform3fv(this.u('front'), fit ? [...linear(fit.bas), ...linear(fit.haut)] : [.5, .5, .5, .5, .5, .5]); gl.uniform2f(this.u('topSize'), fit?.plan.w ?? 1, fit?.plan.h ?? 1)
    gl.uniform4fv(this.u('size'), ZONES.flatMap(z => { const k = get(z); return k ? [k.w / 100, k.h / 100, k.jointMm / 1000, LAYING[k.laying]] : [1, 1, 0.002, 0] }).concat(EXTRA.flatMap(e => { const p = get(e.z)?.split?.pieces[e.k]; return p ? [p.w / 100, p.h / 100, 0, 0] : [1, 0, 0, 0] })))
    gl.uniform4fv(this.u('look'), ZONES.flatMap(z => { const k = get(z); return k ? [...FINISH[k.finish], MOTIF[k.motif], 1] : [0, 0, 0, 0] }).concat(EXTRA.flatMap(e => { const p = get(e.z)?.split?.pieces[e.k]; return p ? [...FINISH[p.finish], MOTIF[p.motif], 1] : [0, 0, 0, 0] })))
    gl.uniform4fv(this.u('split'), ZONES.flatMap(z => { const s = get(z)?.split; return s ? [s.rows.length, s.from, s.period, 0] : [0, 0, 1, 0] })); 
    const code = { c: 0, f: 1, d: 2 }, singles = ZONES.flatMap(z => get(z)?.split?.singles.filter(x => this.room!.surfaces[x.wall]?.group === z) ?? []).slice(0, SINGLES)
    gl.uniform1i(this.u('singles'), singles.length); if (singles.length) gl.uniform4fv(this.u('single'), singles.flatMap(x => [x.wall, x.row, x.cell, code[x.kind]]))
    gl.uniform2fv(this.u('frame'), ZONES.flatMap(z => get(z)?.split?.frame ?? [0, 0]))
    gl.uniform3fv(this.u('joint'), ZONES.flatMap(z => linear(get(z)?.jointColor ?? '#cccccc')))
    gl.uniform3fv(this.u('mean'), ZONES.flatMap(z => this.means[z]))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    this.onMove()
  }

  /** The kitchen fitting or the tiled surface under a point of the canvas. */
  zoneAt(x: number, y: number): { place: Zone | Part; at?: [number, number, number] } | null {
    const room = this.room; if (!room) return null
    const b = this.canvas.getBoundingClientRect(), [tx, ty] = this.tans(), m = this.basis()
    const v = [((x - b.left) / b.width * 2 - 1) * tx, 1, (1 - (y - b.top) / b.height * 2) * ty]
    const d = [0, 1, 2].map(r => m[r]! * v[0]! + m[r + 3]! * v[1]! + m[r + 6]! * v[2]!)
    const f = this.partMap
    if (f) {
      const px = Math.floor((Math.atan2(d[0]!, d[1]!) / (2 * Math.PI) + .5) * f.width) % f.width, py = Math.min(f.height - 1, Math.floor((.5 - Math.asin(d[2]! / Math.hypot(...d)) / Math.PI) * f.height))
      const c = f.data.subarray((py * f.width + px) * 4, (py * f.width + px) * 4 + 3), k = c.findIndex(v => v > 127)
      if (k >= 0) return { place: (['bas', 'haut', 'plan'] as Part[])[k]! }
    }
    let best = 1e9, found: { place: Zone; at: [number, number, number] } | null = null
    for (const [n, s] of room.surfaces.entries()) {
      const i = AXIS[s.axis], k = d[i]!; if (k * s.face >= 0) continue
      const t = (s.pos - room.camera[i]!) / k; if (t <= 0 || t >= best) continue
      const p = d.map((q, j) => room.camera[j]! + q * t), cu = s.axis === 'x' ? p[1]! : p[0]!, cv = s.axis === 'z' ? p[1]! : p[2]!
      if (cu < s.u[0] || cu > s.u[1] || cv < s.z[0] || cv > s.z[1]) continue
      const a = s.arch; if (a && ((cv < a[2]! && Math.abs(cu - a[0]!) < a[1]!) || Math.hypot(cu - a[0]!, cv - a[2]!) < a[3]!)) continue
      best = t; found = { place: s.group, at: [s.axis === 'x' ? s.face * cu : s.axis === 'y' ? -s.face * cu : cu, cv, n] }
    }
    return found
  }

  private gestures() {
    const c = this.canvas, o = { signal: this.off.signal }, on = new Map<number, [number, number]>()
    let moved = 0, gap = 0
    const clamp = () => { this.pitch = Math.max(-1.2, Math.min(1, this.pitch)); this.fov = Math.max(0.5, Math.min(1.75, this.fov)) }
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 1) moved = 0; gap = 0; this.speed = 0 }, o)
    c.addEventListener('pointermove', e => {
      const was = on.get(e.pointerId); if (!was) return
      const dx = e.clientX - was[0], dy = e.clientY - was[1]; on.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy)
      if (on.size === 1) {
        const k = 2 * this.tans()[0] / c.clientWidth
        this.yaw -= dx * k; this.pitch += dy * k; this.speed = -dx * k * 0.6
      } else {
        const [a, b] = [...on.values()] as [[number, number], [number, number]], g = Math.hypot(a[0] - b[0], a[1] - b[1])
        if (gap) this.fov *= gap / g
        gap = g; moved = 99
      }
      clamp(); this.draw()
    }, o)
    const up = (e: PointerEvent) => {
      if (!on.delete(e.pointerId)) return
      if (on.size) { gap = 0; return }
      if (moved < 8) { this.speed = 0; const z = e.type === 'pointerup' ? this.zoneAt(e.clientX, e.clientY) : null; if (z) this.onTap(z.place, z.at) }
      this.draw()
    }
    c.addEventListener('pointerup', up, o); c.addEventListener('pointercancel', up, o)
    c.addEventListener('wheel', e => { e.preventDefault(); this.fov *= Math.exp(e.deltaY * 0.001); clamp(); this.draw() }, { ...o, passive: false })
    c.addEventListener('keydown', e => {
      const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key]
      if (!k) { if (e.key === '+' || e.key === '-') { this.fov *= e.key === '+' ? 0.9 : 1.1; clamp(); this.draw() } return }
      e.preventDefault(); this.yaw += k[0]!; this.pitch += k[1]!; clamp(); this.draw()
    }, o)
  }

  /** The current view as a picture. */
  picture(): Promise<Blob | null> {
    this.render(2)
    return new Promise(ok => this.canvas.toBlob(ok, 'image/jpeg', 0.9))   // read in the same task as the drawing
  }

  destroy() {
    this.off.abort(); this.seen.disconnect(); cancelAnimationFrame(this.frame)
    for (const t of Object.values(this.tex)) this.gl.deleteTexture(t)
  }
}
