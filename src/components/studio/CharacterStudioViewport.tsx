import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  type CharacterArchetypeId,
  type CharacterRig3D,
} from '../../assets/3d/characters/characterRig';
import {
  applyInspectionShadingMode,
  buildFacialLandmarkMarkers,
  buildInspectionSocketGizmos,
  disposeInspectionDebugMaterials,
  INSPECTION_STRESS_SEQUENCE,
  type InspectionMaterialFilter,
  type InspectionShadingMode,
} from '../../assets/3d/characters/flagshipCharacterMaster';
import {
  createUnifiedCharacterAsset,
  tryUpgradeCharacterAssetWithGltf,
  type UnifiedCharacterAssetHandle,
} from '../../assets/3d/animations/gltfClipAdapter';
import { createNoirMaterialLibrary, type NoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import {
  applyMotionTargetsToRig,
  computeInvestigatorTargets,
  computeNpcTargets,
  createLocomotionMachineState,
  stepLocomotionStateMachine,
} from '../../assets/3d/animations/locomotionBlender';
import { computeGaitSyncRate } from '../../assets/3d/animations/characterIK';
import type { CharacterExpressionId } from '../../assets/3d/animations/facialExpressions';
import { buildEpisodeScene3D, type UnifiedScene3DHandle } from '../../assets/3d/environments/episodeScenes3D';
import type { CharacterPose } from '../../types/exploration';
import type { YearKey } from '../../types/game';
import {
  computeAutoFramedCamera,
  getDefaultStudioPresentation,
  resolveShadowMapSize,
  STUDIO_LIGHTING_PRESETS,
  type CharacterCameraPresetId,
  type CharacterEquipmentOptionId,
  type CharacterStudioPoseId,
  type FramingBounds,
  type StudioLightingPresetId,
  type StudioRenderSettings,
} from '../../logic/mediaStudioEngine';
import { attachWebGLContextHandlers, isSoftwareWebGL } from '../../utils/webglLifecycle';
import { captureThreeSnapshotCanvas } from '../../utils/studioExport';

export interface CharacterStudioViewportHandle {
  captureFrame: (width: number, height: number, transparent: boolean) => HTMLCanvasElement | null;
  captureTurnaroundViews: (
    panelWidth: number,
    panelHeight: number,
    transparent: boolean
  ) => Array<{ label: string; canvas: HTMLCanvasElement }>;
  autoFrameNow: (presetId?: CharacterCameraPresetId) => void;
  resetCamera: () => void;
  setTurntableCycle: (active: boolean, onComplete?: () => void) => void;
  getCanvas: () => HTMLCanvasElement | null;
  getRigStats: () => {
    rigMode: string;
    bones: number;
    vertices: number;
    triangles: number;
    meshes: number;
    skinnedMeshes: number;
    uniqueMaterials: number;
    buildTimeMs?: number;
  } | null;
}

export interface CharacterInspectionLabState {
  neutralAnatomy: boolean;
  shadingMode: InspectionShadingMode;
  materialFilter: InspectionMaterialFilter;
  showSkeleton: boolean;
  showLandmarks: boolean;
  showSockets: boolean;
  stressTest: boolean;
  hideHeadwear?: boolean;
  hideEquipment?: boolean;
  hideOuterCoat?: boolean;
  hideScarf?: boolean;
}

const CAST_LINEUP_IDS: CharacterArchetypeId[] = ['investigator', 'voss', 'maren', 'emil'];
const CAST_LINEUP_X = [-1.15, -0.38, 0.38, 1.15];

function applyLayerIsolation(rig: CharacterRig3D | null, lab?: CharacterInspectionLabState): void {
  if (!rig) return;
  const hideHeadwear = Boolean(lab?.hideHeadwear);
  const hideEquipment = Boolean(lab?.hideEquipment);
  const hideOuterCoat = Boolean(lab?.hideOuterCoat);
  const hideScarf = Boolean(lab?.hideScarf);
  rig.root.traverse((obj) => {
    if (obj.name.startsWith('flagship_headwear_') || obj.name.startsWith('cast_headwear_')) {
      obj.visible = !hideHeadwear;
    } else if (
      obj.name === 'wardrobe_outer_coat' ||
      obj.name === 'skinned_coat_skirt' ||
      obj.name.startsWith('coat_panel_') ||
      obj.name === 'coat_rear_vent_underlay'
    ) {
      obj.visible = !hideOuterCoat;
    } else if (
      obj.name === 'maren_folded_scarf' ||
      obj.name === 'scarf_seg_1' ||
      obj.name === 'scarf_seg_2'
    ) {
      obj.visible = !hideScarf;
    } else if (
      hideEquipment &&
      (obj === rig.flashlightProp ||
        obj === rig.radioProp ||
        obj === rig.evidenceProp ||
        obj === rig.cameraProp ||
        obj === rig.notebookProp ||
        obj === rig.cassetteProp ||
        obj === rig.compassProp ||
        obj === rig.toolProp)
    ) {
      obj.visible = false;
    }
  });
}

export interface CharacterStudioViewportProps {
  characterId: CharacterArchetypeId;
  year: YearKey;
  pose: CharacterStudioPoseId;
  equipment: CharacterEquipmentOptionId;
  expression: CharacterExpressionId;
  lightingPresetId: StudioLightingPresetId;
  cameraPresetId: CharacterCameraPresetId;
  turntablePlaying: boolean;
  turntableSpeed: number;
  animationPlaying: boolean;
  renderSettings: StudioRenderSettings;
  inspectionLab?: CharacterInspectionLabState;
  characterPrototype?: 'v2' | 'v3_maren_prototype' | 'human_v4';
  className?: string;
}

function createSoftContactTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createCycloramaBackdrop(): {
  group: THREE.Group;
  mat: THREE.MeshStandardMaterial;
  geo: THREE.BufferGeometry;
} {
  // Wide seamless studio L-cyclorama sweep eliminating sharp floor/side boundary edges
  const geo = new THREE.PlaneGeometry(34, 15, 1, 32);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i) + 7.5; // 0..15
    if (y < 4.4) {
      const t = 1 - y / 4.4;
      // Smooth continuous cosine cove transitioning floor (z=+8.2) smoothly into back wall
      pos.setY(i, Math.max(0, y - 0.14 * t));
      pos.setZ(i, Math.pow(t, 2.2) * 8.2);
    } else {
      pos.setY(i, y);
      pos.setZ(i, 0);
    }
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -0.015, -5.8);
  mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.name = 'studio_cyclorama';
  group.add(mesh);
  return { group, mat, geo };
}

function mapStudioPoseToCharacterPose(pose: CharacterStudioPoseId): CharacterPose {
  switch (pose) {
    case 'walk':
      return 'walk';
    case 'investigate':
      return 'inspect';
    case 'crouch':
      return 'crouch';
    case 'flashlight_aim':
      return 'flashlight';
    case 'radio_listen':
      return 'radio';
    case 'camera_frame':
      return 'camera';
    case 'notebook_read':
      return 'notebook';
    case 'evidence_hold':
      return 'present_evidence';
    case 'operate_tool':
      return 'operate';
    case 'idle':
    default:
      return 'idle';
  }
}


function computeVisibleBounds(root: THREE.Object3D): FramingBounds {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const temp = new THREE.Box3();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    // Ignore ground contact shadow disc when computing character height bounds
    if (obj.geometry instanceof THREE.PlaneGeometry && obj.position.y < 0.05) return;
    temp.setFromObject(obj);
    if (!temp.isEmpty()) box.union(temp);
  });
  if (box.isEmpty()) {
    return { minX: -0.35, minY: 0, minZ: -0.25, maxX: 0.35, maxY: 1.72, maxZ: 0.25 };
  }
  return {
    minX: box.min.x,
    minY: Math.max(0, box.min.y),
    minZ: box.min.z,
    maxX: box.max.x,
    maxY: box.max.y,
    maxZ: box.max.z,
  };
}

function applyMaterialTuning(
  rig: CharacterRig3D | null,
  wireframe: boolean,
  roughnessScale: number,
  shadowOpacity: number
): void {
  if (!rig) return;
  const shadowMat = rig.contactShadow.material;
  if (shadowMat instanceof THREE.MeshBasicMaterial) {
    shadowMat.opacity = THREE.MathUtils.clamp(shadowOpacity, 0, 1);
  }
  rig.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mat = obj.material;
    if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
      if (mat.userData.__baseRoughness === undefined) {
        mat.userData.__baseRoughness = mat.roughness;
      }
      mat.wireframe = wireframe;
      mat.roughness = THREE.MathUtils.clamp(mat.userData.__baseRoughness * roughnessScale, 0.08, 1);
      mat.needsUpdate = false;
    }
  });
}

export const CharacterStudioViewport = forwardRef<
  CharacterStudioViewportHandle,
  CharacterStudioViewportProps
>(function CharacterStudioViewport(
  {
    characterId,
    year,
    pose,
    equipment,
    expression,
    lightingPresetId,
    cameraPresetId,
    turntablePlaying,
    turntableSpeed,
    animationPlaying,
    renderSettings,
    inspectionLab,
    characterPrototype,
    className = '',
  },
  ref
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const debugOverlaysRef = useRef<{
    skeletonHelper: THREE.SkeletonHelper | null;
    landmarksGroup: THREE.Group | null;
    socketGizmos: THREE.Object3D[];
  }>({ skeletonHelper: null, landmarksGroup: null, socketGizmos: [] });
  const [contextLost, setContextLost] = useState(false);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const composerRef = useRef<EffectComposer | null>(null);
  const bokehPassRef = useRef<BokehPass | null>(null);
  const matsRef = useRef<NoirMaterialLibrary | null>(null);
  const contactTexRef = useRef<THREE.CanvasTexture | null>(null);

  const rigParentRef = useRef<THREE.Group | null>(null);
  const primaryAssetRef = useRef<UnifiedCharacterAssetHandle | null>(null);
  const secondaryAssetRef = useRef<UnifiedCharacterAssetHandle | null>(null);
  const extraAssetsRef = useRef<Array<{ id: CharacterArchetypeId; asset: UnifiedCharacterAssetHandle }>>([]);
  const primaryRigRef = useRef<CharacterRig3D | null>(null);
  const secondaryRigRef = useRef<CharacterRig3D | null>(null);

  const plinthGroupRef = useRef<THREE.Group | null>(null);
  const cycloramaRef = useRef<{
    group: THREE.Group;
    mat: THREE.MeshStandardMaterial;
    geo: THREE.BufferGeometry;
  } | null>(null);
  const envGroupRef = useRef<THREE.Group | null>(null);
  const envSceneRef = useRef<UnifiedScene3DHandle | null>(null);
  const lightsRef = useRef<{
    key: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
  } | null>(null);

  const isSoftRef = useRef(false);
  const stateRef = useRef({
    characterId,
    year,
    pose,
    equipment,
    expression,
    lightingPresetId,
    cameraPresetId,
    turntablePlaying,
    turntableSpeed,
    animationPlaying,
    renderSettings,
    inspectionLab,
    characterPrototype,
  });
  stateRef.current = {
    characterId,
    year,
    pose,
    equipment,
    expression,
    lightingPresetId,
    cameraPresetId,
    turntablePlaying,
    turntableSpeed,
    animationPlaying,
    renderSettings,
    inspectionLab,
    characterPrototype,
  };

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    fov: number;
  }>({
    active: false,
    pos: new THREE.Vector3(1.55, 1.15, 2.85),
    target: new THREE.Vector3(0, 0.92, 0),
    fov: 34,
  });

  const cycleRef = useRef<{
    active: boolean;
    accumulatedRad: number;
    onComplete?: () => void;
  }>({ active: false, accumulatedRad: 0 });

  const frameCameraToBounds = (presetId: CharacterCameraPresetId, instant = false) => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    const parent = rigParentRef.current;
    if (!cam || !controls || !parent) return;

    // Ensure directional & turnaround presets always show exact canonical facing angle
    if (
      presetId.startsWith('turnaround_') ||
      presetId === 'full_body' ||
      presetId === 'three_quarter' ||
      presetId === 'portrait' ||
      presetId === 'close_up' ||
      presetId === 'low_angle' ||
      presetId === 'rear_detail'
    ) {
      parent.rotation.y = 0;
    }

    const bounds = computeVisibleBounds(parent);
    const solved = computeAutoFramedCamera(bounds, presetId, cam.aspect || 16 / 9);
    cameraGoalRef.current = {
      active: !instant,
      pos: new THREE.Vector3(...solved.position),
      target: new THREE.Vector3(...solved.target),
      fov: solved.fov,
    };
    if (instant) {
      cam.position.set(...solved.position);
      cam.fov = solved.fov;
      cam.updateProjectionMatrix();
      controls.target.set(...solved.target);
      controls.update();
    }
  };

  useImperativeHandle(ref, () => ({
    captureFrame: (width: number, height: number, transparent: boolean) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;

      const plinth = plinthGroupRef.current;
      const cyc = cycloramaRef.current?.group;
      const envGroup = envGroupRef.current;
      const rig1 = primaryRigRef.current;
      const rig2 = secondaryRigRef.current;

      const prevPlinth = plinth?.visible ?? false;
      const prevCyc = cyc?.visible ?? false;
      const prevEnv = envGroup?.visible ?? false;
      const prevS1 = rig1?.contactShadow.visible ?? false;
      const prevS2 = rig2?.contactShadow.visible ?? false;

      return captureThreeSnapshotCanvas(renderer, scene, camera, width, height, {
        transparent,
        exposure: stateRef.current.renderSettings.exposure,
        beforeRender: () => {
          if (transparent) {
            if (plinth) plinth.visible = false;
            if (cyc) cyc.visible = false;
            if (envGroup) envGroup.visible = false;
            if (rig1) rig1.contactShadow.visible = false;
            if (rig2) rig2.contactShadow.visible = false;
          }
        },
        afterRender: () => {
          if (transparent) {
            if (plinth) plinth.visible = prevPlinth;
            if (cyc) cyc.visible = prevCyc;
            if (envGroup) envGroup.visible = prevEnv;
            if (rig1) rig1.contactShadow.visible = prevS1;
            if (rig2) rig2.contactShadow.visible = prevS2;
          }
        },
      });
    },
    captureTurnaroundViews: (panelWidth: number, panelHeight: number, transparent: boolean) => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      const parent = rigParentRef.current;
      if (!renderer || !scene || !camera || !controls || !parent) return [];

      const savedPos = camera.position.clone();
      const savedTarget = controls.target.clone();
      const savedFov = camera.fov;
      const savedRotY = parent.rotation.y;
      const prevPlinth = plinthGroupRef.current?.visible ?? false;
      const prevCyc = cycloramaRef.current?.group.visible ?? false;
      const prevEnv = envGroupRef.current?.visible ?? false;

      parent.rotation.y = 0;
      const bounds = computeVisibleBounds(parent);
      const panelAspect = panelWidth / Math.max(1, panelHeight);

      const shots: Array<{ id: CharacterCameraPresetId; label: string }> = [
        { id: 'turnaround_front', label: 'Front (0°)' },
        { id: 'three_quarter', label: '3/4 Hero' },
        { id: 'turnaround_side', label: 'Side (90°)' },
        { id: 'turnaround_rear', label: 'Rear (180°)' },
      ];

      const results: Array<{ label: string; canvas: HTMLCanvasElement }> = [];
      try {
        for (const shot of shots) {
          const solved = computeAutoFramedCamera(bounds, shot.id, panelAspect);
          camera.position.set(...solved.position);
          camera.fov = solved.fov;
          camera.updateProjectionMatrix();
          controls.target.set(...solved.target);
          controls.update();

          const snap = captureThreeSnapshotCanvas(renderer, scene, camera, panelWidth, panelHeight, {
            transparent,
            exposure: stateRef.current.renderSettings.exposure,
            beforeRender: () => {
              if (transparent) {
                if (plinthGroupRef.current) plinthGroupRef.current.visible = false;
                if (cycloramaRef.current) cycloramaRef.current.group.visible = false;
                if (envGroupRef.current) envGroupRef.current.visible = false;
                if (primaryRigRef.current) primaryRigRef.current.contactShadow.visible = false;
                if (secondaryRigRef.current) secondaryRigRef.current.contactShadow.visible = false;
              }
            },
            afterRender: () => {
              if (transparent) {
                if (plinthGroupRef.current) plinthGroupRef.current.visible = prevPlinth;
                if (cycloramaRef.current) cycloramaRef.current.group.visible = prevCyc;
                if (envGroupRef.current) envGroupRef.current.visible = prevEnv;
              }
            },
          });
          results.push({ label: shot.label, canvas: snap });
        }
      } finally {
        parent.rotation.y = savedRotY;
        camera.position.copy(savedPos);
        camera.fov = savedFov;
        camera.updateProjectionMatrix();
        controls.target.copy(savedTarget);
        controls.update();
      }
      return results;
    },
    autoFrameNow: (presetId?: CharacterCameraPresetId) => {
      frameCameraToBounds(presetId ?? stateRef.current.cameraPresetId, false);
    },
    resetCamera: () => {
      if (rigParentRef.current) rigParentRef.current.rotation.y = 0;
      frameCameraToBounds('three_quarter', false);
    },
    setTurntableCycle: (active: boolean, onComplete?: () => void) => {
      cycleRef.current = { active, accumulatedRad: 0, onComplete };
    },
    getCanvas: () => rendererRef.current?.domElement ?? null,
    getRigStats: () => {
      const r = primaryRigRef.current;
      if (!r) return null;
      let totalVerts = 0;
      let totalTris = 0;
      let totalMeshes = 0;
      let skinnedMeshes = 0;
      const matsSet = new Set<THREE.Material>();
      const isEffectivelyVisible = (obj: THREE.Object3D): boolean => {
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          if (!cur.visible) return false;
          if (cur === r.root) break;
          cur = cur.parent;
        }
        return true;
      };
      r.root.traverse((obj) => {
        if (obj === r.contactShadow || !isEffectivelyVisible(obj)) return;
        if (obj.name.startsWith('inspection_')) return;
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.geometry) {
          totalMeshes += 1;
          if ((m as THREE.SkinnedMesh).isSkinnedMesh) skinnedMeshes += 1;
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => matsSet.add(mat));
          } else if (m.material) {
            matsSet.add(m.material);
          }
          const pos = m.geometry.attributes.position;
          if (pos) totalVerts += pos.count;
          totalTris += m.geometry.index
            ? m.geometry.index.count / 3
            : pos
            ? pos.count / 3
            : 0;
        }
      });
      return {
        rigMode: r.rigMode,
        bones: r.skinnedHandle?.skeleton.bones.length ?? 0,
        vertices: Math.round(totalVerts),
        triangles: Math.round(totalTris),
        meshes: totalMeshes,
        skinnedMeshes,
        uniqueMaterials: matsSet.size,
      };
    },
  }));

  // 1. Initialize Three.js WebGL stage once on mount
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const soft = isSoftwareWebGL();
    isSoftRef.current = soft;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070c14);
    scene.fog = new THREE.FogExp2(0x070c14, 0.028);
    sceneRef.current = scene;

    const w = Math.max(1, host.clientWidth || 640);
    const h = Math.max(1, host.clientHeight || 480);

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.08, 90);
    camera.position.set(1.55, 1.15, 2.85);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !soft && stateRef.current.renderSettings.antiAliasing !== 'off',
      alpha: true,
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
    controls.dampingFactor = 0.075;
    controls.enablePan = true;
    controls.minDistance = 0.48;
    controls.maxDistance = 10.5;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.target.set(0, 0.92, 0);
    controls.update();
    const cancelGoal = () => {
      cameraGoalRef.current.active = false;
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
          aperture: stateRef.current.renderSettings.dofAperture * 0.004,
          maxblur: 0.0085,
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

    const key = new THREE.DirectionalLight(0xf4cc8f, 2.35);
    key.position.set(2.4, 3.1, 2.8);
    key.castShadow = !soft;
    const shadowSize = Math.min(
      soft ? 512 : 2048,
      resolveShadowMapSize(stateRef.current.renderSettings.shadowQuality) || 1024
    );
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 16;
    key.shadow.camera.left = -2.8;
    key.shadow.camera.right = 2.8;
    key.shadow.camera.top = 2.8;
    key.shadow.camera.bottom = -1.2;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0x6b8da8, 0.72);
    fill.position.set(-2.8, 1.4, 2.0);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0x64d2cd, 2.15);
    rim.position.set(-1.8, 2.4, -2.6);
    scene.add(rim);

    const hemi = new THREE.HemisphereLight(0x7ba0b8, 0x131921, 0.58);
    scene.add(hemi);
    lightsRef.current = { key, fill, rim, hemi };

    // Seamless curved studio cyclorama
    const cyc = createCycloramaBackdrop();
    scene.add(cyc.group);
    cycloramaRef.current = cyc;

    // Optional studio pedestal
    const plinthGroup = new THREE.Group();
    const discGeo = new THREE.CylinderGeometry(1.25, 1.32, 0.09, 56);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x141a22,
      roughness: 0.74,
      metalness: 0.18,
    });
    const discMesh = new THREE.Mesh(discGeo, discMat);
    discMesh.position.y = -0.045;
    discMesh.receiveShadow = true;
    plinthGroup.add(discMesh);

    const ringGeo = new THREE.TorusGeometry(1.25, 0.008, 10, 72);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x64d2cd,
      emissive: 0x1c4b4a,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.65,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = 0.003;
    plinthGroup.add(ringMesh);
    scene.add(plinthGroup);
    plinthGroupRef.current = plinthGroup;

    const envGroup = new THREE.Group();
    envGroup.visible = false;
    scene.add(envGroup);
    envGroupRef.current = envGroup;

    const rigParent = new THREE.Group();
    scene.add(rigParent);
    rigParentRef.current = rigParent;

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
    matsRef.current = createNoirMaterialLibrary(stateRef.current.year, maxAniso);
    contactTexRef.current = createSoftContactTexture();

    let currentLoco = createLocomotionMachineState();
    let stridePhase = 0;
    let timeSec = 0;
    let lastTs = performance.now();
    let rafId = 0;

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

    const animateRigInstance = (
      rig: CharacterRig3D,
      id: CharacterArchetypeId,
      dt: number,
      s: typeof stateRef.current,
      overrides?: {
        pose?: CharacterStudioPoseId;
        equipment?: CharacterEquipmentOptionId;
        expression?: CharacterExpressionId;
      }
    ) => {
      rig.root.visible = s.renderSettings.showCharacter;
      const activePoseId: CharacterStudioPoseId = s.inspectionLab?.stressTest
        ? INSPECTION_STRESS_SEQUENCE[Math.floor(timeSec / 2.2) % INSPECTION_STRESS_SEQUENCE.length]
        : overrides?.pose ?? s.pose;
      const mappedPose = mapStudioPoseToCharacterPose(activePoseId);
      const isNpc = id !== 'investigator';
      const eq = overrides?.equipment ?? s.equipment;
      const expr = overrides?.expression ?? s.expression;
      const showTorch = eq === 'flashlight' || activePoseId === 'flashlight_aim';
      const hasRightProp =
        showTorch ||
        eq === 'radio' ||
        activePoseId === 'radio_listen' ||
        eq === 'evidence' ||
        activePoseId === 'evidence_hold' ||
        eq === 'camera' ||
        activePoseId === 'camera_frame' ||
        eq === 'cassette' ||
        eq === 'compass' ||
        eq === 'tool' ||
        activePoseId === 'operate_tool';
      const targets = isNpc
        ? computeNpcTargets({
            archetype: id,
            breathPhase: timeSec * 1.4,
            timeSec,
            expression: expr,
            isTalking: false,
            isEcho: id === 'operator',
            emote: expr === 'fear' || expr === 'grief' ? 'shaken' : 'idle',
            idleActivity: id === 'operator' ? 'echo_float' : 'stand',
            holdingProp: hasRightProp,
            flashlightOn: showTorch,
          })
        : computeInvestigatorTargets({
            pose: mappedPose,
            stridePhase,
            breathPhase: timeSec * 1.35,
            flashlightOn: showTorch,
            actualSpeedMps: activePoseId === 'walk' && s.animationPlaying ? 1.85 : 0,
            archetype: 'investigator',
            locomotionState: currentLoco,
            expression: expr,
            timeSec,
          });

      applyMotionTargetsToRig(rig, targets, dt, 'right', {
        showFlashlight: showTorch,
        flashlightOn: showTorch,
        showRadio: eq === 'radio' || activePoseId === 'radio_listen',
        showEvidenceProp: eq === 'evidence' || activePoseId === 'evidence_hold',
        showCamera: eq === 'camera' || activePoseId === 'camera_frame',
        showNotebook: eq === 'notebook' || activePoseId === 'notebook_read',
        showCassette: eq === 'cassette',
        showCompass: eq === 'compass',
        showTool: eq === 'tool' || activePoseId === 'operate_tool',
      });
      rig.root.rotation.y = 0;
      rig.contactShadow.visible = s.renderSettings.backgroundMode !== 'transparent';
    };

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;

      const studioWalkSpeed = 1.85;
      if (s.animationPlaying) {
        timeSec += dt;
        if (s.pose === 'walk') {
          stridePhase += dt * computeGaitSyncRate(studioWalkSpeed, false);
        }
      }

      if ((s.turntablePlaying || cycleRef.current.active) && rigParentRef.current) {
        const deltaRad = dt * s.turntableSpeed * (Math.PI * 0.38);
        rigParentRef.current.rotation.y += deltaRad;
        if (cycleRef.current.active) {
          cycleRef.current.accumulatedRad += Math.abs(deltaRad);
          if (cycleRef.current.accumulatedRad >= Math.PI * 2) {
            const cb = cycleRef.current.onComplete;
            cycleRef.current = { active: false, accumulatedRad: 0 };
            cb?.();
          }
        }
      }

      const goal = cameraGoalRef.current;
      if (goal.active) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 7.6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 7.6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 7.6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 7.6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 7.6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 7.6, dt);
        camera.fov = THREE.MathUtils.damp(camera.fov, goal.fov, 7.6, dt);
        camera.updateProjectionMatrix();
        if (
          camera.position.distanceTo(goal.pos) < 0.015 &&
          controls.target.distanceTo(goal.target) < 0.015
        ) {
          goal.active = false;
        }
      }

      controls.update();

      const mappedPose = mapStudioPoseToCharacterPose(s.pose);
      const walking = mappedPose === 'walk' && s.animationPlaying;
      currentLoco = stepLocomotionStateMachine(
        currentLoco,
        {
          pose: mappedPose,
          actualSpeedMps: walking ? studioWalkSpeed : 0,
          stridePhase,
          movementActive: walking,
          isOperating: mappedPose === 'operate',
          reducedMotion: false,
        },
        dt
      );

      const modeNow = s.renderSettings.presentationMode;
      const isCastMode = modeNow === 'cast_lineup';
      const isMarenCmp = modeNow === 'maren_compare';
      const isInvCmp = modeNow === 'investigator_compare';
      if (primaryRigRef.current) {
        const primaryId = isCastMode
          ? CAST_LINEUP_IDS[0]
          : isMarenCmp
          ? 'maren'
          : isInvCmp
          ? 'investigator'
          : s.characterId;
        const primaryOverrides = isCastMode
          ? getDefaultStudioPresentation(primaryId)
          : isMarenCmp
          ? { ...getDefaultStudioPresentation('maren'), expression: s.expression }
          : isInvCmp
          ? { pose: s.pose, equipment: s.equipment, expression: s.expression }
          : undefined;
        animateRigInstance(primaryRigRef.current, primaryId, dt, s, primaryOverrides);
        applyLayerIsolation(primaryRigRef.current, s.inspectionLab);
        if (primaryAssetRef.current?.gltfInstance) {
          primaryAssetRef.current.rig.root.visible = false;
          primaryAssetRef.current.gltfInstance.scene.visible = s.renderSettings.showCharacter;
          primaryAssetRef.current.updateGltf(s.pose === 'walk' && s.animationPlaying ? 'walk' : 'idle', dt, 1);
        }
      }
      if (secondaryRigRef.current) {
        const secondaryId: CharacterArchetypeId = isMarenCmp
          ? 'maren'
          : isInvCmp
          ? 'investigator'
          : modeNow === 'lineup'
          ? s.characterId === 'voss'
            ? 'investigator'
            : 'voss'
          : s.characterId;
        const secondaryOverrides =
          modeNow === 'lineup'
            ? getDefaultStudioPresentation(secondaryId)
            : isMarenCmp
            ? { ...getDefaultStudioPresentation('maren'), expression: s.expression }
            : isInvCmp
            ? { pose: s.pose, equipment: s.equipment, expression: s.expression }
            : undefined;
        animateRigInstance(secondaryRigRef.current, secondaryId, dt, s, secondaryOverrides);
        applyLayerIsolation(secondaryRigRef.current, s.inspectionLab);
        if (secondaryAssetRef.current?.gltfInstance) {
          secondaryAssetRef.current.rig.root.visible = false;
          secondaryAssetRef.current.gltfInstance.scene.visible = s.renderSettings.showCharacter;
          secondaryAssetRef.current.updateGltf('idle', dt, 1);
        }
      }
      for (const extra of extraAssetsRef.current) {
        animateRigInstance(
          extra.asset.rig,
          extra.id,
          dt,
          s,
          getDefaultStudioPresentation(extra.id)
        );
        applyLayerIsolation(extra.asset.rig, s.inspectionLab);
        if (extra.asset.gltfInstance) {
          extra.asset.rig.root.visible = false;
          extra.asset.gltfInstance.scene.visible = s.renderSettings.showCharacter;
          extra.asset.updateGltf('idle', dt, 1);
        }
      }

      if (envSceneRef.current && envGroupRef.current?.visible) {
        envSceneRef.current.updateEnvironment({
          timeSec,
          dt,
          episodeId: 's1e1',
          roomId: 's1e1_river_road',
          hasRadio: false,
          hasToken: false,
          cruiserVisible: false,
          vossShaken: false,
          flashlightOn: false,
          aimWorldX: 0,
          aimWorldY: 0,
          radioNear866: false,
          carrierResonanceActive: false,
          anomalyIntensity: 0.12,
          reducedMotion: false,
          flashSensitivity: true,
          thunderPulse: 0,
          puzzleSolved: false,
          inspectedIds: [],
        });
      }

      const useComposer =
        Boolean(composerRef.current) &&
        s.renderSettings.depthOfField &&
        s.renderSettings.backgroundMode !== 'transparent' &&
        !s.inspectionLab?.neutralAnatomy &&
        s.lightingPresetId !== 'sculpting_inspection';
      if (useComposer && composerRef.current && bokehPassRef.current) {
        const uniforms = bokehPassRef.current.uniforms as Record<string, { value: number }>;
        if (uniforms.focus) uniforms.focus.value = s.renderSettings.dofFocus;
        if (uniforms.aperture) uniforms.aperture.value = s.renderSettings.dofAperture * 0.0045;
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
      primaryAssetRef.current?.dispose();
      primaryAssetRef.current = null;
      primaryRigRef.current = null;
      secondaryAssetRef.current?.dispose();
      secondaryAssetRef.current = null;
      secondaryRigRef.current = null;
      for (const extra of extraAssetsRef.current) {
        extra.asset.dispose();
      }
      extraAssetsRef.current = [];
      envSceneRef.current?.dispose();
      envSceneRef.current = null;
      cyc.geo.dispose();
      cyc.mat.dispose();
      discGeo.dispose();
      discMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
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

  // 2. Rebuild live rig(s) when characterId, era year, or presentation mode changes
  useEffect(() => {
    const parent = rigParentRef.current;
    const mats = matsRef.current;
    const shadowTex = contactTexRef.current;
    if (!parent || !mats || !shadowTex) return;

    let cancelled = false;
    if (primaryAssetRef.current?.gltfInstance) {
      parent.remove(primaryAssetRef.current.gltfInstance.scene);
    }
    if (primaryRigRef.current) {
      parent.remove(primaryRigRef.current.root);
    }
    primaryAssetRef.current?.dispose();
    primaryAssetRef.current = null;
    primaryRigRef.current = null;

    if (secondaryAssetRef.current?.gltfInstance) {
      parent.remove(secondaryAssetRef.current.gltfInstance.scene);
    }
    if (secondaryRigRef.current) {
      parent.remove(secondaryRigRef.current.root);
    }
    secondaryAssetRef.current?.dispose();
    secondaryAssetRef.current = null;
    secondaryRigRef.current = null;

    for (const extra of extraAssetsRef.current) {
      if (extra.asset.gltfInstance) parent.remove(extra.asset.gltfInstance.scene);
      parent.remove(extra.asset.rig.root);
      extra.asset.dispose();
    }
    extraAssetsRef.current = [];

    const mode = renderSettings.presentationMode;
    const isCastLineup = mode === 'cast_lineup';
    const isMarenCompare = mode === 'maren_compare';
    const isInvestigatorCompare = mode === 'investigator_compare';
    const primaryId: CharacterArchetypeId = isCastLineup
      ? CAST_LINEUP_IDS[0]
      : isMarenCompare
      ? 'maren'
      : characterId;
    const primaryYear: YearKey = year;
    const primaryAsset = createUnifiedCharacterAsset({
      archetype: primaryId,
      year: primaryYear,
      mats,
      contactShadowTex: shadowTex,
      isEcho: primaryId === 'operator',
      castShadow: !isSoftRef.current,
      quality: isSoftRef.current ? 'performance' : isCastLineup ? 'balanced' : 'cinematic',
      characterPrototype:
        isMarenCompare || isInvestigatorCompare
          ? 'v2'
          : mode === 'solo'
          ? stateRef.current.characterPrototype
          : undefined,
    });
    const primary = primaryAsset.rig;
    primary.root.position.set(isCastLineup ? CAST_LINEUP_X[0] : mode === 'solo' ? 0 : -0.46, 0, 0);
    parent.add(primary.root);
    primaryAssetRef.current = primaryAsset;
    primaryRigRef.current = primary;
    if (!isMarenCompare && !isInvestigatorCompare && stateRef.current.characterPrototype !== 'human_v4') {
      void tryUpgradeCharacterAssetWithGltf(primaryAsset, {
        castShadow: !isSoftRef.current,
        isCancelled: () => cancelled,
        onAttached: (inst) => {
          inst.scene.position.copy(primary.root.position);
          parent.add(inst.scene);
        },
      });
    }

    if (mode === 'lineup' || mode === 'quality_compare' || isMarenCompare || isInvestigatorCompare) {
      const secondId: CharacterArchetypeId = isMarenCompare
        ? 'maren'
        : isInvestigatorCompare
        ? characterId
        : mode === 'lineup'
        ? characterId === 'voss'
          ? 'investigator'
          : 'voss'
        : characterId;
      const secondQuality =
        mode === 'quality_compare' ? 'performance' : isSoftRef.current ? 'performance' : 'cinematic';
      const secondaryAsset = createUnifiedCharacterAsset({
        archetype: secondId,
        year,
        mats,
        contactShadowTex: shadowTex,
        isEcho: secondId === 'operator',
        castShadow: !isSoftRef.current,
        quality: secondQuality,
        characterPrototype: isMarenCompare
          ? 'v3_maren_prototype'
          : isInvestigatorCompare
          ? 'human_v4'
          : undefined,
      });
      const secondary = secondaryAsset.rig;
      secondary.root.position.set(0.46, 0, 0);
      parent.add(secondary.root);
      secondaryAssetRef.current = secondaryAsset;
      secondaryRigRef.current = secondary;
      if (!isMarenCompare && !isInvestigatorCompare) {
        void tryUpgradeCharacterAssetWithGltf(secondaryAsset, {
          castShadow: !isSoftRef.current,
          isCancelled: () => cancelled,
          onAttached: (inst) => {
            inst.scene.position.copy(secondary.root.position);
            parent.add(inst.scene);
          },
        });
      }
    } else if (isCastLineup) {
      for (let i = 1; i < CAST_LINEUP_IDS.length; i += 1) {
        const cid = CAST_LINEUP_IDS[i];
        const extraAsset = createUnifiedCharacterAsset({
          archetype: cid,
          year,
          mats,
          contactShadowTex: shadowTex,
          isEcho: false,
          castShadow: !isSoftRef.current,
          quality: isSoftRef.current ? 'performance' : 'balanced',
        });
        extraAsset.rig.root.position.set(CAST_LINEUP_X[i], 0, 0);
        parent.add(extraAsset.rig.root);
        extraAssetsRef.current.push({ id: cid, asset: extraAsset });
        void tryUpgradeCharacterAssetWithGltf(extraAsset, {
          castShadow: !isSoftRef.current,
          isCancelled: () => cancelled,
          onAttached: (inst) => {
            inst.scene.position.copy(extraAsset.rig.root.position);
            parent.add(inst.scene);
          },
        });
      }
    }

    // Apply current wireframe / roughness / shadow strength immediately
    applyMaterialTuning(
      primaryRigRef.current,
      renderSettings.wireframeOverlay,
      renderSettings.roughnessScale,
      renderSettings.contactShadowStrength
    );
    applyMaterialTuning(
      secondaryRigRef.current,
      renderSettings.wireframeOverlay,
      renderSettings.roughnessScale,
      renderSettings.contactShadowStrength
    );
    for (const extra of extraAssetsRef.current) {
      applyMaterialTuning(
        extra.asset.rig,
        renderSettings.wireframeOverlay,
        renderSettings.roughnessScale,
        renderSettings.contactShadowStrength
      );
      applyLayerIsolation(extra.asset.rig, inspectionLab);
    }
    applyLayerIsolation(primaryRigRef.current, inspectionLab);
    applyLayerIsolation(secondaryRigRef.current, inspectionLab);

    // Auto-frame new subject bounds smoothly so heads/feet/equipment are never cropped
    frameCameraToBounds(cameraPresetId, false);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterId, year, renderSettings.presentationMode, characterPrototype]);

  // 3. Apply studio lighting preset, multipliers, background, cyclorama & pedestal
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const lights = lightsRef.current;
    const plinth = plinthGroupRef.current;
    const cyc = cycloramaRef.current;
    const envGroup = envGroupRef.current;
    if (!scene || !renderer || !lights) return;

    const preset =
      STUDIO_LIGHTING_PRESETS.find((p) => p.id === lightingPresetId) ?? STUDIO_LIGHTING_PRESETS[0];

    lights.key.color.setHex(preset.keyColor);
    lights.key.intensity = preset.keyIntensity * renderSettings.keyLightScale;
    lights.key.position.set(...preset.keyPos);

    lights.fill.color.setHex(preset.fillColor);
    lights.fill.intensity = preset.fillIntensity * renderSettings.fillLightScale;
    lights.fill.position.set(...preset.fillPos);

    lights.rim.color.setHex(preset.rimColor);
    lights.rim.intensity = preset.rimIntensity * renderSettings.rimLightScale;
    lights.rim.position.set(...preset.rimPos);

    lights.hemi.color.setHex(preset.hemiSky);
    lights.hemi.groundColor.setHex(preset.hemiGround);
    lights.hemi.intensity = preset.hemiIntensity;

    scene.environmentIntensity = preset.envIntensity;
    renderer.toneMappingExposure = renderSettings.exposure;

    const soft = isSoftRef.current;
    const shadowSize = resolveShadowMapSize(renderSettings.shadowQuality);
    const enableShadows = !soft && shadowSize > 0;
    renderer.shadowMap.enabled = enableShadows;
    lights.key.castShadow = enableShadows;
    if (enableShadows && lights.key.shadow.mapSize.x !== shadowSize) {
      lights.key.shadow.mapSize.set(shadowSize, shadowSize);
      lights.key.shadow.map?.dispose();
      lights.key.shadow.map = null;
    }

    const isNeutralLab = Boolean(inspectionLab?.neutralAnatomy);
    const isBenchmarkLighting =
      lightingPresetId === 'sculpting_inspection' || lightingPresetId === 'handcrafted_noir';
    const bgMode = renderSettings.backgroundMode;
    const showBg = renderSettings.showBackground && bgMode !== 'transparent';
    const wantPedestal =
      !isNeutralLab &&
      !isBenchmarkLighting &&
      showBg &&
      bgMode !== 'environment' &&
      renderSettings.showPedestal;
    const wantCyc =
      !isNeutralLab && showBg && bgMode !== 'environment' && renderSettings.seamlessStudioBg;

    if (isNeutralLab) {
      // Neutral flat anatomy calibration lighting (zero mood tint, zero fog, zero pedestal distraction)
      lights.key.color.setHex(0xffffff);
      lights.key.intensity = 1.65;
      lights.key.position.set(2.2, 2.8, 3.2);
      lights.fill.color.setHex(0xf2f4f8);
      lights.fill.intensity = 1.05;
      lights.fill.position.set(-2.6, 1.8, 2.2);
      lights.rim.color.setHex(0xe8eef5);
      lights.rim.intensity = 0.72;
      lights.rim.position.set(-1.5, 2.2, -2.8);
      lights.hemi.color.setHex(0xf4f6f9);
      lights.hemi.groundColor.setHex(0x6e737b);
      lights.hemi.intensity = 0.9;
      scene.environmentIntensity = 0.45;
      renderer.toneMappingExposure = 1.0;
      scene.background = new THREE.Color(0x5f6875);
      scene.fog = null;
      if (plinth) plinth.visible = false;
      if (cyc) cyc.group.visible = false;
      if (envGroup) envGroup.visible = false;
    } else if (bgMode === 'transparent' || !showBg) {
      scene.background = null;
      scene.fog = null;
      renderer.setClearColor(0x000000, 0);
      if (plinth) plinth.visible = false;
      if (cyc) cyc.group.visible = false;
      if (envGroup) envGroup.visible = false;
    } else if (bgMode === 'studio_neutral') {
      scene.background = new THREE.Color(0x2d333d);
      scene.fog = null;
      if (cyc) {
        cyc.mat.color.setHex(0x3a414d);
        cyc.group.visible = wantCyc;
      }
      if (plinth) plinth.visible = wantPedestal;
      if (envGroup) envGroup.visible = false;
    } else if (bgMode === 'environment' || lightingPresetId === 'in_world') {
      scene.background = new THREE.Color(0x070d16);
      scene.fog = new THREE.FogExp2(0x0a1320, 0.03 * renderSettings.atmosphereIntensity);
      if (plinth) plinth.visible = false;
      if (cyc) cyc.group.visible = false;
      if (envGroup) {
        if (!envSceneRef.current && matsRef.current) {
          const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
          const built = buildEpisodeScene3D({
            episodeId: 's1e1',
            roomId: 's1e1_river_road',
            year,
            mats: matsRef.current,
            maxAnisotropy: maxAniso,
            graphicsPreset: soft ? 'performance' : 'balanced',
            castShadows: false,
            inspectedIds: [],
            puzzleAnchor: { x: 64, depth: 0.56 },
            exits: [],
          });
          built.root.position.set(0, 0, -2.1);
          envGroup.add(built.root);
          envSceneRef.current = built;
        }
        envGroup.visible = true;
      }
    } else {
      scene.background = new THREE.Color(preset.bgColor);
      scene.fog =
        preset.fogDensity > 0 && renderSettings.atmosphereIntensity > 0
          ? new THREE.FogExp2(preset.bgColor, preset.fogDensity * renderSettings.atmosphereIntensity)
          : null;
      if (cyc) {
        cyc.mat.color.setHex(preset.bgColor).offsetHSL(0, -0.04, 0.05);
        cyc.group.visible = wantCyc;
      }
      if (plinth) plinth.visible = wantPedestal;
      if (envGroup) envGroup.visible = false;
    }

    const shadingMode: InspectionShadingMode = inspectionLab?.shadingMode ?? 'pbr';
    const matFilter: InspectionMaterialFilter = inspectionLab?.materialFilter ?? 'all';
    applyMaterialTuning(
      primaryRigRef.current,
      renderSettings.wireframeOverlay,
      renderSettings.roughnessScale,
      renderSettings.contactShadowStrength
    );
    applyMaterialTuning(
      secondaryRigRef.current,
      renderSettings.wireframeOverlay,
      renderSettings.roughnessScale,
      renderSettings.contactShadowStrength
    );
    if (primaryRigRef.current) {
      applyInspectionShadingMode(
        primaryRigRef.current,
        shadingMode,
        matFilter,
        renderSettings.roughnessScale,
        renderSettings.wireframeOverlay
      );
    }
    if (secondaryRigRef.current) {
      applyInspectionShadingMode(
        secondaryRigRef.current,
        shadingMode,
        matFilter,
        renderSettings.roughnessScale,
        renderSettings.wireframeOverlay
      );
    }
    for (const extra of extraAssetsRef.current) {
      applyMaterialTuning(
        extra.asset.rig,
        renderSettings.wireframeOverlay,
        renderSettings.roughnessScale,
        renderSettings.contactShadowStrength
      );
      applyInspectionShadingMode(
        extra.asset.rig,
        shadingMode,
        matFilter,
        renderSettings.roughnessScale,
        renderSettings.wireframeOverlay
      );
      applyLayerIsolation(extra.asset.rig, inspectionLab);
    }
    applyLayerIsolation(primaryRigRef.current, inspectionLab);
    applyLayerIsolation(secondaryRigRef.current, inspectionLab);
  }, [lightingPresetId, renderSettings, year, inspectionLab]);

  // 3b. Manage dev-only Inspection Lab 3D debug overlays (skeleton, facial landmarks, socket gizmos)
  useEffect(() => {
    const scene = sceneRef.current;
    const primary = primaryRigRef.current;
    const overlays = debugOverlaysRef.current;

    if (overlays.skeletonHelper) {
      scene?.remove(overlays.skeletonHelper);
      overlays.skeletonHelper.dispose();
      overlays.skeletonHelper = null;
    }
    if (overlays.landmarksGroup) {
      overlays.landmarksGroup.parent?.remove(overlays.landmarksGroup);
      overlays.landmarksGroup.traverse((c) => {
        if (c instanceof THREE.Mesh) {
          c.geometry.dispose();
          if (c.material instanceof THREE.Material) c.material.dispose();
        }
      });
      overlays.landmarksGroup = null;
    }
    if (overlays.socketGizmos.length > 0) {
      for (const g of overlays.socketGizmos) {
        g.parent?.remove(g);
        if (g instanceof THREE.AxesHelper) g.dispose();
      }
      overlays.socketGizmos = [];
    }

    if (!scene || !primary || !inspectionLab) return;

    if (inspectionLab.showSkeleton && primary.skinnedHandle?.rootGroup) {
      const skel = new THREE.SkeletonHelper(primary.skinnedHandle.rootGroup);
      skel.name = 'inspection_skeleton_helper';
      scene.add(skel);
      overlays.skeletonHelper = skel;
    }
    if (inspectionLab.showLandmarks) {
      overlays.landmarksGroup = buildFacialLandmarkMarkers(primary);
    }
    if (inspectionLab.showSockets) {
      overlays.socketGizmos = buildInspectionSocketGizmos(primary);
    }

    return () => {
      disposeInspectionDebugMaterials(primary);
    };
  }, [inspectionLab, characterId, year, renderSettings.presentationMode]);

  // 4. Re-frame cleanly using live Box3 bounds whenever cameraPresetId changes
  useEffect(() => {
    frameCameraToBounds(cameraPresetId, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraPresetId]);

  const showCheckerboard =
    renderSettings.backgroundMode === 'transparent' || !renderSettings.showBackground;

  return (
    <div
      className={`relative w-full h-full overflow-hidden ${className}`}
      style={
        showCheckerboard
          ? {
              backgroundImage:
                'linear-gradient(45deg, #1b222c 25%, transparent 25%), linear-gradient(-45deg, #1b222c 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b222c 75%), linear-gradient(-45deg, transparent 75%, #1b222c 75%)',
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              backgroundColor: '#11161d',
            }
          : { backgroundColor: '#070c14' }
      }
    >
      <div ref={hostRef} className="w-full h-full" />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#06090f]/95 text-[#e6dfd3] p-6 text-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#e8aa4f]">
              WebGL Context Interrupted
            </p>
            <p className="mt-2 text-xs text-[#9cb0c2]">
              Restoring the 3D Character Studio viewport automatically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
});
