import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { GraphicsPreset } from '../../types/game';
import type { DreamSequenceBlueprint } from '../../data/dreamSequences';
import type {
  DreamInteractableHit,
  DreamSessionState,
} from '../../logic/dreamEngine';
import {
  findNearestDreamInteractable,
  getDreamRadioSignalStrength,
  getEchoWorldPos,
  stepDreamMovement,
} from '../../logic/dreamEngine';
import { buildDreamScene3D } from '../../assets/3d/environments/dreamScene3D';
import {
  applyMotionTargetsToRig,
  computeInvestigatorTargets,
  computeNpcTargets,
  stepLocomotionStateMachine,
} from '../../assets/3d/animations/locomotionBlender';
import {
  createNoirEnvironmentMap,
  getGraphicsRenderSpec,
  resolveCharacterLightSpec,
  resolveLightingProfile,
} from '../../assets/3d/lighting/lightingDirector3D';
import { createAAAPostPipeline } from '../../assets/3d/lighting/aaaPostPipeline';
import { classifyProjectedNdc } from '../../logic/cameraDirectorProfiles';
import { isSoftwareWebGL } from '../../utils/webglLifecycle';
import { detectTouchCapability, type UnifiedInputController } from '../../logic/unifiedInputController';

export interface DreamProjectedCue {
  id: string;
  kind: DreamInteractableHit['kind'];
  label: string;
  xPct: number;
  yPct: number;
  visible: boolean;
}

export interface DreamViewportTelemetry {
  nearestHit: DreamInteractableHit | null;
  cue: DreamProjectedCue | null;
  playerX: number;
  playerZ: number;
  portalOpen: boolean;
  restorationProgress: number;
}

interface Dream3DViewportProps {
  blueprint: DreamSequenceBlueprint;
  sessionRef: React.MutableRefObject<DreamSessionState>;
  inputController: UnifiedInputController;
  graphicsPreset?: GraphicsPreset;
  controlsDisabled: boolean;
  radioOpen: boolean;
  reducedMotion: boolean;
  flashSensitivity: boolean;
  highVisibility: boolean;
  cameraStability: boolean;
  secondCycle: boolean;
  onTelemetry: (t: DreamViewportTelemetry) => void;
  onTapInteract?: (hit: DreamInteractableHit) => void;
  onPortalWalkIn?: () => void;
}

/**
 * Dedicated interactive Three.js viewport for Temporal Dreams (v1.50.0 — Lucid Signal).
 * - Preserves Low-Poly Temporal Noir look with THREE.PCFShadowMap & ACESFilmicToneMapping.
 * - Uses shared UnifiedInputController (keyboard/touch/gamepad) plus click/tap-to-walk raycasting.
 * - Hides genuinely off-screen or behind-camera interaction cues via classifyProjectedNdc.
 * - Full deterministic disposal of geometries, materials, textures, PMREM, and WebGL renderer.
 */
export function Dream3DViewport({
  blueprint,
  sessionRef,
  inputController,
  graphicsPreset = 'balanced',
  controlsDisabled,
  radioOpen,
  reducedMotion,
  flashSensitivity,
  highVisibility,
  cameraStability,
  secondCycle,
  onTelemetry,
  onTapInteract,
  onPortalWalkIn,
}: Dream3DViewportProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const clickTargetRef = useRef<{ x: number; z: number; hit: DreamInteractableHit | null } | null>(null);
  const portalAutoFiredRef = useRef(false);

  const controlsDisabledRef = useRef(controlsDisabled);
  controlsDisabledRef.current = controlsDisabled;
  const radioOpenRef = useRef(radioOpen);
  radioOpenRef.current = radioOpen;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const flashRef = useRef(flashSensitivity);
  flashRef.current = flashSensitivity;
  const highVisRef = useRef(highVisibility);
  highVisRef.current = highVisibility;
  const stableRef = useRef(cameraStability);
  stableRef.current = cameraStability;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;
  const onTapInteractRef = useRef(onTapInteract);
  onTapInteractRef.current = onTapInteract;
  const onPortalWalkInRef = useRef(onPortalWalkIn);
  onPortalWalkInRef.current = onPortalWalkIn;

  useEffect(() => {
    portalAutoFiredRef.current = false;
    clickTargetRef.current = null;
  }, [blueprint.sequenceId]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const softGl = isSoftwareWebGL();
    const renderSpec = getGraphicsRenderSpec(graphicsPreset, softGl);
    const width = Math.max(280, host.clientWidth || window.innerWidth || 1280);
    const height = Math.max(220, host.clientHeight || window.innerHeight || 720);

    const renderer = new THREE.WebGLRenderer({
      antialias: !softGl,
      alpha: false,
      powerPreference: softGl ? 'default' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderSpec.maxDpr));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = renderSpec.allowShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = highVisRef.current ? 1.18 : 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = 'block h-full w-full touch-none outline-none';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(blueprint.palette.bgHex);
    scene.fog = new THREE.FogExp2(
      blueprint.palette.fogHex,
      blueprint.palette.fogDensity * (highVisRef.current ? 0.55 : 1)
    );

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.25, 90);
    const isTouch = detectTouchCapability().hasTouch;

    // Shared Noir Lighting Director profile tuned for surreal anomaly interior
    const baseProfile = resolveLightingProfile(
      `dream_${blueprint.sequenceId}`,
      blueprint.theme,
      blueprint.era,
      'anomaly'
    );
    const envResult = createNoirEnvironmentMap(renderer, {
      ...baseProfile,
      envProbe: {
        ...baseProfile.envProbe,
        zenithHex: blueprint.palette.zenithHex,
        horizonHex: blueprint.palette.horizonHex,
        groundHex: blueprint.palette.groundHex,
        warmBounceHex: blueprint.palette.fillHex,
        coolBounceHex: blueprint.palette.rimHex,
        accentHex: blueprint.palette.portalHex,
      },
    });
    scene.environment = envResult.texture;

    const hemi = new THREE.HemisphereLight(
      blueprint.palette.keyHex,
      blueprint.palette.groundHex,
      0.85
    );
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(blueprint.palette.keyHex, 2.05);
    keyLight.position.set(-6.5, 9.5, 6.2);
    if (renderSpec.allowShadows) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(renderSpec.shadowMapSize, renderSpec.shadowMapSize);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.camera.left = -10.5;
      keyLight.shadow.camera.right = 10.5;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(blueprint.palette.fillHex, 1.05);
    fillLight.position.set(7.5, 4.2, 5.2);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(blueprint.palette.rimHex, 1.45);
    rimLight.position.set(0.5, 6.2, -8.5);
    scene.add(rimLight);

    // Dedicated character face-fill & silhouette edge lights (v1.49.0 lighting continuity)
    const charLightSpec = resolveCharacterLightSpec(baseProfile);
    const charKeyFillLight = new THREE.PointLight(
      charLightSpec.fillColorHex,
      charLightSpec.fillIntensity,
      charLightSpec.fillDistance,
      1.6
    );
    const charRimLight = new THREE.PointLight(
      blueprint.palette.rimHex,
      charLightSpec.rimIntensity,
      charLightSpec.rimDistance,
      1.5
    );
    scene.add(charKeyFillLight, charRimLight);

    const dreamScene = buildDreamScene3D(blueprint, {
      quality: graphicsPreset,
      maxAnisotropy: renderSpec.anisotropyCap,
      allowTransmission: renderSpec.allowTransmission,
    });
    scene.add(dreamScene.group);

    // Shared AAA HDR Post-Processing Pipeline (unified quality across exploration, menu, and dream scenes)
    const postPipeline = createAAAPostPipeline(renderer, scene, camera, {
      width,
      height,
      grade: baseProfile.grade,
      renderSpec,
      reducedMotion: reducedMotionRef.current,
      flashSensitivity: flashRef.current,
    });

    // Click/tap-to-walk raycasting onto the walkable plane y = 0
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const walkPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const intersectPt = new THREE.Vector3();

    const handleCanvasPointerDown = (e: PointerEvent) => {
      if (controlsDisabledRef.current) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(walkPlane, intersectPt)) {
        const tx = Math.max(blueprint.walkBounds.minX, Math.min(blueprint.walkBounds.maxX, intersectPt.x));
        const tz = Math.max(blueprint.walkBounds.minZ, Math.min(blueprint.walkBounds.maxZ, intersectPt.z));

        // Check if player tapped close to an interactive object directly
        const s = sessionRef.current;
        const probeSession: DreamSessionState = { ...s, playerX: tx, playerZ: tz };
        const tapHit = findNearestDreamInteractable(probeSession, blueprint, 1.35);
        if (tapHit) {
          const curDist = Math.hypot(s.playerX - tapHit.x, s.playerZ - tapHit.z);
          if (curDist <= 2.25) {
            onTapInteractRef.current?.(tapHit);
            return;
          }
          clickTargetRef.current = { x: tx, z: tz, hit: tapHit };
        } else {
          clickTargetRef.current = { x: tx, z: tz, hit: null };
        }
      }
    };
    renderer.domElement.addEventListener('pointerdown', handleCanvasPointerDown);

    // Responsive sizing observer
    const applyResize = () => {
      const nw = Math.max(280, host.clientWidth || window.innerWidth || 1280);
      const nh = Math.max(220, host.clientHeight || window.innerHeight || 720);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
      postPipeline.resize(nw, nh);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(applyResize) : null;
    ro?.observe(host);
    window.addEventListener('resize', applyResize);

    // Scratch vectors for zero-GC projection
    const projVec = new THREE.Vector3();
    let camX = blueprint.spawnPos[0] + 1.8;
    let camY = 3.25;
    let camZ = 9.2;
    let lookX = blueprint.spawnPos[0] + 1.2;
    let timeSec = 0;
    let lastMs = performance.now();
    let lastTelemetryMs = 0;
    let rafId = 0;
    let disposed = false;

    if (!softGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Ignore precompile fallback on restricted drivers
      }
    }

    const tick = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      timeSec += dt;

      const s = sessionRef.current;

      // Update dynamic accessibility values cleanly
      renderer.toneMappingExposure = highVisRef.current ? 1.18 : 1.06;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = blueprint.palette.fogDensity * (highVisRef.current ? 0.52 : 1.0);
      }

      // Poll gamepad left stick if connected
      if (!controlsDisabledRef.current && typeof navigator !== 'undefined' && navigator.getGamepads) {
        try {
          const pads = navigator.getGamepads();
          const gp = pads?.[0];
          if (gp) {
            const gx = gp.axes[0] ?? 0;
            const gy = gp.axes[1] ?? 0;
            inputController.setGamepadSample(gx, gy, 0.18, 1.0);
          }
        } catch {
          // Ignore gamepad security restrictions
        }
      }

      let moveX = 0;
      let moveZ = 0;
      let brisk = false;

      if (!controlsDisabledRef.current) {
        const snap = inputController.resolveFrame();
        if (snap.hasManualInput) {
          moveX =
            snap.input.moveX ??
            ((snap.input.right ? 1 : 0) - (snap.input.left ? 1 : 0));
          moveZ =
            snap.input.moveY ??
            ((snap.input.down ? 1 : 0) - (snap.input.up ? 1 : 0));
          brisk = snap.input.brisk;
          clickTargetRef.current = null;
        } else if (clickTargetRef.current) {
          const dx = clickTargetRef.current.x - s.playerX;
          const dz = clickTargetRef.current.z - s.playerZ;
          const dist = Math.hypot(dx, dz);
          if (dist <= 0.28) {
            const hit = clickTargetRef.current.hit;
            clickTargetRef.current = null;
            if (hit) onTapInteractRef.current?.(hit);
          } else {
            moveX = dx / dist;
            moveZ = dz / dist;
            brisk = dist > 3.6;
          }
        }
      } else {
        clickTargetRef.current = null;
      }

      stepDreamMovement(s, moveX, moveZ, brisk, dt, blueprint.walkBounds);

      // Echo gently travels along its dream path and loops slowly until followed
      if (!s.echoFollowed && !reducedMotionRef.current) {
        s.echoProgress = (s.echoProgress + dt * 0.095) % 1;
      }
      const [echoX, echoZ] = getEchoWorldPos(blueprint, s.echoProgress);

      // Restoration smoothly interpolates toward collected fragments + radio lock
      const targetRestore =
        (s.collectedFragments.length + (s.radioLocked ? 1 : 0)) / (blueprint.fragments.length + 1);
      s.restorationProgress += (targetRestore - s.restorationProgress) * (1 - Math.exp(-3.2 * dt));

      const signalStrength = getDreamRadioSignalStrength(s.radioFreqMhz, blueprint);

      // Optional gentle portal walk-in trigger when player steps directly through aligned doorway
      if (s.portalOpen && !controlsDisabledRef.current && !portalAutoFiredRef.current) {
        const pd = Math.hypot(s.playerX - blueprint.portalPos[0], s.playerZ - blueprint.portalPos[1]);
        if (pd < 0.72) {
          portalAutoFiredRef.current = true;
          onPortalWalkInRef.current?.();
        }
      }

      // Character animation state machines (v1.48.3 + v1.49.0 facial/hair/blinking)
      const pose = radioOpenRef.current
        ? 'radio'
        : s.isMoving
          ? brisk
            ? 'brisk'
            : 'walk'
          : 'idle';

      s.locomotion = stepLocomotionStateMachine(
        s.locomotion,
        {
          pose,
          actualSpeedMps: s.actualSpeedMps,
          stridePhase: s.stridePhase,
          movementActive: s.isMoving,
          reducedMotion: reducedMotionRef.current,
        },
        dt
      );

      const playerTargets = computeInvestigatorTargets({
        pose,
        stridePhase: s.stridePhase,
        breathPhase: s.breathPhase,
        flashlightOn: true,
        reducedMotion: reducedMotionRef.current,
        tensionLevel: s.portalOpen ? 1 : 2,
        archetype: 'investigator',
        locomotionState: s.locomotion,
        timeSec,
        anomalyIntensity: 1 - s.restorationProgress,
      });
      dreamScene.playerRig.root.position.set(s.playerX, 0, s.playerZ);
      applyMotionTargetsToRig(dreamScene.playerRig, playerTargets, dt, s.facing, {
        showFlashlight: !radioOpenRef.current,
        flashlightOn: true,
        aimPitchRad: -0.06,
        showRadio: radioOpenRef.current,
      });

      const echoTargets = computeNpcTargets({
        emote: 'tense',
        breathPhase: s.breathPhase * 0.85,
        isTalking: false,
        isEcho: true,
        reducedMotion: reducedMotionRef.current,
        archetype: blueprint.echo.archetype,
        timeSec,
        anomalyIntensity: 0.75,
      });
      applyMotionTargetsToRig(
        dreamScene.echoRig,
        echoTargets,
        dt,
        blueprint.echo.endPos[0] >= blueprint.echo.startPos[0] ? 'right' : 'left',
        { showFlashlight: false, showRadio: false }
      );

      const encDx = s.playerX - blueprint.encounter.position[0];
      const encYaw = Math.max(-0.55, Math.min(0.55, encDx * 0.14));
      const encounterTargets = computeNpcTargets({
        emote: blueprint.encounter.expression === 'grief' ? 'shaken' : 'idle',
        breathPhase: s.breathPhase * 0.9,
        isTalking: s.activeCard?.kind === 'encounter',
        isEcho: blueprint.encounter.archetype === 'operator',
        reducedMotion: reducedMotionRef.current,
        lookYaw: encYaw,
        archetype: blueprint.encounter.archetype,
        expression: blueprint.encounter.expression,
        secondCycleActive: secondCycle,
        timeSec,
        anomalyIntensity: (1 - s.restorationProgress) * 0.65,
      });
      applyMotionTargetsToRig(
        dreamScene.encounterRig,
        encounterTargets,
        dt,
        s.playerX < blueprint.encounter.position[0] ? 'left' : 'right',
        { showFlashlight: false, showRadio: false }
      );

      // Update dedicated character key-fill & rim lights tracking player
      charKeyFillLight.position.set(s.playerX + 0.8, 1.85, s.playerZ + 2.35);
      charRimLight.position.set(s.playerX - 1.1, 2.25, s.playerZ - 2.1);

      // Update surreal world elements
      dreamScene.update({
        timeSec,
        dt,
        restorationProgress: s.restorationProgress,
        collectedFragments: s.collectedFragments,
        symbolInspected: s.symbolInspected,
        echoFollowed: s.echoFollowed,
        echoX,
        echoZ,
        portalOpen: s.portalOpen,
        radioSignalStrength: signalStrength,
        reducedMotion: reducedMotionRef.current,
        flashSensitivity: flashRef.current,
        highVisibility: highVisRef.current,
      });

      // Adaptive camera framing (portrait mobile / landscape mobile / tablet / desktop)
      const w = host.clientWidth || width;
      const h = host.clientHeight || height;
      const aspect = w / Math.max(1, h);
      const isPortrait = aspect < 0.92;
      const isShortLandscape = !isPortrait && h <= 520;

      const targetFov = isPortrait ? 52 : isShortLandscape ? 46 : isTouch ? 44 : 40;
      if (Math.abs(camera.fov - targetFov) > 0.15) {
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-5 * dt));
        camera.updateProjectionMatrix();
      }

      const desiredZ = isPortrait ? 12.2 : isShortLandscape ? 8.1 : aspect > 2.0 ? 8.8 : 9.4;
      const desiredY = isPortrait ? 3.55 : isShortLandscape ? 2.65 : 3.05;
      const lead = stableRef.current || reducedMotionRef.current ? 0 : (s.facing === 'right' ? 0.65 : -0.65);
      const desiredCamX = Math.max(-5.2, Math.min(5.2, s.playerX * 0.78 + lead));
      const desiredLookX = Math.max(-5.6, Math.min(5.6, s.playerX * 0.85 + lead * 0.55));
      const swayX =
        stableRef.current || reducedMotionRef.current ? 0 : Math.sin(timeSec * 0.45) * 0.12;
      const swayY =
        stableRef.current || reducedMotionRef.current ? 0 : Math.cos(timeSec * 0.38) * 0.05;

      const kCam = 1 - Math.exp(-(stableRef.current ? 4.2 : 5.5) * dt);
      camX += (desiredCamX + swayX - camX) * kCam;
      camY += (desiredY + swayY - camY) * kCam;
      camZ += (desiredZ - camZ) * kCam;
      lookX += (desiredLookX - lookX) * kCam;

      camera.position.set(camX, camY, camZ);
      camera.lookAt(lookX, 1.15, -0.35);

      const dVelX = reducedMotionRef.current ? 0 : (desiredCamX + swayX - camX) * 0.008;
      const dVelY = reducedMotionRef.current ? 0 : (desiredY + swayY - camY) * 0.006;
      postPipeline.updateFrame({
        timeSec: reducedMotionRef.current ? 0 : timeSec,
        velocityX: dVelX,
        velocityY: dVelY,
        grade: baseProfile.grade,
        reducedMotion: reducedMotionRef.current,
        flashSensitivity: flashRef.current,
        anomalyIntensity: Math.max(0, (1 - s.restorationProgress) * 0.45),
      });
      postPipeline.render();

      // Project nearest interactable cue (throttled ~18Hz to keep React calm!)
      if (nowMs - lastTelemetryMs > 55) {
        lastTelemetryMs = nowMs;
        const nearestHit = findNearestDreamInteractable(s, blueprint);
        let cue: DreamProjectedCue | null = null;
        if (nearestHit) {
          let wy = 1.65;
          if (nearestHit.kind === 'portal') wy = 2.4;
          else if (nearestHit.kind === 'symbol') wy = blueprint.symbol.position[1] + 0.82;
          else if (nearestHit.kind === 'fragment') wy = 1.48;
          else if (nearestHit.kind === 'encounter' || nearestHit.kind === 'echo') wy = 2.02;

          projVec.set(nearestHit.x, wy, nearestHit.z);
          projVec.project(camera);
          const cls = classifyProjectedNdc(projVec.x, projVec.y, projVec.z);
          if (cls.visible) {
            cue = {
              id: nearestHit.id,
              kind: nearestHit.kind,
              label: nearestHit.label,
              xPct: cls.xPct,
              yPct: cls.yPct,
              visible: true,
            };
          }
        }
        onTelemetryRef.current({
          nearestHit,
          cue,
          playerX: s.playerX,
          playerZ: s.playerZ,
          portalOpen: s.portalOpen,
          restorationProgress: s.restorationProgress,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', applyResize);
      renderer.domElement.removeEventListener('pointerdown', handleCanvasPointerDown);
      dreamScene.dispose();
      postPipeline.dispose();
      envResult.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [blueprint, graphicsPreset, inputController, secondCycle, sessionRef]);

  return (
    <div
      ref={hostRef}
      className="relative h-full w-full overflow-hidden bg-[#05080d]"
      aria-label={`Interactive 3D dream environment: ${blueprint.title}`}
    />
  );
}
