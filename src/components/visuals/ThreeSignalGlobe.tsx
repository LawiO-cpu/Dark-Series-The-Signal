import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import type { GlobalRelayNode } from '../../telemetry/telemetryClient';
import {
  GLOBE_ATMOSPHERE_FRAGMENT,
  GLOBE_ATMOSPHERE_VERTEX,
} from './anomalyShaders';
import {
  attachWebGLContextHandlers,
  isSoftwareWebGLContext,
} from '../../utils/webglLifecycle';

function latLngToVec3(lat: number, lng: number, radius: number, out = new THREE.Vector3()): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
  return out;
}

/**
 * Project Natural Earth country coastline polygons from the bundled world-atlas TopoJSON
 * onto a single LineSegments BufferGeometry (1 draw call, zero external texture fetches).
 */
function buildWorldOutlineGeometry(radius: number): THREE.BufferGeometry {
  const topo = countriesAtlas as unknown as Topology<{
    countries: GeometryCollection;
  }>;
  const countriesGeo = feature(topo, topo.objects.countries);
  const positions: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  const pushRing = (ring: number[][]) => {
    for (let i = 0; i < ring.length - 1; i += 1) {
      const p0 = ring[i];
      const p1 = ring[i + 1];
      if (!p0 || !p1) continue;
      const lng0 = p0[0];
      const lat0 = p0[1];
      const lng1 = p1[0];
      const lat1 = p1[1];
      if (!Number.isFinite(lat0) || !Number.isFinite(lng0) || !Number.isFinite(lat1) || !Number.isFinite(lng1)) {
        continue;
      }
      // Skip antimeridian wrap seams across +-180 deg
      if (Math.abs(lng1 - lng0) > 160) continue;
      latLngToVec3(lat0, lng0, radius, a);
      latLngToVec3(lat1, lng1, radius, b);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  };

  for (const feat of countriesGeo.features) {
    const geom = feat.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) {
        pushRing(ring as number[][]);
      }
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          pushRing(ring as number[][]);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

export function ThreeSignalGlobe({
  nodes,
  selectedId,
  clientGeo,
  reducedMotion,
  highlightedHubIds = null,
  onSelectNode,
}: {
  nodes: GlobalRelayNode[];
  selectedId: string | null;
  clientGeo: { countryCode: string; city: string } | null;
  reducedMotion: boolean;
  highlightedHubIds?: Set<string> | null;
  onSelectNode: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectNode);
  const selectedIdRef = useRef(selectedId);
  const highlightedRef = useRef<Set<string> | null>(highlightedHubIds);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelectNode;
  }, [onSelectNode]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    highlightedRef.current = highlightedHubIds;
  }, [highlightedHubIds]);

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
    let cameraZ = 3.55;
    camera.position.set(0, 0.22, cameraZ);

    const ambient = new THREE.AmbientLight(0xcbd5e1, 0.72);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xf7dfad, 1.15);
    dirLight.position.set(3, 2, 4);
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0x5ce1d4, 0.35);
    rimLight.position.set(-3, -1, -2);
    scene.add(rimLight);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const GLOBE_RADIUS = 1.05;

    // 1. Dark Ocean Globe Sphere
    const sphereGeo = new THREE.IcosahedronGeometry(GLOBE_RADIUS, isSoftware ? 2 : 3);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: '#08111b',
      roughness: 0.76,
      metalness: 0.2,
      flatShading: true,
    });
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    globeGroup.add(sphereMesh);

    // 2. Subtle Graticule Grid Shell
    const gridGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.004, 24, 12);
    const gridWireGeo = new THREE.WireframeGeometry(gridGeo);
    gridGeo.dispose();
    const gridMat = new THREE.LineBasicMaterial({
      color: '#132234',
      transparent: true,
      opacity: 0.42,
    });
    const gridLines = new THREE.LineSegments(gridWireGeo, gridMat);
    globeGroup.add(gridLines);

    // 3. Real Natural Earth Continent & Country Outlines (world-atlas 110m)
    const landGeo = buildWorldOutlineGeometry(GLOBE_RADIUS * 1.008);
    const landMat = new THREE.LineBasicMaterial({
      color: '#466a8f',
      transparent: true,
      opacity: 0.88,
    });
    const landLines = new THREE.LineSegments(landGeo, landMat);
    globeGroup.add(landLines);

    // 4. Equatorial Reference Ring
    const eqGeo = new THREE.TorusGeometry(GLOBE_RADIUS * 1.13, 0.004, 6, 72);
    const eqMat = new THREE.MeshBasicMaterial({
      color: '#5ba4a4',
      transparent: true,
      opacity: 0.26,
    });
    const eqMesh = new THREE.Mesh(eqGeo, eqMat);
    eqMesh.rotation.x = Math.PI / 2;
    globeGroup.add(eqMesh);

    // 5. Outer Atmospheric Fresnel Rim Halo
    const haloGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.095, isSoftware ? 20 : 32, isSoftware ? 16 : 24);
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

    // 6. InstancedMesh Beacon Pins — renders ALL nodes with zero silent truncation
    const count = nodes.length;
    const beaconGeo = new THREE.OctahedronGeometry(0.026, 0);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      toneMapped: false,
    });
    const beaconInstanced = new THREE.InstancedMesh(beaconGeo, beaconMat, Math.max(1, count));
    beaconInstanced.count = count;
    beaconInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const ringGeo = new THREE.RingGeometry(0.028, 0.04, 16);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      toneMapped: false,
    });
    const ringInstanced = new THREE.InstancedMesh(ringGeo, ringMat, Math.max(1, count));
    ringInstanced.count = count;
    ringInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    interface NodeInstanceMeta {
      id: string;
      pos: THREE.Vector3;
      quat: THREE.Quaternion;
      baseScale: number;
      color: THREE.Color;
      ringColor: THREE.Color;
      isLive: boolean;
      isRecent: boolean;
    }

    const originVec = new THREE.Vector3(0, 0, 0);
    const upVec = new THREE.Vector3(0, 1, 0);
    const lookMat = new THREE.Matrix4();
    const metas: NodeInstanceMeta[] = [];

    for (let i = 0; i < count; i += 1) {
      const node = nodes[i];
      const isLive = node.liveCount > 0;
      const isRecent = !isLive && node.recentCount > 0;
      const isSelf = Boolean(
        clientGeo &&
          clientGeo.countryCode === node.countryCode &&
          clientGeo.city.toLowerCase() === node.city.toLowerCase(),
      );
      const pos = latLngToVec3(node.lat, node.lng, GLOBE_RADIUS * 1.022);
      lookMat.lookAt(pos, originVec, upVec);
      const quat = new THREE.Quaternion().setFromRotationMatrix(lookMat);
      const baseScale = isLive ? 1.28 : isRecent ? 0.98 : 0.78;
      const color = new THREE.Color(
        isSelf
          ? '#f8e3a1'
          : isLive
          ? '#5ce1d4'
          : isRecent
          ? '#eab867'
          : '#9ab8d8',
      );
      const ringColor = new THREE.Color(
        isSelf
          ? '#eab867'
          : isLive
          ? '#5ce1d4'
          : isRecent
          ? '#d99b43'
          : '#7f9fc2',
      );
      beaconInstanced.setColorAt(i, color);
      ringInstanced.setColorAt(i, ringColor);
      metas.push({ id: node.id, pos, quat, baseScale, color, ringColor, isLive, isRecent });
    }

    if (beaconInstanced.instanceColor) beaconInstanced.instanceColor.needsUpdate = true;
    if (ringInstanced.instanceColor) ringInstanced.instanceColor.needsUpdate = true;

    const dummyMat = new THREE.Matrix4();
    const dummyScale = new THREE.Vector3();
    const dimColor = new THREE.Color('#273547');

    const updateInstanceTransforms = (elapsed: number) => {
      const curSelected = selectedIdRef.current;
      const activeSet = highlightedRef.current;
      for (let i = 0; i < metas.length; i += 1) {
        const m = metas[i];
        const inTimeline = !activeSet || activeSet.has(m.id);
        const isSelected = m.id === curSelected;
        const pulse = m.isLive && !reducedMotion ? 1 + Math.sin(elapsed * 3.4 + i * 0.7) * 0.2 : 1;
        const scale = inTimeline
          ? (isSelected ? m.baseScale * 1.65 : m.baseScale) * pulse
          : m.baseScale * 0.42;

        dummyScale.setScalar(scale);
        dummyMat.compose(m.pos, m.quat, dummyScale);
        beaconInstanced.setMatrixAt(i, dummyMat);

        const ringPulse = m.isLive && !reducedMotion ? 1.15 + ((elapsed * 0.9 + i * 0.23) % 1) * 1.05 : isSelected ? 1.45 : 1.08;
        dummyScale.setScalar(inTimeline ? (isSelected ? m.baseScale * 1.55 : m.baseScale * ringPulse) : 0.001);
        dummyMat.compose(m.pos, m.quat, dummyScale);
        ringInstanced.setMatrixAt(i, dummyMat);

        beaconInstanced.setColorAt(i, inTimeline ? m.color : dimColor);
      }
      beaconInstanced.instanceMatrix.needsUpdate = true;
      ringInstanced.instanceMatrix.needsUpdate = true;
      if (beaconInstanced.instanceColor) beaconInstanced.instanceColor.needsUpdate = true;
    };

    updateInstanceTransforms(0);
    if (count > 0) {
      globeGroup.add(beaconInstanced);
      globeGroup.add(ringInstanced);
    }

    // 7. Subtle Great-Circle Relay Arcs from lead anchor to top peers
    const arcObjects: { line: THREE.Line; geo: THREE.BufferGeometry; mat: THREE.LineBasicMaterial }[] = [];
    if (nodes.length >= 2) {
      const anchor = nodes[0];
      const anchorPos = latLngToVec3(anchor.lat, anchor.lng, GLOBE_RADIUS * 1.022);
      const maxArcPeers = Math.min(nodes.length, 10);
      for (let i = 1; i < maxArcPeers; i += 1) {
        const target = nodes[i];
        const targetPos = latLngToVec3(target.lat, target.lng, GLOBE_RADIUS * 1.022);
        const mid = anchorPos
          .clone()
          .add(targetPos)
          .multiplyScalar(0.5)
          .normalize()
          .multiplyScalar(GLOBE_RADIUS * (1.18 + anchorPos.distanceTo(targetPos) * 0.14));
        const curve = new THREE.QuadraticBezierCurve3(anchorPos, mid, targetPos);
        const pts = curve.getPoints(24);
        const arcGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const arcLive = anchor.liveCount > 0 && target.liveCount > 0;
        const arcRecent = !arcLive && (anchor.recentCount > 0 || target.recentCount > 0);
        const arcMat = new THREE.LineBasicMaterial({
          color: arcLive ? '#5ce1d4' : arcRecent ? '#eab867' : '#8aa5c4',
          transparent: true,
          opacity: arcLive ? 0.56 : arcRecent ? 0.3 : 0.2,
        });
        const line = new THREE.Line(arcGeo, arcMat);
        globeGroup.add(line);
        arcObjects.push({ line, geo: arcGeo, mat: arcMat });
      }
    }

    // Center initial rotation on lead relay node
    if (nodes[0]) {
      const targetLonRad = ((nodes[0].lng + 90) * Math.PI) / 180;
      globeGroup.rotation.y = -targetLonRad * 0.65;
      globeGroup.rotation.x = Math.max(-0.5, Math.min(0.5, (nodes[0].lat * Math.PI) / 360));
    }

    // Pointer Drag Orbit, Wheel Zoom & InstancedMesh Raycast Picking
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
      const rotSpeed = 0.0068 * (cameraZ / 3.55);
      globeGroup.rotation.y += dx * rotSpeed;
      globeGroup.rotation.x = Math.max(-1.05, Math.min(1.05, globeGroup.rotation.x + dy * rotSpeed));
    };

    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      canvas.style.cursor = 'grab';
      canvas.releasePointerCapture?.(e.pointerId);
      if (movedPx < 6 && count > 0) {
        const rect = canvas.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObject(beaconInstanced, false);
        const idx = hits[0]?.instanceId;
        if (typeof idx === 'number' && metas[idx]) {
          onSelectRef.current(metas[idx].id);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cameraZ = Math.max(2.1, Math.min(5.2, cameraZ + e.deltaY * 0.002));
      camera.position.z = cameraZ;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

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
            { threshold: 0.05 },
          )
        : null;
    io?.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let elapsed = 0;
    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      if (document.hidden || !inView || contextLost || !renderer) return;
      const dt = Math.min(0.05, clock.getDelta());
      elapsed += dt;
      if (!dragging && !reducedMotion) {
        globeGroup.rotation.y += dt * 0.11;
      }
      if (count > 0) {
        updateInstanceTransforms(elapsed);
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
      canvas.removeEventListener('wheel', onWheel);

      sphereGeo.dispose();
      sphereMat.dispose();
      gridWireGeo.dispose();
      gridMat.dispose();
      landGeo.dispose();
      landMat.dispose();
      eqGeo.dispose();
      eqMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      beaconGeo.dispose();
      beaconMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      beaconInstanced.dispose();
      ringInstanced.dispose();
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
