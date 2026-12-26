import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  Bone,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  Upload,
  XCircle,
} from 'lucide-react';
import type { GraphicsPreset, YearKey } from '../../types/game';
import { CHARACTER_ART_BIBLE } from '../../assets/3d/characters/characterArtBible';
import type { CharacterArchetypeId } from '../../assets/3d/characters/characterRig';
import {
  createUnifiedCharacterAsset,
  isCharacterApprovalReady,
  parseLocalGltfCharacterBuffer,
  rollbackCharacterApproval,
  type CharacterAssetApprovalRecord,
  type CharacterAssetProvenance,
  type CharacterGltfVariantSpec,
  type LocalGltfInspectionSession,
  type UnifiedCharacterAssetHandle,
  type ValidationCheckStatus,
} from '../../assets/3d/animations/gltfClipAdapter';
import { createNoirMaterialLibrary, type NoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import {
  applyMotionTargetsToRig,
  computeInvestigatorTargets,
  computeNpcTargets,
} from '../../assets/3d/animations/locomotionBlender';
import {
  STUDIO_LIGHTING_PRESETS,
  type StudioLightingPresetId,
} from '../../logic/mediaStudioEngine';
import { attachWebGLContextHandlers } from '../../utils/webglLifecycle';

const IMPORT_LIGHTING_IDS: StudioLightingPresetId[] = [
  'neutral_studio',
  'hero_lighting',
  'cinematic_noir',
  'dramatic_split',
  'studio_softbox',
];

const ARCHETYPE_OPTIONS: Array<{ id: CharacterArchetypeId; label: string }> = (
  Object.keys(CHARACTER_ART_BIBLE) as CharacterArchetypeId[]
).map((id) => ({
  id,
  label: CHARACTER_ART_BIBLE[id].displayName,
}));

const YEAR_OPTIONS: YearKey[] = [1920, 1953, 1986, 2019];
const TIER_OPTIONS: GraphicsPreset[] = ['performance', 'balanced', 'cinematic'];

type InspectorPane =
  | 'validation'
  | 'geometry'
  | 'skeleton'
  | 'materials'
  | 'animation'
  | 'sockets';

function createSoftContactTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.68)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(c);
}

async function computeBufferSha256(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle?.digest) {
    const hash = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic fingerprint only when WebCrypto Subtle is unavailable (e.g. non-HTTPS dev).
  const bytes = new Uint8Array(buffer);
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i += Math.max(1, Math.floor(bytes.length / 4096))) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return `fnv32_${(h >>> 0).toString(16).padStart(8, '0')}_${bytes.length}`;
}

function StatusBadge({ status }: { status: ValidationCheckStatus }) {
  if (status === 'pass') {
    return (
      <span className="inline-flex items-center gap-1 border border-emerald-400/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-emerald-300">
        <CheckCircle2 className="h-2.5 w-2.5" /> Pass
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="inline-flex items-center gap-1 border border-amber-400/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-amber-300">
        <AlertTriangle className="h-2.5 w-2.5" /> Warn
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 border border-rose-400/45 bg-rose-500/15 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-rose-300">
      <XCircle className="h-2.5 w-2.5" /> Fail
    </span>
  );
}

interface CharacterImportLabProps {
  onStatus?: (msg: string | null) => void;
}

export const CharacterImportLab: React.FC<CharacterImportLabProps> = ({ onStatus }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Target metadata & provenance inputs
  const [archetype, setArchetype] = useState<CharacterArchetypeId>('maren');
  const [year, setYear] = useState<YearKey>(1986);
  const [tier, setTier] = useState<GraphicsPreset>('balanced');
  const [wardrobeVariant, setWardrobeVariant] = useState('');
  const [marenProto, setMarenProto] = useState<'v2' | 'v3_maren_prototype'>('v3_maren_prototype');

  const [author, setAuthor] = useState('');
  const [license, setLicense] = useState<CharacterAssetProvenance['license']>('original_studio');
  const [originTool, setOriginTool] = useState<CharacterAssetProvenance['originTool']>('blender');
  const [assetVersion, setAssetVersion] = useState('1.0.0');
  const [sha256, setSha256] = useState('');
  const [assetFilename, setAssetFilename] = useState<string | null>(null);
  const [assetByteSize, setAssetByteSize] = useState<number>(0);

  // Viewport controls
  const [lightingId, setLightingId] = useState<StudioLightingPresetId>('neutral_studio');
  const [showProcedural, setShowProcedural] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [playingClip, setPlayingClip] = useState<string | null>(null);
  const [inspectorPane, setInspectorPane] = useState<InspectorPane>('validation');
  const [isDragging, setIsDragging] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [copiedManifest, setCopiedManifest] = useState(false);

  // Loaded local GLB session state
  const [session, setSession] = useState<LocalGltfInspectionSession | null>(null);
  const sessionRef = useRef<LocalGltfInspectionSession | null>(null);
  sessionRef.current = session;

  // 5-Gate Approval Checklist
  const [visualApproved, setVisualApproved] = useState(false);
  const [animationTested, setAnimationTested] = useState(false);
  const [equipmentTested, setEquipmentTested] = useState(false);
  const [gameplayCompatTested, setGameplayCompatTested] = useState(false);
  const [reviewer, setReviewer] = useState('');
  const [approvalNotes, setApprovalNotes] = useState('');
  const [manualStatus, setManualStatus] = useState<CharacterAssetApprovalRecord['status']>('draft');
  const [rollbackReason, setRollbackReason] = useState('');
  const [lastBufferRef] = useState<{ current: ArrayBuffer | null }>({ current: null });

  // Three.js object refs
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const lightsRef = useRef<{
    key: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    hemi: THREE.HemisphereLight;
  } | null>(null);
  const matsRef = useRef<NoirMaterialLibrary | null>(null);
  const contactTexRef = useRef<THREE.CanvasTexture | null>(null);
  const procAssetRef = useRef<UnifiedCharacterAssetHandle | null>(null);
  const importedGroupRef = useRef<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const skelHelperRef = useRef<THREE.SkeletonHelper | null>(null);
  const clipPlayingRef = useRef<string | null>(null);
  clipPlayingRef.current = playingClip;

  const stateRef = useRef({
    archetype,
    year,
    showProcedural,
    marenProto,
  });
  stateRef.current = { archetype, year, showProcedural, marenProto };

  const slugVariant = wardrobeVariant
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_');

  const computedAssetId = useMemo(() => {
    const parts = [archetype, String(year), tier];
    if (slugVariant) parts.push(slugVariant);
    return parts.join('_');
  }, [archetype, year, tier, slugVariant]);

  const currentProvenance = useMemo<CharacterAssetProvenance | null>(() => {
    if (!assetFilename && !author.trim() && !sha256.trim()) return null;
    const expectedPath = `/assets/characters/${archetype}/${assetFilename || `${computedAssetId}.glb`}`;
    return {
      archetype,
      year,
      tier,
      ...(slugVariant ? { wardrobeVariant: slugVariant } : {}),
      assetUrl: expectedPath,
      version: assetVersion.trim() || '1.0.0',
      author: author.trim(),
      license,
      originTool,
      sha256: sha256.trim(),
      createdAtIso: new Date().toISOString(),
    };
  }, [archetype, year, tier, slugVariant, assetFilename, assetVersion, author, license, originTool, sha256, computedAssetId]);

  const fileValidationPassed = Boolean(session?.inventory.validation.approvedForProduction);

  const approvalRecord = useMemo<CharacterAssetApprovalRecord>(() => {
    const gates = {
      fileValidationPassed,
      visualApproved,
      animationTested,
      equipmentTested,
      gameplayCompatTested,
    };
    return {
      assetId: computedAssetId,
      archetype,
      version: assetVersion.trim() || '1.0.0',
      status: manualStatus,
      gates,
      ...(reviewer.trim() ? { reviewer: reviewer.trim() } : {}),
      ...(manualStatus === 'approved' ? { approvedAtIso: new Date().toISOString() } : {}),
      ...(manualStatus === 'rolled_back' && rollbackReason ? { rollbackReason } : {}),
      ...(approvalNotes.trim() ? { notes: approvalNotes.trim() } : {}),
    };
  }, [
    computedAssetId,
    archetype,
    assetVersion,
    manualStatus,
    fileValidationPassed,
    visualApproved,
    animationTested,
    equipmentTested,
    gameplayCompatTested,
    reviewer,
    rollbackReason,
    approvalNotes,
  ]);

  const allGatesTrue =
    fileValidationPassed &&
    visualApproved &&
    animationTested &&
    equipmentTested &&
    gameplayCompatTested;

  const isActivationReady = isCharacterApprovalReady(approvalRecord);

  // Build Three.js scene once
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const detachCtx = attachWebGLContextHandlers(renderer.domElement, {
      onLost: () => setContextLost(true),
      onRestored: () => setContextLost(false),
    });

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x262c35);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 80);
    camera.position.set(0, 1.18, 3.35);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.9, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.65;
    controls.maxDistance = 12;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.update();
    controlsRef.current = controls;

    // Ground grid & subtle floor disc
    const grid = new THREE.GridHelper(6, 24, 0x3b4b5c, 0x222c37);
    grid.position.y = 0.001;
    scene.add(grid);

    const floorGeo = new THREE.CircleGeometry(3.2, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x1a212b,
      roughness: 0.88,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    scene.add(floor);

    const key = new THREE.DirectionalLight(0xfaf7f2, 2.15);
    key.position.set(2.2, 3.3, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 14;
    key.shadow.camera.left = -2.4;
    key.shadow.camera.right = 2.4;
    key.shadow.camera.top = 2.6;
    key.shadow.camera.bottom = -0.8;
    key.shadow.bias = -0.0005;
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xd6e0ec, 1.15);
    fill.position.set(-2.8, 1.8, 2.5);
    scene.add(fill);

    const rim = new THREE.DirectionalLight(0xd0dce8, 1.35);
    rim.position.set(-0.4, 2.5, -3.0);
    scene.add(rim);

    const hemi = new THREE.HemisphereLight(0xecf0f5, 0x414650, 0.92);
    scene.add(hemi);
    lightsRef.current = { key, fill, rim, hemi };

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
    matsRef.current = createNoirMaterialLibrary(1986, maxAniso);
    contactTexRef.current = createSoftContactTexture();

    const ro = new ResizeObserver(() => {
      if (!host || !rendererRef.current || !cameraRef.current) return;
      const rw = Math.max(1, host.clientWidth);
      const rh = Math.max(1, host.clientHeight);
      rendererRef.current.setSize(rw, rh);
      cameraRef.current.aspect = rw / rh;
      cameraRef.current.updateProjectionMatrix();
    });
    ro.observe(host);

    let rafId = 0;
    let timeSec = 0;
    let lastTs = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      timeSec += dt;
      controls.update();

      const proc = procAssetRef.current;
      const st = stateRef.current;
      if (proc) {
        proc.rig.root.visible = st.showProcedural;
        if (st.showProcedural) {
          const targets =
            st.archetype === 'investigator'
              ? computeInvestigatorTargets({
                  pose: 'idle',
                  stridePhase: 0,
                  breathPhase: timeSec * 1.35,
                  flashlightOn: false,
                  archetype: 'investigator',
                  expression: 'neutral',
                  timeSec,
                })
              : computeNpcTargets({
                  archetype: st.archetype,
                  breathPhase: timeSec * 1.35,
                  timeSec,
                  expression: 'neutral',
                  isTalking: false,
                  isEcho: st.archetype === 'operator',
                  emote: 'idle',
                  idleActivity: st.archetype === 'operator' ? 'echo_float' : 'stand',
                });
          applyMotionTargetsToRig(proc.rig, targets, dt, 'right', {
            showFlashlight: false,
            showRadio: false,
          });
          proc.rig.root.rotation.y = 0;
        }
      }

      if (mixerRef.current && clipPlayingRef.current) {
        mixerRef.current.update(dt);
      }

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      detachCtx();
      controls.dispose();
      if (skelHelperRef.current) {
        scene.remove(skelHelperRef.current);
        skelHelperRef.current.dispose();
        skelHelperRef.current = null;
      }
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      if (importedGroupRef.current) {
        scene.remove(importedGroupRef.current);
        importedGroupRef.current = null;
      }
      sessionRef.current?.dispose();
      procAssetRef.current?.dispose();
      procAssetRef.current = null;
      matsRef.current?.dispose();
      matsRef.current = null;
      contactTexRef.current?.dispose();
      contactTexRef.current = null;
      floorGeo.dispose();
      floorMat.dispose();
      grid.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
    };
  }, []);

  // Rebuild live procedural fallback rig for side-by-side comparison
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    const shadowTex = contactTexRef.current;
    if (!scene || !renderer || !shadowTex) return;

    if (procAssetRef.current) {
      scene.remove(procAssetRef.current.rig.root);
      procAssetRef.current.dispose();
      procAssetRef.current = null;
    }
    if (matsRef.current) {
      matsRef.current.dispose();
      matsRef.current = null;
    }
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy?.() || 1);
    const mats = createNoirMaterialLibrary(year, maxAniso);
    matsRef.current = mats;

    const proc = createUnifiedCharacterAsset({
      archetype,
      year,
      mats,
      contactShadowTex: shadowTex,
      quality: tier,
      isEcho: archetype === 'operator',
      castShadow: true,
      characterPrototype: archetype === 'maren' ? marenProto : undefined,
    });
    proc.rig.root.position.set(session ? -0.52 : 0, 0, 0);
    proc.rig.root.visible = showProcedural;
    scene.add(proc.rig.root);
    procAssetRef.current = proc;
  }, [archetype, year, tier, marenProto, Boolean(session)]);

  // Update procedural offset & visibility when toggled
  useEffect(() => {
    const proc = procAssetRef.current;
    if (!proc) return;
    proc.rig.root.visible = showProcedural;
    proc.rig.root.position.x = session ? -0.52 : 0;
  }, [showProcedural, session]);

  // Apply lighting preset
  useEffect(() => {
    const scene = sceneRef.current;
    const lights = lightsRef.current;
    if (!scene || !lights) return;
    const preset =
      STUDIO_LIGHTING_PRESETS.find((p) => p.id === lightingId) ?? STUDIO_LIGHTING_PRESETS[0];
    lights.key.color.setHex(preset.keyColor);
    lights.key.intensity = preset.keyIntensity;
    lights.key.position.set(...preset.keyPos);
    lights.fill.color.setHex(preset.fillColor);
    lights.fill.intensity = preset.fillIntensity;
    lights.fill.position.set(...preset.fillPos);
    lights.rim.color.setHex(preset.rimColor);
    lights.rim.intensity = preset.rimIntensity;
    lights.rim.position.set(...preset.rimPos);
    lights.hemi.color.setHex(preset.hemiSky);
    lights.hemi.groundColor.setHex(preset.hemiGround);
    lights.hemi.intensity = preset.hemiIntensity;
    scene.background = new THREE.Color(preset.bgColor);
    scene.environmentIntensity = preset.envIntensity;
  }, [lightingId]);

  // Apply wireframe & SkeletonHelper overlays on imported GLB
  useEffect(() => {
    const group = importedGroupRef.current;
    const scene = sceneRef.current;
    if (!scene) return;
    if (group) {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mats = Array.isArray((obj as THREE.Mesh).material)
            ? ((obj as THREE.Mesh).material as THREE.Material[])
            : [(obj as THREE.Mesh).material as THREE.Material];
          mats.forEach((m) => {
            if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
              m.wireframe = wireframe;
            }
          });
        }
      });
    }
    if (skelHelperRef.current) {
      scene.remove(skelHelperRef.current);
      skelHelperRef.current.dispose();
      skelHelperRef.current = null;
    }
    if (showSkeleton && group) {
      const helper = new THREE.SkeletonHelper(group);
      helper.name = 'import_lab_skeleton_helper';
      scene.add(helper);
      skelHelperRef.current = helper;
    }
  }, [wireframe, showSkeleton, session]);

  const clearImportedScene = () => {
    const scene = sceneRef.current;
    if (scene && skelHelperRef.current) {
      scene.remove(skelHelperRef.current);
      skelHelperRef.current.dispose();
      skelHelperRef.current = null;
    }
    if (mixerRef.current) {
      mixerRef.current.stopAllAction();
      mixerRef.current = null;
    }
    if (scene && importedGroupRef.current) {
      scene.remove(importedGroupRef.current);
      importedGroupRef.current = null;
    }
    sessionRef.current?.dispose();
    setSession(null);
    setPlayingClip(null);
    setAssetFilename(null);
    setAssetByteSize(0);
    setSha256('');
    setManualStatus('draft');
    setVisualApproved(false);
    setAnimationTested(false);
    setEquipmentTested(false);
    setGameplayCompatTested(false);
    setRollbackReason('');
    lastBufferRef.current = null;
  };

  const inspectBuffer = async (
    buffer: ArrayBuffer,
    fileName: string,
    overrideProv?: CharacterAssetProvenance | null
  ) => {
    const scene = sceneRef.current;
    if (!scene) return;
    setLoadingFile(true);
    setLoadError(null);
    try {
      const digest = await computeBufferSha256(buffer);
      setSha256(digest);

      const prov: CharacterAssetProvenance | null =
        overrideProv !== undefined
          ? overrideProv
          : author.trim()
          ? {
              archetype,
              year,
              tier,
              ...(slugVariant ? { wardrobeVariant: slugVariant } : {}),
              assetUrl: `/assets/characters/${archetype}/${fileName}`,
              version: assetVersion.trim() || '1.0.0',
              author: author.trim(),
              license,
              originTool,
              sha256: digest,
              createdAtIso: new Date().toISOString(),
            }
          : null;

      const parsed = await parseLocalGltfCharacterBuffer(buffer.slice(0), {
        archetype,
        tier,
        provenance: prov,
      });

      // Dispose previous session cleanly
      if (skelHelperRef.current) {
        scene.remove(skelHelperRef.current);
        skelHelperRef.current.dispose();
        skelHelperRef.current = null;
      }
      if (mixerRef.current) {
        mixerRef.current.stopAllAction();
        mixerRef.current = null;
      }
      if (importedGroupRef.current) {
        scene.remove(importedGroupRef.current);
        importedGroupRef.current = null;
      }
      sessionRef.current?.dispose();

      // Place side-by-side right of procedural reference
      parsed.scene.position.set(showProcedural ? 0.52 : 0, 0, 0);
      parsed.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).castShadow = true;
          (obj as THREE.Mesh).receiveShadow = true;
        }
      });
      scene.add(parsed.scene);
      importedGroupRef.current = parsed.scene;
      mixerRef.current = new THREE.AnimationMixer(parsed.scene);
      setSession(parsed);
      setAssetFilename(fileName);
      setAssetByteSize(buffer.byteLength);
      setPlayingClip(null);
      setManualStatus(parsed.inventory.validation.approvedForProduction ? 'in_review' : 'draft');
      setVisualApproved(false);
      setAnimationTested(false);
      setEquipmentTested(false);
      setGameplayCompatTested(false);
      lastBufferRef.current = buffer;

      onStatus?.(
        `Inspected local asset "${fileName}" (${(buffer.byteLength / 1024).toFixed(1)} KB) — ${
          parsed.inventory.validation.overallStatus.toUpperCase()
        }. Zero upload; live cast unchanged.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to parse local GLB/glTF file.';
      setLoadError(msg);
      onStatus?.(`Import Lab parse error: ${msg}`);
    } finally {
      setLoadingFile(false);
    }
  };

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
      setLoadError('Only local .glb or .gltf character files are accepted.');
      return;
    }
    const buf = await file.arrayBuffer();
    await inspectBuffer(buf, file.name);
  };

  const handleRevalidate = async () => {
    if (!lastBufferRef.current || !assetFilename) return;
    await inspectBuffer(lastBufferRef.current, assetFilename, currentProvenance);
  };

  const handlePlayClip = (clipName: string) => {
    const mixer = mixerRef.current;
    const current = sessionRef.current;
    if (!mixer || !current) return;
    if (playingClip === clipName) {
      mixer.stopAllAction();
      setPlayingClip(null);
      return;
    }
    const clip = current.animations.find((c) => c.name === clipName);
    if (!clip) return;
    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.reset().play();
    setPlayingClip(clipName);
  };

  // Position imported model centered if procedural reference is hidden
  useEffect(() => {
    if (importedGroupRef.current) {
      importedGroupRef.current.position.x = showProcedural ? 0.52 : 0;
    }
  }, [showProcedural]);

  const handleRollbackPreview = () => {
    const rolled = rollbackCharacterApproval(
      approvalRecord,
      rollbackReason || 'Manual rollback from Character Import Lab'
    );
    setManualStatus(rolled.status);
    onStatus?.(
      `Rollback preview active for ${computedAssetId}: runtime resolver reverts to procedural ${archetype} fallback.`
    );
  };

  const manifestJson = useMemo(() => {
    const variantSpec: CharacterGltfVariantSpec = {
      id: computedAssetId,
      archetype,
      assetUrl:
        currentProvenance?.assetUrl ||
        `/assets/characters/${archetype}/${assetFilename || `${computedAssetId}.glb`}`,
      year,
      tier,
      ...(slugVariant ? { wardrobeVariant: slugVariant } : {}),
      label: `${CHARACTER_ART_BIBLE[archetype].displayName} (${year} · ${tier}${
        slugVariant ? ` · ${slugVariant}` : ''
      })`,
      provenanceKey: computedAssetId,
    };
    return JSON.stringify(
      {
        note: 'Paste manually into CHARACTER_GLTF_VARIANT_MAP, CHARACTER_GLTF_PROVENANCE_REGISTRY, and CHARACTER_GLTF_APPROVAL_REGISTRY only after all 5 gates are signed off.',
        variantSpec,
        provenance: currentProvenance,
        approval: approvalRecord,
        activationReady: isActivationReady,
      },
      null,
      2
    );
  }, [computedAssetId, archetype, currentProvenance, assetFilename, year, tier, slugVariant, approvalRecord, isActivationReady]);

  const handleCopyManifest = async () => {
    try {
      await navigator.clipboard.writeText(manifestJson);
      setCopiedManifest(true);
      window.setTimeout(() => setCopiedManifest(false), 1800);
    } catch {
      onStatus?.('Clipboard unavailable in this browser context.');
    }
  };

  const handleDownloadManifest = () => {
    const blob = new Blob([manifestJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${computedAssetId}-approval-manifest.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const inv = session?.inventory ?? null;

  return (
    <div className="space-y-4">
      {/* Safety banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-400/30 bg-amber-950/20 px-4 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
          <p className="text-xs text-slate-200">
            <span className="font-mono text-[10px] tracking-[0.16em] text-amber-300 uppercase">
              Dev-Only Character Import Lab ·{' '}
            </span>
            100% local client-side GLB/glTF inspection. Zero network upload and{' '}
            <strong className="text-slate-100">never auto-replaces live characters</strong> until
            all 5 approval gates are manually signed off.
          </p>
        </div>
        <span className="shrink-0 font-mono text-[10px] tracking-wider text-teal-300 uppercase">
          Fallback: Procedural 17-Bone Active
        </span>
      </div>

      {/* Main 2-column workspace */}
      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.95fr]">
        {/* Left: Live 3D Comparison Viewport */}
        <div className="flex flex-col border border-white/10 bg-[#0b1320]">
          {/* Dropzone / File controls */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-3.5 py-2.5 transition ${
              isDragging ? 'bg-amber-500/15 border-amber-400/60' : 'bg-[#09101b]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf"
                className="hidden"
                onChange={(e) => {
                  void handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                disabled={loadingFile}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 font-mono text-[10px] tracking-wider text-amber-200 uppercase hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                {loadingFile ? 'Parsing…' : 'Load Local .GLB / .GLTF'}
              </button>
              {session && (
                <>
                  <button
                    type="button"
                    onClick={handleRevalidate}
                    className="inline-flex items-center gap-1 border border-teal-400/40 bg-teal-500/10 px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-teal-200 uppercase hover:bg-teal-500/20"
                  >
                    <FileCheck2 className="h-3 w-3" /> Re-Validate
                  </button>
                  <button
                    type="button"
                    onClick={clearImportedScene}
                    className="inline-flex items-center gap-1 border border-white/15 px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-slate-300 uppercase hover:border-rose-400/50 hover:text-rose-200"
                  >
                    <RotateCcw className="h-3 w-3" /> Clear
                  </button>
                </>
              )}
            </div>
            <div className="truncate font-mono text-[10px] text-slate-400">
              {assetFilename
                ? `${assetFilename} · ${(assetByteSize / 1024).toFixed(1)} KB`
                : 'Drag & drop a local .glb/.gltf here'}
            </div>
          </div>

          {loadError && (
            <div className="border-b border-rose-400/30 bg-rose-950/35 px-3.5 py-2 font-mono text-[11px] text-rose-200">
              {loadError}
            </div>
          )}

          {/* WebGL Canvas */}
          <div className="relative h-[380px] sm:h-[440px] w-full bg-[#1a212b]">
            <div ref={hostRef} className="h-full w-full" />
            {contextLost && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/85 font-mono text-xs text-amber-300">
                WebGL Context Lost — restoring viewport…
              </div>
            )}
            <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
              {showProcedural && (
                <span className="border border-white/20 bg-black/60 px-2 py-0.5 font-mono text-[9px] tracking-wider text-slate-200 uppercase">
                  {session ? 'Left: ' : ''}Procedural Fallback ({archetype}
                  {archetype === 'maren' ? ` · ${marenProto === 'v3_maren_prototype' ? 'v3' : 'v2'}` : ''})
                </span>
              )}
              {session && (
                <span className="border border-amber-400/40 bg-black/70 px-2 py-0.5 font-mono text-[9px] tracking-wider text-amber-200 uppercase">
                  {showProcedural ? 'Right: ' : ''}Local GLB Candidate
                </span>
              )}
            </div>
          </div>

          {/* Viewport toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#09101b] px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={lightingId}
                onChange={(e) => setLightingId(e.target.value as StudioLightingPresetId)}
                aria-label="Preview lighting preset"
                className="border border-white/15 bg-[#0b1320] px-2 py-1 font-mono text-[10px] text-slate-200"
              >
                {IMPORT_LIGHTING_IDS.map((id) => {
                  const p = STUDIO_LIGHTING_PRESETS.find((s) => s.id === id);
                  return (
                    <option key={id} value={id}>
                      Light: {p?.label ?? id}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                onClick={() => setShowProcedural((v) => !v)}
                className={`border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${
                  showProcedural
                    ? 'border-teal-400/50 bg-teal-500/15 text-teal-200'
                    : 'border-white/15 text-slate-400'
                }`}
              >
                Side-by-Side Ref
              </button>
              <button
                type="button"
                onClick={() => setWireframe((v) => !v)}
                className={`border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${
                  wireframe
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                    : 'border-white/15 text-slate-400'
                }`}
              >
                Wireframe
              </button>
              <button
                type="button"
                onClick={() => setShowSkeleton((v) => !v)}
                className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px] uppercase tracking-wider ${
                  showSkeleton
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                    : 'border-white/15 text-slate-400'
                }`}
              >
                <Bone className="h-3 w-3" /> Skeleton
              </button>
            </div>
            {archetype === 'maren' && (
              <select
                value={marenProto}
                onChange={(e) => setMarenProto(e.target.value as 'v2' | 'v3_maren_prototype')}
                aria-label="Maren procedural prototype version"
                className="border border-white/15 bg-[#0b1320] px-2 py-1 font-mono text-[10px] text-slate-200"
              >
                <option value="v3_maren_prototype">Ref: Maren v3</option>
                <option value="v2">Ref: Maren v2</option>
              </select>
            )}
          </div>
        </div>

        {/* Right: Target Scope, Provenance & Inspection Reports */}
        <div className="flex flex-col gap-4">
          {/* Target Scope & Provenance */}
          <section className="space-y-3 border border-white/10 bg-[#0b1320] p-3.5">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="font-serif text-base text-slate-50">Target Slot & Provenance</h3>
              <span className="font-mono text-[10px] text-teal-300">{computedAssetId}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="space-y-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">Character</span>
                <select
                  value={archetype}
                  onChange={(e) => setArchetype(e.target.value as CharacterArchetypeId)}
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 text-xs text-slate-100"
                >
                  {ARCHETYPE_OPTIONS.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">Era Year</span>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value) as YearKey)}
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 text-xs text-slate-100"
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">Tier</span>
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value as GraphicsPreset)}
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 text-xs text-slate-100"
                >
                  {TIER_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">Wardrobe</span>
                <input
                  type="text"
                  value={wardrobeVariant}
                  onChange={(e) => setWardrobeVariant(e.target.value)}
                  placeholder="default"
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 text-xs text-slate-100 placeholder:text-slate-600"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <label className="col-span-2 space-y-1 sm:col-span-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">Author</span>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Artist / Studio"
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 text-xs text-slate-100 placeholder:text-slate-600"
                />
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">Tool</span>
                <select
                  value={originTool}
                  onChange={(e) =>
                    setOriginTool(e.target.value as CharacterAssetProvenance['originTool'])
                  }
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 text-xs text-slate-100"
                >
                  <option value="blender">Blender</option>
                  <option value="zbrush">ZBrush</option>
                  <option value="maya">Maya</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">License</span>
                <select
                  value={license}
                  onChange={(e) =>
                    setLicense(e.target.value as CharacterAssetProvenance['license'])
                  }
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 text-xs text-slate-100"
                >
                  <option value="original_studio">Original Studio</option>
                  <option value="commercial_licensed">Commercial</option>
                  <option value="cc_by_4">CC-BY 4.0</option>
                  <option value="cc0">CC0</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[9px] text-slate-400 uppercase">Version</span>
                <input
                  type="text"
                  value={assetVersion}
                  onChange={(e) => setAssetVersion(e.target.value)}
                  className="w-full border border-white/15 bg-[#05080d] px-2 py-1 font-mono text-xs text-slate-100"
                />
              </label>
            </div>
            {sha256 && (
              <p className="truncate font-mono text-[9px] text-slate-500">
                SHA-256: <span className="text-slate-300">{sha256}</span>
              </p>
            )}
          </section>

          {/* Inspection Readout Pane */}
          <section className="flex flex-1 flex-col border border-white/10 bg-[#0b1320]">
            <div className="flex flex-nowrap overflow-x-auto border-b border-white/10 bg-[#09101b]">
              {(
                [
                  ['validation', '10-Point'],
                  ['geometry', 'Geometry'],
                  ['skeleton', 'Skeleton'],
                  ['materials', 'Materials'],
                  ['animation', 'Clips/Morphs'],
                  ['sockets', 'Sockets'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInspectorPane(id)}
                  className={`shrink-0 border-b-2 px-3 py-2 font-mono text-[10px] uppercase tracking-wider ${
                    inspectorPane === id
                      ? 'border-amber-400 text-amber-300'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="max-h-[270px] flex-1 overflow-y-auto p-3 text-xs">
              {!inv ? (
                <div className="flex h-full min-h-[160px] flex-col items-center justify-center gap-2 text-center text-slate-500">
                  <Layers className="h-6 w-6 opacity-50" />
                  <p className="max-w-xs text-xs">
                    Load a local authored <span className="font-mono text-slate-300">.glb/.gltf</span>{' '}
                    character file to inspect geometry, skeleton hierarchy, materials, textures,
                    clips, morph targets, sockets, and 10-point compliance.
                  </p>
                </div>
              ) : inspectorPane === 'validation' ? (
                <div className="space-y-1.5">
                  <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="font-mono text-[10px] text-slate-400 uppercase">
                      Overall Compatibility ({inv.validation.tier})
                    </span>
                    <StatusBadge status={inv.validation.overallStatus} />
                  </div>
                  {inv.validation.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className="border border-white/5 bg-[#070d16] px-2.5 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-100">{chk.label}</span>
                        <StatusBadge status={chk.status} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{chk.summary}</p>
                      {chk.details?.map((d, i) => (
                        <p key={i} className="mt-0.5 font-mono text-[10px] text-amber-300/90">
                          {d}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              ) : inspectorPane === 'geometry' ? (
                <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                  {[
                    ['Triangles', inv.validation.metrics.triangles.toLocaleString()],
                    ['Vertices', inv.validation.metrics.vertices.toLocaleString()],
                    ['Meshes', String(inv.validation.metrics.meshCount)],
                    ['Skinned Meshes', String(inv.validation.metrics.skinnedMeshCount)],
                    ['Bones (Matched)', `${inv.validation.metrics.boneCount} (${inv.validation.metrics.matchedBones}/17)`],
                    ['Width × Depth', `${inv.bounds.widthM}m × ${inv.bounds.depthM}m`],
                    ['Height', `${inv.bounds.heightM}m`],
                    ['Sole minY / maxY', `${inv.bounds.minYM}m / ${inv.bounds.maxYM}m`],
                    ['Materials', String(inv.validation.metrics.materialCount)],
                    ['Textures (VRAM)', `${inv.validation.metrics.textureCount} (~${inv.validation.metrics.estimatedTextureMemoryMb} MB)`],
                  ].map(([k, v]) => (
                    <div key={k} className="border border-white/5 bg-[#070d16] p-2">
                      <span className="block text-[9px] text-slate-500 uppercase">{k}</span>
                      <span className="text-slate-100">{v}</span>
                    </div>
                  ))}
                </div>
              ) : inspectorPane === 'skeleton' ? (
                <div className="space-y-0.5 font-mono text-[10px]">
                  {inv.skeletonHierarchy.length === 0 ? (
                    <p className="text-rose-300">No THREE.Bone hierarchy detected in asset.</p>
                  ) : (
                    inv.skeletonHierarchy.map((b, i) => (
                      <div
                        key={`${b.name}-${i}`}
                        className="flex items-center justify-between border-b border-white/5 py-1"
                        style={{ paddingLeft: `${Math.min(b.depth, 8) * 12}px` }}
                      >
                        <span className="truncate text-slate-200">{b.name}</span>
                        <span className={b.matchedCanonical ? 'text-emerald-300' : 'text-slate-500'}>
                          {b.matchedCanonical ?? 'aux'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              ) : inspectorPane === 'materials' ? (
                <div className="space-y-3">
                  <div>
                    <p className="mb-1 font-mono text-[10px] text-teal-300 uppercase">
                      Materials ({inv.materials.length})
                    </p>
                    <div className="space-y-1">
                      {inv.materials.map((m, i) => (
                        <div key={`${m.name}-${i}`} className="border border-white/5 bg-[#070d16] p-2">
                          <div className="flex justify-between">
                            <span className="font-medium text-slate-100">{m.name}</span>
                            <span className="font-mono text-[10px] text-slate-400">{m.type}</span>
                          </div>
                          <p className="font-mono text-[10px] text-slate-400">
                            rough={m.roughness ?? 'n/a'} · metal={m.metalness ?? 'n/a'} · alpha=
                            {m.transparent ? 'yes' : 'no'} · slots=[{m.textureSlots.join(', ') || 'none'}]
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 font-mono text-[10px] text-teal-300 uppercase">
                      Textures ({inv.textures.length})
                    </p>
                    {inv.textures.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No embedded texture maps.</p>
                    ) : (
                      <div className="space-y-1 font-mono text-[10px]">
                        {inv.textures.map((t, i) => (
                          <div
                            key={`${t.name}-${i}`}
                            className="flex items-center justify-between border border-white/5 bg-[#070d16] px-2 py-1"
                          >
                            <span className="truncate text-slate-200">{t.name}</span>
                            <span className={t.isPowerOfTwo ? 'text-slate-300' : 'text-amber-300'}>
                              {t.width}×{t.height} · {t.estimatedMb} MB {t.isPowerOfTwo ? 'POT' : 'NPOT'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : inspectorPane === 'animation' ? (
                <div className="space-y-3">
                  <div>
                    <p className="mb-1 font-mono text-[10px] text-teal-300 uppercase">
                      Animation Clips ({inv.clips.length})
                    </p>
                    {inv.clips.length === 0 ? (
                      <p className="text-[11px] text-slate-500">
                        No embedded clips — fallback uses procedural locomotionBlender.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {inv.clips.map((c) => {
                          const isPlaying = playingClip === c.name;
                          return (
                            <div
                              key={c.name}
                              className="flex items-center justify-between border border-white/5 bg-[#070d16] px-2.5 py-1.5"
                            >
                              <div>
                                <p className="font-mono text-[11px] text-slate-100">{c.name}</p>
                                <p className="font-mono text-[9px] text-slate-400">
                                  {c.durationSec}s · {c.trackCount} tracks
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handlePlayClip(c.name)}
                                className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[9px] uppercase ${
                                  isPlaying
                                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                    : 'border-white/15 text-slate-300 hover:border-teal-400/50'
                                }`}
                              >
                                {isPlaying ? (
                                  <>
                                    <Square className="h-2.5 w-2.5" /> Stop
                                  </>
                                ) : (
                                  <>
                                    <Play className="h-2.5 w-2.5" /> Play
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="mb-1 font-mono text-[10px] text-teal-300 uppercase">
                      Facial Morph Targets ({inv.morphTargets.length})
                    </p>
                    {inv.morphTargets.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No morph targets found.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {inv.morphTargets.map((m) => (
                          <span
                            key={m}
                            className="border border-white/10 bg-[#070d16] px-1.5 py-0.5 font-mono text-[10px] text-slate-200"
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 font-mono text-[11px]">
                  {(
                    [
                      ['rightHand', inv.sockets.rightHand],
                      ['leftHand', inv.sockets.leftHand],
                      ['head', inv.sockets.head],
                      ['pelvis', inv.sockets.pelvis],
                      ['back', inv.sockets.back],
                    ] as const
                  ).map(([slot, name]) => (
                    <div
                      key={slot}
                      className="flex items-center justify-between border border-white/5 bg-[#070d16] px-2.5 py-1.5"
                    >
                      <span className="text-slate-300">{slot}</span>
                      <span className={name ? 'text-emerald-300' : 'text-amber-300'}>
                        {name ?? 'missing'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom: 5-Gate Approval Workflow & Manifest Snippet Export */}
      <section className="grid gap-4 border border-white/10 bg-[#0b1320] p-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div>
              <h3 className="font-serif text-base text-slate-50">
                5-Gate Production Approval & Rollback Control
              </h3>
              <p className="text-[11px] text-slate-400">
                Passing file validation alone keeps the asset inactive until every manual review
                gate below is signed off.
              </p>
            </div>
            <span
              className={`border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                isActivationReady
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                  : manualStatus === 'rolled_back'
                  ? 'border-rose-400/50 bg-rose-500/15 text-rose-300'
                  : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              {isActivationReady ? 'Activation Ready' : manualStatus.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="flex items-center gap-2 border border-white/10 bg-[#070d16] px-2.5 py-2">
              <input
                type="checkbox"
                checked={fileValidationPassed}
                readOnly
                disabled
                className="accent-emerald-400"
              />
              <span className="text-slate-300">1. File Validation (Auto)</span>
            </div>
            {(
              [
                ['2. Visual Approved', visualApproved, setVisualApproved],
                ['3. Animation Tested', animationTested, setAnimationTested],
                ['4. Equipment Tested', equipmentTested, setEquipmentTested],
                ['5. Gameplay Compat Tested', gameplayCompatTested, setGameplayCompatTested],
              ] as const
            ).map(([label, checked, setter]) => (
              <label
                key={label}
                className="flex cursor-pointer items-center gap-2 border border-white/10 bg-[#070d16] px-2.5 py-2 hover:border-amber-400/40"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => {
                    setter(e.target.checked);
                    if (!e.target.checked && manualStatus === 'approved') {
                      setManualStatus('in_review');
                    }
                  }}
                  className="accent-amber-400"
                />
                <span className="text-slate-200">{label}</span>
              </label>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
              placeholder="Reviewer name / initials"
              className="border border-white/15 bg-[#05080d] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600"
            />
            <input
              type="text"
              value={rollbackReason}
              onChange={(e) => setRollbackReason(e.target.value)}
              placeholder="Rollback reason (optional)"
              className="border border-white/15 bg-[#05080d] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600"
            />
          </div>
          <input
            type="text"
            value={approvalNotes}
            onChange={(e) => setApprovalNotes(e.target.value)}
            placeholder="Review notes (silhouette, lighting, retargeting, socket fit…)"
            className="w-full border border-white/15 bg-[#05080d] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600"
          />

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={!allGatesTrue}
              onClick={() => {
                setManualStatus('approved');
                onStatus?.(
                  `All 5 gates signed off for ${computedAssetId}. Export the JSON manifest to register manually.`
                );
              }}
              className="inline-flex items-center gap-1.5 border border-emerald-400/50 bg-emerald-500/15 px-3 py-1.5 font-mono text-[10px] tracking-wider text-emerald-200 uppercase hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Mark Approved (Manifest)
            </button>
            <button
              type="button"
              onClick={handleRollbackPreview}
              className="inline-flex items-center gap-1.5 border border-rose-400/45 bg-rose-500/10 px-3 py-1.5 font-mono text-[10px] tracking-wider text-rose-200 uppercase hover:bg-rose-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Rollback to Procedural
            </button>
          </div>
        </div>

        {/* Manifest Snippet Export */}
        <div className="flex flex-col space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
              Registry Manifest Snippet
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyManifest}
                className="inline-flex items-center gap-1 border border-white/15 px-2.5 py-1 font-mono text-[10px] text-slate-200 uppercase hover:border-teal-400/50"
              >
                {copiedManifest ? <Check className="h-3 w-3 text-teal-300" /> : <Copy className="h-3 w-3" />}
                {copiedManifest ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownloadManifest}
                className="inline-flex items-center gap-1 border border-amber-400/45 bg-amber-500/10 px-2.5 py-1 font-mono text-[10px] text-amber-200 uppercase hover:bg-amber-500/20"
              >
                <Download className="h-3 w-3" /> JSON
              </button>
            </div>
          </div>
          <pre className="max-h-[195px] flex-1 overflow-auto border border-white/10 bg-[#05080d] p-2.5 font-mono text-[10px] leading-relaxed text-teal-100/90">
            {manifestJson}
          </pre>
        </div>
      </section>
    </div>
  );
};
