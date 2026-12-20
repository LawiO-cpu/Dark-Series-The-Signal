import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterArchetypeId } from '../characters/characterRig';
import type { LocomotionStateId } from './locomotionBlender';

/**
 * Optional glTF Skeletal Animation Adapter (v1.48.3 — Character Studio).
 *
 * Notice: Blender CLI tooling is NOT available in the current runtime environment, so
 * `CHARACTER_GLTF_ASSET_MAP` stays empty by default (zero failed network fetches / 404s)
 * and the procedural `CharacterRig3D` pipeline remains the live authoritative fallback.
 *
 * When original Blender-exported `.glb/.gltf` character rigs are hosted and registered
 * in `CHARACTER_GLTF_ASSET_MAP`, this adapter loads them via `GLTFLoader`, binds a
 * `THREE.AnimationMixer`, and crossfades skeletal clips directly from the shared
 * `LocomotionStateId` state machine.
 */
export const CHARACTER_GLTF_ASSET_MAP: Partial<Record<CharacterArchetypeId, string>> = {};

const CLIP_SYNONYMS: Record<LocomotionStateId, string[]> = {
  idle: ['idle', 'stand', 'breathing'],
  anticipate: ['anticipate', 'start', 'walk_start', 'walk'],
  walk: ['walk', 'locomotion_walk', 'move'],
  brisk: ['brisk', 'run', 'jog', 'fast_walk'],
  turn: ['turn', 'pivot', 'idle'],
  stop: ['stop', 'walk_stop', 'settle', 'idle'],
  crouch: ['crouch', 'kneel', 'inspect_low'],
  pickup: ['pickup', 'pick_up', 'grab', 'reach'],
  inspect: ['inspect', 'examine', 'investigate'],
  operate: ['operate', 'interact', 'use', 'machinery', 'console'],
  radio: ['radio', 'listen', 'tune'],
  camera: ['camera', 'photo', 'aim'],
  notebook: ['notebook', 'write', 'journal'],
  present_evidence: ['present_evidence', 'present', 'evidence', 'show'],
  reflective_pause: ['reflective_pause', 'think', 'pause', 'idle'],
  converse: ['converse', 'talk', 'speak', 'dialogue'],
};

/**
 * Pure deterministic matcher resolving the best glTF `AnimationClip` name for a
 * given `LocomotionStateId` (case-insensitive substring match with fallback to `idle`).
 */
export function matchClipToLocomotionState(
  availableClipNames: string[],
  stateId: LocomotionStateId
): string | null {
  if (availableClipNames.length === 0) return null;
  const normalized = availableClipNames.map((name) => ({
    raw: name,
    lower: name.toLowerCase().trim(),
  }));
  const candidates = CLIP_SYNONYMS[stateId] ?? [];
  for (const key of candidates) {
    const exact = normalized.find((c) => c.lower === key);
    if (exact) return exact.raw;
    const partial = normalized.find((c) => c.lower.includes(key));
    if (partial) return partial.raw;
  }
  const idleFallback = normalized.find((c) => c.lower.includes('idle'));
  return idleFallback?.raw ?? availableClipNames[0];
}

export interface GltfCharacterInstance {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  clipNames: string[];
  activeClip: string | null;
  sockets: {
    rightHand: THREE.Object3D | null;
    leftHand: THREE.Object3D | null;
    head: THREE.Object3D | null;
  };
  update: (stateId: LocomotionStateId, dt: number, speedScale?: number) => void;
  dispose: () => void;
}

/**
 * Attempts to load an optional registered glTF skeletal rig for an archetype.
 * Returns `null` immediately when no asset URL is registered (zero network 404s)
 * or gracefully falls back to `null` if loading fails.
 */
export async function loadOptionalGltfCharacter(
  archetype: CharacterArchetypeId,
  options: { assetMap?: Partial<Record<CharacterArchetypeId, string>>; castShadow?: boolean } = {}
): Promise<GltfCharacterInstance | null> {
  const map = options.assetMap ?? CHARACTER_GLTF_ASSET_MAP;
  const url = map[archetype];
  if (!url) return null;

  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = options.castShadow ?? true;
        mesh.receiveShadow = true;
      }
    });

    const mixer = new THREE.AnimationMixer(root);
    const actions = new Map<string, THREE.AnimationAction>();
    const clipNames: string[] = [];
    for (const clip of gltf.animations ?? []) {
      clipNames.push(clip.name);
      const action = mixer.clipAction(clip);
      action.enabled = true;
      action.setEffectiveWeight(0);
      action.play();
      actions.set(clip.name, action);
    }

    const findBone = (patterns: string[]): THREE.Object3D | null => {
      let hit: THREE.Object3D | null = null;
      root.traverse((obj) => {
        if (hit) return;
        const lower = obj.name.toLowerCase();
        if (patterns.some((p) => lower.includes(p))) {
          hit = obj;
        }
      });
      return hit;
    };

    const sockets = {
      rightHand: findBone(['righthand', 'hand_r', 'hand.r']),
      leftHand: findBone(['lefthand', 'hand_l', 'hand.l']),
      head: findBone(['head']),
    };

    let activeClip: string | null = matchClipToLocomotionState(clipNames, 'idle');
    if (activeClip) {
      actions.get(activeClip)?.setEffectiveWeight(1);
    }

    const update = (stateId: LocomotionStateId, dt: number, speedScale = 1) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      const targetClip = matchClipToLocomotionState(clipNames, stateId);
      if (targetClip && targetClip !== activeClip) {
        const prevAct = activeClip ? actions.get(activeClip) : null;
        const nextAct = actions.get(targetClip);
        if (nextAct) {
          nextAct.reset().setEffectiveTimeScale(speedScale).fadeIn(0.16).play();
          if (prevAct) prevAct.fadeOut(0.16);
          activeClip = targetClip;
        }
      } else if (activeClip) {
        const cur = actions.get(activeClip);
        if (cur) cur.setEffectiveTimeScale(speedScale);
      }
      mixer.update(safeDt);
    };

    const dispose = () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
    };

    return {
      scene: root,
      mixer,
      actions,
      clipNames,
      get activeClip() {
        return activeClip;
      },
      sockets,
      update,
      dispose,
    };
  } catch {
    return null;
  }
}
