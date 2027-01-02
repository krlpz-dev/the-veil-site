import { TEXTS } from './texts.js';
import { Stage } from './stage.js';
import { Smoke } from './smoke.js';
import { WIDE, TALL } from './pluie.js';
import { ROOT, setGrid, grid, image, tones, noise, hash, level, Sheet, print, maskInk } from './press.js';
import { Word, letters } from './word.js';
import { pointer } from './main.js';

// Où partent les adresses : l'action du formulaire Brevo (https://….sibforms.com/serve/…), publique, jamais une clé.
// L'aperçu privé sur claude.ai ne peut joindre aucun autre site : il reste une maquette, rien n'est envoyé ni gardé.
const BREVO = 'https://ec62d192.sibforms.com/serve/MUIFAMTHwXqkkTURo0xbp_Yx4DzhEJZXWmcqppiFyYzRdliG4kUVAI81xwjQ5LNQ1Re57BggPInNARYAGBWzg0IkYWuZ7ceaoul2Of3GlN3KBZfLtsi3bOZ3O0vOWoymTgCISbqJpXWGlsf6DZB_TkME9ead_ckQrWRd9tvaAY8QzR0_9R118_E0gzP3nmVS7BuPN67VIADsLMKNcw==';
const SIGNUP = /(^|\.)(claude\.ai|claudeusercontent\.com)$/.test(location.hostname) ? '' : BREVO;

const $ = (s, e = document) => e.querySelector(s), all = (s, e = document) => [...e.querySelectorAll(s)], clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (v) => v * v * (3 - 2 * v);
const make = (tag, cls, to) => { const e = document.createElement(tag); if (cls) e.className = cls; to.append(e); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), film = $('#film');
let W = 0, H = 0, tall = false, tongue = 'fr', T = TEXTS.fr, stage, smoke, ready = false;

// ---- ce qu'il y a derrière chaque écran
const SIDE = [0.35, 0, 0, 0], NONE = [0, 0, 0, 0];
const clip = (id) => ({ video: $('#v-' + id), y: 0.5, side: !tall, top: tall && 0.64, gain: 1.15, lamp: 0.5, shade: tall ? NONE : SIDE });
const SCENES = {
  ouverture: () => ({ video: film, whole: tall || W / H > 1.7 ? 0.78 : 0.7, lamp: 0, steps: ended ? 28 : 6 }),
  jeu: () => clip('jeu'), combat: () => clip('combat'),
  forces: () => ({ gain: 0.95 }),
  butin: (t) => ({ file: 'pluie.webp', items: tall ? TALL : WIDE, push: calm.matches ? 1 : 1 - (1 - clamp(t / 3.6)) ** 3.2, gain: 1.05, shade: [0, 0, 0, 0.8] }),
  inscription: () => ({ file: 'hero.webp', x: 0.5, y: 0.3, top: tall && 0.62, gain: 0.8, lamp: 1.5, shade: [0, 0, 0.95, 0] }),
};
const secs = all('section').map((e) => ({ e, id: e.id, in: e.firstElementChild, ink: 0 }));

// ---- les deux formulaires, le même
all('.form').forEach((box, i) => {
  box.innerHTML = `<form novalidate><div class="line"><label class="hid" for="mail${i}" data-t="mail"></label><input id="mail${i}" name="email" type="email" autocomplete="email" inputmode="email" required aria-describedby="said${i}"><button class="brass" type="submit" data-t="cta"></button></div><label class="yes" for="ok${i}"><input id="ok${i}" type="checkbox" required><span data-t="ok"></span></label><p class="said" id="said${i}" role="status"></p></form>`;
  const form = $('form', box), mail = $('#mail' + i), ok = $('#ok' + i), said = (t, bad) => { const e = $('.said', box); e.textContent = t; e.classList.toggle('bad', !!bad); };
  form.onsubmit = async (e) => {
    e.preventDefault(); const v = mail.value.trim(); mail.removeAttribute('aria-invalid');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { mail.setAttribute('aria-invalid', 'true'); mail.focus(); return said(T.bad, true); }
    if (!ok.checked) { ok.focus(); return said(T.agree, true); }
    if (SIGNUP) { said(T.wait); try { const d = new FormData(); d.set('EMAIL', v); d.set('OPT_IN', '1'); d.set('email_address_check', ''); d.set('locale', { fr: 'fr', de: 'de' }[tongue] || 'en'); const r = await fetch(SIGNUP + '?isAjax=1', { method: 'POST', body: d }), j = await r.json(); if (!r.ok || !j.success) throw 0; } catch { return said(T.fail, true); } }
    form.reset(); said(SIGNUP ? T.done : T.mock); const r = $('.brass', box).getBoundingClientRect(); hit = 1; at = [r.left + r.width / 2, r.top]; burst(at[0], at[1], 60, 1.2);
  };
});

// ---- la langue
// Chaque langue a son adresse, écrite par outils/langues.mjs. L'accueil est en anglais pour les moteurs et s'ouvre dans la langue du visiteur.
const PATHS = { en: '', fr: 'fr/', de: 'de/', ja: 'ja/', ko: 'ko/', zh: 'zh-hant/' };
const CODES = { fr: 'FR', en: 'EN', de: 'DE', ja: '日本語', ko: '한국어', zh: '繁中' };
function speak(l, keep) {
  tongue = l; T = TEXTS[l]; document.documentElement.lang = l === 'zh' ? 'zh-Hant' : l; if (keep) try { localStorage.setItem('veil-tongue', l); } catch {}
  $('#code').textContent = CODES[l]; $('#tongue').value = l; $('#tongue').setAttribute('aria-label', T.tongue); document.title = T.title; $('meta[name=description]').content = T.about; for (const a of all('.page')) a.href = a.dataset.page === 'faq' ? `${ROOT}${PATHS[l]}faq/` : `${ROOT}${a.dataset.page}/?lang=${l}`;
  for (const e of all('[data-t]')) e.textContent = T[e.dataset.t]; for (const e of all('.line input')) e.placeholder = T.mail; for (const e of all('.said')) e.textContent = '';
  const box = $('#three'); box.innerHTML = ''; T.points.forEach(([n, x], i) => { const a = make('article', '', box); a.append(marks[i].canvas); make('h3', '', a).textContent = n; make('p', '', a).textContent = x; });
  hears(); plates(); for (const s of secs) s.parts = null;
  ready = false; letters(l).then(() => { if (l !== tongue) return; ready = true; heads(); plates(); });
}

// ---- ce qui est imprimé : titres, gravures des trois points, laiton des boutons
const words = [], marks = [new Sheet(1, 1), new Sheet(1, 1), new Sheet(1, 1)], rgb = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0, BRASS = Uint32Array.of(0, rgb(74, 54, 26), rgb(150, 113, 54), rgb(232, 202, 138));
function heads() {
  words.length = 0; if (!ready) return;
  for (const e of all('h2[data-w]')) { const text = T[e.dataset.w], mid = !!e.closest('.mid'), box = e.parentElement.clientWidth || W - 40; e.innerHTML = ''; make('span', 'hid', e).textContent = text; const w = new Word(text, { face: 'big', size: W > 1500 && H > 800 ? 64 : 43, width: Math.min(box, mid ? 760 : 460), seed: 7 + words.length * 5, worn: 0.5, dir: mid ? 2 : 1, left: !mid }); w.el.setAttribute('aria-hidden', 'true'); w.set(0); e.append(w.el); words.push({ w, sec: e.closest('section').id }); }
  const top = new Word('The Veil', { face: 'big', size: W <= 760 || H < 520 ? 43 : 72, width: 600, seed: 29, worn: 0.2, tone: 255, dir: 2 }); top.set(1); $('.name').setAttribute('aria-label', 'The Veil'); $('.name').replaceChildren(ring($('canvas', top.el)));
}
// Le mot, avec autour un noir qui se fond point par point dans l'image.
function ring(c) {
  const s = parseFloat(c.style.width) / c.width, d = s < 1.4 ? 2 : 1, R = Math.round(32 / s), w = c.width + 2 * R, h = c.height + 2 * R, src = c.getContext('2d').getImageData(0, 0, c.width, c.height), o = document.createElement('canvas'), g = o.getContext('2d'); o.width = w; o.height = h; let a = new Float32Array(w * h);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (src.data[(y * c.width + x) * 4 + 3] > 40) a[(y + R) * w + x + R] = 1;
  const r = Math.max(1, Math.round(R / 3.4)), pass = (step, n, m, over) => { const b = new Float32Array(w * h); for (let j = 0; j < m; j++) { let sum = 0; const at = (i) => (i < 0 || i >= n ? 0 : a[j * over + i * step]); for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { b[j * over + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } a = b; }; for (let k = 0; k < 3; k++) { pass(1, w, h, w); pass(w, h, w, 1); }
  const m = g.createImageData(w, h), px = new Uint32Array(m.data.buffer), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.min(1, a[y * w + x] * 3.4) > (B[((((y / d) | 0) & 3) << 2) | (((x / d) | 0) & 3)] + 0.5) / 16) px[y * w + x] = 0xff090907;
  g.putImageData(m, 0, 0); g.drawImage(c, R, R); o.className = 'dots'; o.setAttribute('aria-hidden', 'true'); o.style.width = w * s + 'px'; o.style.height = h * s + 'px'; return o;
}
async function engrave() { for (const [i, n] of ['heaume', 'epees', 'sablier'].entries()) { const g = await image(`${ROOT}img/point-${n}.webp`); if (!g) continue; const w = Math.round((tall || H < 520 ? (H < 520 ? 60 : 88) : Math.min(170, H * 0.2)) / grid.dot), s = marks[i]; s.resize(w, w); print(s.px, tones(g, w, w, 0, 0, g.width, g.height, 0.4), null, w, w, { gain: 1.25, pal: BRASS }); s.put(); } }
const TONES = [[52, 37, 16], [104, 76, 35], [150, 113, 54], [190, 148, 78], [226, 190, 118]].map((c) => rgb(...c));
function plates() {                                                              // du laiton vieilli : éclairé par le haut, terni par plaques, un filet et quatre rivets
  for (const b of all('.brass')) {
    const w = Math.round(b.offsetWidth / grid.dot), h = Math.round(b.offsetHeight / grid.dot); if (w < 8) continue; const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), m = g.createImageData(w, h), px = new Uint32Array(m.data.buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y), rust = noise(x / 16, y / 9, 5) * 0.65 + noise(x / 5, y / 4, 9) * 0.35, side = Math.abs(x / w - 0.5) * 2;
      let v = 3.25 - 1.0 * (y / h) - Math.max(0, rust - 0.52) * (1.2 + 3.2 * side) + (hash(x, y, 3) - 0.5) * 0.25; if (e === 0) v = 0.4; else if (e === 1) v = y < h / 2 ? 4 : 1.6; else if (e === 4) v -= 1.5; else if (e === 5) v += 0.35;
      const rx = Math.min(x, w - 1 - x) - 9, ry = Math.min(y, h - 1 - y) - 9, r = rx * rx + ry * ry; if (r < 5) v = ry < 0 ? 4 : 1; else if (r < 9) v = 0.5;
      px[y * w + x] = TONES[clamp(Math.floor(v) + (v - Math.floor(v) > ((((y & 1) * 2 + (x & 1) * 3) % 4) + ((y >> 1 & 1) * 2 + (x >> 1 & 1) * 3) % 4 / 4 + 0.12) / 4 ? 1 : 0), 0, 4)];
    }
    g.putImageData(m, 0, 0); b.style.backgroundImage = `url(${c.toDataURL()})`;
  }
}

// Les films et le son peuvent venir d'une autre adresse (<meta name="media">, sinon ce site). Il faut alors crossOrigin, la scène les redessine.
const MEDIA = $('meta[name=media]')?.content || ROOT; if (MEDIA !== ROOT) for (const v of all('video')) v.crossOrigin = 'anonymous';

// ---- le film, une fois, puis le nom du jeu et le formulaire dessous
let ended = false;
function reel() { const k = W > H ? 'wide' : 'tall'; if (film.dataset.k === k) return; film.dataset.k = k; const t = film.currentTime; film.poster = `${ROOT}img/film-${k}.jpg`; film.src = `${MEDIA}film-${k}.mp4`; film.addEventListener('loadedmetadata', () => { if (ended) film.currentTime = film.duration - 0.04; else if (t) film.currentTime = t; }, { once: true }); }
function ends() { if (ended) return; ended = true; film.pause(); $('.after').hidden = false; $('.after').append($('#ouverture .down')); plates(); secs[0].parts = null; secs[0].ink = 0; hears(); }
film.onended = ends;
$('#again').onclick = () => { ended = false; $('.after').hidden = true; $('.after').after($('#ouverture .down')); film.currentTime = 0; secs[0].parts = null; };
// Le nom est au milieu de la dernière image, et descend 78 points sous ce milieu : le formulaire se pose juste dessous.
function under() { const [w, h] = W > H ? [1280, 720] : [720, 1280], big = Math.max(W / w, H / h), all_ = Math.min(W / w, H / h), k = all_ / big >= SCENES.ouverture().whole ? big : all_; $('.after').style.top = H / 2 + 78 * k + (H < 520 ? 2 : 14) + 'px'; }
const roll = (v) => { if (v.dataset.src) { v.src = MEDIA + v.dataset.src; delete v.dataset.src; v.load(); } };

// ---- le son : celui du film, puis un fond d'ambiance du jeu
let loud = false; const air = new Audio(); air.loop = true; air.preload = 'none';
function hears() { const b = $('#sound'); b.setAttribute('aria-pressed', loud); b.setAttribute('aria-label', loud ? T.off : T.on); b.title = loud ? T.off : T.on; }
$('#sound').onclick = () => { loud = !loud; film.muted = !loud; if (loud) { if (!air.src) air.src = MEDIA + 'fond.mp3'; air.volume = 0; air.play().catch(() => {}); } hears(); };
function mix(dt, onFilm) { film.volume = clamp(film.volume + (onFilm ? dt : -dt) * 1.6); const want = loud && !(onFilm && !ended) ? 0.55 : 0; air.volume = clamp(air.volume + clamp(want - air.volume, -dt, dt)); if (!want && air.volume < 0.02) { if (!air.paused) air.pause(); } else if (want && air.paused && air.src) air.play().catch(() => {}); }

// ---- devant : cendres, étoiles, lames tracées
const fx = $('#fx'), F = fx.getContext('2d'), sparks = [], ash = []; let DOT = 2, trail = [], hit = 0, at = [0, 0], last = null;
function star(x, y, r, a) { F.globalAlpha = a; x = Math.round(x / DOT); y = Math.round(y / DOT); r = Math.max(0, Math.round(r)); F.fillRect(x - r, y, 2 * r + 1, 1); F.fillRect(x, y - r, 1, 2 * r + 1); if (r > 2) F.fillRect(x - 1, y - 1, 3, 3); F.globalAlpha = 1; }
function burst(x, y, n = 30, up = 1) { if (calm.matches) return; for (let i = 0; i < n; i++) sparks.push({ x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 130, vy: -(40 + Math.random() * 170) * up, r: 1 + Math.random() * 4, t: 0, life: 0.7 + Math.random() * 1.2 }); }
function front(dt, now, here) {
  F.clearRect(0, 0, fx.width, fx.height); const warm = here === 'forces';
  if (!calm.matches && here !== 'ouverture') {
    while (ash.length < Math.min(46, W / 24)) ash.push({ x: Math.random() * W, y: Math.random() * H, v: 6 + Math.random() * 16, p: Math.random() * 7, s: Math.random() < 0.25 ? 2 : 1 });
    F.fillStyle = warm ? '#c39a55' : '#cfc6ae'; for (const a of ash) { a.y -= a.v * dt * (warm ? 1.6 : 1); a.x += Math.sin(now * 0.0006 + a.p) * 9 * dt; if (a.y < -5) { a.y = H + 5; a.x = Math.random() * W; } F.globalAlpha = (warm ? 1.6 : 1) * (0.16 + 0.22 * (0.5 + 0.5 * Math.sin(now * 0.002 + a.p * 3))); F.fillRect(Math.round(a.x / DOT), Math.round(a.y / DOT), a.s, a.s); } F.globalAlpha = 1;
  }
  F.fillStyle = '#f6f4e8'; trail = trail.filter((p) => now - p.t < 210);
  if (here === 'combat' && trail.length > 2) {
    const n = trail.length, up = [], lo = []; trail.forEach((p, i) => { const q = trail[Math.min(n - 1, i + 1)], o = trail[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, l = Math.hypot(dx, dy) || 1, k = Math.sin((i / (n - 1)) * Math.PI * 0.86 + 0.12) * 15 * (1 - (now - p.t) / 230); up.push([p.x - (dy / l) * k, p.y + (dx / l) * k]); lo.unshift([p.x + (dy / l) * k * 0.12, p.y - (dx / l) * k * 0.12]); });
    F.beginPath(); [...up, ...lo].forEach(([x, y], i) => F[i ? 'lineTo' : 'moveTo'](x / DOT, y / DOT)); F.fill();
  }
  for (let i = sparks.length; i--; ) { const s = sparks[i]; s.t += dt; if (s.t > s.life) { sparks.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 1 - 1.6 * dt; const k = 1 - s.t / s.life; F.fillStyle = i % 3 ? '#f6f4e8' : '#e6c887'; star(s.x, s.y, s.r * (0.5 + 0.5 * Math.sin(now * 0.02 + s.r * 9)) * (0.4 + k), Math.min(1, k * 1.6)); }
}

// ---- la main du visiteur ; sans elle, la lumière se promène seule
const mouse = { x: 0, y: 0, tx: 0, ty: 0, on: 0, want: 0, sway: [0, 0] };
addEventListener('pointermove', (e) => { mouse.tx = e.clientX; mouse.ty = e.clientY; mouse.want = 1; const now = performance.now(); if (last && now - last.t < 80 && Math.hypot(e.clientX - last.x, e.clientY - last.y) / Math.max(1, now - last.t) > (e.pointerType === 'touch' ? 0.35 : 1.1)) trail.push({ x: e.clientX, y: e.clientY, t: now }); last = { x: e.clientX, y: e.clientY, t: now }; }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { mouse.want = 0; }); addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') mouse.want = 0; });
function hand(dt, now) {
  let on = mouse.want; if (!mouse.want && !calm.matches) { mouse.tx = W * (0.5 + 0.34 * Math.sin(now * 0.00037)); mouse.ty = H * (0.36 + 0.16 * Math.sin(now * 0.00061 + 1)); on = 0.75; }
  const k = Math.min(1, dt * (mouse.want ? 7 : 2)); mouse.x += (mouse.tx - mouse.x) * k; mouse.y += (mouse.ty - mouse.y) * k; mouse.on += (on - mouse.on) * Math.min(1, dt * 3); mouse.sway = calm.matches ? [0, 0] : [(mouse.x / W - 0.5) * 2 * mouse.on, (mouse.y / H - 0.5) * 2 * mouse.on]; hit = Math.max(0, hit - dt * 2.6);
}

// ---- d'un écran à l'autre : un geste, un écran. La nappe de fumée passe une fois et laisse le suivant derrière elle
const LASTS = 2; let cur = -1, aim = 0, pass = null, prev = 0, drawn = 0, tops = [], asked = 0;
const near = () => { const y = scrollY + H * 0.5; let i = tops.length - 1; while (i > 0 && y < tops[i]) i--; return i; };
const typing = () => matchMedia('(pointer:coarse)').matches && document.activeElement?.type === 'email';          // le clavier du téléphone fait bouger la page : on ne change pas d'écran pour autant
function go(i) { i = clamp(i, 0, secs.length - 1); if (i === aim) return; aim = i; asked = performance.now(); scrollTo({ top: tops[i], behavior: 'instant' }); }
const step = (d) => { if (pass || aim !== cur) return false; const was = aim; go(aim + d); return aim !== was; };
addEventListener('scroll', () => { if (!typing()) { const i = near(); if (i !== aim) { aim = i; asked = performance.now(); } } }, { passive: true });          // la barre de défilement
for (const a of all('a[href^="#"]')) a.addEventListener('click', (e) => { const i = secs.findIndex((s) => '#' + s.id === a.getAttribute('href')); if (i >= 0) { e.preventDefault(); if (a.className === 'down') step(1); else go(i); } });
// La molette et le trackpad. Un trackpad envoie encore une à deux secondes de défilement une fois le doigt levé, de plus en plus faible : cette queue ne compte pas.
// Compte comme nouveau geste : une pause, ou une poussée nettement plus forte que la queue. Une molette qu'on tourne sans arrêt avance d'un écran à la fois.
const wheel = { t: 0, low: 0, top: 0, sum: 0, open: true, at: 0, sign: 0 };
addEventListener('wheel', (e) => {
  if (e.ctrlKey) return; e.preventDefault(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; const now = e.timeStamp, d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? H : 1), m = Math.abs(d), sign = Math.sign(d); if (!m) return;
  const quiet = now - wheel.t > 170, idle = !pass && aim === cur && now - wheel.at > LASTS * 1000; wheel.t = now;
  if (quiet || sign !== wheel.sign) { wheel.open = true; wheel.sum = 0; wheel.top = 0; wheel.low = m; }
  else if (!wheel.open && idle && (m > wheel.low * 2.5 + 20 || (m >= 50 && m >= wheel.top * 0.9 && now - wheel.at > 1700))) { wheel.open = true; wheel.sum = 0; wheel.top = 0; wheel.low = m; }
  wheel.sign = sign; wheel.top = Math.max(wheel.top, m); wheel.low = now - wheel.at < 400 ? m : Math.min(wheel.low, m);
  if (!wheel.open) return; wheel.sum += d; if (Math.abs(wheel.sum) >= 24) { step(sign); wheel.open = false; wheel.at = now; wheel.top = m; wheel.low = m; }
}, { passive: false });
let touch = null;
addEventListener('touchstart', (e) => { touch = e.touches.length === 1 && !typing() ? { y: e.touches[0].clientY, x: e.touches[0].clientX, done: false } : null; }, { passive: true });
addEventListener('touchmove', (e) => { if (!touch || e.touches.length > 1 || (window.visualViewport?.scale || 1) > 1.02) return; const d = touch.y - e.touches[0].clientY, x = Math.abs(touch.x - e.touches[0].clientX); if (aim === 0 && d < 0 && !touch.done) return; if (e.cancelable) e.preventDefault(); if (!touch.done && Math.abs(d) > 34 && Math.abs(d) > x) { touch.done = true; step(Math.sign(d)); } }, { passive: false });
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || e.target.type === 'email') return; const on = e.target.closest?.('button,a,summary,input'), d = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, Home: -99, End: 99, ' ': on ? 0 : e.shiftKey ? -1 : 1 }[e.key]; if (!d) return; e.preventDefault(); if (Math.abs(d) > 9) go(cur + d); else if (!e.repeat) step(d); });

const plays = (s, on) => { const v = s.id === 'ouverture' ? film : $('#v-' + s.id); if (!v) return; if (!on) return v.pause(); if (v === film) rolls(); else { roll(v); if (!calm.matches) v.play().catch(() => {}); } };
function enters(i, now) { cur = i; const s = secs[i]; s.since = now; s.ink = 0; s.in.classList.add('here'); plays(s, true); if (!stage.ok) { for (const v of all('video')) v.style.visibility = v === SCENES[s.id](0).video ? 'visible' : 'hidden'; const f = { butin: 'objets', inscription: 'hero' }[s.id]; $('#reels').style.background = f ? `linear-gradient(#0709098c,#070909cc),url(${ROOT}img/${f}.webp) center/cover` : 'none'; } }
function leaves(s) { s.in.classList.remove('here'); s.in.style.clipPath = ''; s.ink = 0; plays(s, false); }
function rolls() { if (ended) return; if (calm.matches) { const f = () => { film.currentTime = film.duration - 0.04; ends(); }; film.readyState ? f() : film.addEventListener('loadedmetadata', f, { once: true }); return; } film.play().catch((e) => { if (e.name === 'NotAllowedError') { film.currentTime = (film.duration || 32.1) - 0.04; ends(); } }); }
// Le texte d'un écran arrive comme de l'encre, un morceau après l'autre.
function inks(s, dt, go) {
  s.ink = go ? Math.min(3, s.ink + dt) : Math.max(0, s.ink - dt * 4); if (calm.matches) s.ink = go ? 3 : 0;
  s.parts ||= all('p:not(.said):not(details p),h2.plain,article,.brass,.line input,.yes,footer,.down', s.in).filter((e) => !e.parentElement.closest('article')); s.parts.forEach((e, i) => maskInk(e, ease(clamp((s.ink - 0.25 - i * 0.13) / 0.6))));
  for (const w of words) if (w.sec === s.id) { const v = ease(clamp(s.ink / 0.9)); if (w.v !== v) { w.v = v; w.w.set(v); } }
}
function tick(now) {
  requestAnimationFrame(tick); if (document.hidden) return; const dt = Math.min(0.05, (now - prev) / 1000 || 0.016); prev = now; hand(dt, now); let seam = null;
  if (!pass && aim !== cur) {
    const to = secs[aim], a = SCENES[to.id](0); if (a.video) roll(a.video);
    if (calm.matches || !smoke.ok) { leaves(secs[cur]); enters(aim, now); } else if (!stage.ok || stage.has(a) || now - asked > 1500) { pass = { t: 0, dir: aim > cur ? 1 : -1, seed: Math.random() * 9, from: secs[cur] }; enters(aim, now); }
  }
  const s = secs[cur];
  if (pass) {
    pass.t += dt / LASTS; if (pass.t >= 1) { leaves(pass.from); s.in.style.clipPath = ''; pass = null; smoke.hide(); }
    else { seam = smoke.draw(pass.t, pass.dir, now / 1000, pass.seed) * smoke.tall; const [up, low] = pass.dir > 0 ? [pass.from, s] : [s, pass.from]; up.in.style.clipPath = `inset(0 0 ${Math.max(0, H - seam)}px 0)`; low.in.style.clipPath = `inset(${Math.max(0, seam)}px 0 0 0)`; }
  }
  mix(dt, s.id === 'ouverture'); inks(s, dt, !pass || pass.t > 0.38);
  if (stage.ok && (pass || now - drawn > 30)) {
    drawn = now; const o = { time: now / 1000, mouse, hit, at }, paint = (q, band) => stage.draw(SCENES[q.id]((now - q.since) / 1000 - 0.45), o, band);
    if (seam === null) paint(s); else { const [up, low] = pass.dir > 0 ? [pass.from, s] : [s, pass.from]; paint(up, [0, seam]); paint(low, [seam, 1e5]); }
    if (!pass && now - s.since > 1300) for (const k of [cur + 1, cur - 1]) { const n = secs[k]; if (!n) continue; const a = SCENES[n.id](0); if (a.file) stage.get(a.file); else if (a.video && a.video !== film) { a.video.preload = 'auto'; roll(a.video); } }
  }
  front(dt, now, s.id);
}
function fits() {
  W = document.documentElement.clientWidth; H = $('.in').clientHeight || innerHeight; tall = W < H * 0.95 || W <= 760; setGrid(); const full = Math.max(H, innerHeight, screen.width < 900 ? screen.height : 0), dpr = Math.min(3, devicePixelRatio || 1);
  if (stage.ok) stage.size(W, H < innerHeight ? innerHeight : H, dpr); if (smoke.ok) smoke.size(W, full, dpr); DOT = 2; fx.width = Math.ceil(W / DOT); fx.height = Math.ceil(H / DOT); fx.style.width = fx.width * DOT + 'px'; fx.style.height = fx.height * DOT + 'px'; tops = secs.map((s) => s.e.offsetTop); if (cur >= 0) scrollTo({ top: tops[aim], behavior: 'instant' }); reel(); under(); heads(); engrave(); plates(); for (const a of all('.down')) { $('.hand', a)?.remove(); a.append(pointer()); }
}

// ---- départ
const icon = $('link[rel=icon]'); icon.href = icon.href;                                // adresse entière : elle tient quand celle de la page change de langue
document.body.classList.add('live'); const off = (c) => ({ ok: false, c });
try { stage = new Stage($('#stage')); if (!stage.ok) throw 0; } catch (e) { if (e) console.error(e); stage = off($('#stage')); $('#stage').style.display = 'none'; $('#reels').style.zIndex = 0; $('#reels').style.filter = 'brightness(.6)'; }
try { smoke = new Smoke($('#smoke'), LASTS); } catch (e) { console.error(e); smoke = off($('#smoke')); }
const knows = (l) => { l = String(l || '').slice(0, 2).toLowerCase(); return TEXTS[l] && l; }; let kept; try { kept = localStorage.getItem('veil-tongue'); } catch {}
tongue = knows(document.documentElement.dataset.tongue) || knows(new URLSearchParams(location.search).get('lang')) || knows(kept) || (navigator.languages || [navigator.language]).map(knows).find(Boolean) || 'en'; $('#tongue').onchange = (e) => { const l = e.target.value; speak(l, true); history.replaceState(null, '', ROOT + PATHS[l] + location.hash); };
W = innerWidth; H = innerHeight; setGrid(); speak(tongue); fits(); aim = Math.max(0, secs.findIndex((s) => '#' + s.id === location.hash)); if (!aim) aim = near(); scrollTo({ top: tops[aim], behavior: 'instant' }); enters(aim, performance.now());
let was = [innerWidth, innerHeight], id = 0; addEventListener('resize', () => { if (innerWidth === was[0] && Math.abs(innerHeight - was[1]) < 340 && matchMedia('(pointer:coarse)').matches) return; was = [innerWidth, innerHeight]; clearTimeout(id); id = setTimeout(fits, 120); });
requestAnimationFrame(tick);
