# adyaraka.me

Personal portfolio built with static HTML, CSS and JavaScript. The Plaza is the homepage. The Classic portfolio view on that page contains the original portrait, contribution calendar and featured projects. The direct About, Projects, Research and News URLs still work.

## Local preview

Run python scripts/serve.py from this directory and open [the Plaza](http://127.0.0.1:4173/). On Windows, py works in place of python.

The [local 3D preview](http://127.0.0.1:4173/?mii=local) uses assets/mii/local/head.glb and assets/mii/local/body.glb. Use the supplied head export and the 3DS body listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The optional local poster.webp displays on devices without WebGL. These three files stay out of Git. The local preview only activates on a loopback address.

Choose a section to change the Mii’s pose. Move the mouse around Home to change its gaze, or select the mint rays to wave. The résumé in its hands and the keyboard-accessible download button both download the existing PDF. Sound is off when the page opens. The 3D scene uses still poses with the operating system’s reduced-motion setting.

## Checks

- npm ci and npm run build reproduce the checked-in Three.js bundle and font. GitHub Pages serves the static files from main.
- npm run lint checks the authored JavaScript syntax.
- python scripts/check_site.py checks the routes, original homepage content and contribution calendar.
- python scripts/check_research.py checks the research publication, links and original PDF.
