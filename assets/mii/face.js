import { LinearMipmapLinearFilter, SRGBColorSpace, TextureLoader, Vector4 } from './vendor/three.js';

export function createFace(mask, renderer) {
  const original = mask.material.map;
  // Blend the native coverage directly so fine eye and mouth edges survive
  // the mesh's alpha cutoff and stay smooth during an expression change.
  mask.material.alphaTest = 0;
  mask.material.alphaToCoverage = false;
  mask.material.transparent = true;
  mask.material.depthWrite = false;
  // A zero-size frame selects the original GLB mask at full quality.
  const neutral = new Vector4();
  const frames = new Map([['neutral', neutral]]);
  const uniforms = {
    faceAtlas: { value: original }, faceFrom: { value: neutral }, faceTo: { value: neutral }, faceBlink: { value: neutral },
    faceRect: { value: new Vector4(0, 0, 1, 1) }, faceBlend: { value: 1 },
    blinkStrength: { value: 0 },
  };
  let chosen = neutral;
  mask.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_pars_fragment>',
      '#include <map_pars_fragment>\n' + [
        'uniform sampler2D faceAtlas;',
        'uniform vec4 faceFrom, faceTo, faceBlink, faceRect;',
        'uniform float faceBlend, blinkStrength;',
        'vec4 faceTexel(vec4 frame, vec2 uv) {',
        '  if (frame.z == 0.0) return texture2D(map, uv);',
        '  vec2 point = (uv - faceRect.xy) / faceRect.zw;',
        '  if (any(lessThan(point, vec2(0.0))) || any(greaterThan(point, vec2(1.0)))) return vec4(0.0);',
        '  return texture2D(faceAtlas, frame.xy + point * frame.zw);',
        '}',
        'vec4 faceFade(vec4 a, vec4 b, float weight) {',
        '  float coverage = mix(a.a, b.a, weight);',
        '  vec3 mixed = mix(a.rgb * a.a, b.rgb * b.a, weight) / max(coverage, .0001);',
        '  return vec4(mixed, coverage);',
        '}',
      ].join('\n'));
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', [
      '#ifdef USE_MAP',
      '  vec4 face = faceTexel(faceTo, vMapUv);',
      '  if (faceBlend < 1.0) face = faceFade(faceTexel(faceFrom, vMapUv), face, faceBlend);',
      '  if (faceBlink.z > 0.0 && blinkStrength > 0.0) {',
      '    float eyeBand = smoothstep(.435, .451, vMapUv.y) * (1.0 - smoothstep(.567, .578, vMapUv.y));',
      '    face = faceFade(face, faceTexel(faceBlink, vMapUv), blinkStrength * eyeBand);',
      '  }',
      '  diffuseColor *= face;',
      '#endif',
    ].join('\n'));
  };
  mask.material.customProgramCacheKey = () => 'plaza-native-mii-mask';
  const ready = Promise.all([
    fetch(new URL('./character/faces.json', import.meta.url)).then(response => {
      if (!response.ok) throw new Error('Expression frames are unavailable');
      return response.json();
    }),
    new TextureLoader().loadAsync(new URL('./character/faces.webp', import.meta.url).href),
  ]).then(([{ uv, frames: atlasFrames }, texture]) => {
    uniforms.faceRect.value.fromArray(uv);
    texture.flipY = false;
    texture.colorSpace = SRGBColorSpace;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    renderer.initTexture(texture);
    uniforms.faceAtlas.value = texture;
    for (const [name, frame] of Object.entries(atlasFrames)) frames.set(name, new Vector4(...frame));
    uniforms.faceBlink.value = frames.get('blink') ?? neutral;
  }).catch(() => {});

  return {
    ready,
    update(name, blink, delta, quiet) {
      const next = frames.get(name) ?? neutral;
      if (chosen !== next) {
        if (uniforms.faceBlend.value < .5) {
          uniforms.faceTo.value = next;
        } else {
          uniforms.faceFrom.value = chosen;
          uniforms.faceTo.value = next;
          uniforms.faceBlend.value = 0;
        }
        chosen = next;
      }
      uniforms.faceBlend.value = quiet ? 1 : Math.min(1, uniforms.faceBlend.value + delta * 8);
      uniforms.blinkStrength.value = blink;
    },
  };
}
