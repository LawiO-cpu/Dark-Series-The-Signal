// Reference verification suite documenting expected PERMISSION_DENIED outcomes
// for all 12 adversarial payloads against firestore.rules.
export const DIRTY_DOZEN_CASES = [
  { id: 1, target: 'telemetry_events', op: 'list', actor: 'non_owner', expected: 'PERMISSION_DENIED' },
  { id: 2, target: 'telemetry_events/evt_1', op: 'create', actor: 'visitor', payload: { extraShadowField: true }, expected: 'PERMISSION_DENIED' },
  { id: 3, target: 'telemetry_events/evt_2', op: 'create', actor: 'visitor', payload: { createdAt: '1986-11-04T00:00:00Z' }, expected: 'PERMISSION_DENIED' },
  { id: 4, target: 'telemetry_events/evt_3', op: 'create', actor: 'visitor', payload: { detail: 'x'.repeat(200) }, expected: 'PERMISSION_DENIED' },
  { id: 5, target: 'telemetry_events/evt_4', op: 'create', actor: 'visitor', payload: { eventType: 'arbitrary_drop' }, expected: 'PERMISSION_DENIED' },
  { id: 6, target: 'telemetry_events/evt_1', op: 'delete', actor: 'non_owner', expected: 'PERMISSION_DENIED' },
  { id: 7, target: 'owner_settings/telemetry_config', op: 'get', actor: 'unverified_spoofed_email', expected: 'PERMISSION_DENIED' },
  { id: 8, target: 'admins/attacker_uid', op: 'create', actor: 'non_owner', payload: { role: 'owner' }, expected: 'PERMISSION_DENIED' },
  { id: 9, target: 'owner_settings/telemetry_config', op: 'update', actor: 'owner', payload: { updatedBy: 'other_uid' }, expected: 'PERMISSION_DENIED' },
  { id: 10, target: 'owner_settings/telemetry_config', op: 'create', actor: 'owner', payload: { retentionDays: 99999 }, expected: 'PERMISSION_DENIED' },
  { id: 11, target: 'unknown_collection/doc_1', op: 'get', actor: 'owner', expected: 'PERMISSION_DENIED' },
  { id: 12, target: 'telemetry_events/evt_1', op: 'update', actor: 'visitor', payload: { cycle: 2 }, expected: 'PERMISSION_DENIED' },
  { id: 13, target: 'world_signals/sig_1', op: 'create', actor: 'visitor', payload: { lat: 200, lng: 0, ip: '1.2.3.4' }, expected: 'PERMISSION_DENIED' },
  { id: 14, target: 'world_signals/sig_1', op: 'update', actor: 'visitor', payload: { city: 'Spoof' }, expected: 'PERMISSION_DENIED' },
] as const;
