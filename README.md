<p align="center">
  <img src="assets/mii/plaza-mark.svg" width="64" alt="">
</p>

<h1 align="center">Personal Plaza</h1>

<p align="center">
  Adyaraka Banyu Langit’s portfolio, inspired by the Wii Mii Channel.
</p>

<p align="center">
  <a href="https://adyaraka.me/"><strong>Visit the Plaza</strong></a> ·
  <a href="#local-preview">Local preview</a> ·
  <a href="#checks">Checks</a>
</p>

<p align="center">
  <img width="1917" height="906" alt="Personal Plaza portfolio preview" src="https://github.com/user-attachments/assets/7da3d32b-783f-4571-8525-412a769be511" />
</p>

## Explore the Plaza

The Mii waves on [Home](https://adyaraka.me/#home) and changes its pose as you browse. [Open Source](https://adyaraka.me/#open-source) has my upstream contributions and GitHub calendar. The [résumé](https://adyaraka.me/#resume) is available from the Personal Plaza menu and from the document the Mii holds.

The Sound toggle remembers your preference. Music starts on load when the browser allows it, or after the first interaction.

## Local preview

Run the static server from this directory with Python 3.

```sh
python scripts/serve.py
```

Open [localhost:4173](http://127.0.0.1:4173/). On Windows, you can use `py scripts/serve.py`.

The Plaza uses static HTML, CSS and JavaScript, with Three.js for the character. Browsers without WebGL display a still image, and reduced motion uses still poses. The renderer pauses when the character is offscreen and targets 60 FPS during interaction and 30 FPS at idle.

## Checks

```sh
npm ci
npm run build
npm run lint
python scripts/check_site.py
python scripts/check_research.py
```

The build reproduces the checked-in Three.js bundle and font. GitHub Pages serves the static files from `main`.

## Credits

Personal Plaza is an unofficial, fan-inspired personal portfolio influenced by the Nintendo Wii and Mii Channel. It is not affiliated with, endorsed by, or sponsored by Nintendo. All third-party intellectual property belongs to its respective owners.

See [third-party notices](THIRD_PARTY_NOTICES.md) for the character, soundtrack, fonts, and icons.
