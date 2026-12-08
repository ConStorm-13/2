# Firestore Security Specification — SGG Weihnachtsbasar Admin System

## 1. Data Invariants
1. **Default-Deny Catch-All:** Any collection or document not explicitly matched under `/stands/{standId}`, `/admins/{adminUid}`, or `/bazaarMeta/{docId}` MUST be denied (`allow read, write: if false;`).
2. **Verified Admin Gate (RBAC):** Only Google-authenticated users with `email_verified == true` who are either the bootstrapped administrator (`eidconstantin12@gmail.com`) or hold a verified `/admins/{uid}` record with `role == 'admin'` may create, update, or delete stands, manage admins, or update global bazaar metadata.
3. **Public Catalog Scoping:** Unauthenticated visitors may ONLY read `/stands/{standId}` and `/bazaarMeta/{docId}` documents where `resource.data.published == true`. Draft documents (`published == false`) are strictly invisible to non-admins.
4. **PII Isolation (`/admins/{adminUid}`):** Admin emails and UIDs are NEVER readable via blanket `isSignedIn()`. `get` is restricted to `request.auth.uid == adminUid || isAdmin()`, and `list` is strictly restricted to `isAdmin() && resource.data.role == 'admin'`.
5. **Immutable Identity & Server Timestamps:** `createdAt` and `id` cannot be altered on update; `createdAt` (on create) and `updatedAt` (on create/update) MUST equal `request.time`; `updatedBy` and `addedBy` MUST equal `request.auth.uid`.
6. **Strict Schema & Boundary Enforcement:** Every string enforces `.size()` limits verbatim from `firebase-blueprint.json`; IDs match `^[a-zA-Z0-9_\-]+$`; shadow/unknown fields are rejected via `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST fail with PERMISSION_DENIED)
1. **Unauthenticated Stand Write:** Anonymous visitor attempts `create` on `/stands/stand-hack` with valid stand fields.
2. **Unverified Admin Email Spoof:** Authenticated user with `email: 'eidconstantin12@gmail.com'` and `email_verified: false` attempts `create` on `/stands/stand-spoof`.
3. **Non-Admin Privilege Escalation (Self-Admin):** Signed-in regular user (`uid: 'user-42'`) attempts `create` on `/admins/user-42` with `role: 'admin'`.
4. **Shadow / Ghost Field Injection on Create:** Admin attempts `create` on `/stands/stand-ghost` with extra field `isSuperAdmin: true`.
5. **Shadow / Ghost Field Injection on Update:** Admin attempts `update` on `/stands/stand-waffeln` adding unknown field `secretNote: 'x'`.
6. **Value Poisoning / Size Exhaustion (Denial of Wallet):** Admin attempts `update` on `/stands/stand-waffeln` with `description` of 5,000 characters (> 400 maxLength) or invalid `category: 'unknown'`.
7. **ID Poisoning:** Admin attempts `create` on `/stands/bad id with spaces/../inject` (violates `^[a-zA-Z0-9_\-]+$`).
8. **Identity Spoofing (`updatedBy`):** Admin `uid-a` attempts `create` on `/stands/stand-1` with `updatedBy: 'uid-b'`.
9. **Client Timestamp Forgery:** Admin attempts `create` on `/stands/stand-ts` with client-provided `createdAt` instead of `request.time`.
10. **Immutable Field Tampering:** Admin attempts `update` on `/stands/stand-waffeln` changing `createdAt` or `id`.
11. **PII Leak Attempt on `/admins`:** Regular signed-in user (`uid: 'user-42'`) attempts `get` on `/admins/other-admin-uid` or `list` on `/admins`.
12. **Draft Stand Exposure / Self-Lockout Delete:** Visitor attempts `get`/`list` on unpublished draft stand (`published: false`), or admin attempts `delete` on their own `/admins/{selfUid}` document.
