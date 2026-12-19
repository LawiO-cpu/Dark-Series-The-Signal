import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { GraphicsPreset, PsychologicalEventKind, TimelineEraKey, YearKey } from '../../types/game';
import type { ScenePropStates } from '../visuals/SceneAtmosphere';
import type {
  CameraDirectorState,
  CharacterKinematicsState,
  NpcEmoteState,
  NpcIdleActivity,
} from '../../types/exploration';
import { getEraAtmospherePalette } from '../../assets/atmosphere/painterlyBackdrops';
import { createNoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import { buildCharacterRig3D, type CharacterArchetypeId } from '../../assets/3d/characters/characterRig';
import {
  applyMotionTargetsToRig,
  computeInvestigatorTargets,
  computeNpcTargets,
  computeStopSettleOffset,
} from '../../assets/3d/animations/locomotionBlender';
import { buildEpisodeScene3D, type UnifiedScene3DHandle } from '../../assets/3d/environments/episodeScenes3D';
import {
  computeTemporalMorphState,
  ERA_VISUAL_CONDITIONS,
} from '../../assets/3d/environments/temporalMorph3D';
import { threeDToWorldPct, worldPctTo3D } from '../../assets/3d/environments/worldCoords3D';
import { isSoftwareWebGL } from '../../utils/webglLifecycle';
import {
  classifyProjectedNdc,
  computeAdaptiveCameraFrame,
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
const _tmpAnchorPos = new THREE.Vector3();
const _fogSrcCol = new THREE.Color();
const _fogDstCol = new THREE.Color();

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
    } | null>(null);

    useImperativeHandle(ref, () => ({
      capturePhotoFrame: (opts) => {
        const bundle = sceneBundleRef.current;
        if (!bundle) return null;
        const { scene, renderer, camera } = bundle;
        const srcW = Math.max(1, renderer.domElement.width || 960);
        const srcH = Math.max(1, renderer.domElement.height || 540);
        const capW = Math.min(srcW, opts?.maxWidth ?? 1920);
        const capH = Math.max(1, Math.round((capW * srcH) / srcW));

        let rt: THREE.WebGLRenderTarget | null = null;
        try {
          // Transient offscreen render target (zero permanent preserveDrawingBuffer!)
          rt = new THREE.WebGLRenderTarget(capW, capH, {
            format: THREE.RGBAFormat,
            type: THREE.UnsignedByteType,
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
          });
          const prevTarget = renderer.getRenderTarget();
          const prevExposure = renderer.toneMappingExposure;
          if (latestPropsRef.current.photoMode?.active) {
            renderer.toneMappingExposure = THREE.MathUtils.clamp(
              latestPropsRef.current.photoMode.exposure,
              0.6,
              1.5
            );
          }
          renderer.setRenderTarget(rt);
          renderer.render(scene, camera);
          const pixels = new Uint8Array(capW * capH * 4);
          renderer.readRenderTargetPixels(rt, 0, 0, capW, capH, pixels);
          renderer.setRenderTarget(prevTarget);
          renderer.toneMappingExposure = prevExposure;

          // Flip Y into offscreen 2D canvas
          const rawCanvas = document.createElement('canvas');
          rawCanvas.width = capW;
          rawCanvas.height = capH;
          const rCtx = rawCanvas.getContext('2d');
          if (!rCtx) return null;
          const imgData = rCtx.createImageData(capW, capH);
          for (let y = 0; y < capH; y++) {
            const srcRow = (capH - 1 - y) * capW * 4;
            const dstRow = y * capW * 4;
            imgData.data.set(pixels.subarray(srcRow, srcRow + capW * 4), dstRow);
          }
          rCtx.putImageData(imgData, 0, 0);

          // Apply optional crop + colour grading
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
          if (opts?.cssFilter) {
            try {
              oCtx.filter = opts.cssFilter;
            } catch {
              // Filter fallback
            }
          }
          oCtx.drawImage(rawCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
          oCtx.filter = 'none';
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
    const allowShadows = !isSoftwareGl && activePreset !== 'performance';
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, activePreset === 'cinematic' ? 2 : 1.5)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = allowShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 960, container.clientHeight || 540, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();

    const pal = getEraAtmospherePalette(latestPropsRef.current.year);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(pal.fogHex);
    const baseFogDensity = activePreset === 'performance' ? 0.032 : 0.041;
    scene.fog = new THREE.FogExp2(pal.fogHex, baseFogDensity);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createNoirMaterialLibrary(latestPropsRef.current.year, maxAniso);

    const initEp = latestPropsRef.current.episodeId;
    const initRoom = latestPropsRef.current.roomId;
    const scene3D: UnifiedScene3DHandle = buildEpisodeScene3D({
      episodeId: initEp,
      roomId: initRoom,
      year: latestPropsRef.current.year,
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

    // Three-layer Noir Lighting + Brass Flashlight SpotLight (balanced for readability + suspense)
    const ambientLight = new THREE.AmbientLight(pal.moonHex, 0.42);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(pal.moonHex, 0x1b2b28, 0.72);
    scene.add(hemiLight);

    const moonDirLight = new THREE.DirectionalLight(pal.moonHex, 1.48);
    moonDirLight.position.set(11, 14, 9);
    moonDirLight.castShadow = allowShadows;
    moonDirLight.shadow.mapSize.set(1024, 1024);
    moonDirLight.shadow.camera.left = -16;
    moonDirLight.shadow.camera.right = 16;
    moonDirLight.shadow.camera.top = 10;
    moonDirLight.shadow.camera.bottom = -10;
    moonDirLight.shadow.camera.near = 1;
    moonDirLight.shadow.camera.far = 36;
    moonDirLight.shadow.bias = -0.0005;
    scene.add(moonDirLight);

    const torchLight = new THREE.SpotLight(0xfff0c7, 22, 16, 0.44, 0.58, 1.45);
    torchLight.castShadow = false;
    scene.add(torchLight);
    scene.add(torchLight.target);

    // Build Investigator Rig
    const playerRig = buildCharacterRig3D(
      'investigator',
      latestPropsRef.current.year,
      mats,
      scene3D.backdrops.contactShadowTexture,
      { castShadow: allowShadows }
    );
    const initPlayer3 = worldPctTo3D(
      latestPropsRef.current.kinematics.x,
      latestPropsRef.current.kinematics.depth,
      initRoom
    );
    playerRig.root.position.set(initPlayer3.x, initPlayer3.y, initPlayer3.z);
    scene.add(playerRig.root);

    // Build Primary NPC Rig (supports switching speakers in multi-beat scenes like s3e5)
    const primaryArchetype = resolveArchetype(latestPropsRef.current.speakerId);
    const npcRig = buildCharacterRig3D(
      primaryArchetype,
      latestPropsRef.current.year,
      mats,
      scene3D.backdrops.contactShadowTexture,
      { isEcho: primaryArchetype === 'operator', castShadow: allowShadows }
    );
    scene.add(npcRig.root);

    // Optional Secondary NPC Rig (for dual-presence climax in Origin Chamber s3e5)
    let secondaryNpcRig: ReturnType<typeof buildCharacterRig3D> | null = null;
    if (scene3D.secondaryNpcAnchor) {
      const secId = resolveArchetype(scene3D.secondaryNpcAnchor.speakerId);
      secondaryNpcRig = buildCharacterRig3D(
        secId,
        latestPropsRef.current.year,
        mats,
        scene3D.backdrops.contactShadowTexture,
        { isEcho: secId === 'operator', castShadow: allowShadows }
      );
      const sec3 = worldPctTo3D(scene3D.secondaryNpcAnchor.x, scene3D.secondaryNpcAnchor.depth, initRoom);
      secondaryNpcRig.root.position.set(sec3.x, sec3.y, sec3.z);
      scene.add(secondaryNpcRig.root);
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

    sceneBundleRef.current = { scene, renderer, camera, canvas: renderer.domElement, roomId: initRoom };

    const startCamX = (latestPropsRef.current.cameraDirector.x - 50) * 0.28;
    const baseCamY = scene3D.cameraHint?.camY ?? 2.15;
    const baseZDist = scene3D.cameraHint?.zDist ?? 10.6;
    const baseLookY = scene3D.cameraHint?.lookY ?? 1.05;
    camera.position.set(startCamX, baseCamY, baseZDist);
    camera.lookAt(startCamX, baseLookY, -0.35);

    latestPropsRef.current.onWebGlStatusChange(true);

    const resizeObs = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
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
    let lastNow = performance.now();
    let elapsed = 0;
    let morphWeight = 0;
    let prevPlayerSpeed = 0;
    let lastAnchorSig = '';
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

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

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
      const aimPitchRad = Math.atan2(aim3.y + 0.5 - (p3.y + 1.05), Math.max(0.8, Math.abs(aim3.x - p3.x)));

      const activePose = p.presentEvidencePulse
        ? 'present_evidence'
        : p.cameraModeActive
        ? 'camera'
        : p.reflectivePauseActive && !p.kinematics.isMoving
        ? 'reflective_pause'
        : p.kinematics.pose;

      const playerTargets = computeInvestigatorTargets({
        pose: activePose,
        stridePhase: p.kinematics.stridePhase,
        breathPhase: p.kinematics.breathPhase,
        flashlightOn: p.flashlightOn,
        aimPitchRad,
        reducedMotion: p.reducedMotion,
        anomalyShake: p.anomalyIntensity > 0 ? Math.sin(elapsed * 5.5) * 0.4 : 0,
        tensionLevel: p.tensionLevel ?? 0,
        archetype: 'investigator',
      });
      const currentPlayerSpeed = p.kinematics.isMoving ? (activePose === 'brisk' ? 4.6 : 2.6) : 0;
      const settle = computeStopSettleOffset(prevPlayerSpeed, currentPlayerSpeed, p.reducedMotion);
      prevPlayerSpeed = THREE.MathUtils.damp(prevPlayerSpeed, currentPlayerSpeed, 9, dt);
      playerTargets.torsoPitch += settle.pitchImpulse;
      playerTargets.pelvisY -= settle.pelvisDip;
      const showEvidenceNow = Boolean(p.presentEvidencePulse) || activePose === 'present_evidence';
      const showCameraNow = !showEvidenceNow && Boolean(p.cameraModeActive);
      const showCassetteNow = !showEvidenceNow && !showCameraNow && !p.radioOpen && Boolean(p.cassetteOpen);
      const showRadioNow = !showEvidenceNow && !showCameraNow && !showCassetteNow && (activePose === 'radio' || p.radioOpen);
      applyMotionTargetsToRig(playerRig, playerTargets, dt, p.kinematics.facing, {
        showFlashlight:
          !showEvidenceNow &&
          !showCameraNow &&
          !showCassetteNow &&
          !showRadioNow &&
          activePose !== 'pickup' &&
          activePose !== 'reflective_pause',
        showRadio: showRadioNow,
        showEvidenceProp: showEvidenceNow,
        showCamera: showCameraNow,
        showCassette: showCassetteNow,
      });

      torchLight.intensity = p.flashlightOn ? 24 : 0;
      if (p.flashlightOn) {
        playerRig.flashlightBeamOrigin.getWorldPosition(_torchPos);
        torchLight.position.copy(_torchPos);
        const dirSign = p.kinematics.facing === 'right' ? 1 : -1;
        torchLight.target.position.set(
          Math.abs(aim3.x - p3.x) > 0.5 ? aim3.x : p3.x + dirSign * 4.5,
          Math.max(0.05, 1.35 - (p.aimWorld.y / 100) * 1.4),
          aim3.z * 0.6
        );
      }

      // 2. Primary NPC Rig
      let npcWorldX = p3.x;
      if (p.showNpc && p.npcAnchor && (p.episodeId !== 's1e1' || p.cruiserVisible)) {
        npcRig.root.visible = true;
        const n3 = worldPctTo3D(p.npcAnchor.x, p.npcAnchor.depth, p.roomId);
        npcWorldX = n3.x;
        npcRig.root.position.set(n3.x, n3.y, n3.z);
        const npcTargets = computeNpcTargets({
          emote: p.npcEmote,
          breathPhase: elapsed * 1.45,
          isTalking: p.dialogueOpen,
          isEcho: primaryArchetype === 'operator',
          reducedMotion: p.reducedMotion,
          idleActivity: p.npcIdleActivity,
          lookYaw: p.npcLookYaw,
          lookPitch: p.npcLookPitch,
          anomalyFlinch: p.npcAnomalyFlinch,
          archetype: primaryArchetype,
          dialogueBeat: p.dialogueBeat ?? 0,
          evidenceReaction: p.evidenceReaction ?? null,
          secondCycleActive: (p.cycleCount ?? 1) > 1,
        });
        applyMotionTargetsToRig(npcRig, npcTargets, dt, p.npcFacingLeft ? 'left' : 'right', {
          showFlashlight: false,
          showRadio: false,
          showEvidenceProp: false,
        });
      } else {
        npcRig.root.visible = false;
      }

      // Optional Secondary NPC Rig (e.g. Operator waiting across Origin Chamber in s3e5)
      if (secondaryNpcRig && scene3D.secondaryNpcAnchor) {
        const secVisible = p.speakerId !== scene3D.secondaryNpcAnchor.speakerId;
        secondaryNpcRig.root.visible = secVisible;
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
          });
          applyMotionTargetsToRig(secondaryNpcRig, secTargets, dt, 'left', {
            showFlashlight: false,
            showRadio: false,
            showEvidenceProp: false,
          });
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
        _fogSrcCol.setHex(pal.fogHex);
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

      // 5. Adaptive Camera Director (desktop/ultrawide/tablet/mobile portrait/mobile landscape/dialogue/photo mode)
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
        dialogueOpen: p.dialogueOpen,
        inspectingEvidence: Boolean(p.presentEvidencePulse),
        photoModeActive: photoActive,
        isTouchDevice: isTouch,
      });

      if (Math.abs(camera.fov - frame.fov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, frame.fov, 8, dt);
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
        renderer.toneMappingExposure = 1.14;
        const baseTargetX = (p.cameraDirector.x - 50) * 0.28 * frame.panFollowScale;
        const twoShotCenterX =
          p.dialogueOpen && p.npcAnchor && npcRig.root.visible
            ? THREE.MathUtils.lerp(baseTargetX, (playerRig.root.position.x + npcWorldX) * 0.5, 0.72)
            : baseTargetX;
        const swayX = p.reducedMotion ? 0 : Math.sin(elapsed * 0.45) * 0.05;
        const swayY = p.reducedMotion ? 0 : Math.cos(elapsed * 0.38) * 0.03;
        const zDist = frame.zDist / Math.max(0.88, p.cameraDirector.zoom);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, twoShotCenterX + swayX, 6.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, frame.camY + swayY, 6.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, zDist, 6.5, dt);
        camera.lookAt(camera.position.x, frame.lookY, -0.35);
      }
      camera.updateMatrixWorld();

      renderer.render(scene, camera);

      // 6. Authoritative Anchor Projection (with explicit visibility flags — no silent edge clamping!)
      if (p.onProjectedAnchors) {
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

        const sig = `${playerHead?.xPct ?? -1},${playerHead?.yPct ?? -1},${playerHead?.visible ? 1 : 0}|${npcHead?.xPct ?? -1},${npcHead?.yPct ?? -1},${npcHead?.visible ? 1 : 0}|${puzzleProj?.xPct ?? -1},${puzzleProj?.yPct ?? -1},${puzzleProj?.visible ? 1 : 0}|${Object.values(hotspots).map((v) => `${v.xPct},${v.yPct},${v.visible ? 1 : 0}`).join(';')}|${Object.values(exitsProj).map((v) => `${v.xPct},${v.yPct},${v.visible ? 1 : 0}`).join(';')}`;
        if (sig !== lastAnchorSig) {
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

      playerRig.geometriesToDispose.forEach((g) => g.dispose());
      playerRig.materialsToDispose.forEach((m) => m.dispose());
      npcRig.geometriesToDispose.forEach((g) => g.dispose());
      npcRig.materialsToDispose.forEach((m) => m.dispose());
      if (secondaryNpcRig) {
        secondaryNpcRig.geometriesToDispose.forEach((g) => g.dispose());
        secondaryNpcRig.materialsToDispose.forEach((m) => m.dispose());
      }
      goalGeo.dispose();
      goalMat.dispose();
      scene3D.dispose();
      mats.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [props.episodeId, props.roomId, props.year, props.graphicsPreset, props.speakerId]);

  const computeWorldHit = (clientX: number, clientY: number): { xPct: number; depth: number; viewYPct: number } | null => {
    const bundle = sceneBundleRef.current;
    if (!bundle) return null;
    const rect = bundle.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_ndc, bundle.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, _intersectPt)) {
      const { xPct, depth } = threeDToWorldPct(_intersectPt.x, _intersectPt.z);
      const viewYPct = Math.max(8, Math.min(94, ((clientY - rect.top) / rect.height) * 100));
      return { xPct, depth, viewYPct };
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
