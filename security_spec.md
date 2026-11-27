# Security Specification — KalaMeja Job List Firestore Rules

## 1. Data Invariants
1. **Strict Ownership Isolation**: A `MockupJob` at `/jobs/{jobId}` belongs exclusively to `ownerId == request.auth.uid` (verified account only). No other user may read, list, update, or delete it.
2. **Relational Subcollection Integrity (Master Gate)**: A `MockupJobSheet` at `/jobs/{jobId}/sheets/{sheetDocId}` can only exist if its parent `/jobs/{jobId}` exists (or exists atomically via `existsAfter` in the same batch) and is owned by `request.auth.uid`.
3. **Immutability**: `id`, `ownerId`, `createdAt` (and `jobId` on sheets) can never be altered after creation.
4. **Temporal Integrity**: `createdAt` must equal `request.time` on creation; `updatedAt` must equal `request.time` on creation and every update.
5. **Terminal State Locking**: Once a `MockupJob` reaches `status == 'done'`, all subsequent updates to the job and its sheets are rejected (the user must duplicate it to create a new revision, or delete it).
6. **Volumetric & Schema Strictness**: All strings, maps, and document IDs are strictly size-bounded and allowlisted via `hasAll` / `hasOnly` and `affectedKeys().hasOnly()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Job Read/Write**: Read or create `/jobs/job-1` with `auth == null`.
2. **Unverified Email Write**: Create `/jobs/job-1` with `auth.token.email_verified == false`.
3. **Identity Spoofing on Create**: User A attempts to create `/jobs/job-spoof` with `ownerId: "user-b"`.
4. **Cross-Tenant List Scraping**: User A attempts `list /jobs` without `where('ownerId', '==', 'user-a')` or reading User B's job.
5. **Shadow Field Injection on Create**: Create `/jobs/job-1` including an undeclared ghost field `{ isAdmin: true }`.
6. **Shadow Update / Ghost Key**: Update `/jobs/job-1` attempting to add `{ featured: true }`.
7. **Immutable Field Tampering**: Update `/jobs/job-1` attempting to change `ownerId` or `createdAt`.
8. **Client-Forged Timestamp**: Create or update `/jobs/job-1` with a client-supplied `updatedAt` != `request.time`.
9. **Terminal State Mutation**: Update `/jobs/job-done` (where existing `status == 'done'`) to change `title` or revert `status` back to `'draft'`.
10. **ID Poisoning**: Create `/jobs/invalid$id!with*spaces` or a >128-character document ID.
11. **Value Poisoning / Denial of Wallet**: Update `/jobs/job-1` with `title` as a 500-character string or `thumbnail` exceeding 180,000 chars.
12. **Orphaned / Cross-Owner Sheet Create**: User A attempts to create `/jobs/user-b-job/sheets/sheet-1` or `/jobs/nonexistent-job/sheets/sheet-1`.
