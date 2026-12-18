import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { YearKey } from '../../types/game';
import { createNoirMaterialLibrary } from '../../assets/3d/materials/noirMaterials';
import {
  buildArcadeTokenAndFlyer3D,
  buildArchiveNegatives3D,
  buildCassetteRecorder3D,
  buildChalkGuardrailStub3D,
  buildCompass3D,
  buildDanielBicycle3D,
  buildEmilSpool3D,
  buildFieldCamera3D,
  buildFieldNotebook3D,
  buildFlashlight3D,
  buildPocketRadio3D,
  buildSubstationPass3D,
  buildTriMarkKey3D,
  type PocketRadio3DHandle,
  type ProceduralAsset3D,
} from '../../assets/3d/equipment/investigationEquipment3D';
import { RotateCcw, Sun, ZoomIn, ZoomOut } from 'lucide-react';

export type Evidence3DKind =
  | 'radio'
  | 'bike'
  | 'token'
  | 'chalk'
  | 'flashlight'
  | 'cassette'
  | 'camera'
  | 'notebook'
  | 'compass'
  | 'key'
  | 'pass'
  | 'spool'
  | 'negatives';

export type InspectionLightingMode = 'studio' | 'raking' | 'uv';

interface EvidenceThreeViewerProps {
  kind: Evidence3DKind;
  year?: YearKey;
  freq?: number;
  proximity?: number;
  locked?: boolean;
  bleed?: boolean;
  reducedMotion?: boolean;
  clueCallout?: string;
  showInspectorControls?: boolean;
  onFreqDragDelta?: (deltaMhz: number) => void;
  fallback?: React.ReactNode;
  className?: string;
}

const SOFTWARE_GPU_REGEX = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

function isSoftwareWebGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      return SOFTWARE_GPU_REGEX.test(String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? ''));
    }
    return SOFTWARE_GPU_REGEX.test(String(gl.getParameter(gl.RENDERER) ?? ''));
  } catch {
    return false;
  }
}

export function EvidenceThreeViewer({
  kind,
  year = 1986,
  freq = 86.6,
  proximity = 0.85,
  locked = false,
  bleed = false,
  reducedMotion = false,
  clueCallout,
  showInspectorControls = true,
  onFreqDragDelta,
  fallback,
  className = 'h-full w-full',
}: EvidenceThreeViewerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webGlFailed, setWebGlFailed] = useState(false);
  const [zoomFactor, setZoomFactor] = useState(1.0);
  const [lightingMode, setLightingMode] = useState<InspectionLightingMode>('studio');

  const getDefaultOrbit = (k: Evidence3DKind) => ({
    yaw: k === 'bike' ? -0.42 : k === 'radio' || k === 'cassette' || k === 'camera' ? -0.24 : 0.25,
    pitch: k === 'token' || k === 'compass' || k === 'notebook' || k === 'negatives' ? 0.52 : 0.16,
  });

  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const orbitRef = useRef<{ yaw: number; pitch: number }>(getDefaultOrbit(kind));
  const stateRef = useRef({ freq, proximity, locked, bleed, reducedMotion, zoomFactor, lightingMode });
  stateRef.current = { freq, proximity, locked, bleed, reducedMotion, zoomFactor, lightingMode };

  useEffect(() => {
    orbitRef.current = getDefaultOrbit(kind);
    setZoomFactor(1.0);
  }, [kind]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || webGlFailed) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    const swGl = isSoftwareWebGl();

    try {
      renderer = new THREE.WebGLRenderer({ antialias: !swGl, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setWebGlFailed(true);
      return;
    }

    renderer.setPixelRatio(swGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setSize(host.clientWidth || 440, host.clientHeight || 200, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = new RoomEnvironment();
    const envRT = pmrem.fromScene(env, 0.04);
    env.dispose();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a0f);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.85;

    const baseZ = kind === 'radio' ? 2.55 : kind === 'bike' ? 2.65 : kind === 'notebook' ? 2.4 : 2.18;
    const lookAtY = kind === 'radio' ? 0.15 : kind === 'spool' ? 0.02 : 0.14;
    const camera = new THREE.PerspectiveCamera(
      34,
      (host.clientWidth || 440) / Math.max(1, host.clientHeight || 200),
      0.1,
      25
    );
    camera.position.set(0, 0.35, baseZ);
    camera.lookAt(0, lookAtY, 0);

    // Three-point noir studio lighting
    const ambientLight = new THREE.AmbientLight(0x88a4b4, 0.32);
    scene.add(ambientLight);
    scene.add(new THREE.HemisphereLight(0x9bc4d8, 0x161b22, 0.6));
    const keyLight = new THREE.DirectionalLight(0xf6d39a, 1.8);
    keyLight.position.set(2.5, 3.2, 3.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x70d6d1, 1.15);
    rimLight.position.set(-2.6, 1.6, -2.0);
    scene.add(rimLight);

    const mats = createNoirMaterialLibrary(year, renderer.capabilities.getMaxAnisotropy());
    const pivot = new THREE.Group();
    scene.add(pivot);

    let asset: ProceduralAsset3D;
    let radioHandle: PocketRadio3DHandle | null = null;
    if (kind === 'radio') {
      radioHandle = buildPocketRadio3D(mats);
      radioHandle.group.position.set(0, -0.08, 0);
      asset = radioHandle;
    } else if (kind === 'bike') {
      asset = buildDanielBicycle3D(mats, true);
      asset.group.scale.setScalar(1.08);
      asset.group.position.set(0, -0.35, 0);
    } else if (kind === 'token') {
      asset = buildArcadeTokenAndFlyer3D(mats);
      asset.group.scale.setScalar(1.25);
      asset.group.position.set(0, 0.05, 0);
    } else if (kind === 'flashlight') {
      asset = buildFlashlight3D(mats, true);
      asset.group.scale.setScalar(0.95);
      asset.group.position.set(-0.08, 0.08, 0);
    } else if (kind === 'cassette') {
      asset = buildCassetteRecorder3D(mats);
      asset.group.scale.setScalar(1.05);
      asset.group.position.set(0, 0.05, 0);
    } else if (kind === 'camera') {
      asset = buildFieldCamera3D(mats);
      asset.group.scale.setScalar(1.08);
      asset.group.position.set(0, 0.02, 0);
    } else if (kind === 'notebook') {
      asset = buildFieldNotebook3D(mats);
      asset.group.scale.setScalar(1.08);
      asset.group.position.set(0, 0.05, 0);
    } else if (kind === 'compass') {
      asset = buildCompass3D(mats, 0.68);
      asset.group.scale.setScalar(1.18);
      asset.group.position.set(0, 0.02, 0);
    } else if (kind === 'key') {
      asset = buildTriMarkKey3D(mats);
      asset.group.scale.setScalar(1.2);
      asset.group.position.set(0, 0.1, 0);
    } else if (kind === 'pass') {
      asset = buildSubstationPass3D(mats);
      asset.group.scale.setScalar(1.15);
      asset.group.position.set(0, 0.05, 0);
    } else if (kind === 'spool') {
      asset = buildEmilSpool3D(mats);
      asset.group.scale.setScalar(1.1);
      asset.group.position.set(0, 0.04, 0);
    } else if (kind === 'negatives') {
      asset = buildArchiveNegatives3D(mats);
      asset.group.scale.setScalar(1.12);
      asset.group.position.set(0, 0.06, 0);
    } else {
      asset = buildChalkGuardrailStub3D(mats, 0.95);
      asset.group.scale.setScalar(0.92);
      asset.group.position.set(0, -0.38, 0);
    }
    pivot.add(asset.group);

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
    resizeObs.observe(host);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebGlFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let rafId = 0;
    let timerId: number | null = null;
    let last = performance.now();
    const gl = renderer.getContext();

    const scheduleNext = (fn: () => void) => {
      if (disposed) return;
      if (!swGl) {
        rafId = window.requestAnimationFrame(fn);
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
        // Ignore
      }
      timerId = window.setTimeout(fn, 28);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const s = stateRef.current;
      if (!dragRef.current.active && !s.reducedMotion) {
        orbitRef.current.yaw += dt * (kind === 'radio' ? 0.14 : 0.22);
      }

      pivot.rotation.y = THREE.MathUtils.damp(pivot.rotation.y, orbitRef.current.yaw, 10, dt);
      pivot.rotation.x = THREE.MathUtils.damp(pivot.rotation.x, orbitRef.current.pitch, 10, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, baseZ / s.zoomFactor, 10, dt);
      camera.lookAt(0, lookAtY, 0);

      if (s.lightingMode === 'raking') {
        keyLight.color.setHex(0xffc978);
        keyLight.intensity = 2.3;
        keyLight.position.set(4.5, 0.9, 1.4);
        rimLight.color.setHex(0x6ecbc7);
        rimLight.intensity = 1.45;
        ambientLight.intensity = 0.22;
      } else if (s.lightingMode === 'uv') {
        keyLight.color.setHex(0x70d6d1);
        keyLight.intensity = 2.1;
        keyLight.position.set(-1.2, 2.8, 3.2);
        rimLight.color.setHex(0x9b7ee0);
        rimLight.intensity = 1.5;
        ambientLight.intensity = 0.28;
      } else {
        keyLight.color.setHex(0xf6d39a);
        keyLight.intensity = 1.8;
        keyLight.position.set(2.5, 3.2, 3.0);
        rimLight.color.setHex(0x70d6d1);
        rimLight.intensity = 1.15;
        ambientLight.intensity = 0.32;
      }

      if (radioHandle) {
        radioHandle.setState(s.freq, s.proximity, s.locked, s.bleed);
      }

      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    tick();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      asset.dispose();
      mats.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      host.innerHTML = '';
    };
  }, [kind, year, webGlFailed]);

  if (webGlFailed && fallback) {
    return <>{fallback}</>;
  }

  return (
    <div className={`relative select-none ${className}`}>
      <div
        ref={hostRef}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            orbitRef.current.yaw -= 0.18;
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            orbitRef.current.yaw += 0.18;
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            orbitRef.current.pitch = Math.max(-0.55, orbitRef.current.pitch - 0.14);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            orbitRef.current.pitch = Math.min(0.85, orbitRef.current.pitch + 0.14);
          } else if (e.key === '+' || e.key === '=') {
            e.preventDefault();
            setZoomFactor((z) => Math.min(2.2, +(z + 0.25).toFixed(2)));
          } else if (e.key === '-') {
            e.preventDefault();
            setZoomFactor((z) => Math.max(0.85, +(z - 0.25).toFixed(2)));
          }
        }}
        onWheel={(e) => {
          e.preventDefault();
          const step = e.deltaY < 0 ? 0.16 : -0.16;
          setZoomFactor((z) => Math.max(0.85, Math.min(2.2, +(z + step).toFixed(2))));
        }}
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          if (e.shiftKey && onFreqDragDelta) {
            onFreqDragDelta(dx * 0.015);
          } else {
            orbitRef.current.yaw += dx * 0.012;
            orbitRef.current.pitch = Math.max(-0.55, Math.min(0.85, orbitRef.current.pitch + dy * 0.01));
          }
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        className="h-full w-full cursor-grab active:cursor-grabbing focus:outline-none focus-visible:ring-1 focus-visible:ring-[#eab867]"
        aria-label={`Interactive 3D view of ${kind}. Drag or use arrow keys to rotate, plus or minus to zoom.`}
      />

      {showInspectorControls && (
        <div className="pointer-events-auto absolute top-2 right-2 flex items-center gap-1 bg-[#060a0f]/92 p-1 border border-[#1f2937]">
          <button
            type="button"
            onClick={() => setZoomFactor((z) => Math.max(0.85, +(z - 0.25).toFixed(2)))}
            aria-label="Zoom out 3D object"
            className="p-1 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <span className="px-1 font-mono text-[9px] tabular-nums text-[#cbd5e1]">
            {zoomFactor.toFixed(1)}×
          </span>
          <button
            type="button"
            onClick={() => setZoomFactor((z) => Math.min(2.2, +(z + 0.25).toFixed(2)))}
            aria-label="Zoom in 3D object"
            className="p-1 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() =>
              setLightingMode((m) => (m === 'studio' ? 'raking' : m === 'raking' ? 'uv' : 'studio'))
            }
            aria-label="Cycle inspection lighting angle"
            title="Cycle Studio / Raking / UV key light"
            className="inline-flex items-center gap-1 border-l border-[#1f2937] pl-1.5 pr-1 font-mono text-[9px] uppercase text-[#70d6d1] hover:text-[#f0f4f8]"
          >
            <Sun className="h-3 w-3" />
            {lightingMode}
          </button>
          <button
            type="button"
            onClick={() => {
              orbitRef.current = getDefaultOrbit(kind);
              setZoomFactor(1.0);
              setLightingMode('studio');
            }}
            aria-label="Reset 3D object camera"
            className="border-l border-[#1f2937] pl-1.5 pr-1 text-[#939fae] hover:text-[#eab867]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      )}

      {clueCallout && (
        <div className="pointer-events-none absolute top-2 left-2 max-w-[65%] border border-[#3a4a5e] bg-[#060a0f]/94 px-2 py-1 font-mono text-[9px] tracking-wide text-[#eab867]">
          {clueCallout}
        </div>
      )}

      <span className="pointer-events-none absolute right-2 bottom-1.5 bg-[#060a0f]/88 px-2 py-0.5 font-mono text-[9px] tracking-wider text-[#8fa5ad]">
        {onFreqDragDelta ? 'DRAG OR ARROWS TO ORBIT · SHIFT+DRAG TO TUNE' : 'DRAG OR ARROWS TO ROTATE · WHEEL TO ZOOM'}
      </span>
    </div>
  );
}
