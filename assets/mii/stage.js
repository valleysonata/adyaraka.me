import {
  CanvasTexture, DirectionalLight, GLTFLoader, HemisphereLight, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, NeutralToneMapping, PerspectiveCamera, PlaneGeometry, Raycaster, Scene,
  SRGBColorSpace, Vector2, WebGLRenderer,
} from './vendor/three.js';
import { buildProps } from './props.js';
import { bindBody, HEAD_SCALE } from './official-rig.js';
import { buildMotion } from './motion.js?v=6';
import { createFace } from './face.js';

const ACTIVE_FRAME_INTERVAL = 1000 / 60;
const IDLE_FRAME_INTERVAL = 1000 / 30;
const ACTIVE_WINDOW = 2800;
const FACE_LAYERS = { XluMask: 3, XluNoseLine: 4, XluGlass: 5 };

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
  scene.add(new HemisphereLight(0xfff8ee, 0xcab09b, 1.38));
  const key = new DirectionalLight(0xfff0d3, 2.68);
  key.position.set(-4.5, 5.1, 6.2);
  const fill = new DirectionalLight(0xfff5ef, .31);
  fill.position.set(4.3, 1.2, 5.4);
  const rim = new DirectionalLight(0xf1f5ff, .43);
  rim.position.set(1.8, 3.8, -4);
  scene.add(key, fill, rim);
}

function addHairReflection(material) {
  // The diffuse strip follows the curve of the bangs in the export's
  // coordinates. Its position shifts with the reflected view direction.
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 hairPosition;');
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nhairPosition = position.xy;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 hairPosition;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 viewDirection = normalize(vViewPosition);
      vec3 reflected = reflect(-viewDirection, normal);
      float across = hairPosition.x / 35.35;
      float strip = (hairPosition.y - 49.5 - 5.0 * across * across + reflected.y * 3.8) / 8.3;
      float sheen = exp(-strip * strip) * smoothstep(-.25, .58, normal.z);
      float rim = 1.0 - smoothstep(.08, .61, dot(normal, viewDirection));
      rim *= smoothstep(-.28, .54, normal.y + abs(normal.x) * .44);
      float sideLight = smoothstep(.37, .93, abs(normal.x)) * smoothstep(7.0, 41.0, hairPosition.y);
      float materialLight = dot(outgoingLight, vec3(.2126, .7152, .0722));
      float shade = .003 + .3 * materialLight + .060 * sheen + .034 * rim + .016 * sideLight;
      outgoingLight = vec3(.998, 1.0, 1.018) * shade;
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => 'plaza-hair-reflection';
}

function addSkinHighlight(material) {
  // The soft key shifts the skin from warm amber in shadow to pale gold
  // toward the light. The reflective lobe also moves with the face.
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 keyDirection = normalize(vec3(-.51, .52, .68));
      float keyShade = smoothstep(.2, .84, dot(normal, keyDirection));
      vec3 reflection = reflect(-keyDirection, normal);
      float highlight = pow(max(0.0, dot(reflection, normalize(vViewPosition))), 5.0);
      outgoingLight *= mix(vec3(1.0, .90, .86), vec3(1.04, 1.20, 1.27), keyShade);
      outgoingLight += diffuseColor.rgb * (.19 * keyShade) + vec3(.050, .052, .036) * highlight;
      #include <opaque_fragment>
    `);
  };
  material.customProgramCacheKey = () => 'plaza-skin-highlight';
}

function styleClothes(avatar) {
  for (const [name, roughness] of [['MaleBody_body', .66], ['MaleBody_leg', .74]]) {
    const { material } = avatar.getObjectByName(name);
    material.roughness = roughness;
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 viewDirection = normalize(vViewPosition);
        vec3 reflected = reflect(-viewDirection, normal);
        vec2 softbox = (reflected.xy - vec2(-.39, .28)) / vec2(.48, .65);
        float reflection = exp(-dot(softbox, softbox)) * smoothstep(.04, .78, reflected.z);
        float foldLight = 1.0 - smoothstep(.17, .73, dot(normal, viewDirection));
        foldLight *= smoothstep(-.58, .76, normal.y - normal.x * .55);
        float luminance = dot(outgoingLight, vec3(.2126, .7152, .0722));
        outgoingLight = vec3(.91, .96, 1.06) * (.72 * luminance + .021 * reflection + .012 * foldLight);
        #include <opaque_fragment>
      `);
    };
    material.customProgramCacheKey = () => 'plaza-cloth-reflection';
  }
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
    mesh.material.roughness = .84;
    if (mesh.name === 'OpaHair') {
      mesh.material.roughness = .58;
      mesh.material.color.setHex(0x111114);
      addHairReflection(mesh.material);
    }
    if (mesh.material.alphaTest > 0) mesh.material.alphaToCoverage = true;
    if (['OpaFaceline', 'OpaNose', 'OpaForehead'].includes(mesh.name)) {
      mesh.material.roughness = mesh.name === 'OpaNose' ? .38 : .51;
      const color = mesh.material.color;
      color.r *= 1.02;
      color.g *= 1.17;
      color.b *= 1.52;
      addSkinHighlight(mesh.material);
    }
    if (mesh.name in FACE_LAYERS) {
      mesh.renderOrder = FACE_LAYERS[mesh.name];
      mesh.material.depthWrite = false;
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

export async function mountMii({ canvas, context, viewport, reduced, initialPose, downloadResume, onReaction }) {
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
    styleClothes(rig.avatar);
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
  const paper = props.document;
  // Wait for the face atlas and use the latest section even if navigation
  // happened while the models were downloading.
  await face.ready;
  let [section, initialProgress] = initialPose();
  motion.select(section, initialProgress);
  let lastTime = 0, nextFrame = 0, visible = true, lost = false;
  let activeUntil = performance.now() + ACTIVE_WINDOW, gazePending = false;
  let pixelRatio = 1, maxPixelRatio = 1, expensiveFrames = 0, easyFrames = 0;
  let width = 0, height = 0, bufferDirty = true;

  function engage() {
    const now = performance.now();
    if (now >= activeUntil) nextFrame = 0;
    activeUntil = now + ACTIVE_WINDOW;
  }

  function paint(delta = 0) {
    if (lost || !width || !height) return;
    if (bufferDirty) {
      // Resizing clears the canvas. Change its buffer only when we can draw
      // the replacement frame immediately.
      renderer.setDrawingBufferSize(width, height, pixelRatio);
      bufferDirty = false;
    }
    if (gazePending) {
      gazePending = false;
      // Spread gaze across the full page, keeping the face as the neutral point.
      const rect = viewport.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height * .31;
      gaze.set((cursor.x - cx) / Math.max(1, cursor.x < cx ? cx : innerWidth - cx),
        (cy - cursor.y) / Math.max(1, cursor.y < cy ? cy : innerHeight - cy));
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
    const { clientWidth: measuredWidth, clientHeight: measuredHeight } = viewport;
    if (!measuredWidth || !measuredHeight) return;
    const compact = measuredWidth < 475;
    const limit = Math.max(1, Math.min(Math.max(devicePixelRatio, 1.65), 2.5,
      Math.sqrt(1_200_000 / (measuredWidth * measuredHeight))));
    if (measuredWidth === width && measuredHeight === height && limit === maxPixelRatio) return;
    width = measuredWidth;
    height = measuredHeight;
    const fit = Math.min(1, (width / height) / .53);
    camera.position.set(.05, compact ? 1.95 : 1.98, (compact ? 6.27 : 5.75) / fit);
    camera.lookAt(0, 1.55, 0);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    maxPixelRatio = limit;
    pixelRatio = maxPixelRatio;
    bufferDirty = true;
    if (visible && !document.hidden) paint(reduced.matches ? 0 : .016);
  }

  function frame(now) {
    const active = now < activeUntil;
    if (!active && now + 1 < nextFrame) return;
    const interval = active ? ACTIVE_FRAME_INTERVAL : IDLE_FRAME_INTERVAL;
    const gap = lastTime ? now - lastTime : interval;
    nextFrame = active ? now : Math.max(nextFrame + interval, now + interval * .5);
    lastTime = now;
    const started = performance.now();
    paint(Math.min(gap / 1000, .05));
    const busy = performance.now() - started > 11 || gap > interval * 1.5;
    expensiveFrames = busy ? expensiveFrames + 1 : Math.max(0, expensiveFrames - 1);
    easyFrames = busy ? 0 : easyFrames + 1;
    const nextRatio = expensiveFrames >= 12 ? Math.max(Math.min(1.2, maxPixelRatio), pixelRatio - .15)
      : easyFrames >= 240 ? Math.min(maxPixelRatio, pixelRatio + .15) : pixelRatio;
    if (nextRatio !== pixelRatio) {
      pixelRatio = nextRatio;
      bufferDirty = true;
      expensiveFrames = easyFrames = 0;
    }
  }

  function updateLoop() {
    lastTime = nextFrame = 0;
    renderer.setAnimationLoop(visible && !document.hidden && !lost && !reduced.matches ? frame : null);
    if (visible && !document.hidden && (reduced.matches || bufferDirty)) paint();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  const visibility = new IntersectionObserver(([entry]) => {
    if (visible === entry.isIntersecting) return;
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
    delete viewport.dataset.renderer;
    updateLoop();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    bufferDirty = true;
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
      engage();
    }
  }, { passive: true });
  canvas.addEventListener('click', event => {
    if (section === 'resume' && paper.visible && hit(paper, event)) downloadResume();
    else if (hit(rig.avatar, event)) {
      engage();
      motion.react();
    }
  });

  resize();
  updateLoop();
  return {
    select(next, progress) {
      section = next;
      motion.select(next, progress);
      engage();
      if (reduced.matches) paint();
    },
  };
}
