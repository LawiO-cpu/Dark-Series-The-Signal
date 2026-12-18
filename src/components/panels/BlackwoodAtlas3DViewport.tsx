import { useEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getEraAtmospherePalette } from '../../assets/atmosphere/painterlyBackdrops';
import {
  buildBlackwoodAtlas3D,
  locationToAtlasXZ,
  computeAtlasTerrainY,
} from '../../assets/3d/atlas/blackwoodAtlas3D';
import type { AtlasLayerFlags, AtlasOverview } from '../../logic/atlasEngine';
import type { GraphicsPreset, YearKey } from '../../types/game';
import { Compass, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

export interface BlackwoodAtlas3DViewportProps {
  overview: AtlasOverview;
  era: YearKey;
  selectedLocId: string;
  layers: AtlasLayerFlags;
  graphicsPreset?: GraphicsPreset;
  reducedMotion?: boolean;
  onSelectLocation: (locId: string) => void;
  fallback: ReactNode;
}

const SOFTWARE_GPU_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    let sw = false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      sw = SOFTWARE_GPU_REGEX.test(String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? ''));
    } else {
      sw = SOFTWARE_GPU_REGEX.test(String(gl.getParameter(gl.RENDERER) ?? ''));
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return sw;
  } catch {
    return false;
  }
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _fogCol = new THREE.Color();
const _projPos = new THREE.Vector3();

export function BlackwoodAtlas3DViewport({
  overview,
  era,
  selectedLocId,
  layers,
  graphicsPreset = 'balanced',
  reducedMotion = false,
  onSelectLocation,
  fallback,
}: BlackwoodAtlas3DViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webGlAvailable, setWebGlAvailable] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [projectedLabels, setProjectedLabels] = useState<
    Record<string, { xPct: number; yPct: number }>
  >({});

  const latestRef = useRef({
    overview,
    era,
    selectedLocId,
    layers,
    reducedMotion,
    onSelectLocation,
  });
  latestRef.current = {
    overview,
    era,
    selectedLocId,
    layers,
    reducedMotion,
    onSelectLocation,
  };

  const viewControlRef = useRef({
    yaw: 0.14,
    pitch: 0.78,
    zoom: 1,
    targetYaw: 0.14,
    targetPitch: 0.78,
    targetZoom: 1,
  });

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    startYaw: number;
    startPitch: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    startYaw: 0.14,
    startPitch: 0.78,
  });

  const pickMeshesRef = useRef<THREE.Mesh[]>([]);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    const isSoftwareGl = detectSoftwareGl();

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebGlAvailable(false);
      return;
    }

    const allowShadows = !isSoftwareGl && graphicsPreset !== 'performance';
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, graphicsPreset === 'cinematic' ? 2 : 1.5)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = allowShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 720, container.clientHeight || 420, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    canvasElRef.current = renderer.domElement;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    roomEnv.dispose();

    const initPal = getEraAtmospherePalette(latestRef.current.era);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initPal.fogHex);
    scene.fog = new THREE.FogExp2(initPal.fogHex, 0.022);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 720) / Math.max(1, container.clientHeight || 420),
      0.1,
      65
    );
    cameraRef.current = camera;

    const ambientLight = new THREE.AmbientLight(initPal.moonHex, 0.45);
    scene.add(ambientLight);
    const hemiLight = new THREE.HemisphereLight(initPal.moonHex, 0x151b24, 0.65);
    scene.add(hemiLight);
    const dirLight = new THREE.DirectionalLight(0xffe7c2, 1.4);
    dirLight.position.set(8, 12, 7);
    dirLight.castShadow = allowShadows;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -9;
    dirLight.shadow.camera.right = 9;
    dirLight.shadow.camera.top = 7;
    dirLight.shadow.camera.bottom = -7;
    scene.add(dirLight);

    const atlas3D = buildBlackwoodAtlas3D({
      initialEra: latestRef.current.era,
      initialOverview: latestRef.current.overview,
      graphicsPreset,
      castShadows: allowShadows,
    });
    scene.add(atlas3D.root);
    pickMeshesRef.current = atlas3D.landmarkPickMeshes;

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

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebGlAvailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let swTimer: number | null = null;
    let lastNow = performance.now();
    let elapsed = 0;
    let lastLabelSig = '';

    const scheduleNext = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) rafId = window.requestAnimationFrame(cb);
      else swTimer = window.setTimeout(cb, 32);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      const cur = latestRef.current;
      const vc = viewControlRef.current;
      vc.yaw = THREE.MathUtils.damp(vc.yaw, vc.targetYaw, 9, dt);
      vc.pitch = THREE.MathUtils.damp(vc.pitch, vc.targetPitch, 9, dt);
      vc.zoom = THREE.MathUtils.damp(vc.zoom, vc.targetZoom, 9, dt);

      const radius = 14.8 / vc.zoom;
      const horiz = Math.cos(vc.pitch) * radius;
      camera.position.set(
        Math.sin(vc.yaw) * horiz,
        Math.sin(vc.pitch) * radius + 0.6,
        Math.cos(vc.yaw) * horiz
      );
      camera.lookAt(0, 0.25, 0.1);
      camera.updateMatrixWorld();

      const pal = getEraAtmospherePalette(cur.era);
      if (scene.fog instanceof THREE.FogExp2 && scene.background instanceof THREE.Color) {
        _fogCol.setHex(pal.fogHex);
        scene.fog.color.lerp(_fogCol, 0.12);
        scene.background.copy(scene.fog.color);
      }

      atlas3D.update({
        overview: cur.overview,
        era: cur.era,
        selectedLocId: cur.selectedLocId,
        layers: cur.layers,
        timeSec: elapsed,
        reducedMotion: cur.reducedMotion,
      });

      renderer.render(scene, camera);

      const nextLabels: Record<string, { xPct: number; yPct: number }> = {};
      let sig = '';
      for (const n of cur.overview.nodes) {
        const xz = locationToAtlasXZ(n.x, n.y);
        const y = computeAtlasTerrainY(xz.x, xz.z) + 0.85;
        _projPos.set(xz.x, y, xz.z).project(camera);
        if (_projPos.z > 1) continue;
        const xPct = Math.max(5, Math.min(95, Math.round((_projPos.x * 0.5 + 0.5) * 1000) / 10));
        const yPct = Math.max(8, Math.min(92, Math.round((-_projPos.y * 0.5 + 0.5) * 1000) / 10));
        nextLabels[n.locationId] = { xPct, yPct };
        sig += `${n.locationId}:${Math.round(xPct)}_${Math.round(yPct)};`;
      }
      if (sig !== lastLabelSig) {
        lastLabelSig = sig;
        setProjectedLabels(nextLabels);
      }

      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      if (swTimer !== null) window.clearTimeout(swTimer);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      atlas3D.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      pickMeshesRef.current = [];
      cameraRef.current = null;
      canvasElRef.current = null;
    };
  }, [graphicsPreset]);

  const adjustZoom = (delta: number) => {
    const next = Math.max(0.75, Math.min(1.85, +(viewControlRef.current.targetZoom + delta).toFixed(2)));
    viewControlRef.current.targetZoom = next;
    setZoomLevel(next);
  };

  const resetView = () => {
    viewControlRef.current.targetYaw = 0.14;
    viewControlRef.current.targetPitch = 0.78;
    viewControlRef.current.targetZoom = 1;
    setZoomLevel(1);
  };

  if (!webGlAvailable) {
    return <>{fallback}</>;
  }

  return (
    <div
      className="relative h-[min(460px,calc(100dvh-250px))] min-h-[300px] w-full overflow-hidden border border-[#232d3b] bg-[#070a10] select-none"
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        dragRef.current = {
          active: true,
          moved: false,
          startX: e.clientX,
          startY: e.clientY,
          startYaw: viewControlRef.current.targetYaw,
          startPitch: viewControlRef.current.targetPitch,
        };
      }}
      onPointerMove={(e) => {
        if (!dragRef.current.active) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        if (Math.hypot(dx, dy) > 5) dragRef.current.moved = true;
        viewControlRef.current.targetYaw = Math.max(
          -0.65,
          Math.min(0.85, dragRef.current.startYaw - dx * 0.0065)
        );
        viewControlRef.current.targetPitch = Math.max(
          0.48,
          Math.min(1.12, dragRef.current.startPitch + dy * 0.005)
        );
      }}
      onPointerUp={(e) => {
        const wasClick = dragRef.current.active && !dragRef.current.moved;
        dragRef.current.active = false;
        if (!wasClick || (e.target as HTMLElement).closest('button')) return;
        const cam = cameraRef.current;
        const cvs = canvasElRef.current;
        if (!cam || !cvs) return;
        const rect = cvs.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_ndc, cam);
        const hits = _raycaster.intersectObjects(pickMeshesRef.current, false);
        if (hits.length > 0) {
          const hitLocId = hits[0].object.userData?.locationId as string | undefined;
          if (hitLocId) latestRef.current.onSelectLocation(hitLocId);
        }
      }}
      onPointerLeave={() => {
        dragRef.current.active = false;
      }}
      onWheel={(e) => {
        e.preventDefault();
        adjustZoom(e.deltaY < 0 ? 0.14 : -0.14);
      }}
    >
      <div ref={containerRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Projected Accessible Landmark Buttons */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {overview.nodes.map((node) => {
          const pt = projectedLabels[node.locationId];
          if (!pt) return null;
          const isSel = node.locationId === selectedLocId;
          return (
            <button
              key={node.locationId}
              type="button"
              onClick={() => onSelectLocation(node.locationId)}
              style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
              aria-pressed={isSel}
              className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 border px-1.5 py-0.5 font-mono text-[10px] tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-[#eab867] ${
                isSel
                  ? 'z-20 border-[#eab867] bg-[#0a0f16]/95 text-[#f7dfad]'
                  : node.unlocked
                  ? 'z-10 border-[#283648] bg-[#070b11]/88 text-[#cbd5e1] hover:border-[#70d6d1]'
                  : 'z-10 border-[#1c232e] bg-[#06080d]/82 text-[#5f6c7d]'
              }`}
            >
              <span>{node.displayLabel}</span>
              {node.unlocked && layers.evidence && node.unresolvedEvidenceCount > 0 && (
                <span className="ml-1 text-[#eab867]">({node.unresolvedEvidenceCount})</span>
              )}
              {node.unlocked && layers.disturbances && node.hasAnomalyInEra && !node.isEraAnomalyScanned && (
                <span className="ml-1 text-[#70d6d1]">∞</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Isometric Orbit & Zoom Controls */}
      <div className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1 border border-[#263242] bg-[#070a10]/92 p-1 font-mono text-[10px] text-[#cbd5e1]">
        <button
          type="button"
          aria-label="Zoom out atlas"
          onClick={() => adjustZoom(-0.18)}
          className="p-1 hover:text-[#eab867]"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="px-1 tabular-nums text-[#9fb0c2]">{zoomLevel.toFixed(1)}×</span>
        <button
          type="button"
          aria-label="Zoom in atlas"
          onClick={() => adjustZoom(0.18)}
          className="p-1 hover:text-[#eab867]"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Reset atlas view"
          onClick={resetView}
          className="border-l border-[#232f3f] pl-1.5 pr-1 py-0.5 hover:text-[#eab867]"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      <div className="pointer-events-none absolute bottom-2 left-2.5 z-20 flex items-center gap-1.5 bg-[#06090e]/85 px-2 py-1 font-mono text-[9px] tracking-[0.12em] text-[#8fa0b3]">
        <Compass className="h-3 w-3 text-[#eab867]" />
        <span>DRAG TO ORBIT · SCROLL TO ZOOM · CLICK SITE TO INSPECT</span>
      </div>
    </div>
  );
}
