import {
  CanvasTexture, DirectionalLight, GLTFLoader, HemisphereLight, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, Raycaster, Scene,
  SRGBColorSpace, Vector2, WebGLRenderer,
} from './vendor/three.js';
import { buildProps } from './props.js';
import { bindBody, HEAD_SCALE } from './official-rig.js';
import { buildMotion } from './motion.js';
import { createFace } from './face.js';

const ACTIVE_FRAME_INTERVAL = 1000 / 60;
const IDLE_FRAME_INTERVAL = 1000 / 30;
const ACTIVE_WINDOW = 2800;

function addContactShadows(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  for (const [x, y, rx, ry, opacity] of [
    [128, 67, 119, 56, .36], [107, 57, 32, 29, .35], [149, 57, 32, 29, .35],
  ]) {
    context.save();
    context.translate(x, y);
    context.scale(rx, ry);
    const gradient = context.createRadialGradient(0, 0, .05, 0, 0, 1);
    gradient.addColorStop(0, `rgba(50,58,72,${opacity})`);
    gradient.addColorStop(.52, `rgba(50,58,72,${opacity * .56})`);
    gradient.addColorStop(1, 'rgba(50,58,72,0)');
    context.fillStyle = gradient;
    context.fillRect(-1, -1, 2, 2);
    context.restore();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const shadow = new Mesh(new PlaneGeometry(1.64, .94),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  shadow.position.set(0, .008, .02);
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 2;
  scene.add(shadow);
}

function addLights(scene) {
  scene.add(new HemisphereLight(0xfffdfa, 0xf3f2f4, 2.08));
  const key = new DirectionalLight(0xfff4e3, 1.82);
  key.position.set(-2.9, 3.4, 6.5);
  const fill = new DirectionalLight(0xfff9f4, .74);
  fill.position.set(2.7, 1.35, 5.8);
  const rim = new DirectionalLight(0xf1f5ff, .50);
  rim.position.set(1.8, 3.8, -4);
  scene.add(key, fill, rim);
}

function styleExport(head, renderer) {
  head.scale.setScalar(HEAD_SCALE);
  head.traverse(mesh => {
    if (!mesh.isMesh) return;
    const source = mesh.material;
    mesh.material = source.clone();
    source.dispose();
    // The export omits glTF's metallic factor, making it default to 1.
    // Re-light the original maps under the brighter Plaza lighting.
    mesh.material.metalness = 0;
    mesh.material.roughness = mesh.name === 'OpaHair' ? .62 : .84;
    if (mesh.name === 'OpaHair') mesh.material.color.setHex(0x151517);
    if (mesh.material.alphaTest > 0) mesh.material.alphaToCoverage = true;
    if (['OpaFaceline', 'OpaNose', 'OpaForehead'].includes(mesh.name)) {
      mesh.material.roughness = mesh.name === 'OpaNose' ? .41 : .54;
      const color = mesh.material.color;
      color.r *= 1.02;
      color.g *= 1.12;
      color.b *= 1.47;
    }
    if (mesh.name.startsWith('Xlu')) {
      mesh.renderOrder = mesh.name === 'XluGlass' ? 5 : 3;
      if (mesh.material.transparent) mesh.material.depthWrite = false;
    }
    const { map } = mesh.material;
    if (map) {
      map.minFilter = LinearMipmapLinearFilter;
      map.generateMipmaps = true;
      map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      map.needsUpdate = true;
    }
  });
}

export async function mountMii({ canvas, context, viewport, reduced, downloadResume, onReaction }) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, .1, 40);
  addLights(scene);
  addContactShadows(scene);
  let rig;
  try {
    const loader = new GLTFLoader();
    const [body, { scene: head }] = await Promise.all(
      ['body.glb', 'head.glb'].map(file => loader.loadAsync(new URL('./character/' + file, import.meta.url).href)),
    );
    rig = bindBody(scene, body);
    styleExport(head, renderer);
    rig.head.add(head);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  const props = buildProps(rig.spine, rig.head);
  const face = createFace(rig.head.getObjectByName('XluMask'), renderer);
  const motion = buildMotion(rig, props, face, reduced, onReaction);
  const gaze = new Vector2();
  const cursor = new Vector2();
  const ndc = new Vector2();
  const ray = new Raycaster();
  const resume = props.document;
  let section = 'home', lastTime = 0, nextFrame = 0, visible = true, lost = false;
  let activeUntil = performance.now() + ACTIVE_WINDOW, gazePending = false;
  let pixelRatio = 1, maxPixelRatio = 1, expensiveFrames = 0, easyFrames = 0;

  function engage() {
    const now = performance.now();
    if (now >= activeUntil) nextFrame = 0;
    activeUntil = now + ACTIVE_WINDOW;
  }

  function paint(delta = 0) {
    if (lost) return;
    if (gazePending) {
      gazePending = false;
      pointer(cursor.x, cursor.y, gaze);
      gaze.clampScalar(-1, 1);
    }
    motion.tick(delta, gaze);
    renderer.render(scene, camera);
    if (viewport.dataset.renderer !== 'webgl') {
      canvas.hidden = false;
      viewport.dataset.renderer = 'webgl';
    }
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = viewport;
    if (!width || !height) return;
    const compact = width < 475;
    const fit = Math.min(1, (width / height) / .53);
    camera.position.set(.05, compact ? 1.95 : 1.98, (compact ? 6.27 : 5.75) / fit);
    camera.lookAt(0, 1.55, 0);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    maxPixelRatio = Math.max(1, Math.min(Math.max(devicePixelRatio, 1.48), compact ? 1.55 : 1.75,
      Math.sqrt(1_100_000 / (width * height))));
    pixelRatio = maxPixelRatio;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    if (visible && !document.hidden) paint(reduced.matches ? 0 : .016);
  }

  function frame(now) {
    if (now + 1 < nextFrame) return;
    const interval = now < activeUntil ? ACTIVE_FRAME_INTERVAL : IDLE_FRAME_INTERVAL;
    const gap = lastTime ? now - lastTime : interval;
    nextFrame = nextFrame ? Math.max(nextFrame + interval, now - 1) : now + interval;
    lastTime = now;
    const started = performance.now();
    paint(Math.min(gap / 1000, .05));
    const busy = performance.now() - started > 11 || gap > interval * 1.5;
    expensiveFrames = busy ? expensiveFrames + 1 : Math.max(0, expensiveFrames - 1);
    easyFrames = busy ? 0 : easyFrames + 1;
    const nextRatio = expensiveFrames >= 12 ? Math.max(1, pixelRatio - .15)
      : easyFrames >= 240 ? Math.min(maxPixelRatio, pixelRatio + .15) : pixelRatio;
    if (nextRatio !== pixelRatio) {
      pixelRatio = nextRatio;
      renderer.setPixelRatio(pixelRatio);
      expensiveFrames = easyFrames = 0;
    }
  }

  function updateLoop() {
    lastTime = nextFrame = 0;
    renderer.setAnimationLoop(visible && !document.hidden && !lost && !reduced.matches ? frame : null);
    if (visible && !document.hidden) paint(reduced.matches ? 0 : .016);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateLoop();
  });
  visibility.observe(viewport);
  document.addEventListener('visibilitychange', updateLoop);
  reduced.addEventListener('change', updateLoop);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    canvas.hidden = true;
    viewport.dataset.renderer = 'poster';
    updateLoop();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    resize();
    updateLoop();
  });

  function pointer(x, y, output) {
    const rect = viewport.getBoundingClientRect();
    output.set(((x - rect.left) / rect.width) * 2 - 1,
      1 - ((y - rect.top) / rect.height) * 2);
  }
  function hit(object, event) {
    pointer(event.clientX, event.clientY, ndc);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(object, true).length > 0;
  }
  window.addEventListener('pointermove', event => {
    if (!visible || reduced.matches || event.pointerType === 'touch') return;
    motion.activity();
    if (section === 'home' || section === 'about') {
      cursor.set(event.clientX, event.clientY);
      gazePending = true;
      engage();
    }
  }, { passive: true });
  window.addEventListener('pointerout', event => {
    if (event.relatedTarget === null) {
      gazePending = false;
      gaze.set(0, 0);
    }
  }, { passive: true });
  canvas.addEventListener('click', event => {
    if (section === 'resume' && resume.visible && hit(resume, event)) downloadResume();
    else if (hit(rig.avatar, event)) {
      engage();
      motion.react();
    }
  });

  resize();
  updateLoop();
  face.ready.then(() => {
    if (visible && !document.hidden && reduced.matches) paint();
  });
  return {
    select(next) {
      section = next;
      motion.select(next);
      engage();
      updateLoop();
    },
  };
}
