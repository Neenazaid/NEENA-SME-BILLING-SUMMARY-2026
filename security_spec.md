# Security Specification — Billing Tracker 2026

## 1. Data Invariants
1. A `UserWorkspace` document at `/users/{userId}` can only be read or written by the authenticated, email-verified user whose `request.auth.uid == userId` and `ownerId == request.auth.uid`.
2. A `BillingRecord` document at `/users/{userId}/records/{recordId}` belongs strictly to `{userId}` (`ownerId == request.auth.uid`), cannot be reassigned to another owner, and requires valid types and bounded lengths on all fields.
3. `createdAt` is set strictly to `request.time` on creation and is immutable on updates. `updatedAt` is set strictly to `request.time` on both creation and updates.
4. `productionItems` is strictly bounded to `<= 20` entries, and when non-empty, its first element must be a valid `{ id, label, amount }` map.
5. No blanket `isSignedIn()` reads or client-trusted queries exist; `allow list` explicitly evaluates `resource.data.ownerId == request.auth.uid`.

## 2. Dirty Dozen Adversarial Payloads
1. **Unauthenticated Read**: `GET /users/user123/records/rec1` with `auth: null` -> `PERMISSION_DENIED`.
2. **Cross-Tenant Read**: `GET /users/victimUid/records/rec1` as `attackerUid` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: `CREATE /users/user123/records/rec1` with `email_verified: false` -> `PERMISSION_DENIED`.
4. **Owner Spoofing**: `CREATE /users/user123/records/rec1` as `user123` with `ownerId: "otherUid"` -> `PERMISSION_DENIED`.
5. **Shadow / Ghost Field Injection**: `CREATE /users/user123/records/rec1` including `isAdmin: true` -> `PERMISSION_DENIED` (`hasOnly` rejects).
6. **ID Poisoning**: `CREATE /users/user123/records/invalid$id!` -> `PERMISSION_DENIED` (`isValidId` rejects).
7. **Resource Exhaustion (1MB String)**: `CREATE /users/user123/records/rec1` with 2,000-char `clientName` -> `PERMISSION_DENIED` (`size() <= 160` rejects).
8. **Unbounded Array**: `CREATE /users/user123/records/rec1` with 25 `productionItems` -> `PERMISSION_DENIED` (`size() <= 20` rejects).
9. **Array Element Type Poisoning**: `CREATE /users/user123/records/rec1` with `productionItems: ["bad_string"]` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: `UPDATE /users/user123/records/rec1` altering `createdAt` or `ownerId` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: `CREATE /users/user123/records/rec1` with client-forged `createdAt` not equal to `request.time` -> `PERMISSION_DENIED`.
12. **Blanket List Scraping**: `LIST /users/victimUid/records` as `attackerUid` -> `PERMISSION_DENIED`.
