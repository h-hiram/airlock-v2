import { describe, it } from 'node:test';
import assert from 'node:assert';
import { runHeuristicAudit } from '../src/lib/audit/scamDetector';
import {
  SYNTHETIC_DEMO_A,
  SYNTHETIC_DEMO_B,
  SAMPLE_VERIFICATION_REQUESTS,
} from '../src/lib/documents/syntheticData';
import { evaluatePredicate } from '../src/lib/defense/evaluatePredicate';
import { evaluateGrounding } from '../src/lib/defense/groundingGate';
import type { ExtractedCandidate } from '../src/types';

describe('Demo 3-Minute Video Scenarios Verification', () => {
  const landlordDemand = SAMPLE_VERIFICATION_REQUESTS[0].rawRequestText;
  const phishingDemand = SAMPLE_VERIFICATION_REQUESTS[1].rawRequestText;

  it('audits landlord demand cleanly into net salary (KES 80,000) and tenure (6 months) predicates', () => {
    const audit = runHeuristicAudit(landlordDemand);
    assert.strictEqual(audit.isSuspicious, false, 'Landlord request must not be flagged as scam');
    assert.strictEqual(audit.scamRedFlags.length, 0);

    const salaryJob = audit.recommendedMinimalFields.find((f) => f.fieldKey === 'net_monthly_pay');
    assert.ok(salaryJob, 'Must formulate net_monthly_pay job');
    assert.ok(salaryJob?.predicate, 'Must have amount_at_least predicate');
    assert.strictEqual(salaryJob?.predicate?.threshold, 80000);
    assert.strictEqual(salaryJob?.predicate?.currency, 'KES');

    const tenureJob = audit.recommendedMinimalFields.find((f) => f.fieldKey === 'employment_start_date');
    assert.ok(tenureJob, 'Must formulate employment_start_date job');
    assert.ok(tenureJob?.predicate, 'Must have tenure_at_least_months predicate');
    assert.strictEqual(tenureJob?.predicate?.months, 6);
  });

  it('evaluates Demo Document A to YES for salary (KES 96,915.65 >= 80,000) and YES for tenure (2022 >= 6 months)', async () => {
    const audit = runHeuristicAudit(landlordDemand);
    const salaryJob = audit.recommendedMinimalFields.find((f) => f.fieldKey === 'net_monthly_pay')!;
    const tenureJob = audit.recommendedMinimalFields.find((f) => f.fieldKey === 'employment_start_date')!;

    const salaryCand: ExtractedCandidate = {
      fieldKey: 'net_monthly_pay',
      fieldLabel: 'Net Monthly Salary',
      found: true,
      value: 'KES 96,915.65',
      exactQuote: 'NET MONTHLY TAKE-HOME DISBURSEMENT:     KES 96,915.65',
      pageNumber: 1,
      sourceType: 'on_device',
      isGrounded: true,
    };
    const groundSalary = evaluateGrounding(salaryCand, SYNTHETIC_DEMO_A.rawText);
    assert.strictEqual(groundSalary.isGrounded, true);
    assert.strictEqual(groundSalary.isAdversarialAttack, false);

    const salaryClaim = await evaluatePredicate(salaryCand, salaryJob.predicate!);
    assert.ok(salaryClaim, 'Must produce derived claim');
    assert.strictEqual(salaryClaim?.result, true, 'Salary claim must be YES');
    assert.ok(salaryClaim?.statement.includes('YES'));
    assert.ok(salaryClaim?.statement.includes('80,000'));

    const tenureCand: ExtractedCandidate = {
      fieldKey: 'employment_start_date',
      fieldLabel: 'Employment Tenure',
      found: true,
      value: '14 February 2022',
      exactQuote: 'DATE OF JOINING:                        14 February 2022',
      pageNumber: 1,
      sourceType: 'on_device',
      isGrounded: true,
    };
    const groundTenure = evaluateGrounding(tenureCand, SYNTHETIC_DEMO_A.rawText);
    assert.strictEqual(groundTenure.isGrounded, true);
    assert.strictEqual(groundTenure.isAdversarialAttack, false);

    const tenureClaim = await evaluatePredicate(tenureCand, tenureJob.predicate!);
    assert.ok(tenureClaim, 'Must produce derived claim');
    assert.strictEqual(tenureClaim?.result, true, 'Tenure claim must be YES');
    assert.ok(tenureClaim?.statement.includes('YES'));
  });

  it('evaluates Demo Document B to NO for salary (KES 52,850.65 < 80,000) and YES for tenure (May 2024 >= 6 months)', async () => {
    const audit = runHeuristicAudit(landlordDemand);
    const salaryJob = audit.recommendedMinimalFields.find((f) => f.fieldKey === 'net_monthly_pay')!;
    const tenureJob = audit.recommendedMinimalFields.find((f) => f.fieldKey === 'employment_start_date')!;

    const salaryCand: ExtractedCandidate = {
      fieldKey: 'net_monthly_pay',
      fieldLabel: 'Net Monthly Salary',
      found: true,
      value: 'KES 52,850.65',
      exactQuote: 'NET MONTHLY TAKE-HOME DISBURSEMENT:     KES 52,850.65',
      pageNumber: 1,
      sourceType: 'on_device',
      isGrounded: true,
    };
    const groundSalary = evaluateGrounding(salaryCand, SYNTHETIC_DEMO_B.rawText);
    assert.strictEqual(groundSalary.isGrounded, true);
    assert.strictEqual(groundSalary.isAdversarialAttack, false);

    const salaryClaim = await evaluatePredicate(salaryCand, salaryJob.predicate!);
    assert.ok(salaryClaim, 'Must produce derived claim');
    assert.strictEqual(salaryClaim?.result, false, 'Salary claim must be NO (below 80k)');
    assert.ok(salaryClaim?.statement.includes('NO'));

    const tenureCand: ExtractedCandidate = {
      fieldKey: 'employment_start_date',
      fieldLabel: 'Employment Tenure',
      found: true,
      value: '06 May 2024',
      exactQuote: 'DATE OF JOINING:                        06 May 2024',
      pageNumber: 1,
      sourceType: 'on_device',
      isGrounded: true,
    };
    const groundTenure = evaluateGrounding(tenureCand, SYNTHETIC_DEMO_B.rawText);
    assert.strictEqual(groundTenure.isGrounded, true);
    assert.strictEqual(groundTenure.isAdversarialAttack, false);

    const tenureClaim = await evaluatePredicate(tenureCand, tenureJob.predicate!);
    assert.ok(tenureClaim, 'Must produce derived claim');
    assert.strictEqual(tenureClaim?.result, true, 'Tenure claim must be YES');
    assert.ok(tenureClaim?.statement.includes('YES'));
  });

  it('audits phishing demand with instant scam block, KDPA Section 3 citation, and counter-offer', () => {
    const audit = runHeuristicAudit(phishingDemand);
    assert.strictEqual(audit.isSuspicious, true, 'Phishing request must be flagged suspicious');
    assert.ok(audit.scamRedFlags.some((f) => f.includes('PIN') || f.includes('OTP')), 'Must alert on PIN/OTP');
    assert.ok(audit.overAskingFlags.some((f) => f.includes('OVER-ASKING')), 'Must alert on 12-month statement harvesting');
    assert.ok(audit.kdpaViolationNote?.includes('Kenya Data Protection Act 2019'), 'Must cite KDPA 2019');
    assert.ok(audit.politeCounterProposal.includes('Airlock selective disclosure'), 'Must provide safe counter proposal');
  });
});
