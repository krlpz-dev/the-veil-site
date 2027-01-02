#!/usr/bin/env python3
"""polices-pages.py SOURCES : polices des pages de questions en japonais, coréen et chinois, réduites aux mots de outils/questions.mjs, et fonts/*-texte.woff2 de l'accueil (pied de page).
SOURCES : les .ttf de github.com/google/fonts (ofl/), licence OFL : YujiSyuku, ShipporiMincho, SongMyung, GowunBatang, NotoSerifTC[wght]. pip install fonttools brotli"""
import json, os, subprocess, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
src = sys.argv[1]; site = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load = lambda f, n: json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{{n}}} from '{site}/{f}'; console.log(JSON.stringify({n}))"]))
T, A = load('js/texts.js', 'TEXTS'), load('outils/questions.mjs', 'ASK')
flat = lambda v: v if isinstance(v, str) else ''.join(map(flat, v.values() if isinstance(v, dict) else v))
def cut(f, s, name):
    chars = ''.join(sorted(c for c in set(s) if ord(c) > 0x2E7F)); o = subset.Options(); o.flavor = 'woff2'; o.hinting = False; o.layout_features = []; f = f() if callable(f) else TTFont(os.path.join(src, f))
    missing = [c for c in chars if ord(c) not in f.getBestCmap()]; s = subset.Subsetter(o); s.populate(text=chars); s.subset(f); f.flavor = 'woff2'; p = f'{site}/fonts/{name}.woff2'; subset.save_font(f, p, o); print(name, len(chars), os.path.getsize(p) // 1024, 'Ko', 'manquent : ' + ''.join(missing) if missing else '')
tc = lambda w: lambda: instantiateVariableFont(TTFont(os.path.join(src, 'NotoSerifTC%5Bwght%5D.ttf')), {'wght': w})
for l, big, text in (('ja', 'YujiSyuku-Regular.ttf', 'ShipporiMincho-Regular.ttf'), ('ko', 'SongMyung-Regular.ttf', 'GowunBatang-Regular.ttf'), ('zh', tc(700), tc(400))):
    cut(big, A[l]['h'] + T[l]['cta'] + ''.join(q for q, _ in A[l]['q']), l + '-page-titre'); names = '日本語한국어繁體中文繁中'
    cut(text, flat(A[l]) + flat(T[l]['faq']) + names, l + '-page-texte'); cut(text, flat({k: v for k, v in T[l].items() if k not in ('title', 'about')}) + names, l + '-texte')
