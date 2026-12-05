# adyaraka.me

Personal portfolio built with static HTML, CSS and JavaScript. The Plaza is the homepage. The contribution calendar is under Open Source. The direct About, Projects, Research and News URLs still work.

## Local preview

Run python scripts/serve.py from this directory and open [the Plaza](http://127.0.0.1:4173/). On Windows, py works in place of python.

The 3D Plaza uses the published character bundle in `assets/mii/character/`, with a still image fallback for browsers without WebGL. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for provenance. To preview the optional local soundtrack, place `mii-plaza.mp3` in the ignored `assets/mii/local/` folder and open the [local music preview](http://127.0.0.1:4173/?mii=local).

Choose a section to change the Mii’s pose. Move the pointer around Home to change its gaze, or click the Mii to wave again. The résumé in its hands and the keyboard-accessible download button both download the existing PDF. Sound is enabled by default and the header remembers the setting. Background music starts on load when the browser allows it and on the first interaction otherwise. The scene targets 60 FPS during interaction and 30 FPS when idle, pauses when offscreen, and uses still poses with reduced motion enabled.

## Checks

- npm ci and npm run build reproduce the checked-in Three.js bundle and font. GitHub Pages serves the static files from main.
- npm run lint checks the authored JavaScript syntax.
- python scripts/check_site.py checks the routes, original homepage content and contribution calendar.
- python scripts/check_research.py checks the research publication, links and original PDF.
