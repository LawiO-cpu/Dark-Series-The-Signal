import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import type { ColorGradeSpec, GraphicsRenderSpec } from './lightingDirector3D';
import type { AAACinematicsUniforms } from '../core/threeTypes';

export interface AAACinematicsOptions {
  /** Initial viewport width in CSS pixels. */
  width: number;
  /** Initial viewport height in CSS pixels. */
  height: number;
  /** Color grading & bloom calibration spec from Lighting Director. */
  grade: ColorGradeSpec;
  /** Active preset render capabilities (handles software WebGL & Performance/Balanced/Cinematic). */
  renderSpec: GraphicsRenderSpec;
  /** Disables motion blur, film grain, and chromatic edge fringe when true. */
  reducedMotion?: boolean;
  /** Softens bloom ceiling when true to prevent photic strain. */
  flashSensitivity?: boolean;
  /** Disables heavy screen-space AO on software WebGL renderers (SwiftShader/llvmpipe). */
  isSoftwareWebGL?: boolean;
}

export interface AAAPostPipeline {
  /** True when the multi-pass HalfFloat HDR EffectComposer is active. */
  readonly active: boolean;
  /** Active anti-aliasing strategy (avoids redundant MSAA + SMAA overlap). */
  readonly aaMode: 'msaa4' | 'msaa2' | 'smaa' | 'none';
  /** True when half-resolution GTAO screen-space ambient occlusion is active. */
  readonly gtaoActive: boolean;
  /** Underlying EffectComposer (null on Performance / software WebGL). */
  readonly composer: EffectComposer | null;
  /** Updates resolution safely on container resize without leaking render targets. */
  resize: (width: number, height: number) => void;
  /** Updates dynamic per-frame cinematic uniforms (zero allocations). */
  updateFrame: (params: {
    timeSec: number;
    velocityX: number;
    velocityY: number;
    grade?: ColorGradeSpec;
    reducedMotion?: boolean;
    flashSensitivity?: boolean;
    anomalyIntensity?: number;
  }) => void;
  /** Executes either the HDR composer stack or direct forward WebGL render. */
  render: () => void;
  /** Releases all GPU render targets, passes, and shader materials cleanly. */
  dispose: () => void;
}

/**
 * Combined single-pass AAA cinematic finishing shader:
 * - Velocity-based directional motion blur (screen-space, clamped, zero when reducedMotion)
 * - Whisper-subtle radial chromatic aberration (Cinematic tier / anomaly surges only)
 * - Calibrated Lift / Gamma / Gain filmic balance, contrast, saturation
 * - Soft optical vignette framing
 * - Animated 35mm film grain
 *
 * Combining these into ONE pass eliminates 3-4 redundant full-screen blit passes.
 */
function createAAACinematicsShader(
  grade: ColorGradeSpec,
  grainEnabled: boolean,
  edgeFringeStrength: number
): { uniforms: AAACinematicsUniforms; vertexShader: string; fragmentShader: string } {
  const uniforms: AAACinematicsUniforms = {
    tDiffuse: { value: null },
    uContrast: { value: grade.contrast },
    uSaturation: { value: grade.saturation },
    uLift: { value: new THREE.Vector3(grade.lift[0], grade.lift[1], grade.lift[2]) },
    uGamma: { value: new THREE.Vector3(grade.gamma[0], grade.gamma[1], grade.gamma[2]) },
    uGain: { value: new THREE.Vector3(grade.gain[0], grade.gain[1], grade.gain[2]) },
    uVignette: { value: grade.vignette },
    uGrain: { value: grainEnabled ? grade.grain : 0.0 },
    uVelocity: { value: new THREE.Vector2(0.0, 0.0) },
    uChromatic: { value: edgeFringeStrength },
    uTime: { value: 0.0 },
  };
  return {
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uContrast;
      uniform float uSaturation;
      uniform vec3 uLift;
      uniform vec3 uGamma;
      uniform vec3 uGain;
      uniform float uVignette;
      uniform float uGrain;
      uniform vec2 uVelocity;
      uniform float uChromatic;
      uniform float uTime;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec2 centeredUv = vUv - 0.5;
        float speedSq = dot(uVelocity, uVelocity);

        // 1. Lightweight 5-tap velocity-based screen-space motion blur (clamped, fast)
        vec3 col;
        if (speedSq > 0.00000025) {
          vec2 stepUv = uVelocity * 0.25;
          vec3 acc = texture2D(tDiffuse, vUv).rgb * 0.34;
          acc += texture2D(tDiffuse, clamp(vUv + stepUv, 0.0, 1.0)).rgb * 0.22;
          acc += texture2D(tDiffuse, clamp(vUv - stepUv, 0.0, 1.0)).rgb * 0.22;
          acc += texture2D(tDiffuse, clamp(vUv + stepUv * 2.0, 0.0, 1.0)).rgb * 0.11;
          acc += texture2D(tDiffuse, clamp(vUv - stepUv * 2.0, 0.0, 1.0)).rgb * 0.11;
          col = acc;
        } else if (uChromatic > 0.0001) {
          // 2. Whisper-subtle lens chromatic dispersion near viewport corners only
          float radial = dot(centeredUv, centeredUv);
          vec2 fringe = centeredUv * radial * uChromatic;
          col.r = texture2D(tDiffuse, clamp(vUv + fringe, 0.0, 1.0)).r;
          col.g = texture2D(tDiffuse, vUv).g;
          col.b = texture2D(tDiffuse, clamp(vUv - fringe, 0.0, 1.0)).b;
        } else {
          col = texture2D(tDiffuse, vUv).rgb;
        }

        // Preserve subtle edge fringe when moving fast in Cinematic mode
        if (speedSq > 0.00000025 && uChromatic > 0.0001) {
          float radial = dot(centeredUv, centeredUv);
          vec2 fringe = centeredUv * radial * uChromatic * 0.7;
          col.r = mix(col.r, texture2D(tDiffuse, clamp(vUv + fringe, 0.0, 1.0)).r, 0.45);
          col.b = mix(col.b, texture2D(tDiffuse, clamp(vUv - fringe, 0.0, 1.0)).b, 0.45);
        }

        col = max(vec3(0.0), col);

        // 3. Lift / Gamma / Gain filmic color balance
        col = col * uGain + uLift * (1.0 - col);
        col = pow(max(col, vec3(0.0)), vec3(1.0) / max(uGamma, vec3(0.5)));

        // 4. Controlled contrast around sRGB mid-grey pivot
        col = clamp((col - 0.45) * uContrast + 0.45, 0.0, 1.0);

        // 5. Luminance-preserving saturation
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(luma), col, uSaturation);

        // 6. Soft optical vignette framing the horizon
        vec2 vigCoord = centeredUv * vec2(1.18, 1.05);
        float vig = 1.0 - smoothstep(0.24, 0.96, dot(vigCoord, vigCoord)) * uVignette;
        col *= vig;

        // 7. Subtle animated 35mm film grain (zero under reducedMotion / Performance)
        if (uGrain > 0.001) {
          float n = (hash12(vUv * 512.0 + fract(uTime * 17.3)) - 0.5) * uGrain;
          col = clamp(col + vec3(n), 0.0, 1.0);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
}

/**
 * Shared AAA Real-Time HDR Post-Processing Pipeline for DARK SERIES: SIGNAL 1986.
 *
 * Uses a HalfFloat linear HDR render target (with WebGL2 MSAA on Cinematic GPUs)
 * followed by:
 *   1. RenderPass (linear HDR)
 *   2. Half-res UnrealBloomPass (selective high-threshold bloom for practical lamps & beacons)
 *   3. OutputPass (ACESFilmicToneMapping + SRGBColorSpace)
 *   4. SMAAPass (Cinematic edge anti-aliasing — zero temporal ghosting!)
 *   5. Single-pass AAACinematicsShader (velocity motion blur, subtle chromatic fringe,
 *      Lift/Gamma/Gain color grading, optical vignette, 35mm film grain)
 *
 * Automatically falls back to crisp direct forward rendering on Performance preset
 * and software WebGL (SwiftShader/llvmpipe) while keeping identical lighting & materials.
 */
export function createAAAPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  options: AAACinematicsOptions
): AAAPostPipeline {
  const { width, height, grade, renderSpec } = options;
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));

  if (!renderSpec.allowPostProcessing) {
    return {
      active: false,
      aaMode: 'none',
      gtaoActive: false,
      composer: null,
      resize: () => {},
      updateFrame: () => {},
      render: () => {
        renderer.render(scene, camera);
      },
      dispose: () => {},
    };
  }

  const pixelRatio = renderer.getPixelRatio();
  const isWebGL2 = renderer.capabilities.isWebGL2;
  const isCinematic = renderSpec.preset === 'cinematic';

  // HalfFloat linear HDR render target preserves >1.0 emissive radiance for authentic ACES rolloff & bloom.
  // Hardware MSAA eliminates specular & silhouette aliasing cleanly without running a duplicate SMAAPass.
  const desiredSamples = isWebGL2 ? (isCinematic ? 4 : 2) : 0;
  let actualSamples = desiredSamples;
  const rtParams: THREE.RenderTargetOptions = {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    samples: desiredSamples,
  };
  let renderTarget: THREE.WebGLRenderTarget | null = null;
  let composer: EffectComposer;
  try {
    renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(safeW * pixelRatio)),
      Math.max(1, Math.floor(safeH * pixelRatio)),
      rtParams
    );
    composer = new EffectComposer(renderer, renderTarget);
  } catch {
    actualSamples = 0;
    renderTarget?.dispose();
    renderTarget = null;
    composer = new EffectComposer(renderer);
  }

  composer.setPixelRatio(pixelRatio);
  composer.setSize(safeW, safeH);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Subtle half-resolution Ground-Truth Ambient Occlusion on real-GPU WebGL2 Cinematic tier only
  let gtaoPass: GTAOPass | null = null;
  if (isCinematic && isWebGL2 && !options.isSoftwareWebGL) {
    try {
      gtaoPass = new GTAOPass(
        scene,
        camera,
        Math.max(1, Math.floor(safeW * 0.5)),
        Math.max(1, Math.floor(safeH * 0.5))
      );
      gtaoPass.output = GTAOPass.OUTPUT.Default;
      gtaoPass.blendIntensity = 0.34;
      gtaoPass.updateGtaoMaterial({
        radius: 0.48,
        distanceExponent: 1.8,
        thickness: 1.2,
        scale: 1.0,
        samples: 8,
      });
      gtaoPass.updatePdMaterial({
        rings: 2,
        samples: 8,
        radius: 4,
      });
      composer.addPass(gtaoPass);
    } catch {
      gtaoPass?.dispose();
      gtaoPass = null;
    }
  }

  let bloomPass: UnrealBloomPass | null = null;
  if (renderSpec.allowBloom) {
    const initBloomStrength = options.flashSensitivity
      ? Math.min(0.14, grade.bloomStrength * 0.55)
      : grade.bloomStrength;
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(safeW / 2)), Math.max(1, Math.floor(safeH / 2))),
      initBloomStrength,
      grade.bloomRadius,
      Math.max(0.86, grade.bloomThreshold)
    );
    composer.addPass(bloomPass);
  }

  // Tone-map linear HDR to ACES Filmic display-referred sRGB
  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Run SMAAPass only as a fallback when hardware MSAA samples are unavailable (eliminates double-AA fill-rate cost)
  let smaaPass: SMAAPass | null = null;
  if (isCinematic && actualSamples === 0) {
    try {
      smaaPass = new SMAAPass();
      smaaPass.setSize(
        Math.max(1, Math.floor(safeW * pixelRatio)),
        Math.max(1, Math.floor(safeH * pixelRatio))
      );
      composer.addPass(smaaPass);
    } catch {
      smaaPass = null;
    }
  }

  const aaMode: AAAPostPipeline['aaMode'] =
    actualSamples >= 4 ? 'msaa4' : actualSamples >= 2 ? 'msaa2' : smaaPass ? 'smaa' : 'none';

  // Single-pass velocity motion blur + subtle chromatic fringe + Lift/Gamma/Gain + vignette + film grain
  const baseChromatic = isCinematic && !options.reducedMotion ? 0.0022 : 0.0;
  const gradingPass = new ShaderPass(
    createAAACinematicsShader(
      grade,
      renderSpec.grainEnabled && !options.reducedMotion,
      baseChromatic
    )
  );
  composer.addPass(gradingPass);

  return {
    active: true,
    aaMode,
    gtaoActive: gtaoPass !== null,
    composer,
    resize: (nextW: number, nextH: number) => {
      const rw = Math.max(1, Math.floor(nextW));
      const rh = Math.max(1, Math.floor(nextH));
      const pr = renderer.getPixelRatio();
      composer.setPixelRatio(pr);
      composer.setSize(rw, rh);
      if (gtaoPass) {
        gtaoPass.setSize(Math.max(1, Math.floor(rw * 0.5)), Math.max(1, Math.floor(rh * 0.5)));
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(1, Math.floor(rw / 2)), Math.max(1, Math.floor(rh / 2)));
      }
      if (smaaPass) {
        smaaPass.setSize(Math.max(1, Math.floor(rw * pr)), Math.max(1, Math.floor(rh * pr)));
      }
    },
    updateFrame: ({
      timeSec,
      velocityX,
      velocityY,
      grade: nextGrade,
      reducedMotion = false,
      flashSensitivity = false,
      anomalyIntensity = 0,
    }) => {
      const u = gradingPass.uniforms as AAACinematicsUniforms;
      u.uTime.value = timeSec;

      // Restrained velocity-based motion blur (zero under reducedMotion or Performance)
      if (reducedMotion) {
        u.uVelocity.value.set(0, 0);
        u.uGrain.value = 0;
        u.uChromatic.value = 0;
      } else {
        const vx = Math.max(-0.012, Math.min(0.012, velocityX));
        const vy = Math.max(-0.008, Math.min(0.008, velocityY));
        u.uVelocity.value.set(vx, vy);
        const targetGrain = renderSpec.grainEnabled ? (nextGrade?.grain ?? grade.grain) : 0;
        u.uGrain.value = targetGrain;
        u.uChromatic.value = isCinematic
          ? Math.min(0.0065, 0.0022 + Math.max(0, anomalyIntensity) * 0.0038)
          : Math.max(0, anomalyIntensity) * 0.0025;
      }

      if (nextGrade) {
        u.uContrast.value = nextGrade.contrast;
        u.uSaturation.value = nextGrade.saturation;
        u.uLift.value.set(nextGrade.lift[0], nextGrade.lift[1], nextGrade.lift[2]);
        u.uGamma.value.set(nextGrade.gamma[0], nextGrade.gamma[1], nextGrade.gamma[2]);
        u.uGain.value.set(nextGrade.gain[0], nextGrade.gain[1], nextGrade.gain[2]);
        u.uVignette.value = nextGrade.vignette;
      }

      if (bloomPass) {
        const baseStrength = nextGrade?.bloomStrength ?? grade.bloomStrength;
        const boost = Math.max(0, anomalyIntensity) * 0.14;
        bloomPass.strength = flashSensitivity
          ? Math.min(0.14, (baseStrength + boost) * 0.55)
          : Math.min(0.42, baseStrength + boost);
      }
    },
    render: () => {
      composer.render();
    },
    dispose: () => {
      gradingPass.dispose();
      smaaPass?.dispose();
      outputPass.dispose();
      bloomPass?.dispose();
      gtaoPass?.dispose();
      renderPass.dispose();
      composer.dispose();
      renderTarget?.dispose();
    },
  };
}
