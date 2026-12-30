// La scène derrière la page, dessinée directement en points de trame : un pixel de cette toile est un point. Films, peinture, brume et objets passent tous par la même trame 4 x 4.
const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const COMMON = `#version 300 es
precision highp float;
uniform vec2 res; uniform vec3 mouse; uniform float time,gain,hit; uniform vec2 at; uniform vec4 shade; uniform vec3 foot;       // foot : ombre sous le lien du bas, largeur et hauteur en points ; mouse : place et force ; shade : ombre à gauche, à droite, en bas, au milieu
out vec4 o;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s/.9375;}
float bayer(vec2 c){ivec2 q=ivec2(c)&3;int k=q.y*4+q.x;int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(b[k])+.5)/16.;}
vec3 ink(float v,float b){vec3 I[5]=vec3[5](vec3(.027,.035,.035),vec3(.122,.200,.198),vec3(.361,.463,.424),vec3(.808,.784,.690),vec3(.965,.957,.910));float t=clamp(v,0.,1.)*4.;float i=min(floor(t),3.);if(t-i>b)i+=1.;return I[int(i)];}
float pool(vec2 q){vec2 d=(q-mouse.xy)/min(res.x,res.y);return exp(-dot(d,d)*7.)*mouse.z;}
float dims(vec2 u){float s=1.;if(foot.x>0.){vec2 d=vec2((u.x-.5)*res.x/foot.y,((1.-u.y)*res.y-foot.z*.8)/foot.z);s*=1.-foot.x*smoothstep(1.7,.5,length(d));}s*=1.-shade.x*(1.-smoothstep(.05,.62,u.x));s*=1.-shade.y*smoothstep(.38,.95,u.x);s*=1.-shade.z*smoothstep(.30,.80,u.y);s*=1.-shade.w*(1.-smoothstep(.12,.72,length((u-.5)*vec2(mix(.62,1.12,smoothstep(.8,1.2,res.x/res.y)),1.3))));return s;}
`;
const PICT = COMMON + `
uniform sampler2D A; uniform vec4 f; uniform int kind; uniform float lamp,steps;                                     // f : milieu du cadre et taille du cadre, en parts d'image ; kind : 0 film, 1 gravure, 2 brume
void main(){
  vec2 px=gl_FragCoord.xy,u=px/res;u.y=1.-u.y;float b=bayer(floor(px)),l=pool(px);vec2 w=px/min(res.x,res.y);
  if(kind==2){
    vec2 q=w*vec2(1.5,2.3)+vec2(time*.022,-time*.03),a=vec2(fbm(q+3.1),fbm(q*1.3+9.7-time*.02));
    float v=fbm(q+a*1.9),c=fbm(q*2.4-a*1.3+vec2(0.,-time*.05)),deep=smoothstep(.95,.1,length((u-vec2(.5,.42))*vec2(1.15,1.25)));
    float g=smoothstep(.34,.82,v)*.30+smoothstep(.55,.9,c)*.08;g*=.22+.85*deep;g=mix(g,.17+.34*smoothstep(.12,.66,v)+.07*c,min(1.,l*1.25));o=vec4(ink(g*gain*dims(u),b),1);return;}
  vec2 p=f.xy+(u-.5)*f.zw;float s=dims(u);
  if(kind==0){
    if(p.x<0.||p.y<0.||p.x>1.||p.y>1.){o=vec4(ink(0.,1.),1);return;}
    if(lamp>0.){if(f.x-f.z*.5<-.01)s*=smoothstep(.0,.36,p.x);if(f.w>1.01)s*=1.-smoothstep(.70,1.,p.y);s*=1.-.8*smoothstep(.13,0.,u.y);}
    else s*=(1.-.74*smoothstep(.15,.02,u.y))*(1.-.62*smoothstep(.86,1.,u.y));
    vec3 c=max(vec3(0),texture(A,p).rgb*(lamp>0.?1.:1.05)-(lamp>0.?0.:.05))*gain*s*(1.+l*lamp);c+=c*hit*exp(-dot(px-at,px-at)/(res.y*res.y)*14.);
    c=floor(clamp(c*1.04-.02,0.,1.)*steps+b)/steps;o=vec4(max(c,vec3(.027,.035,.035)),1);return;}
  if(f.x-f.z*.5<-.01)s*=smoothstep(.0,.34,p.x);if(f.w>1.01)s*=1.-smoothstep(.62,1.,p.y);
  s*=1.-.35*smoothstep(.45,1.,length(u-.5)*1.25);s*=1.-.8*smoothstep(.15,0.,u.y);
  float c=texture(A,p).g,m=fbm(w*vec2(2.2,3.6)+vec2(time*.035,-time*.012));
  float v=c*gain*(1.+l*lamp)*s+(m-.5)*.16*s*smoothstep(.1,1.,u.y);v+=hit*exp(-dot(px-at,px-at)/(res.y*res.y)*14.)*.8*(.3+c);o=vec4(ink(v,b),1);
}`;
// Un objet : il part du fond, plus petit et plus sombre, avance vers nous et freine à sa place.
const IVERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 box; layout(location=1) in vec4 seat; layout(location=2) in vec2 how;
uniform vec2 res; uniform float push,time; uniform vec2 sway; out vec2 uv; out float near;
void main(){
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); uv=box.xy+c*box.zw; float z=how.y,far=(1.-push)*(1.1+2.6*z),k=1./(1.+far); near=smoothstep(.22,.98,k);
  float a=-how.x+sin(time*.35+z*40.)*.012+(1.-push)*(z-.5)*.5; vec2 q=(c-.5)*seat.zw,r=vec2(cos(a)*q.x-sin(a)*q.y,sin(a)*q.x+cos(a)*q.y);
  vec2 p=(seat.xy+r)*k*(1.+.02*z*sin(time*.23+z*9.))+sway*(.006+.022*(1.-z)); gl_Position=vec4(p.x*2.*res.y/res.x,-p.y*2.,0,1);
}`;
const IFRAG = COMMON + `
uniform sampler2D A; in vec2 uv; in float near;
void main(){vec4 t=texture(A,uv);if(t.a<.5)discard;vec2 px=gl_FragCoord.xy,u=px/res;u.y=1.-u.y;float v=t.g*gain*dims(u)*(1.-.86*smoothstep(.19,.05,u.y))*near*(1.+pool(px)*.9);o=vec4(ink(v,bayer(floor(px))),1);}`;

export function program(g, vert, frag) {
  const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(x)); return x; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vert)); g.attachShader(p, sh(g.FRAGMENT_SHADER, frag)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
  const u = {}; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i--; ) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u };
}
export function texture(g, src, mip = true) {
  const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); if (src) { g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src); if (mip) g.generateMipmap(g.TEXTURE_2D); } else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([7, 9, 9, 255]));
  for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, src && mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); return t;
}
// Une toile dont un pixel est un point de trame, un nombre entier de pixels d'écran.
export function fit(c, w, h, dpr) { const k = Math.max(2, Math.round(1.4 * dpr)); c.width = Math.ceil((w * dpr) / k); c.height = Math.ceil((h * dpr) / k); c.style.width = (c.width * k) / dpr + 'px'; c.style.height = (c.height * k) / dpr + 'px'; return k / dpr; }

export class Stage {
  constructor(c) {
    const g = (this.g = c.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })); this.c = c; this.t = new Map(); this.ok = !!g; if (!g) return;
    this.pic = program(g, VERT, PICT); this.item = program(g, IVERT, IFRAG); this.bare = g.createVertexArray(); this.rows = {}; this.none = { t: texture(g), w: 1, h: 1 };
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; }); c.addEventListener('webglcontextrestored', () => location.reload());
  }
  size(w, h, dpr) { this.dot = fit(this.c, w, h, dpr); this.w = this.c.width; this.h = this.c.height; this.g.viewport(0, 0, this.w, this.h); }
  get(file) { if (!this.t.has(file)) { this.t.set(file, null); const i = new Image(); i.src = 'img/' + file; i.decode().then(() => { if (this.ok) this.t.set(file, { t: texture(this.g, i), w: i.naturalWidth, h: i.naturalHeight }); }, () => {}); } return this.t.get(file) || this.none; }
  // L'image du moment d'un film ; son affiche tant qu'il n'est pas là.
  reel(v) {
    const g = this.g; if (v.readyState < 2 || !v.videoWidth) return v._t || (v.getAttribute('poster') ? this.get(v.getAttribute('poster').replace('img/', '')) : this.none);
    const t = (v._t ||= { t: texture(g), at: -1 }); if (t.at !== v.currentTime || t.of !== v.currentSrc) { g.bindTexture(g.TEXTURE_2D, t.t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, v); t.at = v.currentTime; t.of = v.currentSrc; t.w = v.videoWidth; t.h = v.videoHeight; } return t;
  }
  has(s) { return s.video ? this.reel(s.video) !== this.none : s.file ? this.get(s.file) !== this.none : true; }
  frame(t, a, sway) {
    const s = this.w / this.h, i = t.w / t.h, z = a.zoom || 1;
    if (a.whole) { const fill = s > i ? i / s : s / i, k = fill >= a.whole ? 1 : 0; return s > i === !!k ? [0.5, 0.5, 1, i / s] : [0.5, 0.5, s / i, 1]; }           // le film : plein cadre si l'on n'en perd pas trop, sinon entier
    if (a.side) { const w = 1 / (0.66 * z), h = (w * i) / s; if (h < 1.02) return [1 - w / 2 + sway[0] * 0.006, Math.min(1 - h / 2, Math.max(h / 2, a.y)), w, h]; }
    if (a.top) { const q = Math.max(1, (a.top * i) / s) * z, w = 1 / q, h = (w * i) / s; if (h > 1) return [0.5 + sway[0] * 0.006, h / 2, w, h]; }
    const kw = (s > i ? 1 : s / i) / z, kh = (s > i ? i / s : 1) / z, lim = (v, k) => Math.min(1 - k / 2, Math.max(k / 2, v)); return [lim(a.x + sway[0] * 0.012, kw), lim(a.y + sway[1] * 0.012, kh), kw, kh];
  }
  use({ p, u }, a, { time, mouse, hit, at }) {
    const g = this.g, k = this.dot; g.useProgram(p); g.uniform2f(u.res, this.w, this.h); g.uniform3f(u.mouse, mouse.x / k, this.h - mouse.y / k, mouse.on); g.uniform1f(u.time, time); g.uniform1f(u.gain, a.gain ?? 1); g.uniform4fv(u.shade, a.shade || [0, 0, 0, 0]); g.uniform3f(u.foot, a.foot || 0, 118 / k, 40 / k); if (u.hit) { g.uniform1f(u.hit, hit); g.uniform2f(u.at, at[0] / k, this.h - at[1] / k); }
  }
  // band : [haut, bas] en pixels d'écran, la part de la toile à dessiner
  draw(a, now, band) {
    const g = this.g; if (band) { const y0 = Math.round(band[0] / this.dot), y1 = Math.min(this.h, Math.round(band[1] / this.dot)); if (y1 <= y0) return; g.enable(g.SCISSOR_TEST); g.scissor(0, this.h - y1, this.w, y1 - y0); } else g.disable(g.SCISSOR_TEST);
    const t = a.video ? this.reel(a.video) : a.file ? this.get(a.file) : this.none, { u } = this.pic; this.use(this.pic, a.items ? { gain: 0.5 } : a, now); g.bindVertexArray(this.bare); g.disable(g.BLEND);
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t.t); g.uniform1i(u.kind, a.video ? 0 : a.file && !a.items ? 1 : 2); g.uniform1f(u.lamp, a.lamp ?? 0.7); g.uniform1f(u.steps, a.steps || 6); g.uniform4fv(u.f, this.frame(t, a, now.mouse.sway)); g.drawArrays(g.TRIANGLES, 0, 3);
    if (a.items && t !== this.none) { const q = this.item; this.use(q, a, now); g.uniform1f(q.u.push, a.push); g.uniform2fv(q.u.sway, now.mouse.sway); g.bindVertexArray(this.row(a.items)); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, a.items.length); }
  }
  row(items) {
    if (this.rows[items.length]) return this.rows[items.length]; const g = this.g, v = (this.rows[items.length] = g.createVertexArray()), rnd = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); };
    const list = items.map((q, i) => { const big = Math.min(1, Math.max(q[6], q[7]) * 1.7); return [...q, 0.75 * (1 - big) + 0.25 * rnd(i)]; }).sort((a, b) => b[9] - a[9]), d = new Float32Array(list.flat());           // les plus gros sont les plus proches
    g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW); [[0, 4, 0], [1, 4, 16], [2, 2, 32]].forEach(([l, n, o]) => { g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 40, o); g.vertexAttribDivisor(l, 1); }); return v;
  }
}
