import { build } from 'esbuild';
import { copyFile, mkdir } from 'node:fs/promises';

const vendor = 'assets/mii/vendor';
await mkdir(vendor, { recursive: true });
await build({
  stdin: {
    contents: [
      'export { AnimationMixer, BoxGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry,',
      'DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, LinearMipmapLinearFilter, MathUtils, Matrix4,',
      'Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,',
      'NeutralToneMapping, Quaternion, Raycaster, Scene, Shape, SphereGeometry, TextureLoader,',
      'SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderer } from "three";',
      'export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";',
    ].join(' '),
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  minify: true,
  legalComments: 'eof',
  target: 'es2022',
  outfile: vendor + '/three.js',
});
await Promise.all([
  copyFile('node_modules/three/LICENSE', vendor + '/three-LICENSE.txt'),
  copyFile('node_modules/@fontsource-variable/nunito-sans/LICENSE', vendor + '/nunito-sans-OFL.txt'),
  copyFile('node_modules/@fontsource-variable/nunito-sans/files/nunito-sans-latin-wght-normal.woff2', vendor + '/nunito-sans.woff2'),
]);
