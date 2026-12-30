// La fumée noire entre deux écrans : une seule nappe, faite des masses de suie du jeu (img/soot.webp, tools/smoke_sheet.py), traverse l'écran d'un trait. Devant elle l'ancien écran, derrière elle le nouveau, et la couture passe dans son noir. Point par point, comme toute ombre du jeu.
import { program, texture, fit } from './stage.js';
const HEAD = `#version 300 es
precision highp float;
uniform vec2 res; uniform float lead,tail,time,dir,seed; out vec4 o;                                    // lead : jusqu'où la fumée est montée ; tail : jusqu'où elle s'est retirée, en hauteurs d'écran
float bayer(vec2 c){ivec2 q=ivec2(c)&3;int k=q.y*4+q.x;int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(b[k])+.5)/16.;}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
`;
const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const VEIL = HEAD + `
void main(){vec2 px=gl_FragCoord.xy,p=px/res.y;float s=dir>0.?p.y:1.-p.y;vec2 q=vec2(p.x*2.1+seed,p.y*2.6-dir*time*.5);float w=n(q)*.6+n(q*2.3+4.)*.3+n(q*5.1)*.1;
  float a=smoothstep(-.02,.24,lead-s+(w-.5)*.46)*smoothstep(-.02,.24,s-tail+(w-.5)*.46);if(a<bayer(floor(px)))discard;o=vec4(.020,.026,.027,1);}`;
const THICK = 1.0, FROM = -0.45, TO = 1.45 + THICK, N = 15, MVERT = `#version 300 es
precision highp float;
uniform vec2 res; uniform float lead,tail,time,dir,seed; out vec2 uv; flat out vec2 cell; flat out float thin;
float r(float i){return fract(sin(i*127.1+seed*3.7)*43758.5);}
void main(){
  int i=gl_InstanceID; float k=float(i),row=float(i%${N}),edge=float(i/${N}),asp=res.x/res.y,size=mix(.50,.86,r(k+.3))*mix(.72,1.,smoothstep(.5,1.4,asp));
  float s=edge<.5?lead-.02-r(k+.6)*.30:edge<1.5?tail+.02+r(k+.6)*.30:mix(tail,lead,r(k+.6)),x=(row+.5+(r(k)-.5)*.9)/${N}.*asp+sin(time*.8+k)*.03,a=(r(k+.8)-.5)*1.6+time*(r(k+.1)-.5)*.7;
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); uv=c; cell=vec2(floor(r(k+.45)*4.),floor(r(k+.55)*2.)); thin=.25*r(k+.9); vec2 q=(c-.5)*size*vec2(1.25,1.); q=vec2(cos(a)*q.x-sin(a)*q.y,sin(a)*q.x+cos(a)*q.y);
  vec2 p=vec2(x,dir>0.?s:1.-s)+q; gl_Position=vec4(p.x/asp*2.-1.,p.y*2.-1.,0,1);
}`;
const MASS = HEAD + `
uniform sampler2D A; in vec2 uv; flat in vec2 cell; flat in float thin;
void main(){vec2 px=gl_FragCoord.xy;float b=bayer(floor(px)),w=n(uv*5.+cell*7.+time*.4)-.5;vec2 q=clamp(vec2(uv.x,1.-uv.y)+w*.05,.01,.99);vec4 t=texture(A,(cell+q)*vec2(.25,.5));
  float a=smoothstep(.10,.62,t.a+w*.3-thin);if(a<b)discard;float up=clamp(t.r+w*.35,0.,1.);up=floor(up*up*4.+b)/4.;o=vec4(mix(vec3(.018,.023,.024),vec3(.155,.205,.200),up),1);}`;

export class Smoke {
  constructor(c) { const g = (this.g = c.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' })); this.c = c; this.ok = !!g; if (!g) return; this.veil = program(g, VERT, VEIL); this.mass = program(g, MVERT, MASS); g.bindVertexArray(g.createVertexArray()); const i = new Image(); i.src = 'img/soot.webp'; i.decode().then(() => { this.soot = texture(g, i); }, () => {}); c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; c.style.visibility = 'hidden'; }); }
  size(w, h, dpr) { fit(this.c, w, h, dpr); this.tall = h; this.g.viewport(0, 0, this.c.width, this.c.height); }
  // t : de 0 à 1, un seul mouvement. dir : 1 elle monte, -1 elle descend. -> où passe la couture, en part de hauteur depuis le haut
  draw(t, dir, time, seed) {
    const g = this.g, e = t * 0.55 + t * t * (3 - 2 * t) * 0.45, lead = FROM + (TO - FROM) * e, tail = lead - THICK, seam = Math.min(1, Math.max(0, (lead + tail) / 2)); this.c.style.visibility = 'visible'; g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    for (const [q, n] of [[this.veil, 0], [this.mass, N * 3]]) { if (n && !this.soot) break; g.useProgram(q.p); const u = q.u; g.uniform2f(u.res, this.c.width, this.c.height); g.uniform1f(u.lead, lead); g.uniform1f(u.tail, tail); g.uniform1f(u.time, time); g.uniform1f(u.dir, dir); g.uniform1f(u.seed, seed); if (n) { g.bindTexture(g.TEXTURE_2D, this.soot); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n); } else g.drawArrays(g.TRIANGLES, 0, 3); }
    return dir > 0 ? 1 - seam : seam;
  }
  hide() { this.c.style.visibility = 'hidden'; }
}
