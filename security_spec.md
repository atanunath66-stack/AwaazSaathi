# AwaazSaathi Firestore Security Specification

## 1. Data Invariants
1. **Authentication & Verification**: Every read and write requires `request.auth != null`. Every write additionally requires `request.auth.token.email_verified == true`.
2. **Strict Tenant Isolation (No Cross-Owner Access)**:
   - `/users/{uid}` can only be read (`get`) and modified by `request.auth.uid == uid`. Collection `list` and `delete` are forbidden.
   - `/shops/{shopId}` can only be read (`get`/`list`) and modified by the owner whose `ownerUid == request.auth.uid`.
   - When a newly signed-in owner checks whether their deterministic shop document `/shops/{uid}` exists, `get` is permitted when `resource == null && shopId == request.auth.uid` so first-time onboarding routes cleanly to Shop Registration without `PERMISSION_DENIED`.
3. **One Shop Per Owner (Duplicate Prevention)**:
   - Creating a document in `/shops/{shopId}` enforces `shopId == request.auth.uid` and `incoming().ownerUid == request.auth.uid`. Combined with client transactions, an owner can never accidentally or maliciously register duplicate shops.
4. **Immutable Ownership & Anti-Privilege Escalation**:
   - On `/users/{uid}`, `role` must always equal `'owner'` on create and cannot be changed on update. `uid` and `createdAt` are immutable.
   - On `/shops/{shopId}`, `ownerUid`, `ownerEmail`, `createdAt`, and `status` are immutable during owner updates. Only editable profile fields (`shopName`, `ownerName`, `shopAddress`, `phoneNumber`, `description`, `language`, `updatedAt`) may change.
5. **Server Timestamps & Bounded Schemas**:
   - `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
   - Every document must satisfy exact `hasAll` and `hasOnly` key checks and strict `.size()` string limits matching `firebase-blueprint.json`.
6. **Path Hardening & Default Deny**:
   - Document IDs are validated with `isValidId(id)` to block malformed or traversal-like IDs.
   - A global catch-all `match /{document=**} { allow read, write: if false; }` denies all undefined paths.

## 2. Adversarial Payload Matrix ("Dirty Dozen")
1. Unauthenticated read or write to `/users/{uid}` or `/shops/{shopId}` -> **DENY**
2. Unverified email account attempting create/update -> **DENY**
3. User A attempting `get` or `update` on User B's `/users/{uidB}` or `/shops/{uidB}` -> **DENY**
4. User A attempting `list` on `/users` (enumeration) -> **DENY**
5. User A attempting `list` on `/shops` without `where('ownerUid', '==', uidA)` -> **DENY**
6. Self-assigned `role: 'admin'` on `/users/{uid}` create or update -> **DENY**
7. Duplicate shop creation using random `shopId != request.auth.uid` -> **DENY**
8. Forging `ownerUid` to another user's UID on `/shops/{shopId}` create or update -> **DENY**
9. Injecting unexpected extra fields (`isAdmin: true`, `plan: 'enterprise'`) -> **DENY**
10. Oversized strings exceeding blueprint limits (e.g. `shopName.size() > 120` or `description.size() > 500`) -> **DENY**
11. Backdating or forging client timestamps (`createdAt != request.time` or `updatedAt != request.time`) -> **DENY**
12. Deleting `/users/{uid}` or `/shops/{shopId}`, or accessing unknown collection `/secrets/1` -> **DENY**
