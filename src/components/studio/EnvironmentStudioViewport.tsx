import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildEpisodeScene3D, type UnifiedScene3DHandle } from '../../assets/3d/environments/episodeScenes3D';
import { type CharacterArchetypeId } from '../../assets/3d/characters/characterRig';
import {
  createUnifiedCharacterAsset,
  tryUpgradeCharacterAssetWithGltf,
  type GltfCharacterInstance,
  type UnifiedCharacterAssetHandle,
} from '../../assets/3d/animations/gltfClipAdapter';
import {
  applyMotionTargetsToRig,
  computeInvestigatorTargets,
  computeNpcTargets,
} from '../../assets/3d/animations/locomotionBlender';
import { createNoirMaterialLibrary, type NoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import { resolveLightingProfile } from '../../assets/3d/lighting/lightingDirector3D';
import type { YearKey } from '../../types/game';
import {
  ENVIRONMENT_CAMERA_PRESETS,
  ENVIRONMENT_FLYTHROUGH_PATHS,
  evaluateFlythroughPath,
  focalLengthToFovDeg,
  resolveShadowMapSize,
  STUDIO_LIGHTING_PRESETS,
  type EnvironmentCameraPresetId,
  type EnvironmentFlythroughId,
  type StudioLightingPresetId,
  type StudioRenderSettings,
} from '../../logic/mediaStudioEngine';
import { attachWebGLContextHandlers, isSoftwareWebGL } from '../../utils/webglLifecycle';
import { captureThreeSnapshotCanvas } from '../../utils/studioExport';

export interface EnvironmentStudioViewportHandle {
  captureFrame: (width: number, height: number) => HTMLCanvasElement | null;
  resetCamera: () => void;
  startFlythrough: (onComplete?: () => void) => void;
  stopFlythrough: () => void;
  getCanvas: () => HTMLCanvasElement | null;
}

export interface EnvironmentStudioViewportProps {
  episodeId: string;
  roomId: string;
  year: YearKey;
  lightingOverrideId: 'scene_default' | StudioLightingPresetId;
  cameraPresetId: EnvironmentCameraPresetId;
  focalLengthMm: number;
  flythroughPathId: EnvironmentFlythroughId;
  flythroughPlaying: boolean;
  includeCharacter: boolean;
  characterId: CharacterArchetypeId;
  renderSettings: StudioRenderSettings;
  className?: string;
}

function createContactShadowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}

function disposeCharacterAsset(
  scene: THREE.Scene | null,
  asset: UnifiedCharacterAssetHandle | null,
  gltf: GltfCharacterInstance | null
): void {
  if (scene && gltf) scene.remove(gltf.scene);
  if (scene && asset) scene.remove(asset.rig.root);
  asset?.dispose();
}

export const EnvironmentStudioViewport = forwardRef<
  EnvironmentStudioViewportHandle,
  EnvironmentStudioViewportProps
>(function EnvironmentStudioViewport(
  {
    episodeId,
    roomId,
    year,
    lightingOverrideId,
    cameraPresetId,
    focalLengthMm,
    flythroughPathId,
    flythroughPlaying,
    includeCharacter,
    characterId,
    renderSettings,
    className = '',
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const bokehPassRef = useRef<BokehPass | null>(null);
  const matsRef = useRef<NoirMaterialLibrary | null>(null);
  const envHandleRef = useRef<UnifiedScene3DHandle | null>(null);
  const charAssetRef = useRef<UnifiedCharacterAssetHandle | null>(null);
  const charGltfRef = useRef<GltfCharacterInstance | null>(null);
  const contactTexRef = useRef<THREE.CanvasTexture | null>(null);
  const lightsRef = useRef<{
    key: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
  } | null>(null);

  const isSoftRef = useRef(false);
  const stateRef = useRef({
    episodeId,
    roomId,
    year,
    lightingOverrideId,
    focalLengthMm,
    flythroughPathId,
    flythroughPlaying,
    includeCharacter,
    characterId,
    renderSettings,
  });
  stateRef.current = {
    episodeId,
    roomId,
    year,
    lightingOverrideId,
    focalLengthMm,
    flythroughPathId,
    flythroughPlaying,
    includeCharacter,
    characterId,
    renderSettings,
  };

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(0, 2.35, 8.8),
    target: new THREE.Vector3(0, 1.15, -0.5),
  });

  const flyRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    onComplete?: () => void;
  }>({ active: false, elapsed: 0, duration: 6 });

  const applyPreset = (presetId: EnvironmentCameraPresetId) => {
    const preset =
      ENVIRONMENT_CAMERA_PRESETS.find((p) => p.id === presetId) ?? ENVIRONMENT_CAMERA_PRESETS[0];
    cameraGoalRef.current = {
      active: true,
      pos: new THREE.Vector3(...preset.cameraPos),
      target: new THREE.Vector3(...preset.target),
    };
  };

  useImperativeHandle(ref, () => ({
    captureFrame: (width: number, height: number) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;
      return captureThreeSnapshotCanvas(renderer, scene, camera, width, height, {
        transparent: false,
        exposure: stateRef.current.renderSettings.exposure,
      });
    },
    resetCamera: () => {
      flyRef.current.active = false;
      applyPreset(cameraPresetId);
    },
    startFlythrough: (onComplete?: () => void) => {
      const spec = ENVIRONMENT_FLYTHROUGH_PATHS.find((p) => p.id === stateRef.current.flythroughPathId);
      const duration = spec?.durationSec && spec.durationSec > 0 ? spec.durationSec : 6;
      flyRef.current = { active: true, elapsed: 0, duration, onComplete };
    },
    stopFlythrough: () => {
      flyRef.current.active = false;
    },
    getCanvas: () => rendererRef.current?.domElement ?? null,
  }));

  // 1. Mount renderer, controls & lights once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const soft = isSoftwareWebGL();
    isSoftRef.current = soft;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070d16);
    scene.fog = new THREE.FogExp2(0x0a1320, 0.032);
    sceneRef.current = scene;

    const w = Math.max(1, host.clientWidth || 640);
    const h = Math.max(1, host.clientHeight || 480);

    const camera = new THREE.PerspectiveCamera(
      focalLengthToFovDeg(stateRef.current.focalLengthMm),
      w / h,
      0.1,
      180
    );
    camera.position.set(0, 2.35, 8.8);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !soft && stateRef.current.renderSettings.antiAliasing !== 'off',
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, soft ? 1 : 2));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = stateRef.current.renderSettings.exposure;
    renderer.shadowMap.enabled = !soft && stateRef.current.renderSettings.shadowQuality !== 'off';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const detachCtx = attachWebGLContextHandlers(renderer.domElement, {
      onLost: () => setContextLost(true),
      onRestored: () => setContextLost(false),
    });

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.minDistance = 1.6;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.52;
    controls.target.set(0, 1.15, -0.5);
    controls.update();
    const cancelGoal = () => {
      cameraGoalRef.current.active = false;
      flyRef.current.active = false;
    };
    controls.addEventListener('start', cancelGoal);
    controlsRef.current = controls;

    if (!soft && renderer.capabilities.isWebGL2) {
      try {
        const composer = new EffectComposer(renderer);
        composer.setSize(w, h);
        const renderPass = new RenderPass(scene, camera);
        const bokehPass = new BokehPass(scene, camera, {
          focus: stateRef.current.renderSettings.dofFocus,
          aperture: stateRef.current.renderSettings.dofAperture * 0.003,
          maxblur: 0.008,
        });
        const outputPass = new OutputPass();
        composer.addPass(renderPass);
        composer.addPass(bokehPass);
        composer.addPass(outputPass);
        composerRef.current = composer;
        bokehPassRef.current = bokehPass;
      } catch {
        composerRef.current = null;
        bokehPassRef.current = null;
      }
    }

    const key = new THREE.DirectionalLight(0xe6be8a, 2.1);
    key.position.set(4, 7, 5);
    key.castShadow = !soft;
    const sz = Math.min(soft ? 512 : 2048, resolveShadowMapSize(stateRef.current.renderSettings.shadowQuality) || 1024);
    key.shadow.mapSize.set(sz, sz);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 36;
    key.shadow.camera.left = -12;
    key.shadow.camera.right = 12;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -6;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x5f85a8, 0.72);
    fill.position.set(-5, 3, 4);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0x64d2cd, 1.5);
    rim.position.set(-3, 4, -6);
    scene.add(rim);

    const hemi = new THREE.HemisphereLight(0x6d93b0, 0x101820, 0.56);
    scene.add(hemi);
    lightsRef.current = { key, fill, rim, hemi };

    contactTexRef.current = createContactShadowTex();

    const onResize = () => {
      if (!host || !rendererRef.current || !cameraRef.current) return;
      const rw = Math.max(1, host.clientWidth);
      const rh = Math.max(1, host.clientHeight);
      rendererRef.current.setSize(rw, rh);
      composerRef.current?.setSize(rw, rh);
      cameraRef.current.aspect = rw / rh;
      cameraRef.current.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    let timeSec = 0;
    let lastTs = performance.now();
    let rafId = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      timeSec += dt;

      const s = stateRef.current;

      // Controlled flythrough path (preview or recording)
      if ((s.flythroughPlaying || flyRef.current.active) && s.flythroughPathId !== 'none') {
        const spec = ENVIRONMENT_FLYTHROUGH_PATHS.find((p) => p.id === s.flythroughPathId);
        const duration = spec?.durationSec && spec.durationSec > 0 ? spec.durationSec : 6;
        flyRef.current.elapsed += dt;
        const t01 = Math.min(1, flyRef.current.elapsed / duration);
        const sample = evaluateFlythroughPath(s.flythroughPathId, t01);
        camera.position.set(...sample.position);
        controls.target.set(...sample.target);
        if (t01 >= 1) {
          if (flyRef.current.active && flyRef.current.onComplete) {
            const cb = flyRef.current.onComplete;
            flyRef.current.active = false;
            flyRef.current.elapsed = 0;
            cb();
          } else {
            flyRef.current.elapsed = 0;
          }
        }
      } else if (cameraGoalRef.current.active) {
        const goal = cameraGoalRef.current;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 6.2, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 6.2, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 6.2, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 6.2, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 6.2, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 6.2, dt);
        if (camera.position.distanceTo(goal.pos) < 0.02) {
          goal.active = false;
        }
      }

      controls.update();

      // Update live environment animation (rain, fog drift, lanterns, trees)
      if (envHandleRef.current) {
        envHandleRef.current.updateEnvironment({
          timeSec,
          dt,
          episodeId: s.episodeId,
          roomId: s.roomId,
          hasRadio: true,
          hasToken: false,
          cruiserVisible: false,
          vossShaken: false,
          flashlightOn: false,
          aimWorldX: 0,
          aimWorldY: 0,
          radioNear866: false,
          carrierResonanceActive: false,
          anomalyIntensity: 0.14,
          reducedMotion: false,
          flashSensitivity: true,
          thunderPulse: 0,
          puzzleSolved: false,
          inspectedIds: [],
        });
      }

      // Optional character-in-environment subtle idle animation (procedural fallback + optional GLB)
      const asset = charAssetRef.current;
      if (asset) {
        const rig = asset.rig;
        const shouldShow = s.includeCharacter && s.renderSettings.showCharacter;
        const gltfInst = charGltfRef.current;
        if (gltfInst) {
          rig.root.visible = false;
          gltfInst.scene.visible = shouldShow;
          if (shouldShow) {
            gltfInst.scene.position.copy(rig.root.position);
            gltfInst.scene.rotation.y = Math.PI * 0.18;
            gltfInst.update('idle', dt, 1);
          }
        } else {
          rig.root.visible = shouldShow;
          if (shouldShow) {
            const targets =
              s.characterId === 'investigator'
                ? computeInvestigatorTargets({
                    pose: 'idle',
                    stridePhase: 0,
                    breathPhase: timeSec * 1.25,
                    flashlightOn: true,
                    archetype: 'investigator',
                    expression: 'curiosity',
                    timeSec,
                  })
                : computeNpcTargets({
                    archetype: s.characterId,
                    breathPhase: timeSec * 1.3,
                    timeSec,
                    expression: 'neutral',
                    isTalking: false,
                    isEcho: s.characterId === 'operator',
                    emote: 'idle',
                    idleActivity: s.characterId === 'operator' ? 'echo_float' : 'stand',
                  });
            applyMotionTargetsToRig(rig, targets, dt, 'right', {
              showFlashlight: s.characterId === 'investigator',
              flashlightOn: s.characterId === 'investigator',
              showRadio: false,
            });
            rig.root.rotation.y = Math.PI * 0.18;
          }
        }
      }

      const useComposer = Boolean(composerRef.current) && s.renderSettings.depthOfField;
      if (useComposer && composerRef.current && bokehPassRef.current) {
        const uniforms = bokehPassRef.current.uniforms as Record<string, { value: number }>;
        if (uniforms.focus) uniforms.focus.value = s.renderSettings.dofFocus;
        if (uniforms.aperture) uniforms.aperture.value = s.renderSettings.dofAperture * 0.003;
        composerRef.current.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      detachCtx();
      controls.removeEventListener('start', cancelGoal);
      controls.dispose();
      envHandleRef.current?.dispose();
      envHandleRef.current = null;
      disposeCharacterAsset(scene, charAssetRef.current, charGltfRef.current);
      charAssetRef.current = null;
      charGltfRef.current = null;
      matsRef.current?.dispose();
      matsRef.current = null;
      contactTexRef.current?.dispose();
      contactTexRef.current = null;
      envRT.dispose();
      composerRef.current?.dispose();
      composerRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
    };
  }, []);

  // 2. Rebuild actual playable 3D episode environment when episode/room/year changes
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;

    if (envHandleRef.current) {
      scene.remove(envHandleRef.current.root);
      envHandleRef.current.dispose();
      envHandleRef.current = null;
    }
    if (matsRef.current) {
      matsRef.current.dispose();
      matsRef.current = null;
    }

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
    const mats = createNoirMaterialLibrary(year, maxAniso);
    matsRef.current = mats;

    const built = buildEpisodeScene3D({
      episodeId,
      roomId,
      year,
      mats,
      maxAnisotropy: maxAniso,
      graphicsPreset: isSoftRef.current ? 'performance' : 'balanced',
      castShadows: !isSoftRef.current,
      inspectedIds: [],
      puzzleAnchor: { x: 64, depth: 0.56 },
      exits: [],
    });
    scene.add(built.root);
    envHandleRef.current = built;

    // Also rebuild optional character-in-environment via shared hybrid asset provider
    let cancelled = false;
    disposeCharacterAsset(scene, charAssetRef.current, charGltfRef.current);
    charAssetRef.current = null;
    charGltfRef.current = null;
    if (includeCharacter && contactTexRef.current) {
      const charAsset = createUnifiedCharacterAsset({
        archetype: characterId,
        year,
        mats,
        contactShadowTex: contactTexRef.current,
        isEcho: characterId === 'operator',
        castShadow: !isSoftRef.current,
        quality: isSoftRef.current ? 'performance' : 'cinematic',
      });
      charAsset.rig.root.position.set(-0.25, 0, 1.35);
      charAsset.rig.root.rotation.y = Math.PI * 0.18;
      scene.add(charAsset.rig.root);
      charAssetRef.current = charAsset;
      void tryUpgradeCharacterAssetWithGltf(charAsset, {
        castShadow: !isSoftRef.current,
        isCancelled: () => cancelled,
        onAttached: (inst) => {
          inst.scene.position.copy(charAsset.rig.root.position);
          inst.scene.rotation.y = Math.PI * 0.18;
          scene.add(inst.scene);
          charGltfRef.current = inst;
        },
      });
    }
    return () => {
      cancelled = true;
    };
  }, [episodeId, roomId, year, includeCharacter, characterId]);

  // 3. Apply lighting profile & independent studio rendering controls
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const lights = lightsRef.current;
    if (!scene || !renderer || !lights) return;

    if (lightingOverrideId === 'scene_default') {
      const lp = resolveLightingProfile(episodeId, roomId, year);
      lights.key.color.setHex(lp.key.colorHex);
      lights.key.intensity = lp.key.intensity;
      lights.key.position.set(...lp.key.position);
      lights.fill.color.setHex(lp.fill.colorHex);
      lights.fill.intensity = lp.fill.intensity;
      lights.fill.position.set(...lp.fill.position);
      lights.rim.color.setHex(lp.rim.colorHex);
      lights.rim.intensity = lp.rim.intensity;
      lights.rim.position.set(...lp.rim.position);
      lights.hemi.color.setHex(lp.hemi.skyHex);
      lights.hemi.groundColor.setHex(lp.hemi.groundHex);
      lights.hemi.intensity = lp.hemi.intensity;
      scene.background = new THREE.Color(lp.fog.colorHex);
      scene.fog =
        renderSettings.atmosphereIntensity > 0
          ? new THREE.FogExp2(lp.fog.colorHex, lp.fog.density * renderSettings.atmosphereIntensity)
          : null;
      scene.environmentIntensity = lp.envProbe.intensity;
    } else {
      const sp =
        STUDIO_LIGHTING_PRESETS.find((p) => p.id === lightingOverrideId) ??
        STUDIO_LIGHTING_PRESETS[0];
      lights.key.color.setHex(sp.keyColor);
      lights.key.intensity = sp.keyIntensity;
      lights.key.position.set(...sp.keyPos);
      lights.fill.color.setHex(sp.fillColor);
      lights.fill.intensity = sp.fillIntensity;
      lights.fill.position.set(...sp.fillPos);
      lights.rim.color.setHex(sp.rimColor);
      lights.rim.intensity = sp.rimIntensity;
      lights.rim.position.set(...sp.rimPos);
      lights.hemi.color.setHex(sp.hemiSky);
      lights.hemi.groundColor.setHex(sp.hemiGround);
      lights.hemi.intensity = sp.hemiIntensity;
      scene.background = new THREE.Color(sp.bgColor);
      scene.fog =
        sp.fogDensity > 0 && renderSettings.atmosphereIntensity > 0
          ? new THREE.FogExp2(sp.bgColor, sp.fogDensity * renderSettings.atmosphereIntensity)
          : null;
      scene.environmentIntensity = sp.envIntensity;
    }

    renderer.toneMappingExposure = renderSettings.exposure;
    const shadowSize = resolveShadowMapSize(renderSettings.shadowQuality);
    const enableShadows = !isSoftRef.current && shadowSize > 0;
    renderer.shadowMap.enabled = enableShadows;
    lights.key.castShadow = enableShadows;
    if (enableShadows && lights.key.shadow.mapSize.x !== shadowSize) {
      lights.key.shadow.mapSize.set(shadowSize, shadowSize);
      lights.key.shadow.map?.dispose();
      lights.key.shadow.map = null;
    }
  }, [episodeId, roomId, year, lightingOverrideId, renderSettings]);

  // 4. Focal length (18–100mm) -> vertical FOV
  useEffect(() => {
    const cam = cameraRef.current;
    if (!cam) return;
    cam.fov = focalLengthToFovDeg(focalLengthMm);
    cam.updateProjectionMatrix();
  }, [focalLengthMm]);

  // 5. Camera framing presets
  useEffect(() => {
    flyRef.current.active = false;
    applyPreset(cameraPresetId);
  }, [cameraPresetId]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#070d16] ${className}`}>
      <div ref={hostRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#06090f]/95 text-[#e6dfd3] p-6 text-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#e8aa4f]">
              WebGL Context Interrupted
            </p>
            <p className="mt-2 text-xs text-[#9cb0c2]">
              Restoring the 3D Environment Studio viewport automatically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
