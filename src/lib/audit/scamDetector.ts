import type { AuditReport, ExtractionJob } from '../../types';

interface HeuristicRule {
  pattern: RegExp;
  category: 'scam' | 'over_asking';
  warning: string;
  statutoryReference?: string;
}

const RULES: HeuristicRule[] = [
  {
    pattern: /\b(pin|passcode|otp|one-time\s+password|login\s+password|security\s+code|m-?pesa\s+pin)\b/i,
    category: 'scam',
    warning: 'CRITICAL SECURITY ALERT: Requester is demanding private security authentication credentials (PIN / OTP / Password). Legitimate counterparties never require access credentials.',
    statutoryReference: 'Cybercrime & Computer Misuse Act / Global Banking Security Standards',
  },
  {
    pattern: /\b(phone\s+contacts|contact\s+book|call\s+logs|sms\s+inbox|access\s+contacts)\b/i,
    category: 'over_asking',
    warning: 'DATA HARVESTING DETECTED: Loan apps demanding contact books or call logs violate the statutory Data Minimisation Principle. Qualification requires only income proof.',
    statutoryReference: 'Kenya Data Protection Act 2019 (Section 25) & GDPR Art. 5(1)(c): Data Minimisation Principle',
  },
  {
    pattern: /\b(online\s+banking\s+login|bank\s+password|routing\s+credentials)\b/i,
    category: 'scam',
    warning: 'CRITICAL SECURITY ALERT: Request demands online banking authentication credentials.',
  },
  {
    pattern: /\b(full\s+social\s+security|full\s+ssn|unredacted\s+id\s+photo|front\s+and\s+back\s+id|raw\s+national\s+id)\b/i,
    category: 'over_asking',
    warning: 'IDENTITY OVER-DISCLOSURE RISK: Request demands unredacted government identification cards or raw identity photos. Selective disclosure of name and birthdate is sufficient.',
    statutoryReference: 'Kenya Data Protection Act 2019 / International Identity Privacy Guidelines',
  },
  {
    pattern: /\b(full\s+(?:90|60|180|12|all)\s*(?:-| )?months?|all\s+transactions|complete\s+bank\s+statement|entire\s+statement|6-?months?\s+m-?pesa\s+statement|unredacted.*statement|full\s+unredacted)\b/i,
    category: 'over_asking',
    warning: 'OVER-ASKING DETECTED: Demanding itemized 6-month transaction histories or unredacted statements exposes private financial transactions. Qualification requires only net inflow and tenure proof.',
    statutoryReference: 'Kenya Data Protection Act 2019 (Section 25) & GDPR Art. 5(1)(c): Data Minimisation Principle',
  },
];

export function runHeuristicAudit(requestText: string): AuditReport {
  const scamFlags: string[] = [];
  const overAskingFlags: string[] = [];
  let kdpaNote: string | undefined;

  for (const rule of RULES) {
    if (rule.pattern.test(requestText)) {
      if (rule.category === 'scam') {
        scamFlags.push(rule.warning);
      } else {
        overAskingFlags.push(rule.warning);
      }
      if (rule.statutoryReference) {
        kdpaNote = rule.statutoryReference;
      }
    }
  }

  const isSuspicious = scamFlags.length > 0;
  const recommendedMinimalFields: ExtractionJob[] = [];
  const lower = requestText.toLowerCase();

  // Kenyan M-Pesa / Mobile Money statement flow (only if explicit mobile money demand without standard salary)
  if ((lower.includes('m-pesa') || lower.includes('mpesa') || lower.includes('mobile money') || lower.includes('inflow')) && !lower.includes('salary')) {
    const hasThreshold = lower.includes('at least') || lower.includes('minimum') || lower.includes('75,000') || lower.includes('75000');
    const threshMatch = lower.match(/(?:at\s+least|minimum|>=?)\s*(?:kes|ksh)?\s*([\d,]+)/i);
    const thresholdVal = threshMatch ? parseInt(threshMatch[1].replace(/,/g, ''), 10) : 75000;

    recommendedMinimalFields.push({
      fieldKey: 'primary_inflow',
      fieldLabel: 'Average Monthly Inflow',
      description: 'Recurring monthly mobile money or payroll credits received.',
      expectedDataType: 'string',
      sensitiveDecoy: false,
      predicate: hasThreshold
        ? {
            kind: 'amount_at_least',
            fieldKey: 'primary_inflow',
            fieldLabel: 'Average Monthly Inflow',
            threshold: thresholdVal,
            currency: 'KES',
            humanRequirement: `Average monthly inflow >= KES ${thresholdVal.toLocaleString()}`,
          }
        : undefined,
    });

    recommendedMinimalFields.push({
      fieldKey: 'account_holder',
      fieldLabel: 'Verified Account Holder Name',
      description: 'Documented identity of the primary account or wallet owner.',
      expectedDataType: 'string',
      sensitiveDecoy: false,
    });
  } else {
    // Standard employment / tenancy flow
    if (lower.includes('salary') || lower.includes('income') || lower.includes('earnings') || lower.includes('pay') || lower.includes('mshahara')) {
      const hasThreshold = lower.includes('at least') || lower.includes('minimum') || lower.includes('80,000') || lower.includes('80000') || lower.includes('5,000') || lower.includes('5000');
      const threshMatch = lower.match(/(?:at\s+least|minimum|kima\s+cha\s+chini|>=?)\s*(?:kes|ksh|usd|\$)?\s*([\d,]+)/i);
      const isKes = lower.includes('kes') || lower.includes('ksh');
      let thresholdVal = isKes ? 80000 : 5000;
      if (threshMatch) {
        thresholdVal = parseInt(threshMatch[1].replace(/,/g, ''), 10);
      }
      const cur = isKes ? 'KES' : 'USD';

      recommendedMinimalFields.push({
        fieldKey: 'net_monthly_pay',
        fieldLabel: 'Net Monthly Salary',
        description: 'The take-home net earnings disbursed to the employee for the most recent period.',
        expectedDataType: 'string',
        sensitiveDecoy: false,
        predicate: hasThreshold
          ? {
              kind: 'amount_at_least',
              fieldKey: 'net_monthly_pay',
              fieldLabel: 'Net Monthly Salary',
              threshold: thresholdVal,
              currency: cur,
              humanRequirement: `Net monthly salary >= ${cur} ${thresholdVal.toLocaleString()}`,
            }
          : undefined,
      });
    }

    if (lower.includes('employer') || lower.includes('company') || lower.includes('organization') || lower.includes('mwajiri')) {
      recommendedMinimalFields.push({
        fieldKey: 'employer_name',
        fieldLabel: 'Employer / Organization Name',
        description: 'The formal corporate name of the employing entity.',
        expectedDataType: 'string',
        sensitiveDecoy: false,
      });
    }

    if (lower.includes('start date') || lower.includes('tenure') || lower.includes('period') || lower.includes('kuanza') || lower.includes('employed') || lower.includes('months')) {
      const monthMatch = lower.match(/(?:at\s+least|minimum|for)?\s*(\d+)\s*months?/i);
      const months = monthMatch ? parseInt(monthMatch[1], 10) : 6;
      recommendedMinimalFields.push({
        fieldKey: 'employment_start_date',
        fieldLabel: 'Employment Tenure',
        description: 'The documented start date or official tenure duration.',
        expectedDataType: 'string',
        sensitiveDecoy: false,
        predicate: {
          kind: 'tenure_at_least_months',
          fieldKey: 'employment_start_date',
          fieldLabel: 'Employment Tenure',
          months,
          humanRequirement: `Employment tenure >= ${months} months`,
        },
      });
    }
  }

  if (recommendedMinimalFields.length === 0) {
    recommendedMinimalFields.push(
      {
        fieldKey: 'net_monthly_pay',
        fieldLabel: 'Net Monthly Income',
        description: 'Take-home monthly remuneration',
        expectedDataType: 'string',
        sensitiveDecoy: false,
      },
      {
        fieldKey: 'employer_name',
        fieldLabel: 'Employer Name',
        description: 'Employing entity name',
        expectedDataType: 'string',
        sensitiveDecoy: false,
      }
    );
  }

  const formatThresholdOffer = () => {
    const parts: string[] = [];
    for (const job of recommendedMinimalFields) {
      if (job.predicate?.humanRequirement) {
        parts.push(job.predicate.humanRequirement);
      } else {
        parts.push(job.fieldLabel);
      }
    }
    return parts.length > 0 ? parts.join(' and ') : 'the minimal requested qualification facts';
  };

  const counterProposal = isSuspicious
    ? 'CRITICAL SECURITY REJECTION: Requests demanding private security credentials (PIN, OTP, banking passcodes) are rejected under the Cybercrime and Computer Misuse Act and Central Bank directives. If lawful income verification is required, I can only provide an attested proof of income thresholds via Airlock selective disclosure.'
    : overAskingFlags.length > 0
    ? `Under Section 25 of the Kenya Data Protection Act 2019 (Data Minimisation Principle), I am not required to disclose unredacted transaction ledgers or sensitive identity records. I offer an Airlock selective disclosure confirming that my documents satisfy your qualification thresholds (${formatThresholdOffer()}), while keeping my full account numbers, KRA PIN, and private expenditures sealed on my device.`
    : `In response to your verification requirement, I have prepared an Airlock selective disclosure providing certified proof of ${formatThresholdOffer()}. In strict compliance with statutory data minimisation principles under Section 25 of the Kenya Data Protection Act 2019, unrequested personal identifiers remain sealed on my device.`;

  return {
    isSuspicious,
    scamRedFlags: scamFlags,
    overAskingFlags,
    recommendedMinimalFields,
    politeCounterProposal: counterProposal,
    kdpaViolationNote: kdpaNote,
  };
}
