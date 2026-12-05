# Third-party notices

## Included in the repository

- **Three.js and GLTFLoader**, version 0.187.0, MIT. The checked-in browser bundle is built from the package with npm run build. [Source](https://github.com/mrdoob/three.js) · [MIT text and copyright](assets/mii/vendor/three-LICENSE.txt).
- **Nunito Sans** variable font, SIL Open Font License 1.1. [Font source](https://github.com/Fonthausen/NunitoSans) · [OFL text and copyright](assets/mii/vendor/nunito-sans-OFL.txt).
- **esbuild**, MIT, is a development dependency used to bundle the browser runtime. [Source and license](https://github.com/evanw/esbuild/blob/main/LICENSE.md).
- **GitHub and LinkedIn icons** from Bootstrap Icons v1.13.1, MIT. **Gmail and ResearchGate icons** from Simple Icons 15.1.0, CC0 1.0. The logos identify the linked services and their marks belong to their respective owners. [Bootstrap Icons license](assets/mii/vendor/bootstrap-icons-MIT.txt) · [Simple Icons license](https://github.com/simple-icons/simple-icons/blob/15.1.0/LICENSE.md).

The Plaza uses FOT-Rodin NTLG Pro if Medium or Demi Bold is installed locally. Nunito Sans is the bundled fallback. Web delivery of Rodin requires a separate license. [Fontworks family listing](https://aws-prod-lets.fontworks.co.jp/fonts/236) · [FONTPLUS trial availability](https://fontplus.jp/faq/5294).

The interface follows the supplied design mockup and Nintendo’s [Mii Channel reference](https://www.nintendo.com/en-gb/Wii/Wii-Channels/Mii-Channel/Mii-Channel-621829.html) and [Wii manual](https://assets.nintendo.eu/image/upload/v1635389389/NAL/Support/WiiOperationsManualChannelsAndSettings.pdf). The icons, props and synthesized sounds were made for this portfolio. Mii is a Nintendo brand. This is an unofficial personal project.

## Local character files

**Files in assets/mii/local/ are excluded from Git.** The local demo uses these assets at runtime and never fetches from a remote rendering service.

| Local file | Provenance |
| --- | --- |
| head.glb | Owner-supplied 2026-12-05_00-03-34-mii-data.glb, an FFL renderer export. Seven meshes, four embedded maps, 1,477 triangles and no skeleton. The supplied Mii.ffsd, Mii.charinfo and Mii.miic were inspected as character records. The live head uses the supplied mesh and original maps. |
| body.glb | Nintendo 3DS body hosted by [FFL-Testing](https://github.com/ariankordi/FFL-Testing/tree/renderer-server-prototype/fs/content/models/_original/body/3ds) and credited in [MiiAnimator](https://github.com/patchzyy/MiiAnimator#credits). The matching Git blob is 4f86c66754499fa43022e411f4e5b841e95627d7. Its two skinned meshes use 21 joints and include the original Wait00 idle. Section poses bend the existing shoulder, elbow and wrist bones. The FFL-Testing [license](https://github.com/ariankordi/FFL-Testing/blob/renderer-server-prototype/LICENSE) applies to the maintainer’s software changes. A license to redistribute the Nintendo models was not verified. |
| poster.webp | One locally rendered still of the same head and body for browsers without WebGL. Section changes in the live scene always use the same rig. |
| faces/*.webp | Expression masks generated at 1024 × 1024 from the supplied head GLB’s embedded CharInfo with FFL.js and the Miitomo high-resolution Face Library resource. The masks share a crop rectangle in `faces/manifest.json` so they can reuse the original mesh UVs. `open-source-grin.webp` and `contact-smile.webp` keep the upper faces from expressions 7 and 32 and use the mouths from expressions 43 and 16, respectively. The opening greeting uses the original neutral expression. |
| mii-plaza.mp3 | Nintendo’s original Wii Mii Channel Plaza recording in the local preview. The public build uses synthesized interface sounds. [Nintendo Music catalog](https://share.music.nintendo.com/en-US/US/officialPlaylists/21057f10-ed1f-42ed-bfed-c97e385d3afa). |

## References reviewed

| Source | Repository license and use |
| --- | --- |
| [WiiMenu](https://github.com/zuvv/WiiMenu) | No repository license found. Reviewed glossy controls and navigation interaction. |
| [Mii Creator Tomodachi](https://github.com/RiverWagner/mii-creator-tomodachi) | No repository license found. Reviewed editor controls and renderer integration. |
| [MiiAnimator](https://github.com/patchzyy/MiiAnimator) | No repository license found. Reviewed its head attachment, rig and IK structure and followed its body provenance upstream. |
| [Mii Explorer Online](https://github.com/romubuntuv2/mii-explorer-online) | No repository license found. Reviewed separation of character assets, armature and clips. |
| [FFL.js](https://github.com/ariankordi/FFL.js) | AGPL-3.0. Reviewed head and body alignment and the asset requirements. |
| [MiiTuber-Web](https://github.com/realTimexo/MiiTuber-Web) | AGPL-3.0. Reviewed how the head is attached to a skinned body and how upper-body motion follows the rig. |
| [PrintMiiOut](https://github.com/quatric/PrintMiiOut) | AGPL-3.0. Reviewed its Wii U body exports and bind matrices. Its printing pipeline bakes the pose. |
| [mii-assets](https://github.com/jaames/mii-assets) | No repository license found. Reviewed documentation on the distinction between Face Library geometry, textures and Mii records. |
| [threejs-skills](https://github.com/emiliodominguez/threejs-skills) | MIT. Used as implementation guidance and for local inspection renders. |

The Three.js runtime is the only reviewed runtime library shipped here. The upstream body and character export remain preview-only.
