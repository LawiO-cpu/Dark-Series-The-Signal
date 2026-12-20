import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import type { DreamSequenceBlueprint } from '../../../data/dreamSequences';
import { createBeveledBoxGeometry } from '../geometry/chamferedGeometry';
import { createNoirMaterialLibrary, type NoirMaterialLibrary } from '../materials/noirMaterials';
import { buildCharacterRig3D, type CharacterRig3D } from '../characters/characterRig';

export interface DreamSceneRig {
  group: THREE.Group;
  mats: NoirMaterialLibrary;
  playerRig: CharacterRig3D;
  echoRig: CharacterRig3D;
  encounterRig: CharacterRig3D;
  portalAnchorWorld: THREE.Vector3;
  symbolAnchorWorld: THREE.Vector3;
  fragmentAnchors: Record<string, THREE.Vector3>;
  /** Updates moving geometry, alignment restoration, rain/dust, portal, fragments & symbol with zero GC allocations. */
  update: (params: {
    timeSec: number;
    dt: number;
    restorationProgress: number;
    collectedFragments: string[];
    symbolInspected: boolean;
    echoFollowed: boolean;
    echoX: number;
    echoZ: number;
    portalOpen: boolean;
    radioSignalStrength: number;
    reducedMotion: boolean;
    flashSensitivity: boolean;
    highVisibility: boolean;
  }) => void;
  dispose: () => void;
}

function createSoftRadialTexture(size = 64, alphaPeak = 0.55): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, `rgba(2, 4, 8, ${alphaPeak})`);
  grad.addColorStop(0.55, `rgba(2, 4, 8, ${alphaPeak * 0.42})`);
  grad.addColorStop(1, 'rgba(2, 4, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createClockFaceTexture(clockText: string, accentHex: number): THREE.Texture {
  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([20, 20, 20, 255]), 1, 1);
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b11';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#' + accentHex.toString(16).padStart(6, '0');
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 112);

  // Flip-clock horizontal split bar
  ctx.fillStyle = '#0d141f';
  ctx.fillRect(16, 16, 224, 96);
  ctx.fillStyle = '#f2d394';
  ctx.font = 'bold 66px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(clockText, 128, 66);

  ctx.fillStyle = 'rgba(0,0,0,0.68)';
  ctx.fillRect(14, 62, 228, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an atmospheric, interactive Low-Poly Temporal Noir dream world from a DreamSequenceBlueprint.
 * Reuses shared PBR noir materials, chamfered beveled architecture, and v1.49.0 sculpted CharacterRig3D models.
 */
export function buildDreamScene3D(
  bp: DreamSequenceBlueprint,
  options: {
    quality?: GraphicsPreset;
    maxAnisotropy?: number;
    allowTransmission?: boolean;
  } = {}
): DreamSceneRig {
  const quality: GraphicsPreset = options.quality ?? 'balanced';
  const maxAniso = options.maxAnisotropy ?? 4;
  const group = new THREE.Group();
  group.name = `dream_scene_${bp.sequenceId}`;

  const geos: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];
  const texToDispose: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    matsToDispose.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texToDispose.push(t);
    return t;
  };

  const mats = createNoirMaterialLibrary(bp.era as YearKey, maxAniso, {
    allowTransmission: options.allowTransmission ?? false,
    envIntensityScale: 0.9,
  });

  const contactShadowTex = trackTex(createSoftRadialTexture(64, 0.6));

  /* -------------------------------------------------------------------------
   * 1. Sky Gradient Dome (surreal era-shifted temporal horizon)
   * ------------------------------------------------------------------------- */
  const skyGeo = trackGeo(new THREE.SphereGeometry(38, 18, 12));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color(bp.palette.zenithHex) },
        uHorizon: { value: new THREE.Color(bp.palette.horizonHex) },
        uGround: { value: new THREE.Color(bp.palette.groundHex) },
        uPulse: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform float uPulse;
        varying vec3 vWorldDir;
        void main() {
          float y = vWorldDir.y;
          float hBand = exp(-pow(abs(y - 0.04) * 3.6, 1.6));
          vec3 base = y >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(y, 0.0, 1.0), 0.72))
            : mix(uHorizon, uGround, pow(clamp(-y, 0.0, 1.0), 0.8));
          vec3 col = mix(base, uHorizon * (1.16 + uPulse * 0.15), hBand * 0.48);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  /* -------------------------------------------------------------------------
   * 2. Black-Mirror Reflective Void Floor + Expanding Subtle Seam Rings
   * ------------------------------------------------------------------------- */
  const mirrorGeo = trackGeo(new THREE.PlaneGeometry(54, 34));
  mirrorGeo.rotateX(-Math.PI / 2);
  const mirrorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: bp.palette.mirrorTintHex,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 0.92,
      clearcoatRoughness: 0.08,
      reflectivity: 0.85,
      flatShading: false,
    })
  );
  const mirrorFloor = new THREE.Mesh(mirrorGeo, mirrorMat);
  mirrorFloor.position.set(0, -1.35, 0);
  mirrorFloor.receiveShadow = true;
  group.add(mirrorFloor);

  const seamRings: { mesh: THREE.Mesh; baseScale: number; speed: number; phase: number }[] = [];
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: bp.palette.rimHex,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    })
  );
  for (let i = 0; i < 3; i++) {
    const rg = trackGeo(new THREE.RingGeometry(2.6 + i * 2.2, 2.7 + i * 2.2, 32));
    rg.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(rg, ringMat);
    m.position.set(i === 1 ? -2.2 : i === 2 ? 2.8 : 0, -1.33, -0.4);
    group.add(m);
    seamRings.push({ mesh: m, baseScale: 1, speed: 0.28 + i * 0.08, phase: i * 1.9 });
  }

  /* -------------------------------------------------------------------------
   * 3. Fractured Walkable Slab Platforms (align smoothly as restoration -> 1)
   * ------------------------------------------------------------------------- */
  interface PlatformEntry {
    group: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    offX: number;
    offY: number;
    offZ: number;
    rotZ: number;
    trimMat: THREE.MeshStandardMaterial;
  }
  const platforms: PlatformEntry[] = [];

  for (const spec of bp.platforms) {
    const pGroup = new THREE.Group();
    const slabH = 0.26;
    const slabGeo = trackGeo(createBeveledBoxGeometry(spec.width, slabH, spec.depth, 0.04, 1));
    const surfaceMat =
      spec.surface === 'timber'
        ? mats.oldTimber
        : spec.surface === 'asphalt'
          ? mats.wetAsphalt
          : spec.surface === 'tile'
            ? mats.ceramicTile
            : mats.weatheredConcrete;

    const slabMesh = new THREE.Mesh(slabGeo, surfaceMat);
    slabMesh.position.y = -slabH * 0.5;
    slabMesh.castShadow = true;
    slabMesh.receiveShadow = true;
    pGroup.add(slabMesh);

    // Subtle brass underside alignment seam strip
    const trimGeo = trackGeo(new THREE.BoxGeometry(spec.width - 0.16, 0.045, spec.depth - 0.16));
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bp.palette.portalHex,
        emissive: bp.palette.portalHex,
        emissiveIntensity: 0.12,
        roughness: 0.42,
        metalness: 0.65,
        flatShading: true,
      })
    );
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.y = -slabH - 0.025;
    pGroup.add(trimMesh);

    // Floating broken sub-shards underneath each slab for surreal weightlessness
    const shardGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
    for (let s = 0; s < 3; s++) {
      const sh = new THREE.Mesh(shardGeo, mats.weatheredConcrete);
      sh.position.set(
        (s - 1) * spec.width * 0.28,
        -0.58 - (s % 2) * 0.25,
        (s === 1 ? 0.55 : -0.6) * (spec.depth * 0.26)
      );
      sh.scale.set(1.2, 0.65, 0.9);
      sh.rotation.set(0.3 * s, 0.9 * s, 0.4);
      pGroup.add(sh);
    }

    pGroup.position.set(
      spec.x + spec.fractureOffset[0],
      spec.y + spec.fractureOffset[1],
      spec.z + spec.fractureOffset[2]
    );
    pGroup.rotation.z = spec.fractureRotZ;
    group.add(pGroup);

    platforms.push({
      group: pGroup,
      baseX: spec.x,
      baseY: spec.y,
      baseZ: spec.z,
      offX: spec.fractureOffset[0],
      offY: spec.fractureOffset[1],
      offZ: spec.fractureOffset[2],
      rotZ: spec.fractureRotZ,
      trimMat,
    });
  }

  /* -------------------------------------------------------------------------
   * 4. Impossible Corridor Arches (receding into fog, tilt when fragmented)
   * ------------------------------------------------------------------------- */
  interface ArchEntry {
    group: THREE.Group;
    baseTilt: number;
    baseY: number;
  }
  const arches: ArchEntry[] = [];
  const archPostGeo = trackGeo(createBeveledBoxGeometry(0.28, 4.6, 0.34, 0.03, 1));
  const archTopGeo = trackGeo(createBeveledBoxGeometry(3.8, 0.28, 0.36, 0.03, 1));
  const archXs = [-6.8, -3.4, 0.0, 3.4, 6.8];
  archXs.forEach((ax, idx) => {
    const aGroup = new THREE.Group();
    const leftPost = new THREE.Mesh(archPostGeo, mats.weatheredConcrete);
    leftPost.position.set(-1.75, 2.15, -2.55);
    leftPost.rotation.y = Math.PI * 0.5;
    leftPost.castShadow = false;
    leftPost.receiveShadow = true;

    const rightPost = new THREE.Mesh(archPostGeo, mats.weatheredConcrete);
    rightPost.position.set(1.75, 2.15, -2.55);
    rightPost.rotation.y = Math.PI * 0.5;
    rightPost.castShadow = false;
    rightPost.receiveShadow = true;

    const lintel = new THREE.Mesh(archTopGeo, idx % 2 === 0 ? mats.oldTimber : mats.rustedMetal);
    lintel.position.set(0, 4.35, -2.55);

    aGroup.add(leftPost, rightPost, lintel);
    aGroup.position.set(ax, idx % 2 === 0 ? 0.14 : -0.1, -0.5);
    const tilt = (idx % 2 === 0 ? 1 : -1) * (0.04 + idx * 0.012);
    aGroup.rotation.z = tilt;
    group.add(aGroup);
    arches.push({ group: aGroup, baseTilt: tilt, baseY: aGroup.position.y });
  });

  // Distant receding impossible hallway silhouettes behind main deck
  const backFrameGeo = trackGeo(createBeveledBoxGeometry(0.22, 5.2, 0.24, 0.02, 1));
  const backBeamGeo = trackGeo(createBeveledBoxGeometry(3.2, 0.2, 0.24, 0.02, 1));
  for (let d = 0; d < 4; d++) {
    const dg = new THREE.Group();
    const lp = new THREE.Mesh(backFrameGeo, mats.paintedSteelDark);
    lp.position.set(-1.5, 2.2, 0);
    const rp = new THREE.Mesh(backFrameGeo, mats.paintedSteelDark);
    rp.position.set(1.5, 2.2, 0);
    const top = new THREE.Mesh(backBeamGeo, mats.paintedSteelDark);
    top.position.set(0, 4.7, 0);
    dg.add(lp, rp, top);
    dg.position.set(-0.2 + d * 0.25, 0.2 + d * 0.18, -5.8 - d * 3.1);
    dg.rotation.z = (d - 1.5) * 0.085;
    dg.scale.setScalar(1 - d * 0.09);
    group.add(dg);
  }

  /* -------------------------------------------------------------------------
   * 5. Theme-Specific Suspended Period Objects
   * ------------------------------------------------------------------------- */
  const floaters: { obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number; spinY: number }[] = [];
  const registerFloater = (
    obj: THREE.Object3D,
    baseY: number,
    amp = 0.14,
    speed = 0.9,
    phase = 0,
    spinY = 0.12
  ) => {
    obj.position.y = baseY;
    floaters.push({ obj, baseY, amp, speed, phase, spinY });
  };

  if (bp.theme === 'familiar_room') {
    // Suspended glowing rain window + floating desk/chair + brass reel
    const winGroup = new THREE.Group();
    const frameBarV = trackGeo(createBeveledBoxGeometry(0.14, 2.25, 0.14, 0.02, 1));
    const frameBarH = trackGeo(createBeveledBoxGeometry(1.72, 0.14, 0.14, 0.02, 1));
    const paneGeo = trackGeo(new THREE.PlaneGeometry(1.48, 2.0));
    const paneMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: bp.palette.keyHex,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      })
    );
    const l = new THREE.Mesh(frameBarV, mats.oldTimber);
    l.position.x = -0.78;
    const r = new THREE.Mesh(frameBarV, mats.oldTimber);
    r.position.x = 0.78;
    const t = new THREE.Mesh(frameBarH, mats.oldTimber);
    t.position.y = 1.06;
    const b = new THREE.Mesh(frameBarH, mats.oldTimber);
    b.position.y = -1.06;
    const crossH = new THREE.Mesh(frameBarH, mats.oldTimber);
    crossH.scale.set(0.95, 0.45, 0.7);
    const pane = new THREE.Mesh(paneGeo, paneMat);
    winGroup.add(l, r, t, b, crossH, pane);
    winGroup.position.set(-4.1, 2.35, -3.5);
    winGroup.rotation.set(0.08, 0.22, -0.09);
    group.add(winGroup);
    registerFloater(winGroup, 2.35, 0.12, 0.7, 0.2, 0);

    // Suspended wooden chair silhouette on right background
    const chairGroup = new THREE.Group();
    const seat = new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.58, 0.08, 0.54, 0.015, 1)), mats.warmTimber);
    const back = new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.58, 0.62, 0.07, 0.015, 1)), mats.warmTimber);
    back.position.set(0, 0.34, -0.23);
    const legGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.48, 0.06));
    [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mats.oldTimber);
      leg.position.set(lx, -0.25, lz);
      chairGroup.add(leg);
    });
    chairGroup.add(seat, back);
    chairGroup.position.set(2.9, 2.5, -3.4);
    chairGroup.rotation.set(0.28, -0.5, 0.18);
    group.add(chairGroup);
    registerFloater(chairGroup, 2.5, 0.16, 0.65, 1.4, 0.18);
  } else if (bp.theme === 'overlapping_stairwell') {
    const coilMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc27b48,
        roughness: 0.36,
        metalness: 0.85,
        flatShading: true,
      })
    );
    for (let i = 0; i < 3; i++) {
      const torus = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.75 + i * 0.28, 0.045, 6, 20)), coilMat);
      torus.position.set(-1.5 + i * 2.1, 2.45 + (i % 2) * 0.4, -3.6);
      torus.rotation.set(0.6 + i * 0.4, 0.3 * i, 0.25);
      group.add(torus);
      registerFloater(torus, torus.position.y, 0.16, 0.8, i * 1.3, 0.32 - i * 0.08);
    }
  } else if (bp.theme === 'archive_gallery') {
    const shadeMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2f7d57,
        emissive: 0x164a30,
        emissiveIntensity: 0.65,
        roughness: 0.25,
        metalness: 0.1,
        flatShading: true,
      })
    );
    for (let i = 0; i < 3; i++) {
      const ped = new THREE.Group();
      const topSlab = new THREE.Mesh(trackGeo(createBeveledBoxGeometry(1.15, 0.14, 0.72, 0.02, 1)), mats.warmTimber);
      const book = new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.45, 0.09, 0.32, 0.015, 1)), mats.paper);
      book.position.set(-0.22, 0.12, 0);
      book.rotation.y = 0.22;
      const shade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.22, 0.14, 8)), shadeMat);
      shade.position.set(0.28, 0.34, 0);
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 0.26, 6)), mats.brass);
      stem.position.set(0.28, 0.19, 0);
      ped.add(topSlab, book, shade, stem);
      ped.position.set(-3.0 + i * 3.1, 2.25 + (i % 2) * 0.35, -3.5);
      ped.rotation.y = (i - 1) * 0.25;
      group.add(ped);
      registerFloater(ped, ped.position.y, 0.12, 0.62, i * 1.1, 0.08);
    }
  } else {
    // north_ridge_corridor: upside-down pine silhouettes + sideways sodium streetlamp
    const coneGeo = trackGeo(new THREE.ConeGeometry(0.68, 2.6, 6));
    const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 1.3, 6));
    [-4.8, -1.6, 1.8, 4.9].forEach((px, idx) => {
      const pine = new THREE.Group();
      const crown = new THREE.Mesh(coneGeo, mats.pineFoliageDark);
      crown.position.y = -0.7;
      crown.rotation.x = Math.PI; // inverted dream pine
      const trunk = new THREE.Mesh(trunkGeo, mats.pineBark);
      trunk.position.y = 0.8;
      pine.add(crown, trunk);
      pine.position.set(px, 3.35 + (idx % 2) * 0.4, -3.8 - (idx % 2) * 1.2);
      pine.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.09;
      group.add(pine);
      registerFloater(pine, pine.position.y, 0.14, 0.55, idx * 0.9, 0.04);
    });

    const poleGroup = new THREE.Group();
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 3.2, 6)), mats.rustedMetal);
    const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.07, 0.07)), mats.rustedMetal);
    arm.position.set(0.45, 1.55, 0);
    const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.1, 0.14)), mats.sodiumBulb);
    bulb.position.set(0.84, 1.48, 0);
    poleGroup.add(pole, arm, bulb);
    poleGroup.position.set(-0.2, 2.65, -3.2);
    poleGroup.rotation.z = -1.25;
    group.add(poleGroup);
    registerFloater(poleGroup, 2.65, 0.09, 0.6, 0.4, 0);
  }

  /* -------------------------------------------------------------------------
   * 6. Memory Fragment Crystals (collectible)
   * ------------------------------------------------------------------------- */
  interface FragmentVisual {
    id: string;
    group: THREE.Group;
    crystal: THREE.Mesh;
    halo: THREE.Mesh;
    beam: THREE.Mesh;
    baseY: number;
  }
  const fragmentVisuals: FragmentVisual[] = [];
  const fragmentAnchors: Record<string, THREE.Vector3> = {};

  const fragGeo = trackGeo(new THREE.OctahedronGeometry(0.24, 0));
  const fragHaloGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.02, 6, 18));
  const fragBeamGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.08, 1.4, 6, 1, true));
  const fragMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: bp.palette.fragmentHex,
      emissive: bp.palette.fragmentHex,
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.92,
      flatShading: true,
    })
  );
  const fragHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: bp.palette.portalHex,
      transparent: true,
      opacity: 0.72,
    })
  );
  const fragBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: bp.palette.fragmentHex,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  bp.fragments.forEach((fr, idx) => {
    const fg = new THREE.Group();
    const crystal = new THREE.Mesh(fragGeo, fragMat);
    const halo = new THREE.Mesh(fragHaloGeo, fragHaloMat);
    halo.rotation.x = Math.PI * 0.42;
    const beam = new THREE.Mesh(fragBeamGeo, fragBeamMat);
    beam.position.y = -0.35;
    fg.add(crystal, halo, beam);
    fg.position.set(fr.position[0], fr.position[1], fr.position[2]);
    fg.userData = { dreamPhase: idx * 1.4 };
    group.add(fg);

    fragmentVisuals.push({
      id: fr.id,
      group: fg,
      crystal,
      halo,
      beam,
      baseY: fr.position[1],
    });
    fragmentAnchors[fr.id] = new THREE.Vector3(fr.position[0], fr.position[1] + 0.55, fr.position[2]);
  });

  /* -------------------------------------------------------------------------
   * 7. Subconscious Symbol Sculpture (clock, triring, key, doorway)
   * ------------------------------------------------------------------------- */
  const symbolGroup = new THREE.Group();
  const symBaseGeo = trackGeo(createBeveledBoxGeometry(0.95, 0.22, 0.65, 0.03, 1));
  const symPedestal = new THREE.Mesh(symBaseGeo, mats.weatheredConcrete);
  symPedestal.position.y = -0.78;
  symbolGroup.add(symPedestal);

  const symSpinGroup = new THREE.Group();
  const symAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeab867,
      emissive: 0xd08e36,
      emissiveIntensity: 0.45,
      roughness: 0.34,
      metalness: 0.78,
      flatShading: true,
    })
  );

  if (bp.symbol.kind === 'clock') {
    const housing = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(1.1, 0.6, 0.24, 0.03, 1)),
      mats.analogueElectronics
    );
    const faceTex = trackTex(createClockFaceTexture(bp.symbol.clockText ?? '23:33', bp.palette.portalHex));
    const faceMat = trackMat(new THREE.MeshBasicMaterial({ map: faceTex }));
    const faceMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.96, 0.46)), faceMat);
    faceMesh.position.z = 0.13;
    symSpinGroup.add(housing, faceMesh);
  } else if (bp.symbol.kind === 'triring') {
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.36, 0.035, 6, 20)), symAccentMat);
      const ang = (i / 3) * Math.PI * 2;
      r.position.set(Math.cos(ang) * 0.2, Math.sin(ang) * 0.2, 0);
      r.rotation.y = (i - 1) * 0.28;
      symSpinGroup.add(r);
    }
  } else if (bp.symbol.kind === 'key') {
    const bow = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.04, 6, 16)), symAccentMat);
    bow.position.y = 0.24;
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6)), symAccentMat);
    shaft.position.y = -0.2;
    const ward = new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.18, 0.14, 0.05, 0.01, 1)), symAccentMat);
    ward.position.set(0.1, -0.44, 0);
    symSpinGroup.add(bow, shaft, ward);
  } else {
    const sideGeo = trackGeo(createBeveledBoxGeometry(0.12, 1.35, 0.14, 0.02, 1));
    const lintGeo = trackGeo(createBeveledBoxGeometry(0.84, 0.12, 0.14, 0.02, 1));
    const lp = new THREE.Mesh(sideGeo, symAccentMat);
    lp.position.x = -0.34;
    const rp = new THREE.Mesh(sideGeo, symAccentMat);
    rp.position.x = 0.34;
    const top = new THREE.Mesh(lintGeo, symAccentMat);
    top.position.y = 0.64;
    const inner = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.58, 1.24)),
      trackMat(new THREE.MeshBasicMaterial({ color: bp.palette.portalHex, transparent: true, opacity: 0.45, side: THREE.DoubleSide }))
    );
    symSpinGroup.add(lp, rp, top, inner);
  }

  symbolGroup.add(symSpinGroup);
  symbolGroup.position.set(bp.symbol.position[0], bp.symbol.position[1], bp.symbol.position[2]);
  group.add(symbolGroup);
  const symbolAnchorWorld = new THREE.Vector3(
    bp.symbol.position[0],
    bp.symbol.position[1] + 0.78,
    bp.symbol.position[2]
  );

  /* -------------------------------------------------------------------------
   * 8. Temporal Portal Archway (aligns & opens when memories + radio lock)
   * ------------------------------------------------------------------------- */
  const portalGroup = new THREE.Group();
  const portalPostGeo = trackGeo(createBeveledBoxGeometry(0.26, 2.75, 0.32, 0.03, 1));
  const portalTopGeo = trackGeo(createBeveledBoxGeometry(1.92, 0.24, 0.34, 0.03, 1));
  const pLeft = new THREE.Mesh(portalPostGeo, mats.brass);
  pLeft.position.set(-0.84, 1.37, 0);
  const pRight = new THREE.Mesh(portalPostGeo, mats.brass);
  pRight.position.set(0.84, 1.37, 0);
  const pTop = new THREE.Mesh(portalTopGeo, mats.brass);
  pTop.position.set(0, 2.7, 0);

  const portalRingOuter = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.76, 0.032, 6, 28)),
    trackMat(new THREE.MeshBasicMaterial({ color: bp.palette.portalHex, transparent: true, opacity: 0.5 }))
  );
  portalRingOuter.position.set(0, 1.35, 0);

  const portalRingInner = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.56, 0.025, 6, 24)),
    trackMat(new THREE.MeshBasicMaterial({ color: bp.palette.fragmentHex, transparent: true, opacity: 0.35 }))
  );
  portalRingInner.position.set(0, 1.35, 0.03);

  const portalCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: bp.palette.portalHex,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const portalCore = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.72, 24)), portalCoreMat);
  portalCore.position.set(0, 1.35, 0);

  const portalGlowLight = new THREE.PointLight(bp.palette.portalHex, 0.8, 7.5, 1.6);
  portalGlowLight.position.set(0, 1.45, 0.5);

  portalGroup.add(pLeft, pRight, pTop, portalRingOuter, portalRingInner, portalCore, portalGlowLight);
  portalGroup.position.set(bp.portalPos[0], 0, bp.portalPos[1]);
  portalGroup.rotation.y = -Math.PI * 0.44;
  group.add(portalGroup);

  const portalAnchorWorld = new THREE.Vector3(bp.portalPos[0], 2.25, bp.portalPos[1]);

  /* -------------------------------------------------------------------------
   * 9. Upgraded v1.49.0 Character Rigs (Investigator, Echo, Encounter Variant)
   * ------------------------------------------------------------------------- */
  const playerRig = buildCharacterRig3D('investigator', bp.era, mats, contactShadowTex, {
    quality,
    castShadow: true,
  });
  playerRig.root.position.set(bp.spawnPos[0], 0, bp.spawnPos[1]);
  group.add(playerRig.root);

  const echoRig = buildCharacterRig3D(bp.echo.archetype, bp.echo.year, mats, contactShadowTex, {
    quality,
    isEcho: true,
    castShadow: false,
  });
  echoRig.root.position.set(bp.echo.startPos[0], 0, bp.echo.startPos[1]);
  group.add(echoRig.root);

  const encounterRig = buildCharacterRig3D(
    bp.encounter.archetype,
    bp.encounter.year,
    mats,
    contactShadowTex,
    {
      quality,
      isEcho: bp.encounter.archetype === 'operator',
      castShadow: true,
    }
  );
  encounterRig.root.position.set(bp.encounter.position[0], 0, bp.encounter.position[1]);
  group.add(encounterRig.root);

  /* -------------------------------------------------------------------------
   * 10. Ambient Upward/Downward Rain Streaks & Floating Dust Motes (Instanced)
   * ------------------------------------------------------------------------- */
  const rainCount = bp.upwardRain ? 90 : 65;
  const rainGeo = trackGeo(new THREE.BoxGeometry(0.015, bp.upwardRain ? 0.34 : 0.24, 0.015));
  const rainMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: bp.upwardRain ? bp.palette.keyHex : bp.palette.rimHex,
      transparent: true,
      opacity: bp.upwardRain ? 0.36 : 0.2,
      depthWrite: false,
    })
  );
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.frustumCulled = false;
  const rainSeeds: { x: number; y: number; z: number; speed: number }[] = [];
  for (let i = 0; i < rainCount; i++) {
    const s = (i * 1.6180339) % 1;
    const s2 = ((i + 17) * 0.754877) % 1;
    const s3 = ((i + 41) * 0.56984) % 1;
    rainSeeds.push({
      x: (s - 0.5) * 19,
      y: s2 * 7.5 - 1.2,
      z: (s3 - 0.5) * 8 - 0.6,
      speed: bp.upwardRain ? 1.85 + (i % 5) * 0.32 : 3.2 + (i % 5) * 0.45,
    });
  }
  group.add(rainMesh);

  const dustCount = 42;
  const dustGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  const dustMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: bp.palette.portalHex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
  dustMesh.frustumCulled = false;
  const dustSeeds: { x: number; y: number; z: number; phase: number }[] = [];
  for (let i = 0; i < dustCount; i++) {
    const s = (i * 0.6180339) % 1;
    const s2 = ((i + 9) * 0.414213) % 1;
    const s3 = ((i + 23) * 0.73205) % 1;
    dustSeeds.push({
      x: (s - 0.5) * 16,
      y: 0.3 + s2 * 3.8,
      z: (s3 - 0.5) * 5.2 - 0.4,
      phase: i * 0.85,
    });
  }
  group.add(dustMesh);

  // Reusable scratch transform object (zero per-frame allocations)
  const dummy = new THREE.Object3D();

  const update: DreamSceneRig['update'] = ({
    timeSec,
    dt,
    restorationProgress,
    collectedFragments,
    symbolInspected,
    echoFollowed,
    echoX,
    echoZ,
    portalOpen,
    radioSignalStrength,
    reducedMotion,
    flashSensitivity,
    highVisibility,
  }) => {
    const motion = reducedMotion ? 0 : 1;
    const pulseScale = flashSensitivity ? 0 : 1;
    const fragLeft = 1 - Math.max(0, Math.min(1, restorationProgress));

    skyMat.uniforms.uPulse.value =
      motion * pulseScale * (Math.sin(timeSec * 0.7) * 0.5 + 0.5) * (0.25 + radioSignalStrength * 0.6);

    // Smoothly align fractured slabs as restoration advances
    const smoothK = 1 - Math.exp(-3.6 * Math.min(0.05, Math.max(0.001, dt)));
    for (const p of platforms) {
      const targetX = p.baseX + p.offX * fragLeft;
      const targetY =
        p.baseY +
        p.offY * fragLeft +
        motion * Math.sin(timeSec * 0.9 + p.baseX) * 0.03 * fragLeft;
      const targetZ = p.baseZ + p.offZ * fragLeft;
      const targetRot = p.rotZ * fragLeft;
      p.group.position.x += (targetX - p.group.position.x) * smoothK;
      p.group.position.y += (targetY - p.group.position.y) * smoothK;
      p.group.position.z += (targetZ - p.group.position.z) * smoothK;
      p.group.rotation.z += (targetRot - p.group.rotation.z) * smoothK;
      p.trimMat.emissiveIntensity = 0.08 + restorationProgress * 0.78 + radioSignalStrength * 0.25;
    }

    // Align receding arches smoothly
    for (const a of arches) {
      const targetTilt = a.baseTilt * (0.2 + fragLeft * 0.8);
      a.group.rotation.z += (targetTilt - a.group.rotation.z) * smoothK;
    }

    // Subtle void mirror seam rings
    ringMat.opacity = highVisibility ? 0.06 : 0.1 + radioSignalStrength * 0.14;
    for (const r of seamRings) {
      const cycle = ((timeSec * r.speed + r.phase) % 2.4) / 2.4;
      r.mesh.scale.setScalar(0.88 + cycle * 0.35 * motion);
    }

    // Suspended period props
    for (const f of floaters) {
      f.obj.position.y = f.baseY + motion * Math.sin(timeSec * f.speed + f.phase) * f.amp;
      if (f.spinY > 0 && motion > 0) {
        f.obj.rotation.y += f.spinY * Math.min(0.05, dt);
      }
    }

    // Memory fragment crystals
    for (const fv of fragmentVisuals) {
      const isCollected = collectedFragments.includes(fv.id);
      fv.group.visible = !isCollected;
      if (!isCollected) {
        const phase = (fv.group.userData.dreamPhase as number) || 0;
        fv.group.position.y = fv.baseY + motion * Math.sin(timeSec * 1.9 + phase) * 0.14;
        fv.crystal.rotation.y = motion ? timeSec * 1.15 + phase : 0.6;
        fv.crystal.rotation.x = motion ? Math.sin(timeSec * 0.9 + phase) * 0.22 : 0.2;
        fv.halo.rotation.z = motion ? -timeSec * 0.9 + phase : 0;
        fv.beam.visible = !highVisibility;
      }
    }

    // Subconscious symbol sculpture
    symSpinGroup.rotation.y = motion ? Math.sin(timeSec * 0.65) * 0.28 : 0;
    symSpinGroup.position.y = motion ? Math.sin(timeSec * 1.25) * 0.08 : 0;
    symAccentMat.emissiveIntensity = symbolInspected ? 0.88 : 0.42;

    // Temporal Portal
    const portalTargetOpacity = portalOpen ? 0.56 : 0.05 + restorationProgress * 0.14;
    portalCoreMat.opacity += (portalTargetOpacity - portalCoreMat.opacity) * smoothK;
    portalGlowLight.intensity +=
      ((portalOpen ? 3.2 : 0.45 + restorationProgress * 0.9) - portalGlowLight.intensity) * smoothK;
    if (motion > 0) {
      portalRingOuter.rotation.z = timeSec * (portalOpen ? 0.85 : 0.22);
      portalRingInner.rotation.z = -timeSec * (portalOpen ? 1.25 : 0.3);
    }

    // Spectral echo fades softly once followed
    echoRig.root.position.set(echoX, 0, echoZ);
    echoRig.root.visible = !echoFollowed;

    // Ambient rain streaks (upward or gentle downward)
    rainMesh.visible = !highVisibility;
    if (rainMesh.visible) {
      for (let i = 0; i < rainCount; i++) {
        const rs = rainSeeds[i];
        const dir = bp.upwardRain ? 1 : -1;
        const rawY = rs.y + dir * (motion ? timeSec * rs.speed : 0);
        const wrappedY = ((rawY + 1.5) % 7.5 + 7.5) % 7.5 - 1.5;
        dummy.position.set(rs.x, wrappedY, rs.z);
        dummy.rotation.set(0, 0, bp.upwardRain ? -0.08 : 0.06);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }

    // Ambient floating dust motes
    dustMesh.visible = !highVisibility;
    if (dustMesh.visible) {
      for (let i = 0; i < dustCount; i++) {
        const ds = dustSeeds[i];
        dummy.position.set(
          ds.x + motion * Math.sin(timeSec * 0.45 + ds.phase) * 0.25,
          ds.y + motion * Math.cos(timeSec * 0.55 + ds.phase) * 0.18,
          ds.z
        );
        dummy.rotation.set(timeSec * 0.4 * motion, ds.phase, 0);
        const s = 0.75 + 0.45 * radioSignalStrength;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        dustMesh.setMatrixAt(i, dummy.matrix);
      }
      dustMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const dispose = () => {
    const disposeRig = (rig: CharacterRig3D) => {
      rig.geometriesToDispose.forEach((g) => g.dispose());
      rig.materialsToDispose.forEach((m) => m.dispose());
    };
    disposeRig(playerRig);
    disposeRig(echoRig);
    disposeRig(encounterRig);
    geos.forEach((g) => g.dispose());
    matsToDispose.forEach((m) => m.dispose());
    texToDispose.forEach((t) => t.dispose());
    mats.dispose();
  };

  return {
    group,
    mats,
    playerRig,
    echoRig,
    encounterRig,
    portalAnchorWorld,
    symbolAnchorWorld,
    fragmentAnchors,
    update,
    dispose,
  };
}
