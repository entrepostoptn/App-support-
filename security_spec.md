# TechField – Gestão Técnica: Security Specification

## 1. Data Invariants
1. **Verified Identity**: No write operation is permitted without an authenticated Firebase user with `request.auth.token.email_verified == true`.
2. **No Self-Privilege Escalation**: Non-admin users cannot set `role: 'admin'` or elevate `permissions` on `/users/{uid}` or `/userInvites/{inviteId}`. Only the bootstrap admin (`entrepostoptn@gmail.com`) or an existing active admin can grant permissions.
3. **PII & Credential Isolation**:
   - User profiles (`/users/{uid}`) can only be read by the owner (`uid == request.auth.uid`) or an active Admin.
   - Credentials (`/credentials/{id}`) and `/vaultConfig/{id}` can ONLY be read/written by active Admins or users explicitly granted `permissions.credentials.view` / `permissions.credentials.edit`.
   - Passwords are NEVER stored in plaintext in Firestore (`encryptedPassword` + `iv` only).
4. **Immutability of Historical & Audit Records**:
   - `/assetHistory`, `/inventoryMovements`, `/procedureVersions`, `/providerTicketUpdates`, `/auditLogs`, and `/replacements` are append-only (`allow update, delete: if false` for standard users; auditLogs & assetHistory & inventoryMovements & procedureVersions & providerTicketUpdates cannot be deleted or modified by anyone).
5. **Relational Integrity & Bounded Payloads**:
   - Every document ID matches `^[a-zA-Z0-9_\-]+$` (except `userInvites` which uses safe base64url/normalized email id or alphanumeric id).
   - Every string field enforces strict `.size()` bounds; every array enforces `.size() <= MAX` bounds.
   - Ghost fields are rejected via `keys().hasAll(...) && keys().hasOnly(...)` on creation and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read on Stores**: Anonymous `getDocs(collection(db, 'stores'))` -> DENIED.
2. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting `addDoc(collection(db, 'serviceOrders'), ...)` -> DENIED.
3. **Self-Admin Escalation**: Technician creating `/users/{theirUid}` with `role: 'admin'` -> DENIED.
4. **Ghost Field Injection**: Creating an `Asset` with extra field `isRoot: true` -> DENIED.
5. **Credential Access Without Permission**: Technician without `permissions.credentials.view` attempting `getDoc(doc(db, 'credentials', 'cred1'))` -> DENIED.
6. **Vault Config Theft**: Technician without `permissions.credentials.view` attempting `getDoc(doc(db, 'vaultConfig', 'primary'))` -> DENIED.
7. **Audit Log Tampering**: User or Admin attempting `deleteDoc(doc(db, 'auditLogs', 'log1'))` or `updateDoc` -> DENIED.
8. **Asset History Erasure**: Technician attempting `deleteDoc(doc(db, 'assetHistory', 'hist1'))` -> DENIED.
9. **Oversized String Resource Exhaustion**: Creating `ServiceOrder` with `problem` > 2000 chars -> DENIED.
10. **ID Poisoning**: Creating `/stores/invalid..id..12345` with invalid path characters -> DENIED.
11. **CreatedBy Spoofing**: Creating `ServiceOrder` with `createdBy: 'someone-else-uid'` when signed in as `tech-uid` -> DENIED.
12. **Blanket User Listing by Non-Admin**: Non-admin attempting `getDocs(collection(db, 'users'))` -> DENIED.
