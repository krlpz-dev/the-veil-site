import { BLOOD, COLD, Sheet, glint, grid, hash, inkOrder, print, wear } from './press.js';

// Blackletter, printed: the letters come from a pixel font, one pixel of the letter is one dot of the print.
const FACES = { big: { family: 'Veil24', em: 43, up: 34, down: 10 }, small: { family: 'Veil12', em: 21, up: 17, down: 6 } };
const bitmaps = new Map();
// Les écritures d'Asie : leur propre police, un peu plus petite que les lettres gothiques, et des coupures entre les mots (sans espace en japonais et en chinois).
const ASIA = { ja: 'Titre ja', ko: 'Titre ko', zh: 'Titre zh' }, EAST = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/, NOSPACE = /[\u3040-\u30ff\u4e00-\u9fff]/; let east = null;
export async function letters(l) { east = ASIA[l] || null; bitmaps.clear(); const t = { ja: 'あ', ko: '가', zh: '的' }[l]; await Promise.all([document.fonts.load('43px Veil24', 'AÜ'), document.fonts.load('21px Veil12', 'AÜ'), ...(east ? [document.fonts.load(`36px "${east}"`), document.fonts.load(`36px "${east}"`, t)] : [])]).catch(() => {}); if (east) await Promise.all([...document.fonts].filter((f) => f.family.replace(/"/g, '') === east).map((f) => f.load().catch(() => {}))); }
const runs = (s) => s.match(/[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]+|[^\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]+/g) || [], fontOf = (f, r) => (EAST.test(r) ? `${Math.round(f.em * 0.84)}px "${east}"` : `${f.em}px ${f.family}`);
const wideOf = (g, f, s) => runs(s).reduce((n, r) => { g.font = fontOf(f, r); return n + g.measureText(r).width; }, 0), write = (g, f, s, x, y) => { for (const r of runs(s)) { g.font = fontOf(f, r); g.fillText(r, x, y); x += g.measureText(r).width; } };
function pieces(text, l) { if (!NOSPACE.test(text)) return [text.split(' '), ' ']; const out = []; for (const { segment: s } of new Intl.Segmenter(l, { granularity: 'word' }).segment(text)) if (out.length && (/^[、。，！？」）\s]/.test(s) || /^[\u3040-\u309f]{1,2}$/.test(s) || /[「（\d]$/.test(out.at(-1)))) out[out.length - 1] += s; else out.push(s); return [out, '']; }

// Where a text is cut, in dots of its letters: as few lines as `width` allows, then as narrow as they can be without one more, so that no word is alone at the end.
// { lines: [{ text, wide, words: [{ text, x }] }], wide }   x: from the left of its line. wide: of the longest one (it can be more than what was asked for: a word is never cut)
export function breaks(text, width, face = 'big') {
  const f = FACES[face], g = (breaks.g ||= document.createElement('canvas').getContext('2d')), wide = (s) => wideOf(g, f, s), [parts, gap] = pieces(text.replace(/ ([?!;:%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), document.documentElement.lang); g.fontKerning = 'none';
  const cut = (max) => { const out = []; let line = ''; for (const w of parts) { const next = line ? line + gap + w : w; if (line && wide(next) > max) { out.push(line); line = w; } else line = next; } out.push(line); return out; };
  let lines = cut(width); if (lines.length > 1) for (let m = width * 0.96, n = lines.length; m > width * 0.4; m *= 0.96) { const l = cut(m); if (l.length > n || l.some((q) => wide(q) > width)) break; lines = l; }
  const out = lines.map((l) => { let had = ''; return { text: l, wide: wide(l), words: l.split(' ').map((w) => { const x = Math.round(wide(had)); had += w + ' '; return { text: w, x }; }) }; }); return { lines: out, wide: Math.max(...out.map((l) => l.wide)) };
}

function bitmap(text, face, width, left = false, lead = 0) {
  const key = face + width + left + lead + '|' + text; if (bitmaps.has(key)) return bitmaps.get(key);
  const f = FACES[face], c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), laid = breaks(text, width, face), lines = laid.lines.map((l) => l.text);
  const lh = f.up + f.down - (face === 'big' ? 2 : 1) - lead, pad = 3;
  const w = Math.min(Math.ceil(laid.wide) + pad * 2, 1200), h = lh * lines.length + lead + pad * 2;
  c.width = w; c.height = h; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.fontKerning = 'none';
  lines.forEach((l, i) => write(g, f, l, left ? pad : Math.round((w - wideOf(g, f, l)) / 2), pad + f.up + i * lh));
  const d = g.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h);
  for (let i = 0; i < on.length; i++) on[i] = d[i * 4 + 3] > 127 ? 1 : 0;
  const b = { on, w, h, lines: lines.length }; bitmaps.set(key, b);
  return b;
}

export class Word {
  // size: wished font size in css px (rounded to whole pixels of the screen). width: css px before the line breaks. lead: dots taken off between two lines.
  constructor(text, { face = 'small', size = 28, width = 360, seed = 1, tone = 250, worn = 0.42, dir = 1, left = false, red = false, pal = null, lead = 0 } = {}) {
    this.text = text; this.o = { face, size, width, seed, tone, worn, dir, left, red, pal, lead }; this.ink = 0; this.gain = 1; this.shine = null; this.leaves = false; this.drawn = '';
    this.el = document.createElement('span'); this.el.className = 'word';
    this.build();
  }
  build() {
    const { face, size, width, seed, tone, worn, dir, left, lead } = this.o, f = FACES[face], k = Math.max(1, Math.round((size / f.em) * grid.dpr)), b = bitmap(this.text, face, (width * grid.dpr) / k - 6, left, lead);
    if (!this.sheet) { this.sheet = new Sheet(b.w, b.h, k); this.el.append(this.sheet.canvas); } else this.sheet.resize(b.w, b.h, k);
    this.lines = b.lines; const t = (this.tone = new Uint8Array(b.w * b.h));
    for (let i = 0; i < t.length; i++) if (b.on[i]) t[i] = tone;
    // The lead was not flat: some letters took less ink at the bottom.
    for (let y = 0, i = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, i++) if (t[i]) t[i] *= 1 - 0.16 * hash(Math.floor(x / 9), 0, seed + 5) * ((y % (b.h / b.lines)) / (b.h / b.lines));
    wear(t, b.w, b.h, seed, worn);
    this.order = inkOrder(b.w, b.h, seed, dir); this.drawn = ''; this.draw();
    return this;
  }
  // ink 0..1, gain: how strongly it is lit.
  set(ink = this.ink, gain = this.gain) { this.ink = ink; this.gain = gain; this.draw(); return this; }
  // shine: a light goes over the letters, as over metal one turns in the hand. 0 before the first of them, 1 after the last, null: none. leaves: the word goes away, and that light with it. Drawn by the next set().
  draw() {
    const s = this.sheet, at = this.shine > 0 && this.shine < 1 ? Math.round(this.shine * (s.w + s.h * 3) - s.h * 1.5) : null, key = `${Math.round(this.ink * 60)}|${Math.round(this.gain * 30)}|${at}`; if (key === this.drawn) return; this.drawn = key;
    print(s.px, this.tone, null, s.w, s.h, { ink: this.ink, order: this.order, gain: this.gain, pal: this.o.pal || (this.o.red ? BLOOD : COLD) }); if (at !== null) glint(s.px, this.tone, s.w, s.h, at, s.h, this.leaves); s.put();
  }
}
