# Site de The Veil

Page statique, sans construction : `index.html`, `site.css`, `js/`.

Version de test, non indexée (`noindex` dans `index.html`, à retirer à l’ouverture). Les mots sont dans `js/texts.js`, en six langues. Le choix de langue est en haut à gauche, `?lang=ja` ouvre la page en japonais (`fr`, `en`, `de`, `ja`, `ko`, `zh`).

Les polices `ja-*`, `ko-*`, `zh-*` ne contiennent que les lettres de `js/texts.js` : après tout changement dans ces langues, refaire `outils/polices.py` (dossier du projet). Toutes les polices sont sous licence SIL Open Font License 1.1.

## Une adresse par langue

`/` est en anglais pour les moteurs de recherche et s'ouvre dans la langue du visiteur. `/fr/`, `/de/`, `/ja/`, `/ko/` et `/zh-hant/` gardent leur langue. Les pages `faq/` et `press/` ont leurs textes dans `outils/questions.mjs`.

Après tout changement d'`index.html` (le modèle), de `js/texts.js` ou de `outils/questions.mjs` : `node outils/langues.mjs`. Ne pas corriger à la main les pages des dossiers de langue. Un mot changé en japonais, coréen ou chinois demande aussi `python3 outils/polices-pages.py SOURCES`, qui refait les polices de l'accueil et de ces pages.

Tant qu'`index.html` porte `noindex`, toutes les pages le portent.
