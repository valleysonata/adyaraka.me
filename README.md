# adyaraka.me

Personal portfolio built with static HTML, CSS and JavaScript. The Plaza is the homepage. The contribution calendar is under Open Source. The direct About, Projects, Research and News URLs still work.

## Local preview

Run python scripts/serve.py from this directory and open [the Plaza](http://127.0.0.1:4173/). On Windows, py works in place of python.

The [local 3D preview](http://127.0.0.1:4173/?mii=local) uses the supplied head export and the 3DS body. Place them in `assets/mii/local/` as `head.glb` and `body.glb`. The same directory can hold a `poster.webp` for browsers without WebGL, an optional `mii-plaza.mp3` and native expression textures under `faces/`. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for provenance. The directory is ignored by Git. The local preview only activates on a loopback address.

Choose a section to change the Mii’s pose. Move the pointer around Home to change its gaze, or select the wave button to wave again. The résumé in its hands and the keyboard-accessible download button both download the existing PDF. The header remembers the sound setting. Background music and interface sounds start after a click when sound is enabled. The 3D scene uses still poses with the operating system’s reduced-motion setting.

## Checks

- npm ci and npm run build reproduce the checked-in Three.js bundle and font. GitHub Pages serves the static files from main.
- npm run lint checks the authored JavaScript syntax.
- python scripts/check_site.py checks the routes, original homepage content and contribution calendar.
- python scripts/check_research.py checks the research publication, links and original PDF.
