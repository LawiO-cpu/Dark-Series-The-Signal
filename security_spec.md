# Telemetry & Owner Security Specification

## 1. Data Invariants
1. **Owner Isolation**: All telemetry reads (`get`, `list`), deletions, `owner_settings`, and `admins` records are strictly accessible ONLY to the verified owner (`schizoidlawi@gmail.com` with `email_verified == true`, or a verified record in `/admins/{uid}`).
2. **Write-Only Anonymous Ingestion**: Unauthenticated game visitors can only `create` bounded, strictly schema-validated documents in `/telemetry_events/{eventId}` with `createdAt == request.time`, limited to `eventType` in `['session_start', 'episode_start', 'puzzle_solved', 'ending_reached', 'arcade_played', 'episode_share', 'funnel_step']`. They cannot `get`, `list`, `update`, or `delete` any telemetry document.
3. **Zero PII & Bounded Payloads**: `TelemetryEvent` enforces `hasOnly(...)` on keys (including optional coarse `countryCode`, `countryName`, `region`, `city`, `macroRegion`, and `surface`), regex-restricted IDs, enum-restricted `eventType`, `deviceType`, and `surface`, and strict `.size()` caps to prevent payload poisoning or shadow fields.
4. **Temporal & Identity Integrity**: Every `create` requires `createdAt == request.time`; `owner_settings` updates enforce `updatedBy == request.auth.uid` and `updatedAt == request.time`.
5. **Coarse-Only Public World Signals**: `/world_signals/{signalId}` is strictly immutable (`update: if false`), contains NO user/session/IP identifiers, and enforces strict coordinate (`lat` in `[-85, 85]`, `lng` in `[-180, 180]`), `countryCode` (`^[A-Z]{2}$`), optional bounded `region`/`macroRegion`/`surface`, and `year` (`1920 | 1953 | 1986 | 2019`) bounds.
6. **Private Cloud Save Isolation (`/user_saves/{userId}`)**: Each signed-in user with `email_verified == true` may only `get`, `create`, `update`, or `delete` their own `/user_saves/{userId}` document (`userId == request.auth.uid` and `uid == request.auth.uid`), with `list` disabled (`if false`), `uid` immutable after creation, `updatedAt == request.time`, and `payloadJson` bounded (`<= 300000` chars).

## 2. Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. Public `get` or `list` on `/telemetry_events` (unauthenticated or non-owner signed-in user).
2. `create` on `/telemetry_events/{id}` with an extra shadow field (e.g. `isAdmin: true` or `ipAddress: "1.2.3.4"`).
3. `create` on `/telemetry_events/{id}` with forged client `createdAt` timestamp instead of `request.time`.
4. `create` on `/telemetry_events/{id}` with oversized `detail` (> 120 chars) or oversized `eventId` (> 128 chars).
5. `create` on `/telemetry_events/{id}` with invalid `eventType` (not in allowlist) or invalid `visitorId` characters.
6. `update` or `delete` on `/telemetry_events/{id}` by a visitor or non-owner authenticated user.
7. `read` or `write` on `/owner_settings/{id}` when `request.auth.token.email == "schizoidlawi@gmail.com"` but `email_verified == false` (Email Spoofing Test).
8. `create` on `/admins/{uid}` by a signed-in non-owner user attempting self-escalation (`role: "owner"`).
9. `update` on `/owner_settings/{id}` setting `updatedBy` to another UID.
10. `create` on `/owner_settings/{id}` with `note` > 500 chars or `retentionDays` out of bounds (`<= 0` or `> 3650`).
11. `read` or `write` on any unlisted collection `/unknown_collection/{doc}` (caught by global deny-all rule).
12. `update` on `/telemetry_events/{id}` or `/world_signals/{id}` by an unauthenticated attacker attempting partial patch or shadow field (`ip: "1.2.3.4"`, out-of-range `lat: 200`).
13. Cross-user `get` or `create` on `/user_saves/{otherUid}` by a signed-in user whose `uid` does not match `otherUid`, or any `list` query on `/user_saves`.
14. `create` or `update` on `/user_saves/{uid}` with `email_verified == false`, mismatched `uid` field, shadow key, client-forged `updatedAt`, or `payloadJson` exceeding 300,000 chars.
15. `create` on `/telemetry_events/{id}` or `/world_signals/{id}` with malformed `countryCode` (e.g. `"usa"`), oversized `region`/`city` (> 64 chars), or invalid `surface` (e.g. `"admin"`).

