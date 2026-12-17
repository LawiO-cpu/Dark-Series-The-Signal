import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { GraphicsPreset, YearKey } from '../../types/game';
import type {
  CameraDirectorState,
  CharacterKinematicsState,
  NpcEmoteState,
} from '../../types/exploration';
import { getEraAtmospherePalette } from '../../assets/atmosphere/painterlyBackdrops';
import { createNoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import { buildCharacterRig3D, type CharacterArchetypeId } from '../../assets/3d/characters/characterRig';
import {
  applyMotionTargetsToRig,
  computeInvestigatorTargets,
  computeNpcTargets,
} from '../../assets/3d/animations/locomotionBlender';
import {
  buildRiverRoadScene3D,
  threeDToWorldPct,
  worldPctTo3D,
  type RiverRoadScene3DHandle,
} from '../../assets/3d/environments/riverRoadScene3D';

export interface ProjectedStageAnchors {
  playerHead: { xPct: number; yPct: number } | null;
  npcHead: { xPct: number; yPct: number } | null;
  puzzle: { xPct: number; yPct: number } | null;
  goalRing: { xPct: number; yPct: number } | null;
  hotspots: Record<string, { xPct: number; yPct: number }>;
  props: Record<string, { xPct: number; yPct: number }>;
  exits: Record<string, { xPct: number; yPct: number }>;
}

export interface RiverRoad3DViewportProps {
  roomId: string;
  year: YearKey;
  graphicsPreset: GraphicsPreset;
  kinematics: CharacterKinematicsState;
  cameraDirector: CameraDirectorState;
  aimWorld: { x: number; y: number };
  flashlightOn: boolean;
  radioOpen: boolean;
  radioNear866: boolean;
  carrierResonanceActive: boolean;
  hasRadio: boolean;
  hasToken: boolean;
  inspectedIds: string[];
  cruiserVisible: boolean;
  showNpc: boolean;
  speakerId: string | null;
  npcAnchor: { x: number; depth: number } | null;
  npcFacingLeft: boolean;
  npcEmote: NpcEmoteState;
  dialogueOpen: boolean;
  dialogueFinished: boolean;
  puzzleAnchor: { x: number; depth: number };
  puzzleSolved: boolean;
  exits: { id: string; x: number; depth: number }[];
  goalPoint: { x: number; depth: number } | null;
  anomalyIntensity: number;
  thunderPulse?: number;
  reducedMotion: boolean;
  flashSensitivity: boolean;
  paused: boolean;
  onWebGlStatusChange: (active: boolean) => void;
  onProjectedAnchors?: (anchors: ProjectedStageAnchors) => void;
  onGroundClick?: (xPct: number, depth: number, isDoubleClick: boolean) => void;
  onAimWorldChange?: (xPct: number, viewYPct: number) => void;
}

const SOFTWARE_GPU_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
      return SOFTWARE_GPU_REGEX.test(renderer);
    }
    return SOFTWARE_GPU_REGEX.test(String(gl.getParameter(gl.RENDERER) ?? ''));
  } catch {
    return false;
  }
}

const _projVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _intersectPt = new THREE.Vector3();
const _torchPos = new THREE.Vector3();

function projectToViewportPct(
  objPos: THREE.Vector3,
  cam: THREE.PerspectiveCamera
): { xPct: number; yPct: number } | null {
  _projVec.copy(objPos).project(cam);
  if (_projVec.z > 1) return null;
  const xPct = (_projVec.x * 0.5 + 0.5) * 100;
  const yPct = (-_projVec.y * 0.5 + 0.5) * 100;
  return {
    xPct: Math.round(xPct * 10) / 10,
    yPct: Math.round(yPct * 10) / 10,
  };
}

export function RiverRoad3DViewport(props: RiverRoad3DViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const latestPropsRef = useRef<RiverRoad3DViewportProps>(props);
  latestPropsRef.current = props;

  const sceneBundleRef = useRef<{
    camera: THREE.PerspectiveCamera;
    canvas: HTMLCanvasElement;
    roomId: string;
  } | null>(null);

  const lastGroundClickRef = useRef<{ time: number; xPct: number }>({ time: 0, xPct: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;

    // Test probe software GPU before renderer config if available
    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    const isSoftwareGl = probeGl ? detectSoftwareGl(probeGl) : false;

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
    renderer.toneMappingExposure = 1.08;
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
    scene.fog = new THREE.FogExp2(pal.fogHex, activePreset === 'performance' ? 0.044 : 0.056);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 540;
    const camera = new THREE.PerspectiveCamera(34, width / Math.max(1, height), 0.1, 80);

    // Three-layer Noir Lighting + Brass Flashlight SpotLight
    const ambientLight = new THREE.AmbientLight(0x8aa8b8, 0.28);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(pal.moonHex, 0x161d26, 0.56);
    scene.add(hemiLight);

    const moonDirLight = new THREE.DirectionalLight(pal.moonHex, 1.45);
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

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createNoirMaterialLibrary(latestPropsRef.current.year, maxAniso);

    const initRoom = latestPropsRef.current.roomId;
    const scene3D: RiverRoadScene3DHandle = buildRiverRoadScene3D({
      roomId: initRoom,
      year: latestPropsRef.current.year,
      mats,
      maxAnisotropy: maxAniso,
      graphicsPreset: activePreset,
      castShadows: allowShadows,
      inspectedBike: latestPropsRef.current.inspectedIds.includes('hs_s1e1_bike'),
    });
    scene.add(scene3D.root);

    // Build Investigator & NPC Rigs
    const playerRig = buildCharacterRig3D('investigator', latestPropsRef.current.year, mats, scene3D.backdrops.contactShadowTexture, {
      castShadow: allowShadows,
    });
    const initPlayer3 = worldPctTo3D(latestPropsRef.current.kinematics.x, latestPropsRef.current.kinematics.depth, initRoom);
    playerRig.root.position.set(initPlayer3.x, initPlayer3.y, initPlayer3.z);
    scene.add(playerRig.root);

    const npcArchetype = (latestPropsRef.current.speakerId || 'voss') as CharacterArchetypeId;
    const npcRig = buildCharacterRig3D(npcArchetype, latestPropsRef.current.year, mats, scene3D.backdrops.contactShadowTexture, {
      castShadow: allowShadows,
    });
    scene.add(npcRig.root);

    // Goal waypoint ring mesh on wet surface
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

    sceneBundleRef.current = { camera, canvas: renderer.domElement, roomId: initRoom };

    // Initialize camera immediately at spawn
    const startCamX = (latestPropsRef.current.cameraDirector.x - 50) * 0.28;
    camera.position.set(startCamX, 2.2, 10.6);
    camera.lookAt(startCamX, 1.15, -0.3);

    latestPropsRef.current.onWebGlStatusChange(true);

    // ResizeObserver keeps aspect ratio & viewport size razor crisp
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

    // Context Loss handling -> graceful automatic 2D RiverRoadWorld fallback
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
    let lastAnchorSig = '';
    const gl = renderer.getContext();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(cb);
        return;
      }
      // FenceSync + setTimeout pacing prevents starving SwiftShader/llvmpipe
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
      if (p.paused) {
        afterDraw(tick);
        return;
      }
      elapsed += dt;

      // 1. Sync Investigator Rig position & articulated stride/crouch/radio animation
      const p3 = worldPctTo3D(p.kinematics.x, p.kinematics.depth, p.roomId);
      playerRig.root.position.x = THREE.MathUtils.damp(playerRig.root.position.x, p3.x, 16, dt);
      playerRig.root.position.z = THREE.MathUtils.damp(playerRig.root.position.z, p3.z, 16, dt);
      playerRig.root.position.y = THREE.MathUtils.damp(playerRig.root.position.y, p3.y, 16, dt);

      const aim3 = worldPctTo3D(p.aimWorld.x, Math.max(0.1, Math.min(0.9, (p.aimWorld.y - 68) / 20 + 0.5)), p.roomId);
      const aimPitchRad = Math.atan2(aim3.y + 0.5 - (p3.y + 1.05), Math.max(0.8, Math.abs(aim3.x - p3.x)));

      const playerTargets = computeInvestigatorTargets({
        pose: p.kinematics.pose,
        stridePhase: p.kinematics.stridePhase,
        breathPhase: p.kinematics.breathPhase,
        flashlightOn: p.flashlightOn,
        aimPitchRad,
        reducedMotion: p.reducedMotion,
        anomalyShake: p.anomalyIntensity > 0 ? Math.sin(elapsed * 5.5) * 0.4 : 0,
      });
      applyMotionTargetsToRig(playerRig, playerTargets, dt, p.kinematics.facing, {
        showFlashlight: p.kinematics.pose !== 'radio' && p.kinematics.pose !== 'pickup',
        showRadio: p.kinematics.pose === 'radio' || p.radioOpen,
      });

      // Sync Investigator Brass Flashlight 3D SpotLight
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

      // 2. Sync NPC (Inspector Voss) Rig
      if (p.showNpc && p.npcAnchor && p.cruiserVisible) {
        npcRig.root.visible = true;
        const n3 = worldPctTo3D(p.npcAnchor.x, p.npcAnchor.depth, p.roomId);
        npcRig.root.position.set(n3.x, n3.y, n3.z);
        const npcTargets = computeNpcTargets({
          emote: p.npcEmote,
          breathPhase: elapsed * 1.45,
          isTalking: p.dialogueOpen,
          reducedMotion: p.reducedMotion,
        });
        applyMotionTargetsToRig(npcRig, npcTargets, dt, p.npcFacingLeft ? 'left' : 'right', {
          showFlashlight: false,
          showRadio: false,
        });
      } else {
        npcRig.root.visible = false;
      }

      // 3. Goal Click-to-Walk Ring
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

      // 4. Update River Road Environment Props, Rain, Mist, Sodium Resonance & Anomalies
      scene3D.updateEnvironment({
        timeSec: elapsed,
        dt,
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
      });

      // 5. Smooth Damped Perspective Tracking Camera (respects zoom, dialogue focus, anomaly sway)
      const baseTargetX = (p.cameraDirector.x - 50) * 0.28;
      const dialogueOffsetX = p.dialogueOpen && p.npcAnchor ? 0.55 : 0;
      const swayX = p.reducedMotion ? 0 : Math.sin(elapsed * 0.45) * 0.06;
      const swayY = p.reducedMotion ? 0 : Math.cos(elapsed * 0.38) * 0.035;
      const zDist = (p.dialogueOpen ? 8.8 : 10.75) / Math.max(0.88, p.cameraDirector.zoom);
      const camY = p.dialogueOpen ? 1.88 : 2.15;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, baseTargetX + dialogueOffsetX + swayX, 6.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, camY + swayY, 6.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, zDist, 6.5, dt);
      camera.lookAt(camera.position.x, p.dialogueOpen ? 1.08 : 1.05, -0.35);
      camera.updateMatrixWorld();

      // 6. Render WebGL frame
      renderer.render(scene, camera);

      // 7. Project exact 3D anchors into normalized viewport % for aligned speech bubbles & reticles
      if (p.onProjectedAnchors) {
        const playerPos = new THREE.Vector3();
        playerRig.headAnchorWorld.getWorldPosition(playerPos);
        const playerHead = projectToViewportPct(playerPos, camera);

        let npcHead: { xPct: number; yPct: number } | null = null;
        if (npcRig.root.visible) {
          const npcPos = new THREE.Vector3();
          npcRig.headAnchorWorld.getWorldPosition(npcPos);
          npcHead = projectToViewportPct(npcPos, camera);
        }

        const hotspots: Record<string, { xPct: number; yPct: number }> = {};
        const propsProj: Record<string, { xPct: number; yPct: number }> = {};
        let puzzleProj: { xPct: number; yPct: number } | null = null;

        Object.entries(scene3D.anchorNodes).forEach(([key, obj]) => {
          const pt = projectToViewportPct(obj.position, camera);
          if (!pt) return;
          if (key === 'puzzle_terminal') puzzleProj = pt;
          else if (key.startsWith('prop_')) propsProj[key.replace(/^prop_/, '')] = pt;
          else hotspots[key] = pt;
        });

        const exitsProj: Record<string, { xPct: number; yPct: number }> = {};
        p.exits.forEach((ex) => {
          const e3 = worldPctTo3D(ex.x, ex.depth, p.roomId);
          const pt = projectToViewportPct(new THREE.Vector3(e3.x, e3.y + 0.5, e3.z), camera);
          if (pt) exitsProj[ex.id] = pt;
        });

        let goalRingProj: { xPct: number; yPct: number } | null = null;
        if (goalRingMesh.visible) {
          goalRingProj = projectToViewportPct(goalRingMesh.position, camera);
        }

        const sig = `${playerHead?.xPct ?? -1},${playerHead?.yPct ?? -1}|${npcHead?.xPct ?? -1},${npcHead?.yPct ?? -1}|${Object.values(hotspots).map((v) => `${v.xPct},${v.yPct}`).join(';')}`;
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
      goalGeo.dispose();
      goalMat.dispose();
      scene3D.dispose();
      mats.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [props.roomId, props.year, props.graphicsPreset, props.speakerId]);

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
      aria-label="Low-Poly Temporal Noir 3D River Road viewport"
    />
  );
}
