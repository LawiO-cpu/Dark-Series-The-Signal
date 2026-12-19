import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { GlobalRelayNode } from '../../telemetry/telemetryClient';
import {
  GLOBE_ATMOSPHERE_FRAGMENT,
  GLOBE_ATMOSPHERE_VERTEX,
} from './anomalyShaders';
import {
  attachWebGLContextHandlers,
  isSoftwareWebGLContext,
} from '../../utils/webglLifecycle';

function latLngToVec3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}


export function ThreeSignalGlobe({
  nodes,
  selectedId,
  clientGeo,
  reducedMotion,
  onSelectNode,
}: {
  nodes: GlobalRelayNode[];
  selectedId: string | null;
  clientGeo: { countryCode: string; city: string } | null;
  reducedMotion: boolean;
  onSelectNode: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectNode);
  const selectedIdRef = useRef(selectedId);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectNode;
  }, [onSelectNode]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(240, container.clientWidth || 560);
    const height = Math.max(200, container.clientHeight || 360);

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const glCtx = renderer.getContext();
    const isSoftware = glCtx ? isSoftwareWebGLContext(glCtx) : false;
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x05080d, 1);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 0.25, 3.65);

    const ambient = new THREE.AmbientLight(0xcbd5e1, 0.68);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xf7dfad, 1.1);
    dirLight.position.set(3, 2, 4);
    scene.add(dirLight);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const GLOBE_RADIUS = 1.05;

    // 1. Dark Ocean Globe Sphere
    const sphereGeo = new THREE.IcosahedronGeometry(GLOBE_RADIUS, isSoftware ? 2 : 3);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: '#0a121c',
      roughness: 0.72,
      metalness: 0.22,
      flatShading: true,
    });
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    globeGroup.add(sphereMesh);

    // 2. Wireframe Graticule Shell
    const gridGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.006, 20, 12);
    const gridWireGeo = new THREE.WireframeGeometry(gridGeo);
    gridGeo.dispose();
    const gridMat = new THREE.LineBasicMaterial({
      color: '#1b2d42',
      transparent: true,
      opacity: 0.55,
    });
    const gridLines = new THREE.LineSegments(gridWireGeo, gridMat);
    globeGroup.add(gridLines);

    // 3. Equatorial Reference Ring
    const eqGeo = new THREE.TorusGeometry(GLOBE_RADIUS * 1.14, 0.0045, 6, 72);
    const eqMat = new THREE.MeshBasicMaterial({
      color: '#5ba4a4',
      transparent: true,
      opacity: 0.26,
    });
    const eqMesh = new THREE.Mesh(eqGeo, eqMat);
    eqMesh.rotation.x = Math.PI / 2;
    globeGroup.add(eqMesh);

    // 4. Outer Atmospheric Fresnel Rim Halo
    const haloGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.1, isSoftware ? 20 : 32, isSoftware ? 16 : 24);
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: GLOBE_ATMOSPHERE_VERTEX,
      fragmentShader: GLOBE_ATMOSPHERE_FRAGMENT,
      uniforms: {
        uColor: { value: new THREE.Color('#5ce1d4') },
      },
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    scene.add(haloMesh);

    // 5. Beacon Pins + Great-Circle Relay Arcs
    const beaconGeo = new THREE.OctahedronGeometry(0.032, 0);
    const beaconMeshes: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; id: string; baseScale: number }[] = [];
    const arcObjects: { line: THREE.Line; geo: THREE.BufferGeometry; mat: THREE.LineBasicMaterial }[] = [];

    const visibleSlice = nodes.slice(0, isSoftware ? 45 : 90);
    visibleSlice.forEach((node) => {
      const isLive = node.liveCount > 0;
      const isRecent24h = !isLive && node.recentCount > 0;
      const isSelf = Boolean(
        clientGeo &&
          clientGeo.countryCode === node.countryCode &&
          clientGeo.city.toLowerCase() === node.city.toLowerCase(),
      );
      const pos = latLngToVec3(node.lat, node.lng, GLOBE_RADIUS * 1.02);
      const scale = isLive ? 1.25 : isRecent24h ? 0.96 : 0.8;
      const mat = new THREE.MeshStandardMaterial({
        color: isSelf
          ? '#f8fafc'
          : isLive
          ? '#5ce1d4'
          : isRecent24h
          ? '#eab867'
          : '#9ab0c7',
        emissive: isSelf
          ? '#eab867'
          : isLive
          ? '#5ce1d4'
          : isRecent24h
          ? '#d99b43'
          : '#5c7896',
        emissiveIntensity: isLive ? 0.95 : isRecent24h ? 0.68 : 0.45,
        roughness: 0.25,
        metalness: 0.35,
      });
      const m = new THREE.Mesh(beaconGeo, mat);
      m.position.copy(pos);
      m.lookAt(0, 0, 0);
      m.scale.setScalar(scale);
      m.userData = { nodeId: node.id };
      globeGroup.add(m);
      beaconMeshes.push({ mesh: m, mat, id: node.id, baseScale: scale });
    });

    if (visibleSlice.length >= 2) {
      const anchor = visibleSlice[0];
      const anchorPos = latLngToVec3(anchor.lat, anchor.lng, GLOBE_RADIUS * 1.02);
      visibleSlice.slice(1, 10).forEach((target) => {
        const targetPos = latLngToVec3(target.lat, target.lng, GLOBE_RADIUS * 1.02);
        const mid = anchorPos
          .clone()
          .add(targetPos)
          .multiplyScalar(0.5)
          .normalize()
          .multiplyScalar(GLOBE_RADIUS * (1.2 + anchorPos.distanceTo(targetPos) * 0.14));
        const curve = new THREE.QuadraticBezierCurve3(anchorPos, mid, targetPos);
        const pts = curve.getPoints(24);
        const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const arcLive = anchor.liveCount > 0 && target.liveCount > 0;
        const arcRecent = !arcLive && (anchor.recentCount > 0 || target.recentCount > 0);
        const arcMat = new THREE.LineBasicMaterial({
          color: arcLive ? '#5ce1d4' : arcRecent ? '#eab867' : '#738ca6',
          transparent: true,
          opacity: arcLive ? 0.55 : arcRecent ? 0.26 : 0.18,
        });
        const line = new THREE.Line(arcGeo, arcMat);
        globeGroup.add(line);
        arcObjects.push({ line, geo: arcGeo, mat: arcMat });
      });
    }

    // Center initial rotation on first inspected node
    if (visibleSlice[0]) {
      const targetLonRad = ((visibleSlice[0].lng + 90) * Math.PI) / 180;
      globeGroup.rotation.y = -targetLonRad * 0.65;
      globeGroup.rotation.x = Math.max(-0.5, Math.min(0.5, (visibleSlice[0].lat * Math.PI) / 360));
    }

    // Pointer Drag Orbit + Raycast Click Picking
    let dragging = false;
    let movedPx = 0;
    let prevX = 0;
    let prevY = 0;
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      movedPx = 0;
      prevX = e.clientX;
      prevY = e.clientY;
      canvas.style.cursor = 'grabbing';
      canvas.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      movedPx += Math.hypot(dx, dy);
      prevX = e.clientX;
      prevY = e.clientY;
      globeGroup.rotation.y += dx * 0.008;
      globeGroup.rotation.x = Math.max(-1.05, Math.min(1.05, globeGroup.rotation.x + dy * 0.007));
    };

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      canvas.style.cursor = 'grab';
      canvas.releasePointerCapture?.(e.pointerId);
      if (movedPx < 6) {
        const rect = canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(
          beaconMeshes.map((b) => b.mesh),
          false,
        );
        const hitId = hits[0]?.object?.userData?.nodeId;
        if (typeof hitId === 'string') {
          onSelectRef.current(hitId);
        }
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (!rect || rect.width < 20 || rect.height < 20 || !renderer) return;
            renderer.setSize(rect.width, rect.height, false);
            camera.aspect = rect.width / rect.height;
            camera.updateProjectionMatrix();
          })
        : null;
    ro?.observe(container);

    let contextLost = false;
    const detachContextHandlers = attachWebGLContextHandlers(canvas, {
      onLost: () => {
        contextLost = true;
        setWebglFailed(true);
      },
      onRestored: () => {
        contextLost = false;
        setWebglFailed(false);
      },
    });

    let inView = true;
    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((entry) => entry.isIntersecting);
            },
            { threshold: 0.05 }
          )
        : null;
    io?.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      if (document.hidden || !inView || contextLost || !renderer) return;
      const dt = clock.getDelta();
      if (!dragging && !reducedMotion) {
        globeGroup.rotation.y += dt * 0.14;
      }
      const curSelected = selectedIdRef.current;
      for (const b of beaconMeshes) {
        const active = b.id === curSelected;
        const targetScale = active ? b.baseScale * 1.65 : b.baseScale;
        b.mesh.scale.setScalar(THREE.MathUtils.lerp(b.mesh.scale.x, targetScale, 0.2));
        b.mat.emissiveIntensity = active ? 1.4 : 0.72;
      }
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      io?.disconnect();
      ro?.disconnect();
      detachContextHandlers();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);

      sphereGeo.dispose();
      sphereMat.dispose();
      gridWireGeo.dispose();
      gridMat.dispose();
      eqGeo.dispose();
      eqMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      beaconGeo.dispose();
      for (const b of beaconMeshes) b.mat.dispose();
      for (const a of arcObjects) {
        a.geo.dispose();
        a.mat.dispose();
      }
      renderer?.dispose();
      container.innerHTML = '';
    };
  }, [clientGeo, nodes, reducedMotion]);

  if (webglFailed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#05080d] px-4 text-center font-mono text-xs text-[#939fae]">
        3D Globe unavailable on this device GPU. Switch back to 2D Radar.
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative h-full w-full select-none bg-[#05080d]" />
  );
}
