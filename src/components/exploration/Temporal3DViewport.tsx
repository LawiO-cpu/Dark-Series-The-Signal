import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import type { GraphicsPreset, PsychologicalEventKind, TimelineEraKey, YearKey } from '../../types/game';
import type { ScenePropStates } from '../visuals/SceneAtmosphere';
import type {
  CameraDirectorState,
  CharacterKinematicsState,
  NpcEmoteState,
  NpcIdleActivity,
} from '../../types/exploration';
import { createNoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import {
  buildFallbackCanvasGradeFilter,
  createNoirEnvironmentMap,
  getGraphicsRenderSpec,
  resolveCharacterLightSpec,
  resolveLightingProfile,
  type NoirLightingProfile,
} from '../../assets/3d/lighting/lightingDirector3D';
import { createAAAPostPipeline, type AAAPostPipeline } from '../../assets/3d/lighting/aaaPostPipeline';
import {
  captureLocalReflectionProbe,
  createPracticalRectLight,
  ensureRectAreaLightInit,
  type LocalReflectionProbe,
} from '../../assets/3d/core/threeTypes';
import { type CharacterArchetypeId } from '../../assets/3d/characters/characterRig';
import {
  applyMotionTargetsToRig,
  computeContactShadowScale,
  computeInvestigatorTargets,
  computeNpcTargets,
  computeStopSettleOffset,
  createLocomotionMachineState,
  stepLocomotionStateMachine,
} from '../../assets/3d/animations/locomotionBlender';
import {
  createUnifiedCharacterAsset,
  tryUpgradeCharacterAssetWithGltf,
  type GltfCharacterInstance,
  type UnifiedCharacterAssetHandle,
} from '../../assets/3d/animations/gltfClipAdapter';
import { buildEpisodeScene3D, type UnifiedScene3DHandle } from '../../assets/3d/environments/episodeScenes3D';
import {
  computeTemporalMorphState,
  ERA_VISUAL_CONDITIONS,
} from '../../assets/3d/environments/temporalMorph3D';
import {
  groundHeightAt,
  threeDToWorldPct,
  worldPctTo3D,
  WORLD_X_SCALE,
  WORLD_Z_DEPTH,
} from '../../assets/3d/environments/worldCoords3D';
import { isSoftwareWebGL } from '../../utils/webglLifecycle';
import { updateInteriorAmbientMotion } from '../../assets/3d/environments/roomProps3D';
import {
  applyCameraDeadZone,
  classifyProjectedNdc,
  computeAdaptiveCameraFrame,
  computeCameraCompositionTarget,
  type ProjectedAnchorResult,
} from '../../logic/cameraDirectorProfiles';

export interface PhotoModeCameraConfig {
  active: boolean;
  /** Strictly clamped [-2.2, 2.2] so players cannot peek behind unfinished geometry */
  panX: number;
  /** Strictly clamped [-0.5, 0.9] */
  panY: number;
  /** Strictly clamped [0.85, 1.85] */
  zoom: number;
  /** Renderer tone-mapping exposure [0.6, 1.5] */
  exposure: number;
}

export interface Temporal3DViewportHandle {
  /**
   * Captures the live 3D scene using a transient WebGLRenderTarget
   * so we never need permanent preserveDrawingBuffer on the main canvas.
   */
  capturePhotoFrame: (opts?: {
    maxWidth?: number;
    cssFilter?: string;
    tintRgba?: string;
    cropRatio?: number | null;
  }) => string | null;
}

export interface ProjectedStageAnchors {
  playerHead: ProjectedAnchorResult | null;
  npcHead: ProjectedAnchorResult | null;
  puzzle: ProjectedAnchorResult | null;
  goalRing: ProjectedAnchorResult | null;
  hotspots: Record<string, ProjectedAnchorResult>;
  props: Record<string, ProjectedAnchorResult>;
  exits: Record<string, ProjectedAnchorResult>;
}

export interface Temporal3DViewportProps {
  episodeId: string;
  roomId: string;
  locationId?: string;
  year: YearKey;
  graphicsPreset: GraphicsPreset;
  kinematics: CharacterKinematicsState;
  cameraDirector: CameraDirectorState;
  aimWorld: { x: number; y: number };
  flashlightOn: boolean;
  radioOpen: boolean;
  cameraModeActive?: boolean;
  cassetteOpen?: boolean;
  radioNear866: boolean;
  carrierResonanceActive: boolean;
  hasRadio: boolean;
  hasToken: boolean;
  inspectedIds: string[];
  propStates?: ScenePropStates;
  cruiserVisible: boolean;
  showNpc: boolean;
  speakerId: string | null;
  npcAnchor: { x: number; depth: number } | null;
  npcFacingLeft: boolean;
  npcEmote: NpcEmoteState;
  npcIdleActivity?: NpcIdleActivity;
  npcLookYaw?: number;
  npcLookPitch?: number;
  npcAnomalyFlinch?: number;
  dialogueOpen: boolean;
  dialogueFinished: boolean;
  puzzleAnchor: { x: number; depth: number };
  puzzleSolved: boolean;
  exits: { id: string; side: 'left' | 'right' | 'interior'; x: number; depth: number }[];
  goalPoint: { x: number; depth: number } | null;
  anomalyIntensity: number;
  activeAnomalyKind?: PsychologicalEventKind | null;
  temporalCompareEra?: TimelineEraKey | null;
  cycleCount?: number;
  tensionLevel?: number;
  dialogueBeat?: number;
  presentEvidencePulse?: boolean;
  evidenceReaction?: 'match' | 'guarded' | 'anachronism' | null;
  reflectivePauseActive?: boolean;
  thunderPulse?: number;
  reducedMotion: boolean;
  flashSensitivity: boolean;
  cinematicCamera?: boolean;
  cameraStability?: boolean;
  highVisibility?: boolean;
  nearbyInteractionPoints?: { x: number; depth: number; priority?: number }[];
  discoveryTarget?: { x: number; depth: number } | null;
  paused: boolean;
  photoMode?: PhotoModeCameraConfig | null;
  onWebGlStatusChange: (active: boolean) => void;
  onProjectedAnchors?: (anchors: ProjectedStageAnchors) => void;
  onGroundClick?: (xPct: number, depth: number, isDoubleClick: boolean) => void;
  onAimWorldChange?: (xPct: number, viewYPct: number) => void;
}


const _projVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _intersectPt = new THREE.Vector3();
const _torchPos = new THREE.Vector3();
const _torchTargetPos = new THREE.Vector3();
const _torchDir = new THREE.Vector3();
const _tmpAnchorPos = new THREE.Vector3();
const _fogSrcCol = new THREE.Color();
const _fogDstCol = new THREE.Color();
const _nearbyXs: number[] = [];

function createSoftRadialGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 244, 210, 0.95)');
  grad.addColorStop(0.24, 'rgba(255, 224, 152, 0.52)');
  grad.addColorStop(0.58, 'rgba(255, 198, 108, 0.16)');
  grad.addColorStop(1.0, 'rgba(255, 180, 90, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function projectToViewportPct(
  objPos: THREE.Vector3,
  cam: THREE.PerspectiveCamera
): ProjectedAnchorResult | null {
  _projVec.copy(objPos).project(cam);
  if (!Number.isFinite(_projVec.x) || !Number.isFinite(_projVec.y) || !Number.isFinite(_projVec.z)) {
    return null;
  }
  return classifyProjectedNdc(_projVec.x, _projVec.y, _projVec.z);
}

function resolveArchetype(id: string | null): CharacterArchetypeId {
  if (
    id === 'investigator' ||
    id === 'voss' ||
    id === 'maren' ||
    id === 'emil' ||
    id === 'hannah' ||
    id === 'daniel' ||
    id === 'lukas' ||
    id === 'jonas' ||
    id === 'operator'
  ) {
    return id;
  }
  return 'voss';
}

export const Temporal3DViewport = forwardRef<Temporal3DViewportHandle, Temporal3DViewportProps>(
  function Temporal3DViewport(props, ref) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const latestPropsRef = useRef<Temporal3DViewportProps>(props);
    latestPropsRef.current = props;

    const sceneBundleRef = useRef<{
      scene: THREE.Scene;
      renderer: THREE.WebGLRenderer;
      camera: THREE.PerspectiveCamera;
      canvas: HTMLCanvasElement;
      roomId: string;
      walkableMeshes: THREE.Object3D[];
      postPipeline: AAAPostPipeline;
      profile: NoirLightingProfile;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      capturePhotoFrame: (opts) => {
        const bundle = sceneBundleRef.current;
        if (!bundle) return null;
        const { scene, renderer, camera, postPipeline, profile } = bundle;
        const srcW = Math.max(1, renderer.domElement.width || 960);
        const srcH = Math.max(1, renderer.domElement.height || 540);
        const capW = Math.min(srcW, opts?.maxWidth ?? 1920);
        const capH = Math.max(1, Math.round((capW * srcH) / srcW));

        let rt: THREE.WebGLRenderTarget | null = null;
        try {
          const prevExposure = renderer.toneMappingExposure;
          if (latestPropsRef.current.photoMode?.active) {
            renderer.toneMappingExposure = THREE.MathUtils.clamp(
              latestPropsRef.current.photoMode.exposure,
              0.6,
              1.5
            );
          }

          const rawCanvas = document.createElement('canvas');
          rawCanvas.width = capW;
          rawCanvas.height = capH;
          const rCtx = rawCanvas.getContext('2d');
          if (!rCtx) {
            renderer.toneMappingExposure = prevExposure;
            return null;
          }

          let usedComposer = false;
          if (postPipeline.active) {
            // Render crisp zero-velocity HDR composer frame (preserves bloom, ACESFilmicToneMapping, SMAA & Noir grade)
            postPipeline.updateFrame({
              timeSec: 0,
              velocityX: 0,
              velocityY: 0,
              grade: profile.grade,
              reducedMotion: latestPropsRef.current.reducedMotion,
              flashSensitivity: latestPropsRef.current.flashSensitivity,
              anomalyIntensity: latestPropsRef.current.anomalyIntensity,
            });
            postPipeline.render();
            rCtx.drawImage(renderer.domElement, 0, 0, srcW, srcH, 0, 0, capW, capH);
            usedComposer = true;
          } else {
            // Performance / software WebGL fallback: transient offscreen render target + calibrated Canvas2D grade
            rt = new THREE.WebGLRenderTarget(capW, capH, {
              format: THREE.RGBAFormat,
              type: THREE.UnsignedByteType,
              minFilter: THREE.LinearFilter,
              magFilter: THREE.LinearFilter,
            });
            const prevTarget = renderer.getRenderTarget();
            renderer.setRenderTarget(rt);
            renderer.render(scene, camera);
            const pixels = new Uint8Array(capW * capH * 4);
            renderer.readRenderTargetPixels(rt, 0, 0, capW, capH, pixels);
            renderer.setRenderTarget(prevTarget);

            const imgData = rCtx.createImageData(capW, capH);
            for (let y = 0; y < capH; y++) {
              const srcRow = (capH - 1 - y) * capW * 4;
              const dstRow = y * capW * 4;
              imgData.data.set(pixels.subarray(srcRow, srcRow + capW * 4), dstRow);
            }
            rCtx.putImageData(imgData, 0, 0);
          }

          renderer.toneMappingExposure = prevExposure;

          // Apply optional crop + calibrated live-gameplay grading + user Photo Mode filter
          const ratio = opts?.cropRatio ?? null;
          let sx = 0;
          let sy = 0;
          let sw = capW;
          let sh = capH;
          if (ratio && ratio > 0) {
            const curRatio = capW / capH;
            if (curRatio > ratio) {
              sw = Math.round(capH * ratio);
              sx = Math.round((capW - sw) / 2);
            } else {
              sh = Math.round(capW / ratio);
              sy = Math.round((capH - sh) / 2);
            }
          }

          const outCanvas = document.createElement('canvas');
          outCanvas.width = sw;
          outCanvas.height = sh;
          const oCtx = outCanvas.getContext('2d');
          if (!oCtx) return null;

          const fallbackGrade = !usedComposer ? buildFallbackCanvasGradeFilter(profile.grade) : null;
          const combinedFilter = [fallbackGrade?.cssFilter, opts?.cssFilter].filter(Boolean).join(' ').trim();
          if (combinedFilter) {
            try {
              oCtx.filter = combinedFilter;
            } catch {
              // Filter fallback
            }
          }
          oCtx.drawImage(rawCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
          oCtx.filter = 'none';

          if (fallbackGrade && fallbackGrade.vignetteOpacity > 0.01) {
            const grad = oCtx.createRadialGradient(
              sw * 0.5,
              sh * 0.5,
              Math.min(sw, sh) * 0.24,
              sw * 0.5,
              sh * 0.5,
              Math.max(sw, sh) * 0.72
            );
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, `rgba(0,0,0,${fallbackGrade.vignetteOpacity.toFixed(3)})`);
            oCtx.fillStyle = grad;
            oCtx.fillRect(0, 0, sw, sh);
          }

          if (opts?.tintRgba) {
            oCtx.fillStyle = opts.tintRgba;
            oCtx.fillRect(0, 0, sw, sh);
          }

          const dataUrl = outCanvas.toDataURL('image/png');
          rawCanvas.width = 0;
          rawCanvas.height = 0;
          outCanvas.width = 0;
          outCanvas.height = 0;
          return dataUrl;
        } catch {
          return null;
        } finally {
          if (rt) rt.dispose();
        }
      },
    }), []);

  const lastGroundClickRef = useRef<{ time: number; xPct: number }>({ time: 0, xPct: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    const isSoftwareGl = isSoftwareWebGL();

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      latestPropsRef.current.onWebGlStatusChange(false);
      return;
    }

    const activePreset = latestPropsRef.current.graphicsPreset;
    const renderSpec = getGraphicsRenderSpec(activePreset, isSoftwareGl);
    const allowShadows = renderSpec.allowShadows;
    const initEp = latestPropsRef.current.episodeId;
    const initRoom = latestPropsRef.current.roomId;
    const initYear = latestPropsRef.current.year;
    const lightingProfile = resolveLightingProfile(initEp, initRoom, initYear);
    const baseExposure = lightingProfile.grade.exposure;
    const baseFogDensity = lightingProfile.fog.density * renderSpec.fogScale;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderSpec.maxDpr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = baseExposure;
    renderer.shadowMap.enabled = allowShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Custom atmospheric PMREM environment probe calibrated to the room's sky/sodium/cool bounce cards
    const envProbe = createNoirEnvironmentMap(renderer, lightingProfile);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(lightingProfile.fog.colorHex);
    scene.fog = new THREE.FogExp2(lightingProfile.fog.colorHex, baseFogDensity);
    scene.environment = envProbe.texture;
    scene.environmentIntensity = lightingProfile.envProbe.intensity * renderSpec.envIntensityScale;

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), renderSpec.anisotropyCap);
    const mats = createNoirMaterialLibrary(initYear, maxAniso, {
      allowTransmission: renderSpec.allowTransmission,
      envIntensityScale: renderSpec.envIntensityScale,
    });

    const scene3D: UnifiedScene3DHandle = buildEpisodeScene3D({
      episodeId: initEp,
      roomId: initRoom,
      year: initYear,
      mats,
      maxAnisotropy: maxAniso,
      graphicsPreset: activePreset,
      castShadows: allowShadows,
      inspectedIds: latestPropsRef.current.inspectedIds,
      puzzleAnchor: latestPropsRef.current.puzzleAnchor,
      exits: latestPropsRef.current.exits,
    });
    scene.add(scene3D.root);

    const baseCamFov = scene3D.cameraHint?.fov ?? 34;
    const camera = new THREE.PerspectiveCamera(baseCamFov, width / Math.max(1, height), 0.1, 80);

    // Cinematic Lighting Director Rig: motivated Key + Fill + Silhouette Rim + Hemi + Subtle Ambient + Brass Flashlight
    const ambientLight = new THREE.AmbientLight(
      lightingProfile.ambient.colorHex,
      lightingProfile.ambient.intensity
    );
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(
      lightingProfile.hemi.skyHex,
      lightingProfile.hemi.groundHex,
      lightingProfile.hemi.intensity
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      lightingProfile.key.colorHex,
      lightingProfile.key.intensity
    );
    keyLight.position.set(
      lightingProfile.key.position[0],
      lightingProfile.key.position[1],
      lightingProfile.key.position[2]
    );
    keyLight.castShadow = allowShadows;
    keyLight.shadow.mapSize.set(renderSpec.shadowMapSize, renderSpec.shadowMapSize);
    keyLight.shadow.camera.left = -lightingProfile.shadow.frustumHalfW;
    keyLight.shadow.camera.right = lightingProfile.shadow.frustumHalfW;
    keyLight.shadow.camera.top = lightingProfile.shadow.frustumHalfH;
    keyLight.shadow.camera.bottom = -lightingProfile.shadow.frustumHalfH;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.bias = lightingProfile.shadow.bias;
    keyLight.shadow.normalBias = lightingProfile.shadow.normalBias;
    keyLight.shadow.radius = lightingProfile.shadow.radius;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(
      lightingProfile.fill.colorHex,
      lightingProfile.fill.intensity
    );
    fillLight.position.set(
      lightingProfile.fill.position[0],
      lightingProfile.fill.position[1],
      lightingProfile.fill.position[2]
    );
    fillLight.castShadow = false;
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(
      lightingProfile.rim.colorHex,
      lightingProfile.rim.intensity
    );
    rimLight.position.set(
      lightingProfile.rim.position[0],
      lightingProfile.rim.position[1],
      lightingProfile.rim.position[2]
    );
    rimLight.castShadow = false;
    scene.add(rimLight);

    const torchLight = new THREE.SpotLight(0xfff0c7, 24, 16, 0.44, 0.62, 1.4);
    torchLight.castShadow = false;
    scene.add(torchLight);
    scene.add(torchLight.target);

    // Subtle volumetric incandescent flashlight cone (narrow apex at origin z=0, wide mouth at z=1)
    const torchConeGeo = new THREE.CylinderGeometry(0.92, 0.036, 1.0, 20, 1, true);
    torchConeGeo.translate(0, 0.5, 0);
    torchConeGeo.rotateX(Math.PI / 2);
    const torchConeMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffe1a4) },
        uOpacity: { value: 0.135 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float startFade = smoothstep(0.0, 0.05, vUv.y);
          float axialFade = pow(max(0.0, 1.0 - vUv.y), 1.85);
          float edgeSoft = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.35);
          float alpha = startFade * axialFade * edgeSoft * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const torchConeMesh = new THREE.Mesh(torchConeGeo, torchConeMat);
    torchConeMesh.name = 'flashlight_volumetric_cone';
    torchConeMesh.visible = false;
    torchConeMesh.renderOrder = 14;
    scene.add(torchConeMesh);

    const torchGlowTex = createSoftRadialGlowTexture();
    const torchCoronaMat = new THREE.SpriteMaterial({
      map: torchGlowTex ?? undefined,
      color: 0xffe8b5,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const torchCorona = new THREE.Sprite(torchCoronaMat);
    torchCorona.scale.set(0.32, 0.32, 1);
    torchCorona.visible = false;
    torchCorona.renderOrder = 15;
    scene.add(torchCorona);

    const torchGroundGeo = new THREE.CircleGeometry(1.0, 20);
    torchGroundGeo.rotateX(-Math.PI / 2);
    const torchGroundMat = new THREE.MeshBasicMaterial({
      map: torchGlowTex ?? undefined,
      color: 0xffdea0,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const torchGroundPool = new THREE.Mesh(torchGroundGeo, torchGroundMat);
    torchGroundPool.visible = false;
    torchGroundPool.renderOrder = 4;
    scene.add(torchGroundPool);

    // Dedicated Character Renaissance lighting rig (soft face-fill + subtle edge rim; zero shadows, zero plastic glare)
    const charLightSpec = lightingProfile.characterLight ?? resolveCharacterLightSpec(lightingProfile);
    const charKeyFillLight = new THREE.PointLight(
      charLightSpec.fillColorHex,
      charLightSpec.fillIntensity,
      charLightSpec.fillDistance,
      1.6
    );
    charKeyFillLight.castShadow = false;
    scene.add(charKeyFillLight);

    const charRimLight = new THREE.PointLight(
      charLightSpec.rimColorHex,
      charLightSpec.rimIntensity,
      charLightSpec.rimDistance,
      1.7
    );
    charRimLight.castShadow = false;
    scene.add(charRimLight);

    // Optional practical RectAreaLight for Orbit Arcade CRT screens (real-GPU Balanced/Cinematic only)
    const practicalRectLights: THREE.RectAreaLight[] = [];
    if (!isSoftwareGl && renderer.capabilities.isWebGL2 && activePreset !== 'performance') {
      ensureRectAreaLightInit();
      scene3D.root.traverse((obj) => {
        if (practicalRectLights.length >= 2) return;
        if (obj.name.startsWith('arcade_cab')) {
          const wp = new THREE.Vector3();
          obj.getWorldPosition(wp);
          const crtLight = createPracticalRectLight({
            color: 0x7ae6db,
            intensity: activePreset === 'cinematic' ? 2.4 : 1.6,
            width: 0.72,
            height: 0.54,
            position: new THREE.Vector3(wp.x, wp.y + 1.38, wp.z + 0.42),
            lookAt: new THREE.Vector3(wp.x, wp.y + 0.9, wp.z + 2.8),
            name: `${obj.name}_crt_area_light`,
          });
          scene.add(crtLight);
          practicalRectLights.push(crtLight);
        }
      });
    }

    // Shared AAA HDR Post-Processing Pipeline (HalfFloat HDR + MSAA + optional GTAO + selective bloom + ACES + velocity motion blur)
    const postPipeline = createAAAPostPipeline(renderer, scene, camera, {
      width,
      height,
      grade: lightingProfile.grade,
      renderSpec,
      reducedMotion: latestPropsRef.current.reducedMotion,
      flashSensitivity: latestPropsRef.current.flashSensitivity,
      isSoftwareWebGL: isSoftwareGl,
    });

    // Build Investigator via Unified Procedural + GLB Character Asset Provider
    const playerAsset: UnifiedCharacterAssetHandle = createUnifiedCharacterAsset({
      archetype: 'investigator',
      year: initYear,
      mats,
      contactShadowTex: scene3D.backdrops.contactShadowTexture,
      castShadow: allowShadows,
      quality: activePreset,
    });
    const playerRig = playerAsset.rig;
    const initPlayer3 = worldPctTo3D(
      latestPropsRef.current.kinematics.x,
      latestPropsRef.current.kinematics.depth,
      initRoom
    );
    playerRig.root.position.set(initPlayer3.x, initPlayer3.y, initPlayer3.z);
    scene.add(playerRig.root);

    // Optional glTF skeletal clip override (no-op / zero 404s when no asset URL is registered)
    let playerGltf: GltfCharacterInstance | null = null;
    void tryUpgradeCharacterAssetWithGltf(playerAsset, {
      castShadow: allowShadows,
      isCancelled: () => disposed,
      onAttached: (inst) => {
        playerGltf = inst;
        scene.add(inst.scene);
      },
    });

    // Build Primary NPC via Unified Provider (hot-swapped if speakerId archetype changes — NO full scene rebuild!)
    let currentNpcArchetype: CharacterArchetypeId = resolveArchetype(latestPropsRef.current.speakerId);
    let npcAsset: UnifiedCharacterAssetHandle = createUnifiedCharacterAsset({
      archetype: currentNpcArchetype,
      year: initYear,
      mats,
      contactShadowTex: scene3D.backdrops.contactShadowTexture,
      isEcho: currentNpcArchetype === 'operator',
      castShadow: allowShadows,
      quality: activePreset,
    });
    let npcRig = npcAsset.rig;
    let npcGltf: GltfCharacterInstance | null = null;
    let npcSwapGen = 0;
    const attachNpcGltfUpgrade = (asset: UnifiedCharacterAssetHandle, gen: number) => {
      void tryUpgradeCharacterAssetWithGltf(asset, {
        castShadow: allowShadows,
        isCancelled: () => disposed || gen !== npcSwapGen,
        onAttached: (inst) => {
          npcGltf = inst;
          inst.scene.visible = npcRig.root.visible;
          inst.scene.position.copy(npcRig.root.position);
          inst.scene.rotation.y = npcRig.root.rotation.y;
          scene.add(inst.scene);
        },
      });
    };
    scene.add(npcRig.root);
    attachNpcGltfUpgrade(npcAsset, npcSwapGen);

    // Optional Secondary NPC (for dual-presence climax in Origin Chamber s3e5)
    let secondaryNpcAsset: UnifiedCharacterAssetHandle | null = null;
    let secondaryNpcRig: UnifiedCharacterAssetHandle['rig'] | null = null;
    let secondaryNpcGltf: GltfCharacterInstance | null = null;
    if (scene3D.secondaryNpcAnchor) {
      const secId = resolveArchetype(scene3D.secondaryNpcAnchor.speakerId);
      secondaryNpcAsset = createUnifiedCharacterAsset({
        archetype: secId,
        year: latestPropsRef.current.year,
        mats,
        contactShadowTex: scene3D.backdrops.contactShadowTexture,
        isEcho: secId === 'operator',
        castShadow: allowShadows,
        quality: activePreset,
      });
      secondaryNpcRig = secondaryNpcAsset.rig;
      const sec3 = worldPctTo3D(scene3D.secondaryNpcAnchor.x, scene3D.secondaryNpcAnchor.depth, initRoom);
      secondaryNpcRig.root.position.set(sec3.x, sec3.y, sec3.z);
      scene.add(secondaryNpcRig.root);
      const secAssetRef = secondaryNpcAsset;
      const secRigRef = secondaryNpcRig;
      void tryUpgradeCharacterAssetWithGltf(secAssetRef, {
        castShadow: allowShadows,
        isCancelled: () => disposed,
        onAttached: (inst) => {
          secondaryNpcGltf = inst;
          inst.scene.position.copy(secRigRef.root.position);
          inst.scene.rotation.y = secRigRef.root.rotation.y;
          scene.add(inst.scene);
        },
      });
    }

    // Goal waypoint ring mesh on ground
    const goalGeo = new THREE.RingGeometry(0.18, 0.25, 16);
    goalGeo.rotateX(-Math.PI / 2);
    const goalMat = new THREE.MeshBasicMaterial({
      color: 0xeab867,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });
    const goalRingMesh = new THREE.Mesh(goalGeo, goalMat);
    goalRingMesh.visible = false;
    scene.add(goalRingMesh);

    // Contoured invisible 3D walkable-surface collision proxy for accurate slope raycasting
    const walkSpanX = 104 * WORLD_X_SCALE;
    const walkSpanZ = 1.15 * WORLD_Z_DEPTH;
    const walkGeo = new THREE.PlaneGeometry(walkSpanX, walkSpanZ, 40, 12);
    walkGeo.rotateX(-Math.PI / 2);
    const walkPos = walkGeo.attributes.position;
    for (let i = 0; i < walkPos.count; i += 1) {
      const vx = walkPos.getX(i);
      const vz = walkPos.getZ(i);
      walkPos.setY(i, groundHeightAt(vx, vz, initRoom));
    }
    walkGeo.computeVertexNormals();
    const walkMat = new THREE.MeshBasicMaterial({
      visible: false,
      side: THREE.DoubleSide,
    });
    const walkableProxyMesh = new THREE.Mesh(walkGeo, walkMat);
    walkableProxyMesh.name = 'walkable_surface_proxy';
    walkableProxyMesh.userData.walkableSurface = true;
    scene.add(walkableProxyMesh);

    const walkableMeshes: THREE.Object3D[] = [walkableProxyMesh];
    scene3D.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.userData?.walkableSurface) {
        walkableMeshes.push(obj);
      }
    });

    sceneBundleRef.current = {
      scene,
      renderer,
      camera,
      canvas: renderer.domElement,
      roomId: initRoom,
      walkableMeshes,
      postPipeline,
      profile: lightingProfile,
    };

    const startCamX = (latestPropsRef.current.cameraDirector.x - 50) * 0.28;
    const baseCamY = scene3D.cameraHint?.camY ?? 2.15;
    const baseZDist = scene3D.cameraHint?.zDist ?? 10.6;
    const baseLookY = scene3D.cameraHint?.lookY ?? 1.05;
    camera.position.set(startCamX, baseCamY, baseZDist);
    camera.lookAt(startCamX, baseLookY, -0.35);

    // One-shot localized CubeCamera reflection probe on real-GPU WebGL2 Cinematic mode (zero per-frame cost)
    let localReflectionProbe: LocalReflectionProbe | null = null;
    if (!isSoftwareGl && renderer.capabilities.isWebGL2 && activePreset === 'cinematic') {
      localReflectionProbe = captureLocalReflectionProbe(
        renderer,
        scene,
        new THREE.Vector3(startCamX, 1.55, 0.25),
        { resolution: 128, near: 0.3, far: 85, exclude: [playerRig.root] }
      );
      if (localReflectionProbe) {
        scene.environment = localReflectionProbe.texture;
      }
    }

    // Pre-compile scene shaders before first tick so transitions never hitch on GPU compile
    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Ignore shader precompile failure on restricted drivers
      }
    }

    // Subtle cinematic fade-in on room arrival (skipped when reducedMotion is active)
    const canvasEl = renderer.domElement;
    if (!latestPropsRef.current.reducedMotion) {
      canvasEl.style.opacity = '0';
      canvasEl.style.transition = 'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)';
      window.requestAnimationFrame(() => {
        if (!disposed) canvasEl.style.opacity = '1';
      });
    } else {
      canvasEl.style.opacity = '1';
      canvasEl.style.transition = 'none';
    }

    latestPropsRef.current.onWebGlStatusChange(true);

    let lastAnchorSig = '';
    let forceAnchorReproject = true;
    let lastAnchorTimeMs = 0;
    let lastProjCamX = startCamX;
    let lastProjPlayerX = initPlayer3.x;
    let prevCamX = startCamX;
    let prevCamY = baseCamY;
    let smoothVelX = 0;
    let smoothVelY = 0;

    const resizeObs = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        postPipeline.resize(w, h);
        lastAnchorSig = '';
        forceAnchorReproject = true;
      }
    });
    resizeObs.observe(container);

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      latestPropsRef.current.onWebGlStatusChange(false);
    };
    const handleContextRestored = () => {
      latestPropsRef.current.onWebGlStatusChange(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    let rafId = 0;
    let softwareTimerId: number | null = null;
    let elapsed = 0;
    let morphWeight = 0;
    let prevPlayerSpeed = 0;
    let prevPlayerX = initPlayer3.x;
    let prevPlayerZ = initPlayer3.z;
    let playerLocoState = createLocomotionMachineState();
    let trackedCamX = startCamX;
    let establishingRemaining =
      latestPropsRef.current.reducedMotion ||
      latestPropsRef.current.cameraStability ||
      !(latestPropsRef.current.cinematicCamera ?? true)
        ? 0
        : 1.75;
    const gl = renderer.getContext();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
      try {
        const gl2 = gl as WebGL2RenderingContext;
        if (typeof gl2.fenceSync === 'function') {
          const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl2.flush();
            gl2.deleteSync(sync);
          }
        }
      } catch {
        // Ignore fence fallback
      }
      softwareTimerId = window.setTimeout(cb, 24);
    };

    const frameTimer = new THREE.Timer();
    if (typeof document !== 'undefined') {
      frameTimer.connect(document);
    }

    const tick = () => {
      if (disposed) return;
      frameTimer.update();
      const dt = Math.min(0.05, Math.max(0.001, frameTimer.getDelta()));

      const p = latestPropsRef.current;
      const photoActive = Boolean(p.photoMode?.active);
      if (p.paused && !photoActive) {
        afterDraw(tick);
        return;
      }
      if (!photoActive) {
        elapsed += dt;
      }

      // 1. Investigator Rig
      const p3 = worldPctTo3D(p.kinematics.x, p.kinematics.depth, p.roomId);
      playerRig.root.position.x = THREE.MathUtils.damp(playerRig.root.position.x, p3.x, 16, dt);
      playerRig.root.position.z = THREE.MathUtils.damp(playerRig.root.position.z, p3.z, 16, dt);
      playerRig.root.position.y = THREE.MathUtils.damp(playerRig.root.position.y, p3.y, 16, dt);

      const aim3 = worldPctTo3D(
        p.aimWorld.x,
        Math.max(0.1, Math.min(0.9, (p.aimWorld.y - 68) / 20 + 0.5)),
        p.roomId
      );
      const dirSign = p.kinematics.facing === 'right' ? 1 : -1;
      // Map screen aim Y relative to investigator shoulder height (~54%) so sweeping mouse up/down raises/lowers torch naturally
      const rawRelY = (54 - p.aimWorld.y) / 48;
      const aimPitchRad = THREE.MathUtils.clamp(rawRelY * 0.68, -0.58, 0.52);

      // Derive real 3D character displacement speed before stepping the locomotion state machine
      const frameDisp = Math.hypot(
        playerRig.root.position.x - prevPlayerX,
        playerRig.root.position.z - prevPlayerZ
      );
      prevPlayerX = playerRig.root.position.x;
      prevPlayerZ = playerRig.root.position.z;
      const currentPlayerSpeed =
        typeof p.kinematics.actualSpeedMps === 'number'
          ? p.kinematics.actualSpeedMps
          : frameDisp / dt;

      const activePose = p.presentEvidencePulse
        ? 'present_evidence'
        : p.cameraModeActive
        ? 'camera'
        : p.reflectivePauseActive && !p.kinematics.isMoving
        ? 'reflective_pause'
        : p.kinematics.pose;

      playerLocoState = stepLocomotionStateMachine(
        playerLocoState,
        {
          pose: activePose,
          actualSpeedMps: currentPlayerSpeed,
          stridePhase: p.kinematics.stridePhase,
          isConversing: p.dialogueOpen && !p.kinematics.isMoving,
          isOperating: activePose === 'operate',
          movementActive: p.kinematics.isMoving,
          reducedMotion: p.reducedMotion,
        },
        dt
      );

      const playerTargets = computeInvestigatorTargets({
        pose: activePose,
        stridePhase: p.kinematics.stridePhase,
        breathPhase: p.kinematics.breathPhase,
        flashlightOn: p.flashlightOn,
        aimPitchRad,
        aimYawRad: THREE.MathUtils.clamp(((aim3.z - p3.z) / 3.0) * dirSign, -0.42, 0.42),
        actualSpeedMps: currentPlayerSpeed,
        terrain: {
          worldX: p3.x,
          worldZ: p3.z,
          groundY: p3.y,
          facing: p.kinematics.facing,
          roomId: p.roomId,
        },
        reducedMotion: p.reducedMotion,
        anomalyShake: p.anomalyIntensity > 0 ? Math.sin(elapsed * 5.5) * 0.4 : 0,
        tensionLevel: p.tensionLevel ?? 0,
        archetype: 'investigator',
        locomotionState: playerLocoState,
        timeSec: elapsed,
        anomalyIntensity: p.anomalyIntensity,
      });

      const settle = computeStopSettleOffset(prevPlayerSpeed, currentPlayerSpeed, p.reducedMotion);
      prevPlayerSpeed = THREE.MathUtils.damp(prevPlayerSpeed, currentPlayerSpeed, 9, dt);
      playerTargets.torsoPitch += settle.pitchImpulse;
      playerTargets.pelvisY -= settle.pelvisDip;

      const showEvidenceNow = Boolean(p.presentEvidencePulse) || activePose === 'present_evidence';
      const showCameraNow = !showEvidenceNow && Boolean(p.cameraModeActive);
      const showCassetteNow = !showEvidenceNow && !showCameraNow && !p.radioOpen && Boolean(p.cassetteOpen);
      const showRadioNow = !showEvidenceNow && !showCameraNow && !showCassetteNow && (activePose === 'radio' || p.radioOpen);
      const showToolNow = !showEvidenceNow && !showCameraNow && !showCassetteNow && !showRadioNow && activePose === 'operate';
      applyMotionTargetsToRig(playerRig, playerTargets, dt, p.kinematics.facing, {
        showFlashlight:
          !showEvidenceNow &&
          !showCameraNow &&
          !showCassetteNow &&
          !showRadioNow &&
          !showToolNow &&
          activePose !== 'pickup' &&
          activePose !== 'reflective_pause',
        flashlightOn: p.flashlightOn,
        aimPitchRad,
        showRadio: showRadioNow,
        showEvidenceProp: showEvidenceNow,
        showCamera: showCameraNow,
        showCassette: showCassetteNow,
        showTool: showToolNow,
      });

      const shadowCfg = computeContactShadowScale(activePose, playerLocoState.supportPhase);
      playerRig.contactShadow.scale.set(
        THREE.MathUtils.damp(playerRig.contactShadow.scale.x, shadowCfg.sx, 10, dt),
        THREE.MathUtils.damp(playerRig.contactShadow.scale.y, shadowCfg.sz, 10, dt),
        1
      );
      if (playerRig.contactShadow.material instanceof THREE.MeshBasicMaterial) {
        playerRig.contactShadow.material.opacity = THREE.MathUtils.damp(
          playerRig.contactShadow.material.opacity,
          shadowCfg.opacity,
          10,
          dt
        );
      }

      if (playerGltf) {
        playerGltf.scene.position.copy(playerRig.root.position);
        playerGltf.scene.rotation.y = playerRig.root.rotation.y;
        const speedScale = playerLocoState.currentState === 'brisk' ? 1.25 : 1.0;
        playerGltf.update(playerLocoState.currentState, dt, speedScale);
      }

      const torchVisibleInHand = playerRig.flashlightProp.visible && p.flashlightOn;
      if (torchVisibleInHand) {
        // Update only the flashlight ancestor chain instead of traversing every bone & mesh in the rig
        playerRig.root.updateWorldMatrix(true, false);
        playerRig.pelvis.updateWorldMatrix(false, false);
        playerRig.torso.updateWorldMatrix(false, false);
        playerRig.rightShoulder.updateWorldMatrix(false, false);
        playerRig.rightElbow.updateWorldMatrix(false, false);
        playerRig.rightHandSocket.updateWorldMatrix(false, false);
        playerRig.flashlightProp.updateWorldMatrix(false, false);
        playerRig.flashlightBeamOrigin.updateWorldMatrix(false, false);
        playerRig.flashlightBeamOrigin.getWorldPosition(_torchPos);
        torchLight.position.copy(_torchPos);

        // Enforce forward-hemisphere aim clamping so hovering behind the character never shines light through the torso
        const signedDx = (aim3.x - p3.x) * dirSign;
        const clampedForward = Math.max(2.0, Math.min(8.5, signedDx > 0.6 ? signedDx : 4.8));
        const swayY = p.reducedMotion
          ? 0
          : (p.kinematics.isMoving ? Math.sin(p.kinematics.stridePhase * 2) * 0.055 : Math.sin(elapsed * 1.15) * 0.02);
        const targetX = _torchPos.x + dirSign * clampedForward;
        const targetY = Math.max(0.06, _torchPos.y + Math.tan(aimPitchRad) * clampedForward + swayY);
        const targetZ = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(_torchPos.z, aim3.z, 0.55),
          _torchPos.z - 2.6,
          _torchPos.z + 2.6
        );
        _torchTargetPos.set(targetX, targetY, targetZ);
        torchLight.target.position.copy(_torchTargetPos);
        torchLight.target.updateMatrixWorld();

        // Restrained 86.6 MHz interference flicker (respects reducedMotion & flashSensitivity)
        const anomalyFlicker =
          !p.reducedMotion && !p.flashSensitivity && p.anomalyIntensity > 0.35
            ? 1 - Math.max(0, Math.sin(elapsed * 17.3) * Math.cos(elapsed * 7.1)) * 0.16 * p.anomalyIntensity
            : 1;
        torchLight.intensity = 24 * anomalyFlicker;

        _torchDir.subVectors(_torchTargetPos, _torchPos);
        const rawDist = _torchDir.length();
        const beamLen = THREE.MathUtils.clamp(rawDist, 2.2, 6.8);
        if (rawDist > 0.001) _torchDir.multiplyScalar(1 / rawDist);

        torchConeMesh.visible = true;
        torchConeMesh.position.copy(_torchPos);
        _tmpAnchorPos.copy(_torchPos).addScaledVector(_torchDir, beamLen);
        torchConeMesh.lookAt(_tmpAnchorPos);
        torchConeMesh.scale.set(1.0 + beamLen * 0.14, 1.0 + beamLen * 0.14, beamLen);
        torchConeMat.uniforms.uOpacity.value = (isSoftwareGl ? 0.085 : 0.135) * anomalyFlicker;

        torchCorona.visible = Boolean(torchGlowTex);
        torchCorona.position.copy(_torchPos);
        torchCoronaMat.opacity = 0.62 * anomalyFlicker;

        // Wet asphalt specular hotspot when the flashlight tilts downward toward the ground plane
        if (torchGlowTex && _torchDir.y < -0.05) {
          const groundY = groundHeightAt(_torchPos.x, _torchPos.z, p.roomId);
          const tHit = (groundY - _torchPos.y) / _torchDir.y;
          if (tHit > 0.5 && tHit < 9.5) {
            const hx = _torchPos.x + _torchDir.x * tHit;
            const hz = _torchPos.z + _torchDir.z * tHit;
            torchGroundPool.visible = true;
            torchGroundPool.position.set(hx, groundHeightAt(hx, hz, p.roomId) + 0.028, hz);
            const poolScale = 0.55 + tHit * 0.22;
            torchGroundPool.scale.set(poolScale, 1, poolScale * 0.72);
            torchGroundMat.opacity = THREE.MathUtils.clamp(0.32 - tHit * 0.022, 0.08, 0.3) * anomalyFlicker;
          } else {
            torchGroundPool.visible = false;
          }
        } else {
          torchGroundPool.visible = false;
        }
      } else {
        torchLight.intensity = 0;
        torchConeMesh.visible = false;
        torchCorona.visible = false;
        torchGroundPool.visible = false;
      }

      // 2. Primary NPC Rig (hot-swap archetype without rebuilding WebGL context / scene!)
      const desiredNpcArchetype = resolveArchetype(p.speakerId);
      if (desiredNpcArchetype !== currentNpcArchetype) {
        npcSwapGen += 1;
        if (npcGltf) {
          scene.remove(npcGltf.scene);
          npcGltf = null;
        }
        scene.remove(npcRig.root);
        npcAsset.dispose();
        currentNpcArchetype = desiredNpcArchetype;
        npcAsset = createUnifiedCharacterAsset({
          archetype: currentNpcArchetype,
          year: initYear,
          mats,
          contactShadowTex: scene3D.backdrops.contactShadowTexture,
          isEcho: currentNpcArchetype === 'operator',
          castShadow: allowShadows,
          quality: activePreset,
        });
        npcRig = npcAsset.rig;
        scene.add(npcRig.root);
        attachNpcGltfUpgrade(npcAsset, npcSwapGen);
      }

      let npcWorldX = p3.x;
      if (p.showNpc && p.npcAnchor && (p.episodeId !== 's1e1' || p.cruiserVisible)) {
        const n3 = worldPctTo3D(p.npcAnchor.x, p.npcAnchor.depth, p.roomId);
        npcWorldX = n3.x;
        npcRig.root.position.set(n3.x, n3.y, n3.z);
        const npcTargets = computeNpcTargets({
          emote: p.npcEmote,
          breathPhase: elapsed * 1.45,
          isTalking: p.dialogueOpen,
          isEcho: currentNpcArchetype === 'operator',
          reducedMotion: p.reducedMotion,
          idleActivity: p.npcIdleActivity,
          lookYaw: p.npcLookYaw,
          lookPitch: p.npcLookPitch,
          anomalyFlinch: p.npcAnomalyFlinch,
          archetype: currentNpcArchetype,
          dialogueBeat: p.dialogueBeat ?? 0,
          evidenceReaction: p.evidenceReaction ?? null,
          secondCycleActive: (p.cycleCount ?? 1) > 1,
          timeSec: elapsed,
          anomalyIntensity: p.anomalyIntensity,
        });
        applyMotionTargetsToRig(npcRig, npcTargets, dt, p.npcFacingLeft ? 'left' : 'right', {
          showFlashlight: false,
          showRadio: false,
          showEvidenceProp: false,
        });
        if (npcGltf) {
          npcRig.root.visible = false;
          npcGltf.scene.visible = true;
          npcGltf.scene.position.copy(npcRig.root.position);
          npcGltf.scene.rotation.y = npcRig.root.rotation.y;
          npcGltf.update(p.dialogueOpen ? 'converse' : 'idle', dt, 1);
        } else {
          npcRig.root.visible = true;
        }
      } else {
        npcRig.root.visible = false;
        if (npcGltf) npcGltf.scene.visible = false;
      }

      // Track dedicated soft Character Renaissance fill & rim lights on active player/NPC midpoint
      const focusMidX = npcRig.root.visible && p.dialogueOpen
        ? (playerRig.root.position.x + npcWorldX) * 0.5
        : playerRig.root.position.x;
      const focusZ = playerRig.root.position.z;
      const focusY = playerRig.root.position.y;
      charKeyFillLight.position.set(focusMidX + (p.kinematics.facing === 'right' ? 1.55 : -1.55), focusY + 1.95, focusZ + 2.35);
      charRimLight.position.set(focusMidX + (p.kinematics.facing === 'right' ? -1.4 : 1.4), focusY + 2.1, focusZ - 1.9);
      const radioBoost = p.radioNear866 ? 0.35 : 0;
      const torchBoost = p.flashlightOn ? 0.25 : 0;
      const anomalyBoost = p.anomalyIntensity > 0 ? p.anomalyIntensity * 0.6 : 0;
      charKeyFillLight.intensity = charLightSpec.fillIntensity + torchBoost + radioBoost * 0.4;
      charRimLight.intensity = charLightSpec.rimIntensity + radioBoost + anomalyBoost;

      // Optional Secondary NPC Rig (e.g. Operator waiting across Origin Chamber in s3e5)
      if (secondaryNpcRig && scene3D.secondaryNpcAnchor) {
        const secVisible = p.speakerId !== scene3D.secondaryNpcAnchor.speakerId;
        if (secVisible) {
          const secDx = THREE.MathUtils.clamp((p.kinematics.x - scene3D.secondaryNpcAnchor.x) / 28, -0.42, 0.42);
          const secTargets = computeNpcTargets({
            emote: p.anomalyIntensity >= 0.45 ? 'tense' : 'idle',
            breathPhase: elapsed * 1.2 + 1.4,
            isTalking: false,
            isEcho: scene3D.secondaryNpcAnchor.speakerId === 'operator',
            reducedMotion: p.reducedMotion,
            idleActivity: scene3D.secondaryNpcAnchor.speakerId === 'operator' ? 'echo_float' : 'stand',
            lookYaw: secDx * -0.65,
            anomalyFlinch: p.npcAnomalyFlinch,
            archetype: resolveArchetype(scene3D.secondaryNpcAnchor.speakerId),
            secondCycleActive: (p.cycleCount ?? 1) > 1,
            timeSec: elapsed + 1.4,
            anomalyIntensity: p.anomalyIntensity,
          });
          applyMotionTargetsToRig(secondaryNpcRig, secTargets, dt, 'left', {
            showFlashlight: false,
            showRadio: false,
            showEvidenceProp: false,
          });
          if (secondaryNpcGltf) {
            secondaryNpcRig.root.visible = false;
            secondaryNpcGltf.scene.visible = true;
            secondaryNpcGltf.scene.position.copy(secondaryNpcRig.root.position);
            secondaryNpcGltf.scene.rotation.y = secondaryNpcRig.root.rotation.y;
            secondaryNpcGltf.update('idle', dt, 1);
          } else {
            secondaryNpcRig.root.visible = true;
          }
        } else {
          secondaryNpcRig.root.visible = false;
          if (secondaryNpcGltf) secondaryNpcGltf.scene.visible = false;
        }
      }

      // 3. Goal Ring
      if (p.goalPoint) {
        const g3 = worldPctTo3D(p.goalPoint.x, p.goalPoint.depth, p.roomId);
        goalRingMesh.visible = true;
        goalRingMesh.position.set(g3.x, g3.y + 0.045, g3.z);
        if (!p.reducedMotion) {
          goalRingMesh.rotation.z = elapsed * 1.4;
        }
      } else {
        goalRingMesh.visible = false;
      }

      // 4. Temporal Morph & Environment Update
      const temporalMorph = computeTemporalMorphState({
        locationId: p.locationId ?? p.episodeId,
        nativeEra: p.year,
        targetEraOverride: p.temporalCompareEra ?? null,
        activeAnomalyKind: p.activeAnomalyKind ?? null,
        anomalyIntensity: p.anomalyIntensity,
        radioNear866: p.radioNear866,
        carrierResonanceActive: p.carrierResonanceActive,
        currentWeight: morphWeight,
        dt,
        cycleCount: p.cycleCount ?? 1,
        reducedMotion: p.reducedMotion,
        flashSensitivity: p.flashSensitivity,
      });
      morphWeight = temporalMorph.morphWeight;

      if (scene.fog instanceof THREE.FogExp2 && scene.background instanceof THREE.Color) {
        _fogSrcCol.setHex(lightingProfile.fog.colorHex);
        _fogDstCol.setHex(ERA_VISUAL_CONDITIONS[temporalMorph.targetEra].fogHex);
        _fogSrcCol.lerp(_fogDstCol, morphWeight);
        scene.fog.color.copy(_fogSrcCol);
        scene.background.copy(_fogSrcCol);
      }

      scene3D.updateEnvironment({
        timeSec: elapsed,
        dt,
        episodeId: p.episodeId,
        roomId: p.roomId,
        hasRadio: p.hasRadio,
        hasToken: p.hasToken,
        cruiserVisible: p.cruiserVisible,
        vossShaken: p.npcEmote === 'shaken',
        flashlightOn: p.flashlightOn,
        aimWorldX: p.aimWorld.x,
        aimWorldY: p.aimWorld.y,
        radioNear866: p.radioNear866,
        carrierResonanceActive: p.carrierResonanceActive,
        anomalyIntensity: p.anomalyIntensity,
        reducedMotion: p.reducedMotion,
        flashSensitivity: p.flashSensitivity,
        thunderPulse: p.thunderPulse ?? 0,
        puzzleSolved: p.puzzleSolved,
        inspectedIds: p.inspectedIds,
        propStates: p.propStates,
        temporalMorph,
        cycleCount: p.cycleCount ?? 1,
        activeAnomalyKind: p.activeAnomalyKind ?? null,
      });

      // Restrained interior window curtain drift (shared across all rooms with openings)
      updateInteriorAmbientMotion(scene3D.root, elapsed, p.reducedMotion);

      // 5. Director's Camera Composition (desktop/ultrawide/tablet/mobile portrait/landscape/establishing/two-shot/discovery)
      const cinematicOn = p.cinematicCamera ?? true;
      const stableCam = Boolean(p.cameraStability) || !cinematicOn;
      // Cancel establishing shot immediately on movement, interaction, dialogue, or photo mode so controls stay crisp
      if (
        establishingRemaining > 0 &&
        (p.kinematics.isMoving || p.dialogueOpen || Boolean(p.presentEvidencePulse) || photoActive || p.reducedMotion || stableCam)
      ) {
        establishingRemaining = 0;
      } else if (establishingRemaining > 0 && !p.paused) {
        establishingRemaining = Math.max(0, establishingRemaining - dt);
      }
      const establishingActive = establishingRemaining > 0.02;

      const viewW = Math.max(200, renderer.domElement.clientWidth || container.clientWidth || 960);
      const viewH = Math.max(200, renderer.domElement.clientHeight || container.clientHeight || 540);
      const isTouch =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0);
      const frame = computeAdaptiveCameraFrame({
        width: viewW,
        height: viewH,
        baseFov: baseCamFov,
        baseCamY,
        baseZDist,
        baseLookY,
        establishingActive,
        dialogueOpen: p.dialogueOpen,
        inspectingEvidence: Boolean(p.presentEvidencePulse),
        photoModeActive: photoActive,
        isTouchDevice: isTouch,
        cameraStability: stableCam,
        highVisibility: Boolean(p.highVisibility),
        reducedMotion: p.reducedMotion,
      });

      if (Math.abs(camera.fov - frame.fov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, frame.fov, p.reducedMotion ? 20 : 8, dt);
        camera.updateProjectionMatrix();
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = THREE.MathUtils.damp(scene.fog.density, baseFogDensity * frame.fogScale, 6, dt);
      }

      if (photoActive && p.photoMode) {
        const pmPanX = THREE.MathUtils.clamp(p.photoMode.panX, -2.2, 2.2);
        const pmPanY = THREE.MathUtils.clamp(p.photoMode.panY, -0.5, 0.9);
        const pmZoom = THREE.MathUtils.clamp(p.photoMode.zoom, 0.85, 1.85);
        const pmExp = THREE.MathUtils.clamp(p.photoMode.exposure, 0.6, 1.5);
        renderer.toneMappingExposure = pmExp;
        const baseTargetX = (p.cameraDirector.x - 50) * 0.28 * frame.panFollowScale + pmPanX;
        const zDist = frame.zDist / pmZoom;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, baseTargetX, 12, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, frame.camY + pmPanY, 12, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, zDist, 12, dt);
        camera.lookAt(camera.position.x, frame.lookY + pmPanY * 0.45, -0.35);
      } else {
        renderer.toneMappingExposure = p.highVisibility ? Math.min(1.42, baseExposure + 0.08) : baseExposure;
        const baseTargetX = (p.cameraDirector.x - 50) * 0.28 * frame.panFollowScale;
        _nearbyXs.length = 0;
        if (p.nearbyInteractionPoints && p.nearbyInteractionPoints.length > 0) {
          for (let i = 0; i < p.nearbyInteractionPoints.length; i += 1) {
            const pt = p.nearbyInteractionPoints[i];
            _nearbyXs.push(worldPctTo3D(pt.x, pt.depth, p.roomId).x);
          }
        }
        const discoveryX = p.discoveryTarget
          ? worldPctTo3D(p.discoveryTarget.x, p.discoveryTarget.depth, p.roomId).x
          : null;

        const composedX = computeCameraCompositionTarget({
          playerWorldX: playerRig.root.position.x,
          npcWorldX: p.dialogueOpen && p.npcAnchor && npcRig.root.visible ? npcWorldX : null,
          dialogueOpen: p.dialogueOpen,
          establishingActive,
          discoveryTargetX: discoveryX,
          nearbyPointsX: _nearbyXs.length > 0 ? _nearbyXs : undefined,
          profileId: frame.profileId,
          panFollowScale: frame.panFollowScale,
          baseTargetX,
          cameraStability: stableCam,
          reducedMotion: p.reducedMotion,
        });

        const deadZoneActive = !establishingActive && !p.dialogueOpen && discoveryX === null;
        trackedCamX = deadZoneActive
          ? applyCameraDeadZone(trackedCamX, composedX, frame.deadZoneX)
          : composedX;

        const swayX = frame.swayScale > 0 ? Math.sin(elapsed * 0.45) * 0.05 * frame.swayScale : 0;
        const swayY = frame.swayScale > 0 ? Math.cos(elapsed * 0.38) * 0.03 * frame.swayScale : 0;
        const zDist = frame.zDist / Math.max(0.88, p.cameraDirector.zoom);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, trackedCamX + swayX, frame.dampingLambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, frame.camY + swayY, frame.dampingLambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, zDist, frame.dampingLambda, dt);
        camera.lookAt(camera.position.x, frame.lookY, -0.35);
      }
      camera.updateMatrixWorld();

      // Compute damped screen-space camera velocity for restrained directional motion blur
      const rawVelX = dt > 0.0005 ? (camera.position.x - prevCamX) * 0.045 : 0;
      const rawVelY = dt > 0.0005 ? -(camera.position.y - prevCamY) * 0.035 : 0;
      prevCamX = camera.position.x;
      prevCamY = camera.position.y;
      const velDamp = 1 - Math.exp(-12 * dt);
      smoothVelX += (rawVelX - smoothVelX) * velDamp;
      smoothVelY += (rawVelY - smoothVelY) * velDamp;

      postPipeline.updateFrame({
        timeSec: p.reducedMotion ? 0 : elapsed,
        velocityX: smoothVelX,
        velocityY: smoothVelY,
        grade: lightingProfile.grade,
        reducedMotion: p.reducedMotion,
        flashSensitivity: p.flashSensitivity,
        anomalyIntensity: p.anomalyIntensity,
      });
      postPipeline.render();

      // 6. Authoritative Anchor Projection (throttled ~22Hz to prevent 60fps full-tree React reconciliation)
      const now = performance.now();
      const camShifted = Math.abs(camera.position.x - lastProjCamX) > 0.045;
      const playerShifted = Math.abs(playerRig.root.position.x - lastProjPlayerX) > 0.045;
      const anchorIntervalElapsed = now - lastAnchorTimeMs >= 45;
      if (p.onProjectedAnchors && (forceAnchorReproject || anchorIntervalElapsed || camShifted || playerShifted)) {
        lastAnchorTimeMs = now;
        lastProjCamX = camera.position.x;
        lastProjPlayerX = playerRig.root.position.x;
        playerRig.headAnchorWorld.getWorldPosition(_tmpAnchorPos);
        const playerHead = projectToViewportPct(_tmpAnchorPos, camera);

        let npcHead: ProjectedAnchorResult | null = null;
        if (npcRig.root.visible) {
          npcRig.headAnchorWorld.getWorldPosition(_tmpAnchorPos);
          npcHead = projectToViewportPct(_tmpAnchorPos, camera);
        }

        const hotspots: Record<string, ProjectedAnchorResult> = {};
        const propsProj: Record<string, ProjectedAnchorResult> = {};
        let puzzleProj: ProjectedAnchorResult | null = null;
        if (scene3D.anchorNodes['puzzle_terminal']) {
          scene3D.anchorNodes['puzzle_terminal'].getWorldPosition(_tmpAnchorPos);
          puzzleProj = projectToViewportPct(_tmpAnchorPos, camera);
        }

        Object.entries(scene3D.anchorNodes).forEach(([key, obj]) => {
          if (key === 'puzzle_terminal') return;
          obj.getWorldPosition(_tmpAnchorPos);
          const pt = projectToViewportPct(_tmpAnchorPos, camera);
          if (!pt) return;
          if (key.startsWith('prop_')) propsProj[key.replace(/^prop_/, '')] = pt;
          else hotspots[key] = pt;
        });

        const exitsProj: Record<string, ProjectedAnchorResult> = {};
        p.exits.forEach((ex) => {
          const e3 = worldPctTo3D(ex.x, ex.depth, p.roomId);
          _tmpAnchorPos.set(e3.x, e3.y + 0.5, e3.z);
          const pt = projectToViewportPct(_tmpAnchorPos, camera);
          if (pt) exitsProj[ex.id] = pt;
        });

        let goalRingProj: ProjectedAnchorResult | null = null;
        if (goalRingMesh.visible) {
          goalRingProj = projectToViewportPct(goalRingMesh.position, camera);
        }

        const propsSig = Object.values(propsProj).map((v) => `${v.xPct},${v.yPct},${v.visible ? 1 : 0}`).join(';');
        const sig = `${playerHead?.xPct ?? -1},${playerHead?.yPct ?? -1},${playerHead?.visible ? 1 : 0}|${npcHead?.xPct ?? -1},${npcHead?.yPct ?? -1},${npcHead?.visible ? 1 : 0}|${puzzleProj?.xPct ?? -1},${puzzleProj?.yPct ?? -1},${puzzleProj?.visible ? 1 : 0}|${goalRingProj?.xPct ?? -1},${goalRingProj?.yPct ?? -1},${goalRingProj?.visible ? 1 : 0}|${Object.values(hotspots).map((v) => `${v.xPct},${v.yPct},${v.visible ? 1 : 0}`).join(';')}|${propsSig}|${Object.values(exitsProj).map((v) => `${v.xPct},${v.yPct},${v.visible ? 1 : 0}`).join(';')}`;
        if (forceAnchorReproject || sig !== lastAnchorSig) {
          forceAnchorReproject = false;
          lastAnchorSig = sig;
          p.onProjectedAnchors({
            playerHead,
            npcHead,
            puzzle: puzzleProj,
            goalRing: goalRingProj,
            hotspots,
            props: propsProj,
            exits: exitsProj,
          });
        }
      }

      afterDraw(tick);
    };

    tick();

    return () => {
      disposed = true;
      sceneBundleRef.current = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (softwareTimerId !== null) window.clearTimeout(softwareTimerId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      if (playerGltf) {
        scene.remove(playerGltf.scene);
        playerGltf = null;
      }
      if (npcGltf) {
        scene.remove(npcGltf.scene);
        npcGltf = null;
      }
      if (secondaryNpcGltf) {
        scene.remove(secondaryNpcGltf.scene);
        secondaryNpcGltf = null;
      }
      playerAsset.dispose();
      npcAsset.dispose();
      secondaryNpcAsset?.dispose();
      goalGeo.dispose();
      goalMat.dispose();
      walkGeo.dispose();
      walkMat.dispose();
      torchConeGeo.dispose();
      torchConeMat.dispose();
      torchCoronaMat.dispose();
      torchGroundGeo.dispose();
      torchGroundMat.dispose();
      if (torchGlowTex) torchGlowTex.dispose();
      frameTimer.dispose();
      practicalRectLights.forEach((l) => scene.remove(l));
      localReflectionProbe?.dispose();
      scene3D.dispose();
      mats.dispose();
      postPipeline.dispose();
      envProbe.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [props.episodeId, props.roomId, props.year, props.graphicsPreset]);

  const computeWorldHit = (clientX: number, clientY: number): { xPct: number; depth: number; viewYPct: number; hitY3d: number } | null => {
    const bundle = sceneBundleRef.current;
    if (!bundle) return null;
    const rect = bundle.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, bundle.camera);
    const viewYPct = Math.max(8, Math.min(94, ((clientY - rect.top) / rect.height) * 100));

    // Raycast against actual contoured 3D walkable surface meshes first
    if (bundle.walkableMeshes.length > 0) {
      const hits = _raycaster.intersectObjects(bundle.walkableMeshes, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        const { xPct, depth } = threeDToWorldPct(pt.x, pt.z);
        return { xPct, depth, viewYPct, hitY3d: pt.y };
      }
    }

    // Fallback to mathematical ground plane only when ray misses above horizon/outside proxy bounds
    if (_raycaster.ray.intersectPlane(_groundPlane, _intersectPt)) {
      const { xPct, depth } = threeDToWorldPct(_intersectPt.x, _intersectPt.z);
      return { xPct, depth, viewYPct, hitY3d: _intersectPt.y };
    }
    return null;
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={(e) => {
        const hit = computeWorldHit(e.clientX, e.clientY);
        if (hit) props.onAimWorldChange?.(hit.xPct, hit.viewYPct);
      }}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button, [data-stage-ui="true"]')) return;
        const hit = computeWorldHit(e.clientX, e.clientY);
        if (!hit) return;
        const now = performance.now();
        const isDouble =
          e.detail >= 2 ||
          (now - lastGroundClickRef.current.time <= 340 &&
            Math.abs(hit.xPct - lastGroundClickRef.current.xPct) <= 8);
        lastGroundClickRef.current = { time: now, xPct: hit.xPct };
        props.onGroundClick?.(hit.xPct, hit.depth, isDouble);
      }}
      className="absolute inset-0 z-0 cursor-crosshair"
      aria-label={`Low-Poly Temporal Noir 3D viewport (${props.episodeId})`}
    />
  );
});
