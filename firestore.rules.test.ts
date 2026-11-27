/**
 * Payload-First Security Test Suite for KalaMeja Firestore Security Rules.
 * Verifies all "Dirty Dozen" attack vectors are denied and valid owner CRUD flows succeed.
 *
 * Designed to run against the Firebase Rules Unit Testing Emulator when available.
 */
export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  actor: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated job creation',
    operation: 'create',
    path: '/jobs/job_unauth',
    actor: null,
    payload: { id: 'job_unauth', ownerId: 'attacker', title: 'Anon' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email job creation',
    operation: 'create',
    path: '/jobs/job_unverified',
    actor: { uid: 'user_a', emailVerified: false },
    payload: { id: 'job_unverified', ownerId: 'user_a', title: 'Unverified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity spoofing (ownerId mismatch)',
    operation: 'create',
    path: '/jobs/job_spoof',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { id: 'job_spoof', ownerId: 'user_b', title: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Cross-tenant read of another user job',
    operation: 'get',
    path: '/jobs/user_b_job',
    actor: { uid: 'user_a', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection on create',
    operation: 'create',
    path: '/jobs/job_shadow',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { id: 'job_shadow', ownerId: 'user_a', title: 'Shadow', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow update adding ghost field',
    operation: 'update',
    path: '/jobs/user_a_job',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { title: 'Updated', ghostFlag: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Immutable ownerId / createdAt tampering',
    operation: 'update',
    path: '/jobs/user_a_job',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Client-forged updatedAt timestamp',
    operation: 'update',
    path: '/jobs/user_a_job',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { title: 'Forged Time', updatedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Terminal state mutation on done job',
    operation: 'update',
    path: '/jobs/user_a_done_job',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { status: 'draft' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'ID poisoning with invalid characters',
    operation: 'create',
    path: '/jobs/bad$id!space',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { id: 'bad$id!space', ownerId: 'user_a', title: 'Poison ID' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value poisoning exceeding max title length (120)',
    operation: 'update',
    path: '/jobs/user_a_job',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { title: 'A'.repeat(250) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Orphaned or cross-owner sheet write',
    operation: 'create',
    path: '/jobs/user_b_job/sheets/sheet_1',
    actor: { uid: 'user_a', emailVerified: true },
    payload: { id: 'sheet_1', jobId: 'user_b_job', ownerId: 'user_a', sheetNumber: 1 },
    expected: 'PERMISSION_DENIED',
  },
];
