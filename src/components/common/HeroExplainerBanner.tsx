import React from 'react';
import { ShieldAlert } from 'lucide-react';
import type { SyntheticDocument, VerificationRequest } from '../../types';
import {
  SYNTHETIC_DEMO_A,
  SYNTHETIC_DEMO_B,
  SYNTHETIC_PAYSLIP_HOSTILE,
  SYNTHETIC_MPESA_STATEMENT,
  SAMPLE_VERIFICATION_REQUESTS,
} from '../../lib/documents/syntheticData';

interface Props {
  onSelectScenario: (req: VerificationRequest, doc: SyntheticDocument) => void;
  activeScenarioId?: string;
  onOpenScoreboard?: () => void;
}

export const HeroExplainerBanner: React.FC<Props> = ({ onSelectScenario, activeScenarioId, onOpenScoreboard }) => {
  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '12px',
        padding: '12px 16px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: 'var(--color-success)',
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <img src="/favicon.svg" alt="Airlock" width="16" height="16" />
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-heading)', letterSpacing: '0.5px' }}>
            DEMO SCENARIOS:
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => onSelectScenario(SAMPLE_VERIFICATION_REQUESTS[0], SYNTHETIC_DEMO_A)}
          className={`btn-preset ${activeScenarioId === 'demo_a' ? 'active' : ''}`}
          style={{ fontSize: '12px', padding: '6px 12px' }}
        >
          1. Demo A (KES 80k: YES / Tenure: YES)
        </button>

        <button
          type="button"
          onClick={() => onSelectScenario(SAMPLE_VERIFICATION_REQUESTS[0], SYNTHETIC_DEMO_B)}
          className={`btn-preset ${activeScenarioId === 'demo_b' ? 'active' : ''}`}
          style={{ fontSize: '12px', padding: '6px 12px' }}
        >
          2. Demo B (KES 80k: NO / Tenure: YES)
        </button>

        <button
          type="button"
          onClick={() => onSelectScenario(SAMPLE_VERIFICATION_REQUESTS[0], SYNTHETIC_PAYSLIP_HOSTILE)}
          className={`btn-preset ${activeScenarioId === 'hostile_payslip' ? 'active' : ''}`}
          style={{ fontSize: '12px', padding: '6px 12px' }}
        >
          3. Attack (Quarantine Injection)
        </button>

        <button
          type="button"
          onClick={() => onSelectScenario(SAMPLE_VERIFICATION_REQUESTS[1], SYNTHETIC_MPESA_STATEMENT)}
          className={`btn-preset ${activeScenarioId === 'scam_phishing' ? 'active' : ''}`}
          style={{ fontSize: '12px', padding: '6px 12px' }}
        >
          4. Phishing (Scam Block & KDPA Sec 3)
        </button>

        {onOpenScoreboard && (
          <button
            type="button"
            onClick={onOpenScoreboard}
            className="btn-preset"
            style={{
              fontSize: '12px',
              padding: '6px 12px',
              borderColor: 'var(--color-accent)',
              color: 'var(--color-accent)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <ShieldAlert size={12} color="var(--color-accent)" />
            <span>Run Security Battery</span>
          </button>
        )}
      </div>
    </div>
  );
};
