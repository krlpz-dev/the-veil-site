// node outils/langues.mjs [--base https://theveilrpg.com/] [--editeur Nom] [--contact adresse]
// Écrit les pages lisibles sans script : l'accueil dans chaque langue, les questions, la presse, sitemap.xml, robots.txt et llms.txt.
// À relancer après tout changement d'index.html, de js/texts.js ou de outils/questions.mjs, et en dernier à l'ouverture (ouvrir.py le fait).
// index.html reste le modèle. Tant qu'il porte noindex, toutes les pages écrites ici le portent aussi, et robots.txt et sitemap.xml ne sont pas écrits.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { TEXTS } from '../js/texts.js'; import { ASK, PRESS } from './questions.mjs';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = (n, d = '') => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const BASE = arg('base', 'https://theveilrpg.com/'), EDITOR = arg('editeur', 'Prismatic'), CONTACT = arg('contact', 'contact@theveilrpg.com'), NAME = 'The Veil: A Dark Odyssey';
const PATHS = { en: '', fr: 'fr/', de: 'de/', ja: 'ja/', ko: 'ko/', zh: 'zh-hant/' }, TAG = { en: 'en', fr: 'fr', de: 'de', ja: 'ja', ko: 'ko', zh: 'zh-Hant' }, OG = { en: 'en_US', fr: 'fr_FR', de: 'de_DE', ja: 'ja_JP', ko: 'ko_KR', zh: 'zh_TW' }, CODES = { en: 'EN', fr: 'FR', de: 'DE', ja: '日本語', ko: '한국어', zh: '繁中' }, FULL = { en: 'English', fr: 'Français', de: 'Deutsch', ja: '日本語', ko: '한국어', zh: '繁體中文' }, LANGS = Object.keys(PATHS);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), put = (f, s) => { const p = path.join(DIR, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
let model = fs.readFileSync(path.join(DIR, 'index.html'), 'utf8');
const hidden = /<meta name="robots"[^>]*noindex/.test(model), media = model.match(/<meta name="media" content="([^"]*)">/)?.[1] || '', leaves = model.includes('endsWith(".github.io")');

// ---- l'en-tête que lisent les moteurs
const sheet = { '@type': 'VideoGame', '@id': BASE + '#jeu', name: NAME, alternateName: ['The Veil', 'The Veil RPG'], url: BASE, genre: ['Action RPG', 'Souls-like', 'Rogue-lite', 'Hack and slash', 'Dark fantasy'], gamePlatform: ['iPhone', 'iPad', 'Android'], operatingSystem: 'iOS, iPadOS, Android', applicationCategory: 'GameApplication', playMode: ['SinglePlayer', 'CoOp'], numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3 }, inLanguage: Object.values(TAG), image: [BASE + 'img/partage.jpg', ...['artwork', 'combat', 'biomes', 'co-op'].map((n) => `${BASE}img/jeu/the-veil-${n}.jpg`)], ...(EDITOR && { publisher: { '@type': 'Organization', name: EDITOR, url: BASE } }) };
const ld = (l, url, title, about, more = []) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', '@id': BASE + '#site', url: BASE, name: NAME, alternateName: ['The Veil', 'The Veil RPG', 'theveilrpg.com'], inLanguage: Object.values(TAG) }, { '@type': 'WebPage', '@id': url, url, name: title, description: about, inLanguage: TAG[l], isPartOf: { '@id': BASE + '#site' }, about: { '@id': BASE + '#jeu' } }, { ...sheet, description: ASK[l].lead }, ...more] }).replace(/</g, '\\u003c')}</script>`;
const alternates = (page, langs) => [...langs.map((l) => `<link rel="alternate" hreflang="${TAG[l]}" href="${BASE}${PATHS[l]}${page}">`), `<link rel="alternate" hreflang="x-default" href="${BASE}${page}">`];
const head = (l, page, langs, title, about, more) => { const url = BASE + PATHS[l] + page; return ['<!-- ouverture -->', `<link rel="canonical" href="${url}">`, ...alternates(page, langs),
  '<meta property="og:type" content="website">', `<meta property="og:site_name" content="${NAME}">`, `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(about)}">`, `<meta property="og:url" content="${url}">`, `<meta property="og:locale" content="${OG[l]}">`, ...langs.filter((x) => x !== l).map((x) => `<meta property="og:locale:alternate" content="${OG[x]}">`), `<meta property="og:image" content="${BASE}img/partage.jpg">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', `<meta property="og:image:alt" content="${NAME}">`, '<meta name="twitter:card" content="summary_large_image">',
  ld(l, url, title, about, more), ...(media ? [`<meta name="media" content="${media}">`] : []), ...(leaves ? [`<script>if(location.hostname.endsWith(".github.io"))location.replace("${BASE}"+location.pathname.replace(/^\\/the-veil-site\\//,"")+location.search+location.hash)</script>`] : []), '<!-- /ouverture -->'].join('\n') + '\n'; };
const robots = hidden ? '<meta name="robots" content="noindex, nofollow">\n' : '<meta name="robots" content="max-image-preview:large, max-snippet:-1, max-video-preview:-1">\n';

// ---- l'accueil, une page par langue
function home(l) {
  const T = TEXTS[l], up = l === 'en' ? '' : '../'; let t = model;
  t = t.replace(/<!-- ouverture -->[\s\S]*?<!-- \/ouverture -->\n/, '').replace(/<meta name="robots"[^>]*>\n/, '').replace(/<html[^>]*>/, l === 'en' ? '<html lang="en">' : `<html lang="${TAG[l]}" data-tongue="${l}">`);
  t = t.replace(/<title>[^<]*/, () => '<title>' + esc(T.title)).replace(/(name="description" content=")[^"]*/, (_, a) => a + esc(T.about)).replace('</head>', () => robots + head(l, '', LANGS, T.title, T.about) + '</head>');
  t = t.replace(/(<(\w+)[^>]* data-([tw])="(\w+)"[^>]*>)[^<]*(<\/\2>)/g, (m, a, tag, kind, k, z) => { if (typeof T[k] !== 'string') throw Error('mot inconnu : ' + k); return a + esc(T[k]) + z; });
  t = t.replace(/(<div class="three" id="three">)[\s\S]*?(<\/div>)/, (_, a, z) => a + T.points.map(([n, x]) => `<article><h3>${esc(n)}</h3><p>${esc(x)}</p></article>`).join('') + z);
  t = t.replace(/(<a class="page" data-t="\w+" data-page="(\w+)")(?: href="[^"]*")?/g, (_, a, p) => `${a} href="${p === 'faq' ? 'faq/' : `${up}${p}/?lang=${l}`}"`);
  t = t.replace(/(id="code"[^>]*>)[^<]*/, (_, a) => a + CODES[l]).replace(/(id="tongue" aria-label=")[^"]*/, (_, a) => a + T.tongue).replace(/(<option value="(\w+)" lang="[^"]*")(?: selected)?/g, (_, a, v) => a + (v === l ? ' selected' : ''));
  return t.replace(/((?:href|src|poster)=")(?:\.\.\/)?(img\/|fonts\/|js\/|site\.css)/g, (_, a, z) => a + up + z);
}
for (const l of LANGS) put(PATHS[l] + 'index.html', home(l));

// ---- les pages à lire
const shell = (l, page, langs, title, about, body, more) => { const up = '../'.repeat((PATHS[l] + page).split('/').length - 1), T = TEXTS[l]; return `<!DOCTYPE html>
<html lang="${TAG[l]}">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#070909">
<meta name="description" content="${esc(about)}">
<link rel="icon" href="${up}img/eye.svg" type="image/svg+xml">
<link rel="stylesheet" href="${up}pages.css">
${robots}${head(l, page, langs, title, about, more)}</head>
<body>
<header><a class="back" href="${up}${PATHS[l]}">${esc(ASK[l].back)}</a><a class="name" href="${up}${PATHS[l]}">The Veil</a></header>
<main>
${body(up, T)}
</main>
<footer>
<nav aria-label="${esc(ASK[l].langs)}">${langs.map((x) => `<a href="${up}${PATHS[x]}${page}" hreflang="${TAG[x]}" lang="${TAG[x]}"${x === l ? ' aria-current="page"' : ''}>${FULL[x]}</a>`).join('')}</nav>
<nav>${page === 'faq/' ? '' : `<a href="${up}${PATHS[l]}faq/">${esc(T.faq)}</a>`}${page === 'press/' ? '' : `<a href="${up}${l === 'fr' ? 'fr/' : ''}press/">${esc(ASK[l].press)}</a>`}<span>© 2026 The Veil</span></nav>
</footer>
</body>
</html>
`; };
const facts = (l, more = []) => `<dl>${[...ASK[l].facts, ...more].map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
const FILES = { couverture: 'artwork', combat: 'combat', chevalier: 'boss-', cartes: 'cards-', pays: 'biomes', coop: 'co-op' }, file = (k, l) => 'the-veil-' + FILES[k] + (FILES[k].endsWith('-') ? l : '');
const shot = (up, k, l, alt, cap = '') => `<figure><img src="${up}img/jeu/${file(k, l)}.webp" width="540" height="1170" loading="lazy" alt="${esc(alt)}">${cap}</figure>`;
for (const l of LANGS) { const A = ASK[l];
  put(`${PATHS[l]}faq/index.html`, shell(l, 'faq/', LANGS, A.title, A.about, (up, T) => `<h1>${NAME}</h1>
<p class="lead">${esc(A.lead)}</p>
${facts(l)}
<div class="shots">${['combat', 'pays', 'coop'].map((k) => shot(up, k, l, A.alts[k])).join('')}</div>
<h2>${esc(A.h)}</h2>
${A.q.map(([q, a]) => `<section><h3>${esc(q)}</h3><p>${esc(a)}</p></section>`).join('\n')}
<p class="go"><a class="brass" href="${up}${PATHS[l]}#inscription">${esc(T.cta)}</a></p>`, [{ '@type': 'FAQPage', '@id': `${BASE}${PATHS[l]}faq/#questions`, mainEntity: A.q.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }]));
}
for (const l of ['en', 'fr']) { const P = PRESS[l];
  put(`${PATHS[l]}press/index.html`, shell(l, 'press/', ['en', 'fr'], P.title, P.about, (up) => `<h1>${NAME}</h1>
<h2>${esc(P.short)}</h2>
<p>${esc(P.text[0])}</p>
<h2>${esc(P.long)}</h2>
<p>${esc(P.text[1])}</p>
${facts(l, [...(EDITOR ? [[P.studio, EDITOR]] : [])])}
${CONTACT ? `<p>${esc(P.contact)} : <a href="mailto:${CONTACT}">${CONTACT}</a></p>\n`.replace(l === 'en' ? ' :' : '\0', ':') : ''}<h2>${esc(P.images)}</h2>
<div class="shots">${Object.entries(P.caps).map(([k, c]) => shot(up, k, l, c, `<figcaption>${esc(c)}<br><a href="${up}img/jeu/${file(k, l)}.jpg" download>${esc(P.get)}</a></figcaption>`)).join('')}</div>
<p class="go"><a class="brass" href="${media || up}film-wide.mp4">${esc(P.film)}</a></p>`));
}

// ---- pour les robots
const pages = [['', LANGS], ['faq/', LANGS], ['press/', ['en', 'fr']]], day = new Date().toISOString().slice(0, 10);
if (!hidden) {
  put('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${pages.flatMap(([p, langs]) => langs.map((l) => `<url><loc>${BASE}${PATHS[l]}${p}</loc><lastmod>${day}</lastmod>${alternates(p, langs).map((a) => a.replace('<link', '<xhtml:link').replace(/>$/, '/>')).join('')}</url>`)).join('\n')}\n${['confidentialite', 'regles', 'suppression', 'mentions'].filter((p) => fs.existsSync(path.join(DIR, p))).map((p) => `<url><loc>${BASE}${p}/</loc></url>`).join('\n')}\n</urlset>\n`);
}
const A = ASK.en; put('llms.txt', `# ${NAME}\n\n> ${A.lead}\n\n${A.facts.map(([a, b]) => `- ${a}: ${b}`).join('\n')}\n\n## Questions\n\n${A.q.map(([q, a]) => `### ${q}\n${a}`).join('\n\n')}\n\n## Pages\n\n${LANGS.map((l) => `- [${FULL[l]}](${BASE}${PATHS[l]}), [${TEXTS[l].faq}](${BASE}${PATHS[l]}faq/)`).join('\n')}\n- [Press kit](${BASE}press/)\n`);
console.log(hidden ? 'Écrit, toujours noindex.' : 'Écrit, ouvert aux moteurs.', BASE);
