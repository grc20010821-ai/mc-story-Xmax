// Cinema-Grade Post-Processing Chain calibrated to @RicksClips3000 measured reports:
// RenderPass -> NormalPass -> Screen-Space 3D Ink Outline (depth + normal creases)
// -> Shallow Depth-of-Field Bokeh -> Specular Mipmap Bloom -> ACES Warm/Cool Grade + Vignette -> SMAA
import * as THREE from 'three';
import {
  BlendFunction,
  BloomEffect,
  DepthOfFieldEffect,
  Effect,
  EffectAttribute,
  EffectComposer,
  EffectPass,
  NormalPass,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
} from 'postprocessing';

// Custom Screen-Space 3D Ink Outline Effect (depth jumps + normal creases, fades gracefully in distant fog)
const INK_FRAG = /* glsl */ `
uniform sampler2D tNormal;
uniform vec2 uTexel;
uniform float uInkStrength;
uniform float uNear;
uniform float uFar;

float linearizeDepth(float d) {
  float z = d * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (uInkStrength <= 0.001 || depth >= 0.9995) {
    outputColor = inputColor;
    return;
  }

  float dC = linearizeDepth(depth);
  // Subtle distance attenuation so distant haze doesn't clump into dark noise
  float distFade = 1.0 - smoothstep(18.0, 58.0, dC);
  if (distFade <= 0.02) {
    outputColor = inputColor;
    return;
  }

  vec2 px = uTexel * mix(1.25, 0.85, smoothstep(5.0, 28.0, dC));

  float dL = linearizeDepth(readDepth(uv - vec2(px.x, 0.0)));
  float dR = linearizeDepth(readDepth(uv + vec2(px.x, 0.0)));
  float dU = linearizeDepth(readDepth(uv + vec2(0.0, px.y)));
  float dD = linearizeDepth(readDepth(uv - vec2(0.0, px.y)));

  // Relative depth jump (silhouettes & overlapping object boundaries)
  float depthDiff = (abs(dL - dC) + abs(dR - dC) + abs(dU - dC) + abs(dD - dC)) / max(dC, 1.0);
  float edgeDepth = smoothstep(0.11, 0.28, depthDiff);

  // Normal crease detection (architectural corners, car bevels, vault rings, window mullions)
  vec3 nC = texture2D(tNormal, uv).rgb * 2.0 - 1.0;
  vec3 nL = texture2D(tNormal, uv - vec2(px.x, 0.0)).rgb * 2.0 - 1.0;
  vec3 nR = texture2D(tNormal, uv + vec2(px.x, 0.0)).rgb * 2.0 - 1.0;
  vec3 nU = texture2D(tNormal, uv + vec2(0.0, px.y)).rgb * 2.0 - 1.0;
  vec3 nD = texture2D(tNormal, uv - vec2(0.0, px.y)).rgb * 2.0 - 1.0;

  float nDiff = length(nL - nC) + length(nR - nC) + length(nU - nC) + length(nD - nC);
  float edgeNorm = smoothstep(0.62, 1.35, nDiff) * 0.72;

  float ink = clamp(max(edgeDepth, edgeNorm), 0.0, 1.0) * distFade * uInkStrength;
  vec3 inkColor = vec3(0.055, 0.038, 0.068); // Measured warm near-black plum (#120d16)
  outputColor = vec4(mix(inputColor.rgb, inkColor, ink * 0.88), inputColor.a);
}
`;

class InkOutlineEffect extends Effect {
  constructor(normalTexture, width, height, camera) {
    super('InkOutlineEffect', INK_FRAG, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map([
        ['tNormal', new THREE.Uniform(normalTexture)],
        ['uTexel', new THREE.Uniform(new THREE.Vector2(1 / width, 1 / height))],
        ['uInkStrength', new THREE.Uniform(0.9)],
        ['uNear', new THREE.Uniform(camera.near)],
        ['uFar', new THREE.Uniform(camera.far)],
      ]),
    });
  }
}

// Custom ACES + Warm Highlight / Cool Shadow + Saturation + Film Vignette Grade Effect
const GRADE_FRAG = /* glsl */ `
uniform float uExp;
uniform float uContrast;
uniform float uSat;
uniform float uWarm;
uniform float uBlueTint;
uniform float uVig;
uniform float uTime;

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
vec3 linToSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
vec3 srgbToLin(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = linToSrgb(aces(inputColor.rgb * uExp));
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));

  // Warm key highlights & cool lavender/blue shadows (signature RicksClips cinematic look)
  vec3 shadowTint = mix(vec3(0.88, 0.93, 1.08), vec3(0.62, 0.78, 1.24), uBlueTint);
  vec3 highTint = mix(vec3(1.0 + uWarm * 0.9, 1.0 + uWarm * 0.2, 1.0 - uWarm * 0.9), vec3(0.95, 0.98, 1.06), uBlueTint * 0.55);
  c = mix(c * shadowTint, c * highTint, smoothstep(0.18, 0.82, luma));

  // Punchy film S-curve contrast & saturation
  c = (c - 0.5) * uContrast + 0.5;
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l2), c, uSat);

  // Subtle soft-edge cinema vignette
  vec2 centered = (uv - 0.5) * vec2(1.0, 1.32);
  float vig = smoothstep(0.95, 0.28, length(centered));
  c *= mix(1.0 - uVig, 1.0, vig);

  // Ultra-fine film grain prevents sky/fog gradient banding in H.264 encode
  c += (hash12(uv * 1024.0 + uTime * 37.0) - 0.5) * 0.014;
  outputColor = vec4(srgbToLin(clamp(c, 0.0, 1.0)), inputColor.a);
}
`;

class CinematicGradeEffect extends Effect {
  constructor() {
    super('CinematicGradeEffect', GRADE_FRAG, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map([
        ['uExp', new THREE.Uniform(1.08)],
        ['uContrast', new THREE.Uniform(1.16)],
        ['uSat', new THREE.Uniform(1.22)],
        ['uWarm', new THREE.Uniform(0.08)],
        ['uBlueTint', new THREE.Uniform(0.0)],
        ['uVig', new THREE.Uniform(0.32)],
        ['uTime', new THREE.Uniform(0.0)],
      ]),
    });
  }
}

export function createCinemaPost(renderer, scene, camera, width, height, { isSoftwareGL = false, fastVideo = false } = {}) {
  const composer = new EffectComposer(renderer, {
    frameBufferType: fastVideo ? THREE.UnsignedByteType : THREE.HalfFloatType,
    multisampling: isSoftwareGL ? 0 : 4,
  });
  composer.setSize(width, height, false);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  let inkEffect = null;
  let dofEffect = null;
  let dofPass = null;
  let bloomEffect = null;
  const gradeEffect = new CinematicGradeEffect();

  if (fastVideo && isSoftwareGL) {
    // Ultra-fast single-pass ACES warm/cool grade for CPU-only cloud VM full-video renders
    composer.addPass(new EffectPass(camera, gradeEffect));
  } else {
    // Full Cinema Stack: NormalPass -> 3D Ink Outlines -> Shallow DOF Bokeh -> Specular Bloom -> ACES -> SMAA
    const normalPass = new NormalPass(scene, camera);
    composer.addPass(normalPass);

    inkEffect = new InkOutlineEffect(normalPass.texture, width, height, camera);
    composer.addPass(new EffectPass(camera, inkEffect));

    dofEffect = new DepthOfFieldEffect(camera, {
      worldFocusDistance: 6.5,
      worldFocusRange: 4.5,
      bokehScale: isSoftwareGL ? 2.0 : 3.6,
      resolutionScale: isSoftwareGL ? 0.45 : 0.75,
    });
    dofPass = new EffectPass(camera, dofEffect);
    dofPass.enabled = true;
    composer.addPass(dofPass);

    bloomEffect = new BloomEffect({
      mipmapBlur: true,
      intensity: 0.22,
      luminanceThreshold: 1.08,
      luminanceSmoothing: 0.25,
      radius: 0.48,
      resolutionScale: isSoftwareGL ? 0.4 : 0.5,
    });
    if (isSoftwareGL) {
      composer.addPass(new EffectPass(camera, bloomEffect, gradeEffect));
    } else {
      const smaaEffect = new SMAAEffect({ preset: SMAAPreset.HIGH });
      composer.addPass(new EffectPass(camera, bloomEffect, gradeEffect, smaaEffect));
    }
  }

  return {
    composer,
    inkEffect,
    dofEffect,
    dofPass,
    bloomEffect,
    gradeEffect,
    setFocus(distance, range = 5.0, bokeh = 3.2) {
      if (!dofPass || !dofEffect) return;
      if (bokeh <= 0.05) {
        dofPass.enabled = false;
        return;
      }
      dofPass.enabled = true;
      dofEffect.cocMaterial.worldFocusDistance = distance;
      dofEffect.cocMaterial.worldFocusRange = range;
      dofEffect.bokehScale = isSoftwareGL ? bokeh * 0.7 : bokeh;
    },
    setGrade({ exp = 1.08, contrast = 1.16, sat = 1.22, warm = 0.08, blueTint = 0.0, vig = 0.30, time = 0.0 }) {
      const u = gradeEffect.uniforms;
      u.get('uExp').value = exp;
      u.get('uContrast').value = contrast;
      u.get('uSat').value = sat;
      u.get('uWarm').value = warm;
      u.get('uBlueTint').value = blueTint;
      u.get('uVig').value = vig;
      u.get('uTime').value = time;
    },
    render() {
      composer.render();
    },
  };
}
