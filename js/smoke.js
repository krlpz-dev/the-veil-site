// La fumée noire entre deux écrans : un vrai fluide, calculé à chaque image. Elle naît sous la page, monte en roulant sur elle-même, la couvre, et s'échappe par le haut en découvrant l'écran suivant.
// Le mouvement (vitesse, tourbillons, pression) est calculé sur une petite grille ; la suie y est emportée avec ses rondeurs, qui s'étirent et s'enroulent avec lui. Le tout imprimé à la trame, comme chaque ombre du jeu.
import { program, fit } from './stage.js';
const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const EDGE = 0.3, MASS = 0.3, VEIL = 1.05, SLOW = 0.85;                                                                                       // ce qui est calculé au-delà de l'écran, en bas et en haut, en hauteurs d'écran
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec2 cells; uniform float wide,dt,lead,tail,rise,time,seed,gone; out vec4 o;                         // lead : jusqu'où la fumée est montée ; tail : jusqu'où elle s'est retirée ; rise : sa vitesse. En hauteurs d'écran
#define UV (gl_FragCoord.xy/cells)
#define Z mix(1.5,1.,smoothstep(.5,1.2,wide))                                                              // sur un écran étroit, des volutes plus petites
vec2 place(vec2 uv){return vec2(uv.x*wide,uv.y*${(1 + 2 * EDGE).toFixed(2)}-${EDGE.toFixed(2)});}
vec2 back(vec2 p){return vec2(p.x/wide,(p.y+${EDGE.toFixed(2)})/${(1 + 2 * EDGE).toFixed(2)});}
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
vec4 soft(sampler2D S,vec2 u){vec2 z=vec2(textureSize(S,0)),x=u*z-.5,f=fract(x);x=floor(x);vec2 f2=f*f,f3=f2*f,w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(x-.5+w1/g0)/z,b=(x+1.5+w3/g1)/z;return (texture(S,a)*g0.x+texture(S,vec2(b.x,a.y))*g1.x)*g0.y+(texture(S,vec2(a.x,b.y))*g0.x+texture(S,b)*g1.x)*g1.y;}          // lue en courbe et non en facettes
float fbm(vec2 q){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(q);q=mat2(1.62,1.18,-1.18,1.62)*q+3.7;a*=.5;}return s;}
// Où naît la fumée : au milieu du passage, partout ; plus on s'en éloigne, moins il en reste, jusqu'à quelques volutes fines et séparées, devant comme derrière.
float veil(vec2 p){vec2 q=(p-vec2(0,gone*.9))*Z*vec2(3.1,1.9)+seed*1.7;q+=(vec2(n(q*.9+4.+time*.5),n(q*.9+21.-time*.4))-.5)*2.4;q+=(vec2(n(q*2.4+time*.9),n(q*2.4+13.-time*.8))-.5)*.7;float r=1.-abs(2.*n(q)-1.),k=1.-abs(2.*n(q*2.1+9.)-1.);return r*r*r*.52+k*.14+n(q*.45+31.)*.36;}
float full(float y){float u=abs(y-(lead+tail)*.5);return 1.-smoothstep(${MASS.toFixed(2)},${(MASS + VEIL).toFixed(2)},u);}
float inside(vec2 p){return smoothstep(.10,.45,full(p.y));}
// Les volutes éparses : quelques filets qui naissent sous la page, chacun à son heure et par bouffées, avant la masse et encore après elle
float wisps(vec2 p){float m=0.,N=floor(wide*5.)+2.,mid=(lead+tail)*.5;for(float k=0.;k<12.;k++){if(k>=N)break;float a=h(vec2(k+1.3,seed)),b=h(vec2(seed+2.1,k*1.7+.4)),x=(k+.5+(a-.5)*.9)/N*wide+(n(vec2(time*1.9+k*7.,seed))-.5)*.34;float w=.017+.030*b*b,e=length((p-vec2(x,-.07))*vec2(1.,.6))/w;m=max(m,exp(-e*e)*smoothstep(b*.40,b*.40+.12,time)*(1.-smoothstep(.7+a*1.2,1.+a*1.2,mid))*smoothstep(.12,.45,.35*step(mid,.2)+n(vec2(time*2.6+k*3.,a*9.))));}return m;}
float bar(vec2 p){float c=clamp(full(p.y+(n(vec2(p.x*1.7+seed,time*.6))-.5)*.6),0.,1.);return .97-1.18*pow(c,1.7);}          // au-dessus de quelle valeur une volute se voit
`;
// La vitesse : emportée par elle-même, poussée vers le haut là où il y a de la suie, et ses tourbillons rendus à mesure que la grille les efface.
const FLOW = HEAD + `
uniform sampler2D V,D,C;
float cu(vec2 u){return texture(C,u).x;}
void main(){vec2 uv=UV,e=1./cells,p=place(uv);vec2 v=texture(V,back(p-texture(V,uv).xy*dt)).xy;float in_=inside(p);
  float c=cu(uv);vec2 g=vec2(abs(cu(uv+vec2(e.x,0)))-abs(cu(uv-vec2(e.x,0))),abs(cu(uv+vec2(0,e.y)))-abs(cu(uv-vec2(0,e.y))));g/=length(g)+1e-3;v+=dt*.40*clamp(c,-30.,30.)*vec2(g.y,-g.x);
  vec2 q=p*Z*vec2(4.2,3.4)+vec2(seed*3.,-time*2.2);float jet=n(q)*.65+n(q*2.3+5.)*.35;
  float ww=texture(D,uv).w,sr=wisps(p);v.y+=dt*ww*6.*(1.-in_);v.y=mix(v.y,1.5+1.2*n(vec2(p.x*9.,seed+time*2.)),(1.-exp(-dt*30.))*min(sr*1.5,1.));vec2 z=p*3.4+vec2(seed*2.,-time*.9);float n0=n(z)+.5*n(z*2.3+7.),nx=n(z+vec2(.05,0))+.5*n((z+vec2(.05,0))*2.3+7.),ny=n(z+vec2(0,.05))+.5*n((z+vec2(0,.05))*2.3+7.);
  v+=(vec2(ny-n0,n0-nx)*20.*.75+vec2(0,.95)-v)*(1.-exp(-dt*3.2))*(1.-in_)*(1.-min(sr*1.5,1.));          // l'air tourne déjà quand la fumée arrive : elle s'y enroule au lieu de monter droit
  float want=rise*mix(.35,1.75,jet);v.y+=(want-v.y)*(1.-exp(-dt*(6.*in_+.25)));v.x+=dt*(n(q*1.4+17.)-.5)*rise*mix(15.,8.,full(p.y))*in_;v.x*=smoothstep(0.,.10,uv.x)*smoothstep(1.,.90,uv.x);o=vec4(clamp(v,-6.,6.),0,1);}`;
const CURL = HEAD + `uniform sampler2D V;
void main(){vec2 uv=UV,e=1./cells;float k=cells.y/${(1 + 2 * EDGE).toFixed(2)}*.5;o=vec4((texture(V,uv+vec2(e.x,0)).y-texture(V,uv-vec2(e.x,0)).y-texture(V,uv+vec2(0,e.y)).x+texture(V,uv-vec2(0,e.y)).x)*k,(texture(V,uv+vec2(e.x,0)).x-texture(V,uv-vec2(e.x,0)).x+texture(V,uv+vec2(0,e.y)).y-texture(V,uv-vec2(0,e.y)).y)*.5,0,1);}`;
const PRESS = HEAD + `uniform sampler2D P,C;
void main(){vec2 uv=UV,e=1./cells;o=vec4((texture(P,uv+vec2(e.x,0)).x+texture(P,uv-vec2(e.x,0)).x+texture(P,uv+vec2(0,e.y)).x+texture(P,uv-vec2(0,e.y)).x-texture(C,uv).y)*.25,0,0,1);}`;
const FREE = HEAD + `uniform sampler2D V,P;
void main(){vec2 uv=UV,e=1./cells;o=vec4(texture(V,uv).xy-.5*vec2(texture(P,uv+vec2(e.x,0)).x-texture(P,uv-vec2(e.x,0)).x,texture(P,uv+vec2(0,e.y)).x-texture(P,uv-vec2(0,e.y)).x),0,1);}`;
// La suie : x, combien il y en a ; y, ses rondeurs, semées à la naissance et renouvelées peu à peu, que le courant étire en voiles.
const SOOT = HEAD + `uniform sampler2D V,D;                                           // gone : le chemin moyen de la fumée
void main(){vec2 uv=UV,p=place(uv),v=soft(V,uv).xy;v=soft(V,back(p-v*dt*.5)).xy;vec2 o_=p-v*dt;vec4 d=texture(D,back(o_));float r_=.0065,far=(texture(D,back(o_+vec2(r_,0))).w+texture(D,back(o_-vec2(r_,0))).w+texture(D,back(o_+vec2(0,r_))).w+texture(D,back(o_-vec2(0,r_))).w)*.25;d.w=mix(d.w,far,1.-exp(-dt*22.));          // les volutes s'élargissent et s'éclaircissent en montant
  float i=inside(p);
  vec2 q=(p-vec2(0,gone*.9))*Z*vec2(5.6,5.0)+seed;q+=(vec2(n(q*1.2+time*.8),n(q*1.2+11.-time*.7))-.5)*1.7;float f=fbm(q);f=mix(f,1.-abs(2.*f-.94)*1.25,.35);
  d.y=mix(d.y,f,1.-exp(-dt*mix(16.,1.5,smoothstep(0.,.5,d.x))));d.x=mix(d.x*exp(-dt*3.),1.15,(1.-exp(-dt*16.))*i);d.w=max(d.w*exp(-dt*.35),wisps(p));d.z=mix(d.z,veil(p),1.-exp(-dt*mix(16.,.45,smoothstep(0.,.5,d.x))));d.x=max(d.x,0.);o=d;}`;
// Son dessin : une matière douce, plus ou moins épaisse, éclairée d'en haut à gauche. L'ombre d'un point vient de ce que la lumière traverse avant lui, près et loin : c'est ce qui donne les rondeurs. Les bords s'amincissent en voiles.
const SHOW = HEAD + `uniform sampler2D D; uniform float dir,over; uniform vec2 res;
float bayer(vec2 c){ivec2 q=ivec2(c)&3;int k=q.y*4+q.x;int b[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(b[k])+.5)/16.;}
vec3 thick(vec2 p,float thin){vec4 d=soft(D,back(p));vec2 q=(p-vec2(0,gone*.9))*Z*13.+seed+d.y*3.5;float e=fbm(q)-.47;d.z=(d.z-.48)*1.45+.48;float w=max(0.,d.w*1.2+e*1.9*smoothstep(0.,.4,d.w)*(1.25-d.w));return vec3(d.z+e*mix(.20,.34,thin),d.y+e*.27+(1.-thin)*(d.z-.5)*.5+w*.24,w);}
void main(){vec2 px=gl_FragCoord.xy,p=px/res.y;if(dir<0.)p.y=1.-p.y;float b=bayer(floor(px)),b2=bayer(floor(px)+vec2(2,1));float c=full(p.y),thin=smoothstep(.35,.85,c);vec3 m=thick(p,thin);float T=m.x-bar(p);
  float a=smoothstep(-.04,mix(.34,.20,thin),T)*mix(.86,1.,thin)*smoothstep(0.,.12,c),mid=(lead+tail)*.5,aw=1.-exp(-2.6*max(m.z-.03,0.));T=max(T,m.z*.4);a=1.-(1.-a)*(1.-aw);a=max(a,smoothstep(.44,.20,abs(p.y-mid+(n(vec2(p.x*4.+seed,p.y*3.-time))-.5)*.34)));a*=1.-over;if(a<b*.96)discard;
  vec2 L=normalize(vec2(-.5,.85*dir));float l=(m.y-thick(p+L*.009,thin).y)*2.4+(m.y-thick(p+L*.026,thin).y)*2.4+(m.y-thick(p+L*.065,thin).y)*1.7;
  float v=1.-exp(-1.15*max(l+.10,0.));v*=.35+1.1*smoothstep(.22,.78,m.y);v*=mix(.55,1.,smoothstep(.0,.35,T));v+=.05*thin*smoothstep(.35,.8,m.y);
  v*=.30+1.15*smoothstep(.30,.72,n((p-vec2(0,gone*.8))*Z*vec2(1.9,1.6)+seed*3.)+.30*(1.-full(p.y)));          // de grands pans restent dans le noir, le front prend plus de lumière
  v*=.95;v=.92*(1.-exp(-1.35*v));v=floor(clamp(v,0.,1.)*8.+b2)/8.;o=vec4(mix(vec3(.014,.018,.019),vec3(.27,.335,.322),v),1);}`;

const THICK = 2 * (MASS + VEIL), FROM = -0.6, TO = 1.6 + THICK, LINES = 176, INK = 720, ROUNDS = 16;
export class Smoke {
  // lasts : la durée du passage, en secondes
  constructor(c, lasts) {
    const g = (this.g = c.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' })); this.c = c; this.lasts = lasts; this.ink = INK; this.shown = 0; this.ok = !!g && !!(g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')); if (!this.ok) return;
    this.p = Object.fromEntries(Object.entries({ FLOW, CURL, PRESS, FREE, SOOT, SHOW }).map(([k, f]) => [k, program(g, VERT, f)])); g.bindVertexArray(g.createVertexArray()); this.last = 2;
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; c.style.visibility = 'hidden'; });
  }
  field(w, h) {
    const g = this.g, one = () => { const t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f }; };
    return { w, h, now: one(), next: one() };
  }
  size(w, h, dpr) {
    const g = this.g; this.asked = [w, h, dpr]; fit(this.c, w, h, dpr); this.tall = h; this.wide = w / h; const key = `${w} ${h}`; if (key === this.key) return; this.key = key; this.last = 2;
    for (const f of Object.values(this.f || {})) for (const s of [f.now, f.next]) { g.deleteTexture(s.t); g.deleteFramebuffer(s.f); }
    const grid = (n) => { const m = n / (1 + 2 * EDGE); return [Math.max(16, Math.round(m * this.wide)), n]; }; this.f = { V: this.field(...grid(LINES)), C: this.field(...grid(LINES)), P: this.field(...grid(LINES)), D: this.field(...grid(this.ink)) }; g.bindFramebuffer(g.FRAMEBUFFER, null);
    if (g.isContextLost()) return;
  }
  run(name, to, from, more) {
    const g = this.g, { p, u } = this.p[name], f = to && this.f[to]; g.useProgram(p); g.bindFramebuffer(g.FRAMEBUFFER, f ? f.next.f : null); g.viewport(0, 0, f ? f.w : this.c.width, f ? f.h : this.c.height);
    for (const [k, v] of Object.entries({ ...this.now, ...more })) if (u[k]) g.uniform1f(u[k], v); if (u.cells) g.uniform2f(u.cells, f ? f.w : 1, f ? f.h : 1); if (u.res) g.uniform2f(u.res, this.c.width, this.c.height);
    from.forEach((k, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, this.f[k].now.t); g.uniform1i(u[k], i); }); g.drawArrays(g.TRIANGLES, 0, 3); if (f) [f.now, f.next] = [f.next, f.now];
  }
  // t : de 0 à 1, un seul mouvement. dir : 1 elle monte, -1 elle descend. -> où passe la couture, en part de hauteur depuis le haut
  draw(t, dir, time, seed) {
    const g = this.g, at = (t) => FROM + (TO - FROM) * (t * 0.7 + t * t * (3 - 2 * t) * 0.3); g.disable(g.BLEND);
    if (t < this.last) { this.last = 0; this.shown = 0; this.since = performance.now(); g.clearColor(0, 0, 0, 0); for (const f of Object.values(this.f)) for (const s of [f.now, f.next]) { g.bindFramebuffer(g.FRAMEBUFFER, s.f); g.clear(g.COLOR_BUFFER_BIT); } }
    const all = (t - this.last) * this.lasts, steps = Math.min(4, Math.max(1, Math.ceil(all / 0.02)));
    for (let i = 1; i <= steps; i++) {
      const a = this.last + ((t - this.last) * i) / steps, dt = all / steps, lead = at(a); this.now = { wide: this.wide, dt, lead, tail: lead - THICK, rise: Math.min(2.6, (SLOW * (at(Math.min(1, a + 0.01)) - at(a)) / (0.01 * this.lasts))), time: a * this.lasts, seed, gone: (lead - FROM) * SLOW };
      if (dt <= 0) continue; this.run('CURL', 'C', ['V']); this.run('FLOW', 'V', ['V', 'D', 'C']); this.run('CURL', 'C', ['V']); for (let k = 0; k < ROUNDS; k++) this.run('PRESS', 'P', ['P', 'C']); this.run('FREE', 'V', ['V', 'P']); this.run('SOOT', 'D', ['V', 'D']);
    }
    this.last = t; this.shown++; const { lead, tail } = this.now, seam = Math.min(1, Math.max(0, (lead + tail) / 2)); this.c.style.visibility = 'visible'; g.bindFramebuffer(g.FRAMEBUFFER, null); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); this.run('SHOW', null, ['D'], { dir, over: Math.max(0, (t - 0.9) / 0.1) });
    return dir > 0 ? 1 - seam : seam;
  }
  // Un appareil qui a peiné pendant le passage aura au suivant une fumée calculée moins finement
  hide() {
    this.c.style.visibility = 'hidden'; this.last = 2;
    if (this.ok && this.shown > 12 && this.ink > 320 && !document.hidden && (performance.now() - this.since) / this.shown > 27) { this.ink = Math.max(320, Math.round(this.ink * 0.66)); this.key = ''; this.size(...this.asked); }
    this.shown = 0;
  }
}
