import {
  CanvasTexture, DirectionalLight, GLTFLoader, HemisphereLight,
  Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Raycaster, Scene,
  SRGBColorSpace, Vector2, WebGLRenderer,
} from './vendor/three.js';
import { buildProps } from './props.js';
import { bindBody, HEAD_SCALE } from './official-rig.js';
import { buildMotion } from './motion.js';

function addContactShadows(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(50,58,72,.72)');
  gradient.addColorStop(.55, 'rgba(50,58,72,.47)');
  gradient.addColorStop(.87, 'rgba(50,58,72,.18)');
  gradient.addColorStop(1, 'rgba(50,58,72,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const plane = new PlaneGeometry(2, 2);
  for (const [x,z,wide,deep,opacity,angle] of [
    [-.13,.08,.21,.29,.35,0],[.13,.08,.21,.29,.35,0],[0,-.045,.80,.50,.46,0],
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
  scene.add(new HemisphereLight(0xfffdfa, 0xebedf1, 2.05));
  const key = new DirectionalLight(0xfffaf4, 1.66);
  key.position.set(-3.6, 4.6, 5.4);
  const fill = new DirectionalLight(0xfffaf7, .61);
  fill.position.set(3.2, 1.55, 5.2);
  const rim = new DirectionalLight(0xeff4ff, .48);
  rim.position.set(1.8, 3.8, -4);
  scene.add(key, fill, rim);
}

function styleExport(head) {
  head.scale.setScalar(HEAD_SCALE);
  head.traverse(mesh => {
    if (!mesh.isMesh) return;
    const source = mesh.material;
    mesh.material = source.clone();
    source.dispose();
    // The export omits glTF's metallic factor, making it default to 1.
    // Re-light the original maps under the brighter Plaza lighting.
    mesh.material.metalness = 0;
    mesh.material.roughness = mesh.name === 'OpaHair' ? .64 : .84;
    if (['OpaFaceline', 'OpaNose', 'OpaForehead'].includes(mesh.name)) {
      const color = mesh.material.color;
      color.r *= 1.02;
      color.g *= 1.12;
      color.b *= 1.47;
    }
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
    camera.position.set(.05, compact ? 1.95 : 1.98, (compact ? 6.27 : 5.75) / fit);
    camera.lookAt(0, 1.55, 0);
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
