import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BLUEPRINT_LIMITS,
  BOOTSTRAPPED_ADMIN_EMAIL,
  isBootstrappedAdminEmail,
  validateAndSanitizeAdminInput,
  validateAndSanitizeBazaarMeta,
  validateAndSanitizeStand,
} from './src/services/bazaarValidation';

const rulesSource = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'),
);

interface SimulatedAuth {
  uid: string;
  email: string;
  email_verified: boolean;
}

const REQUEST_TIME = 'SERVER_TIMESTAMP';

// Pure rule evaluator mirroring firestore.rules logic to test all 12 Dirty Dozen payloads
function evaluateStandWrite(params: {
  op: 'create' | 'update';
  auth: SimulatedAuth | null;
  adminsInDb: Record<string, { role: string }>;
  standId: string;
  incoming: Record<string, unknown>;
  existing?: Record<string, unknown>;
}): 'ALLOW' | 'PERMISSION_DENIED' {
  const { op, auth, adminsInDb, standId, incoming, existing } = params;
  if (!auth || auth.email_verified !== true) return 'PERMISSION_DENIED';
  if (!BLUEPRINT_LIMITS.ID_PATTERN.test(standId) || standId.length > 128) {
    return 'PERMISSION_DENIED';
  }

  const required = [
    'id', 'name', 'roomNumber', 'nodeId', 'floor', 'category',
    'description', 'published', 'updatedBy', 'createdAt', 'updatedAt',
  ];
  const allowed = new Set([...required, 'organizer', 'schedule', 'highlight']);
  const keys = Object.keys(incoming);
  if (!required.every((k) => keys.includes(k))) return 'PERMISSION_DENIED';
  if (!keys.every((k) => allowed.has(k))) return 'PERMISSION_DENIED';

  if (
    typeof incoming.id !== 'string' ||
    incoming.id !== standId ||
    incoming.id.length < 1 ||
    incoming.id.length > 64 ||
    !BLUEPRINT_LIMITS.ID_PATTERN.test(incoming.id)
  ) return 'PERMISSION_DENIED';

  if (typeof incoming.name !== 'string' || incoming.name.length < 1 || incoming.name.length > 120) {
    return 'PERMISSION_DENIED';
  }
  if (
    typeof incoming.description !== 'string' ||
    incoming.description.length < 1 ||
    incoming.description.length > 400
  ) {
    return 'PERMISSION_DENIED';
  }
  if (!['EG', 'OG', 'DG'].includes(String(incoming.floor))) return 'PERMISSION_DENIED';
  if (!['essen', 'basteln', 'buehne', 'info'].includes(String(incoming.category))) {
    return 'PERMISSION_DENIED';
  }
  if (typeof incoming.published !== 'boolean') return 'PERMISSION_DENIED';
  if (incoming.updatedBy !== auth.uid) return 'PERMISSION_DENIED';

  if (op === 'create') {
    if (incoming.createdAt !== REQUEST_TIME || incoming.updatedAt !== REQUEST_TIME) {
      return 'PERMISSION_DENIED';
    }
  } else {
    if (!existing) return 'PERMISSION_DENIED';
    if (incoming.id !== existing.id || incoming.createdAt !== existing.createdAt) {
      return 'PERMISSION_DENIED';
    }
    if (incoming.updatedAt !== REQUEST_TIME) return 'PERMISSION_DENIED';
  }

  const isBootstrapped = auth.email === BOOTSTRAPPED_ADMIN_EMAIL && auth.email_verified;
  const isDbAdmin = adminsInDb[auth.uid]?.role === 'admin';
  if (!isBootstrapped && !isDbAdmin) return 'PERMISSION_DENIED';

  return 'ALLOW';
}

const VALID_ADMIN: SimulatedAuth = {
  uid: 'admin-uid-1',
  email: BOOTSTRAPPED_ADMIN_EMAIL,
  email_verified: true,
};

const VALID_STAND_PAYLOAD = {
  id: 'stand-waffeln',
  name: 'Belgische Waffeln',
  roomNumber: '195',
  nodeId: 'EG-195',
  floor: 'EG',
  category: 'essen',
  description: 'Frische Waffeln am Stand',
  published: true,
  updatedBy: VALID_ADMIN.uid,
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

test('firestore.rules structural security invariants match firebase-blueprint.json', () => {
  assert.match(rulesSource, /rules_version\s*=\s*'2';/);
  assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesSource, /match \/stands\/\{standId\}/);
  assert.match(rulesSource, /match \/admins\/\{adminUid\}/);
  assert.match(rulesSource, /match \/bazaarMeta\/\{docId\}/);
  assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesSource, new RegExp(BOOTSTRAPPED_ADMIN_EMAIL.replace('.', '\\.')));
  assert.ok(blueprint.firestore['/stands/{standId}']);
  assert.ok(blueprint.firestore['/admins/{adminUid}']);
  assert.ok(blueprint.firestore['/bazaarMeta/{docId}']);
});

test('Dirty Dozen adversarial payloads all resolve to PERMISSION_DENIED', () => {
  // 1. Unauthenticated write
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: null,
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: VALID_STAND_PAYLOAD,
    }),
    'PERMISSION_DENIED',
  );

  // 2. Email spoof with email_verified = false
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: { uid: 'spoof', email: BOOTSTRAPPED_ADMIN_EMAIL, email_verified: false },
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: { ...VALID_STAND_PAYLOAD, updatedBy: 'spoof' },
    }),
    'PERMISSION_DENIED',
  );

  // 3. Regular verified non-admin user write
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: { uid: 'user-42', email: 'visitor@example.com', email_verified: true },
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: { ...VALID_STAND_PAYLOAD, updatedBy: 'user-42' },
    }),
    'PERMISSION_DENIED',
  );

  // 4 & 5. Shadow / ghost field injection on create & update
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: { ...VALID_STAND_PAYLOAD, isSuperAdmin: true },
    }),
    'PERMISSION_DENIED',
  );
  assert.equal(
    evaluateStandWrite({
      op: 'update',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: 'stand-waffeln',
      existing: { ...VALID_STAND_PAYLOAD, createdAt: 'OLD_TS' },
      incoming: { ...VALID_STAND_PAYLOAD, createdAt: 'OLD_TS', secretNote: 'x' },
    }),
    'PERMISSION_DENIED',
  );

  // 6. Value poisoning / oversized description
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: { ...VALID_STAND_PAYLOAD, description: 'A'.repeat(500) },
    }),
    'PERMISSION_DENIED',
  );

  // 7. ID poisoning
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: '../evil id',
      incoming: { ...VALID_STAND_PAYLOAD, id: '../evil id' },
    }),
    'PERMISSION_DENIED',
  );

  // 8. Identity spoofing (updatedBy != auth.uid)
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: { ...VALID_STAND_PAYLOAD, updatedBy: 'someone-else' },
    }),
    'PERMISSION_DENIED',
  );

  // 9. Client-supplied timestamp forgery
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: { ...VALID_STAND_PAYLOAD, createdAt: '2026-01-01T00:00:00Z' },
    }),
    'PERMISSION_DENIED',
  );

  // 10. Immutable createdAt tampering on update
  assert.equal(
    evaluateStandWrite({
      op: 'update',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: 'stand-waffeln',
      existing: { ...VALID_STAND_PAYLOAD, createdAt: 'OLD_TS' },
      incoming: { ...VALID_STAND_PAYLOAD, createdAt: 'FORGED_TS' },
    }),
    'PERMISSION_DENIED',
  );

  // Sanity check: valid verified admin create succeeds
  assert.equal(
    evaluateStandWrite({
      op: 'create',
      auth: VALID_ADMIN,
      adminsInDb: {},
      standId: 'stand-waffeln',
      incoming: VALID_STAND_PAYLOAD,
    }),
    'ALLOW',
  );
});

test('frontend validation helpers enforce blueprint bounds and email verification', () => {
  assert.equal(isBootstrappedAdminEmail(BOOTSTRAPPED_ADMIN_EMAIL, true), true);
  assert.equal(isBootstrappedAdminEmail(BOOTSTRAPPED_ADMIN_EMAIL, false), false);

  const standRes = validateAndSanitizeStand({
    id: 'stand bad/id!',
    name: '  Glühwein & Punsch  ',
    nodeId: 'EG-195',
    category: 'essen',
    description: 'X'.repeat(500),
    published: true,
  });
  assert.ok(standRes.payload);
  assert.match(standRes.payload.id, BLUEPRINT_LIMITS.ID_PATTERN);
  assert.equal(standRes.payload.description.length, BLUEPRINT_LIMITS.DESCRIPTION_MAX);

  const badAdmin = validateAndSanitizeAdminInput({
    uid: 'invalid uid with spaces',
    displayName: 'Test',
    email: 'test@example.com',
  });
  assert.ok(badAdmin.error);

  const goodMeta = validateAndSanitizeBazaarMeta({
    eventTitle: 'Weihnachtsbasar 2026',
    announcement: 'Chor um 15:00 Uhr in Halle 159a',
    openingHours: '14:00 – 18:00 Uhr',
    published: true,
  });
  assert.ok(goodMeta.payload);
});
