import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  publishRevocableDisclosure,
  fetchPublicDisclosure,
  revokeDisclosure,
  encodeDisclosureToHash,
  decodeDisclosureFromHash,
  seedSampleDisclosure,
  getAllSavedDisclosures,
} from '../src/lib/sharing/firestoreSharing';
import type { RevocableDisclosure } from '../src/types';

describe('Revocable Link Generation & Public Verification', () => {
  it('encodes and decodes disclosure payloads through URL hash without data loss', () => {
    const sample = seedSampleDisclosure();
    const hash = encodeDisclosureToHash(sample);

    assert.ok(hash.length > 50, 'Hash string should be populated');
    assert.strictEqual(typeof hash, 'string');

    const decoded = decodeDisclosureFromHash(hash);
    assert.ok(decoded, 'Payload should decode cleanly');
    assert.strictEqual(decoded.id, sample.id);
    assert.strictEqual(decoded.requesterName, sample.requesterName);
    assert.strictEqual(decoded.derivedClaims?.length, sample.derivedClaims?.length);
    assert.strictEqual(decoded.sha256Receipt, sample.sha256Receipt);
  });

  it('publishes a revocable disclosure and produces a valid shareable URL', async () => {
    const result = await publishRevocableDisclosure({
      requesterName: 'Horizon Landlord Properties',
      requestText: 'Please send proof that your net monthly salary is at least KES 80,000.',
      counterProposal: 'Counter-Proposal: Disclose selective attestation of salary predicate.',
      coverLetter: 'AIRLOCK CERTIFIED SELECTIVE DISCLOSURE',
      approvedSnippets: [],
      derivedClaims: [
        {
          id: 'claim_salary_80k',
          predicateKind: 'amount_at_least',
          fieldKey: 'netMonthlySalary',
          fieldLabel: 'Net Monthly Salary',
          result: true,
          statement: 'Net Monthly Salary is at least KES 80,000',
          revealsSummary: 'Shares boolean answer only. Exact salary remains sealed.',
          approvedByUser: true,
          commitmentHash: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
        },
      ],
      sha256Receipt: 'receipt_sha256_mock_1234567890abcdef',
      salt: 'salt_1234567890',
      expiresInDays: 7,
    });

    assert.ok(result.disclosure.id.startsWith('disc_'), 'Disclosure ID should start with disc_');
    assert.ok(result.shareUrl.includes('?verify='), 'Share URL must have ?verify= parameter');
    assert.ok(result.shareUrl.includes('#d='), 'Share URL must have zero-cloud fallback hash #d=');

    // Verify it is saved in local registry
    const all = getAllSavedDisclosures();
    const found = all.find((d) => d.id === result.disclosure.id);
    assert.ok(found, 'Disclosure should be immediately stored in local registry');
    assert.strictEqual(found.revoked, false);
  });

  it('revokes a disclosure, wiping sensitive content and preserving audit receipt', async () => {
    const result = await publishRevocableDisclosure({
      requesterName: 'Audit Test Requester',
      requestText: 'Test request',
      counterProposal: 'Test counter',
      coverLetter: 'Secret cover letter content',
      approvedSnippets: [
        {
          fieldKey: 'netPay',
          fieldLabel: 'Net Pay',
          value: 'KES 96,915.65',
          exactQuote: '96,915.65',
          pageNumber: 1,
          sourceHash: 'hash123',
          salt: 'salt123',
          approvedByUser: true,
        },
      ],
      sha256Receipt: 'receipt_commitment_immutable_hash',
      expiresInDays: 7,
    });

    const success = await revokeDisclosure(result.disclosure.id);
    assert.strictEqual(success, true);

    const all = getAllSavedDisclosures();
    const updated = all.find((d) => d.id === result.disclosure.id);
    assert.ok(updated);
    assert.strictEqual(updated.revoked, true);
    assert.strictEqual(updated.tombstone, true);
    assert.strictEqual(updated.approvedSnippets.length, 0, 'Sensitive snippets must be zeroed upon revocation');
    assert.ok(updated.coverLetter.includes('REVOKED'), 'Cover letter must be replaced by privacy tombstone');
    assert.strictEqual(updated.sha256Receipt, 'receipt_commitment_immutable_hash', 'Receipt commitment must remain');
  });

  it('resolves demo IDs even when not in storage', async () => {
    const demo = await fetchPublicDisclosure('disc_demo_custom_test_link');
    assert.ok(demo, 'Demo IDs should resolve cleanly');
    assert.strictEqual(demo.id, 'disc_demo_custom_test_link');
    assert.strictEqual(demo.revoked, false);
    assert.ok(demo.derivedClaims && demo.derivedClaims.length > 0);
  });
});
