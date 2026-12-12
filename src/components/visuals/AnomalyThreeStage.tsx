import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { PsychologicalEventKind } from '../../types/game';
import { createAnomalyFieldMaterial } from './anomalyShaders';

export type AnomalyStageMode =
  | PsychologicalEventKind
  | 'dream_vortex'
  | 'carrier_hero';

interface ModeTheme {
  shaderMode: number;
  primaryHex: string;
  secondaryHex: string;
  shardCount: number;
  spinSpeed: number;
  wobbleAmp: number;
}

function resolveModeTheme(mode: AnomalyStageMode): ModeTheme {
  switch (mode) {
    case 'era_bleed_2052':
      return {
        shaderMode: 0,
        primaryHex: '#e27463',
        secondaryHex: '#eab867',
        shardCount: 44,
        spinSpeed: 0.42,
        wobbleAmp: 0.14,
      };
    case 'clock_impossible':
      return {
        shaderMode: 0,
        primaryHex: '#eab867',
        secondaryHex: '#e27463',
        shardCount: 32,
        spinSpeed: -0.35,
        wobbleAmp: 0.08,
      };
    case 'tv_ghost':
    case 'radio_cross_decade':
    case 'voice_echo':
      return {
        shaderMode: 1,
        primaryHex: '#70c7c4',
        secondaryHex: '#eab867',
        shardCount: 28,
        spinSpeed: 0.28,
        wobbleAmp: 0.06,
      };
    case 'silhouette_vanish':
      return {
        shaderMode: 2,
        primaryHex: '#70c7c4',
        secondaryHex: '#9aa7b8',
        shardCount: 24,
        spinSpeed: 0.18,
        wobbleAmp: 0.04,
      };
    case 'photo_shift':
    case 'lamp_dim':
      return {
        shaderMode: 0,
        primaryHex: '#eab867',
        secondaryHex: '#70c7c4',
        shardCount: 26,
        spinSpeed: 0.22,
        wobbleAmp: 0.07,
      };
    case 'carrier_hero':
      return {
        shaderMode: 1,
        primaryHex: '#eab867',
        secondaryHex: '#5ce1d4',
        shardCount: 30,
        spinSpeed: 0.26,
        wobbleAmp: 0.05,
      };
    case 'dream_vortex':
    default:
      return {
        shaderMode: 3,
        primaryHex: '#eab867',
        secondaryHex: '#5ce1d4',
        shardCount: 48,
        spinSpeed: 0.32,
        wobbleAmp: 0.11,
      };
  }
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
    return /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function AnomalyThreeStage({
  mode,
  intensity01 = 0.85,
  reducedMotion = false,
  className = '',
}: {
  mode: AnomalyStageMode;
  intensity01?: number;
  reducedMotion?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion) return;

    const theme = resolveModeTheme(mode);
    const width = Math.max(160, container.clientWidth || 320);
    const height = Math.max(120, container.clientHeight || 200);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const glCtx = renderer.getContext();
    const isSoftware = glCtx ? detectSoftwareWebGL(glCtx) : false;
    const cappedDpr = isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);

    renderer.setPixelRatio(cappedDpr);
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('aria-hidden', 'true');
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
    camera.position.set(0, 0.15, 5.2);

    // Environment reflection via PMREM
    let pmrem: THREE.PMREMGenerator | null = null;
    let envTex: THREE.WebGLRenderTarget | null = null;
    let envScene: RoomEnvironment | null = null;
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      envScene = new RoomEnvironment();
      envTex = pmrem.fromScene(envScene, 0.04);
      scene.environment = envTex.texture;
      scene.environmentIntensity = 0.65;
    } catch {
      // Lighting still illuminates geometry if PMREM fails
    }

    const ambientLight = new THREE.AmbientLight(0xd8e4f0, 0.45);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(theme.primaryHex, 4.2, 18);
    keyLight.position.set(2.4, 2.2, 3.2);
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(theme.secondaryHex, 3.1, 18);
    fillLight.position.set(-2.6, -1.6, 2.8);
    scene.add(fillLight);

    // 1. Background GLSL Shader Backdrop Plane
    const shaderGeo = new THREE.PlaneGeometry(9.6, 6.2);
    const shaderMat = createAnomalyFieldMaterial({
      mode: theme.shaderMode,
      primaryHex: theme.primaryHex,
      secondaryHex: theme.secondaryHex,
      intensity: Math.max(0.2, Math.min(1, intensity01)),
    });
    const shaderMesh = new THREE.Mesh(shaderGeo, shaderMat);
    shaderMesh.position.z = -1.8;
    scene.add(shaderMesh);

    // 2. Central Dark Series Temporal Core (faceted octahedron + gyroscopic brass & teal rings)
    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    const coreGeo = new THREE.OctahedronGeometry(0.92, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c121b'),
      metalness: 0.72,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
      emissive: new THREE.Color(theme.secondaryHex),
      emissiveIntensity: 0.16,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreGroup.add(coreMesh);

    const wireGeo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(1.06, 0));
    const wireMat = new THREE.LineBasicMaterial({
      color: theme.primaryHex,
      transparent: true,
      opacity: 0.55,
    });
    const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
    coreGroup.add(wireMesh);

    const ringAGeo = new THREE.TorusGeometry(1.48, 0.016, 10, isSoftware ? 40 : 64);
    const ringAMat = new THREE.MeshStandardMaterial({
      color: theme.primaryHex,
      emissive: theme.primaryHex,
      emissiveIntensity: 0.5,
      metalness: 0.6,
      roughness: 0.3,
      transparent: true,
      opacity: 0.65,
    });
    const ringAMesh = new THREE.Mesh(ringAGeo, ringAMat);
    ringAMesh.rotation.x = Math.PI * 0.36;
    coreGroup.add(ringAMesh);

    const ringBGeo = new THREE.TorusGeometry(1.76, 0.012, 8, isSoftware ? 40 : 64);
    const ringBMat = new THREE.MeshStandardMaterial({
      color: theme.secondaryHex,
      emissive: theme.secondaryHex,
      emissiveIntensity: 0.42,
      metalness: 0.55,
      roughness: 0.35,
      transparent: true,
      opacity: 0.52,
    });
    const ringBMesh = new THREE.Mesh(ringBGeo, ringBMat);
    ringBMesh.rotation.y = Math.PI * 0.42;
    coreGroup.add(ringBMesh);

    // 3. InstancedMesh Temporal Shards / Ash
    const effectiveShards = isSoftware
      ? Math.max(10, Math.round(theme.shardCount * 0.5))
      : theme.shardCount;
    const shardGeo = new THREE.TetrahedronGeometry(0.055, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: theme.primaryHex,
      emissive: theme.secondaryHex,
      emissiveIntensity: 0.35,
      roughness: 0.38,
      metalness: 0.45,
      transparent: true,
      opacity: 0.72,
    });
    const shardMesh = new THREE.InstancedMesh(shardGeo, shardMat, effectiveShards);
    scene.add(shardMesh);

    const shardData = Array.from({ length: effectiveShards }, (_, i) => {
      const a = (i / effectiveShards) * Math.PI * 2;
      return {
        radius: 1.55 + ((i * 37) % 100) / 55,
        angle: a,
        yOffset: (((i * 53) % 100) / 50 - 1) * 1.15,
        speed: (0.14 + ((i * 19) % 10) * 0.025) * (i % 2 === 0 ? 1 : -1),
        scale: 0.65 + ((i * 23) % 10) * 0.08,
      };
    });

    const dummy = new THREE.Object3D();
    let inView = true;
    let lost = false;
    let rafId = 0;
    const clock = new THREE.Clock();

    const handleLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      setContextLost(true);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    const handleRestored = () => {
      lost = false;
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleLost);
    canvas.addEventListener('webglcontextrestored', handleRestored);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (!rect || rect.width < 16 || rect.height < 16 || !renderer) return;
            renderer.setSize(rect.width, rect.height, false);
            camera.aspect = rect.width / rect.height;
            camera.updateProjectionMatrix();
          })
        : null;
    ro?.observe(container);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            inView = entries[0]?.isIntersecting ?? true;
          })
        : null;
    io?.observe(container);

    const renderFrame = () => {
      rafId = requestAnimationFrame(renderFrame);
      if (document.hidden || !inView || lost || !renderer) return;

      const t = clock.getElapsedTime();
      shaderMat.uniforms.uTime.value = t;

      coreGroup.rotation.y = t * theme.spinSpeed;
      coreGroup.rotation.x = Math.sin(t * 0.45) * theme.wobbleAmp;
      ringAMesh.rotation.z = t * 0.38;
      ringBMesh.rotation.z = -t * 0.29;
      wireMesh.rotation.y = -t * theme.spinSpeed * 0.6;

      for (let i = 0; i < effectiveShards; i++) {
        const sd = shardData[i];
        const ang = sd.angle + t * sd.speed;
        dummy.position.set(
          Math.cos(ang) * sd.radius,
          sd.yOffset + Math.sin(t * 0.7 + i) * 0.14,
          Math.sin(ang) * sd.radius * 0.55 - 0.3,
        );
        dummy.rotation.set(t * 0.5 + i, t * 0.4 + i, 0);
        dummy.scale.setScalar(sd.scale);
        dummy.updateMatrix();
        shardMesh.setMatrixAt(i, dummy.matrix);
      }
      shardMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io?.disconnect();
      ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', handleLost);
      canvas.removeEventListener('webglcontextrestored', handleRestored);

      shaderGeo.dispose();
      shaderMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringAGeo.dispose();
      ringAMat.dispose();
      ringBGeo.dispose();
      ringBMat.dispose();
      shardGeo.dispose();
      shardMat.dispose();
      envTex?.dispose();
      envScene?.dispose();
      pmrem?.dispose();
      renderer?.dispose();
      container.innerHTML = '';
    };
  }, [intensity01, mode, reducedMotion]);

  if (reducedMotion || contextLost) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none relative h-full w-full overflow-hidden ${className}`}
    />
  );
}
