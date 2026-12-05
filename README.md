<img width="1917" height="906" alt="image" src="https://github.com/user-attachments/assets/7da3d32b-783f-4571-8525-412a769be511" />


## Personal Plaza is an unofficial, fan-inspired personal portfolio influenced by the Nintendo Wii and Mii Channel. It is not affiliated with, endorsed by, or sponsored by Nintendo. All third-party intellectual property belongs to its respective owners.



## Local preview

Run python scripts/serve.py from this directory and open [the Plaza](http://127.0.0.1:4173/). On Windows, py works in place of python.

The 3D Plaza uses the published character bundle in `assets/mii/character/`, with a still image fallback for browsers without WebGL. The site and local preview use the same Plaza recording. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for provenance.

Choose a section to change the Mii’s pose. Move the pointer around Home to change its gaze, or click the Mii to wave again. The résumé in its hands and the keyboard-accessible download button both download the existing PDF. Sound is enabled by default and the header remembers the setting. Background music starts on load when the browser allows it and on the first interaction otherwise. The scene targets 60 FPS during interaction and 30 FPS when idle, pauses when offscreen, and uses still poses with reduced motion enabled.

## Checks

- npm ci and npm run build reproduce the checked-in Three.js bundle and font. GitHub Pages serves the static files from main.
- npm run lint checks the authored JavaScript syntax.
- python scripts/check_site.py checks the routes, original homepage content and contribution calendar.
- python scripts/check_research.py checks the research publication, links and original PDF.


