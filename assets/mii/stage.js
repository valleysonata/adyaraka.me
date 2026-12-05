import {
  CanvasTexture, DirectionalLight, GLTFLoader, HemisphereLight,
  Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Raycaster, Scene,
  SRGBColorSpace, Vector2, WebGLRenderer,
} from './vendor/three.js';
import { buildProps } from './props.js';
import { bindBody } from './official-rig.js';
import { buildMotion } from './motion.js';

function addContactShadows(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(32,55,48,.9)');
  gradient.addColorStop(.4, 'rgba(32,55,48,.42)');
  gradient.addColorStop(1, 'rgba(32,55,48,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const plane = new PlaneGeometry(2, 2);
  for (const [x,z,wide,deep,opacity,angle] of [
    [-.19,.065,.26,.34,.51,0],[.19,.065,.26,.34,.51,0],[.07,-.16,.56,.35,.33,-.12],
  ]) {
    const shadow = new Mesh(plane, new MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false }));
    shadow.position.set(x, .008, z);
    shadow.rotation.set(-Math.PI / 2, 0, angle);
    shadow.scale.set(wide, deep, 1);
    shadow.renderOrder = 2;
    scene.add(shadow);
  }
}

function addLights(scene) {
  scene.add(new HemisphereLight(0xfffdfa, 0xc1c9d1, 1.7));
  const key = new DirectionalLight(0xfff5e9, 2.14);
  key.position.set(-3, 5, 4);
  scene.add(key);
  const rim = new DirectionalLight(0xe1ebf4, .8);
  rim.position.set(2.8, 3, -4);
  scene.add(rim);
}

function styleExport(head) {
  head.scale.setScalar(.0184);
  head.traverse(mesh => {
    if (!mesh.isMesh) return;
    const source = mesh.material;
    mesh.material = source.clone();
    source.dispose();
    // The export omits glTF's metallic factor, making it default to 1.
    // Keep the source colors, texture maps, UVs and transparency as authored.
    mesh.material.metalness = 0;
    mesh.material.roughness = mesh.name === 'OpaHair' ? .57 : .83;
    if (mesh.name.startsWith('Xlu')) {
      mesh.renderOrder = mesh.name === 'XluGlass' ? 5 : 3;
      if (mesh.material.transparent) mesh.material.depthWrite = false;
    }
  });
}

export async function mountMii({ canvas, context, viewport, reduced, downloadResume, onFallback }) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, .1, 40);
  addLights(scene);
  addContactShadows(scene);
  let rig;
  try {
    const loader = new GLTFLoader();
    const [body, { scene: head }] = await Promise.all(
      ['body.glb', 'head.glb'].map(file => loader.loadAsync(new URL('./local/' + file, import.meta.url).href)),
    );
    rig = bindBody(scene, body);
    styleExport(head);
    rig.head.add(head);
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  const props = buildProps(rig.spine, rig.head);
  const faceMask = rig.head.getObjectByName('XluMask');
  const motion = buildMotion(rig, props, faceMask, reduced);
  const gaze = new Vector2();
  const ndc = new Vector2();
  const ray = new Raycaster();
  const resume = props.document;
  let section = 'home', lastTime = 0, visible = true, lost = false;

  function paint(delta = 0) {
    if (lost) return;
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
    camera.position.set(.05, compact ? 1.95 : 1.98, (compact ? 6.27 : 5.65) / fit);
    camera.lookAt(0, 1.49, 0);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.4 : 1.65));
    renderer.setSize(width, height, false);
    paint(reduced.matches ? 0 : .016);
  }

  function frame(now) {
    if (reduced.matches) {
      updateLoop();
      return;
    }
    if (!lastTime) lastTime = now - 16;
    const delta = Math.min((now - lastTime) / 1000, .05);
    lastTime = now;
    paint(delta);
  }

  function updateLoop() {
    lastTime = 0;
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
    viewport.dataset.renderer = 'unavailable';
    onFallback();
    updateLoop();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    resize();
    updateLoop();
  });

  function pointer(event, output) {
    const rect = canvas.getBoundingClientRect();
    output.set(((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2);
  }
  function hit(object, event) {
    pointer(event, ndc);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(object, true).length > 0;
  }
  window.addEventListener('pointermove', event => {
    if (!visible || reduced.matches || event.pointerType === 'touch') return;
    pointer(event, gaze);
    gaze.clampScalar(-1, 1);
  }, { passive: true });
  window.addEventListener('pointerout', event => {
    if (event.relatedTarget === null) gaze.set(0, 0);
  }, { passive: true });
  canvas.addEventListener('pointermove', event => {
    canvas.style.cursor = section === 'resume' && resume.visible && hit(resume, event) ? 'pointer' : '';
  }, { passive: true });
  canvas.addEventListener('click', event => {
    if (section === 'resume' && resume.visible && hit(resume, event)) downloadResume();
    else if (hit(rig.avatar, event)) motion.react();
  });

  resize();
  updateLoop();
  return {
    select(next) {
      section = next;
      motion.select(next);
      canvas.style.cursor = '';
      updateLoop();
    },
    react() {
      motion.react();
      updateLoop();
    },
  };
}
