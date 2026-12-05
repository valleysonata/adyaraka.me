import { LinearMipmapLinearFilter, SRGBColorSpace, TextureLoader, Vector4 } from './vendor/three.js';

const names = ['smile', 'cheerful', 'focused', 'thoughtful', 'confident', 'open-source-grin', 'contact-smile', 'calm', 'sleepy', 'blink'];

export function createFace(mask, renderer) {
  const original = mask.material.map;
  // Blend the native coverage directly so fine eye and mouth edges survive
  // the mesh's alpha cutoff and stay smooth during an expression change.
  mask.material.alphaTest = 0;
  mask.material.alphaToCoverage = false;
  mask.material.transparent = true;
  mask.material.depthWrite = false;
  const maps = new Map([['neutral', original]]);
  const uniforms = {
    faceFrom: { value: original }, faceTo: { value: original }, faceBlink: { value: original },
    faceRect: { value: new Vector4(0, 0, 1, 1) }, faceBlend: { value: 1 },
    blinkStrength: { value: 0 }, hasBlink: { value: false },
    croppedFrom: { value: false }, croppedTo: { value: false },
  };
  let chosen = original;
  mask.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_pars_fragment>',
      '#include <map_pars_fragment>\n' + [
        'uniform sampler2D faceFrom, faceTo, faceBlink;',
        'uniform vec4 faceRect;',
        'uniform float faceBlend, blinkStrength;',
        'uniform bool hasBlink, croppedFrom, croppedTo;',
        'vec4 faceTexel(sampler2D tex, vec2 uv, bool cropped) {',
        '  vec2 point = cropped ? (uv - faceRect.xy) / faceRect.zw : uv;',
        '  if (any(lessThan(point, vec2(0.0))) || any(greaterThan(point, vec2(1.0)))) return vec4(0.0);',
        '  return texture2D(tex, point);',
        '}',
        'vec4 faceFade(vec4 a, vec4 b, float weight) {',
        '  float coverage = mix(a.a, b.a, weight);',
        '  vec3 mixed = mix(a.rgb * a.a, b.rgb * b.a, weight) / max(coverage, .0001);',
        '  return vec4(mixed, coverage);',
        '}',
      ].join('\n'));
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', [
      '#ifdef USE_MAP',
      '  vec4 face = faceTexel(faceTo, vMapUv, croppedTo);',
      '  if (faceBlend < 1.0) face = faceFade(faceTexel(faceFrom, vMapUv, croppedFrom), face, faceBlend);',
      '  if (hasBlink && blinkStrength > 0.0) {',
      '    float eyeBand = smoothstep(.435, .451, vMapUv.y) * (1.0 - smoothstep(.567, .578, vMapUv.y));',
      '    face = faceFade(face, faceTexel(faceBlink, vMapUv, true), blinkStrength * eyeBand);',
      '  }',
      '  diffuseColor *= face;',
      '#endif',
    ].join('\n'));
  };
  mask.material.customProgramCacheKey = () => 'plaza-native-mii-mask';
  const ready = fetch(new URL('./local/faces/manifest.json', import.meta.url)).then(async response => {
    if (!response.ok) return;
    const { uv } = await response.json();
    uniforms.faceRect.value.fromArray(uv);
    const loader = new TextureLoader();
    await Promise.allSettled(names.map(async name => {
      const texture = await loader.loadAsync(new URL('./local/faces/' + name + '.webp', import.meta.url).href);
      texture.flipY = false;
      texture.colorSpace = SRGBColorSpace;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate = true;
      renderer.initTexture(texture);
      maps.set(name, texture);
      if (name === 'blink') {
        uniforms.faceBlink.value = texture;
        uniforms.hasBlink.value = true;
      }
    }));
  }).catch(() => {});

  return {
    ready,
    update(name, blink, delta, quiet) {
      const next = maps.get(name) ?? original;
      if (chosen !== next) {
        if (uniforms.faceBlend.value < .5) {
          uniforms.faceTo.value = next;
          uniforms.croppedTo.value = next !== original;
        } else {
          uniforms.faceFrom.value = chosen;
          uniforms.croppedFrom.value = chosen !== original;
          uniforms.faceTo.value = next;
          uniforms.croppedTo.value = next !== original;
          uniforms.faceBlend.value = 0;
        }
        chosen = next;
      }
      uniforms.faceBlend.value = quiet ? 1 : Math.min(1, uniforms.faceBlend.value + delta * 8);
      uniforms.blinkStrength.value = blink;
    },
  };
}
