import React, { useState, useEffect } from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle2, Copy, Cpu, ArrowRight } from 'lucide-react';
import type { AuditReport, VerificationRequest } from '../../types';
import { SAMPLE_VERIFICATION_REQUESTS } from '../../lib/documents/syntheticData';
import { runCloudPlanner } from '../../lib/ai/hybridModel';

interface Props {
  currentRequest?: VerificationRequest;
  currentAudit?: AuditReport | null;
  onRequestPlanned: (request: VerificationRequest, audit: AuditReport) => void;
  onProceedToVault?: () => void;
  isLoading?: boolean;
  onAuditingChange?: (auditing: boolean) => void;
}

export const RequestAuditorView: React.FC<Props> = ({
  currentRequest,
  currentAudit: parentAudit,
  onRequestPlanned,
  onProceedToVault,
  isLoading,
  onAuditingChange,
}) => {
  const [requestText, setRequestText] = useState(
    currentRequest?.rawRequestText || SAMPLE_VERIFICATION_REQUESTS[0].rawRequestText
  );
  const [requesterName, setRequesterName] = useState(
    currentRequest?.requesterName || SAMPLE_VERIFICATION_REQUESTS[0].requesterName || ''
  );
  const [localAudit, setLocalAudit] = useState<AuditReport | null>(parentAudit || null);
  const [auditedText, setAuditedText] = useState<string>(
    currentRequest?.rawRequestText || SAMPLE_VERIFICATION_REQUESTS[0].rawRequestText
  );
  const [isAuditing, setIsAuditing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (currentRequest) {
      setRequestText(currentRequest.rawRequestText);
      setRequesterName(currentRequest.requesterName || '');
      setAuditedText(currentRequest.rawRequestText);
    }
  }, [currentRequest]);

  useEffect(() => {
    if (parentAudit) {
      setLocalAudit(parentAudit);
    }
  }, [parentAudit]);

  const hasAuditedCurrent = Boolean(localAudit && auditedText === requestText.trim());
  const currentAudit = hasAuditedCurrent ? localAudit : null;

  const handleSelectPreset = (preset: VerificationRequest) => {
    setRequestText(preset.rawRequestText);
    setRequesterName(preset.requesterName || '');
    setLocalAudit(null);
    setAuditedText('');
  };

  const handleExecuteAudit = async () => {
    if (!requestText.trim()) return;
    setIsAuditing(true);
    onAuditingChange?.(true);
    try {
      const audit = await runCloudPlanner(requestText);
      setLocalAudit(audit);
      setAuditedText(requestText.trim());
      onRequestPlanned(
        {
          id: `req_${Date.now()}`,
          rawRequestText: requestText,
          requesterName,
          timestamp: Date.now(),
        },
        audit
      );
    } finally {
      setIsAuditing(false);
      onAuditingChange?.(false);
    }
  };

  const handleCopyProposal = () => {
    if (currentAudit?.politeCounterProposal) {
      navigator.clipboard.writeText(currentAudit.politeCounterProposal);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="airlock-card">
      <div className="card-header">
        <div className="card-title-group">
          <div className="step-indicator">1</div>
          <div>
            <h3 className="card-title">Request Auditor & Blind Planner</h3>
            <p className="card-subtitle">Cloud model reads request text ONLY. Never accesses your files.</p>
          </div>
        </div>
      </div>

      <div className="preset-pills-row">
        <span style={{ fontSize: '12px', color: 'var(--text-dim)', alignSelf: 'center' }}>Presets:</span>
        {SAMPLE_VERIFICATION_REQUESTS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className={`btn-preset ${sample.rawRequestText.trim() === requestText.trim() ? 'active' : ''}`}
            onClick={() => handleSelectPreset(sample)}
          >
            {sample.requesterName}
          </button>
        ))}
      </div>

      <textarea
        className="textarea-styled"
        value={requestText}
        onChange={(e) => setRequestText(e.target.value)}
        placeholder="Paste third-party verification demand (landlord, lender, employer)..."
      />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <input
          type="text"
          value={requesterName}
          onChange={(e) => setRequesterName(e.target.value)}
          placeholder="Requester Name (optional)"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '6px',
            padding: '8px 12px',
            color: 'var(--text-main)',
            fontSize: '13px',
            width: '240px',
          }}
        />

        <button
          type="button"
          className="btn-primary"
          onClick={handleExecuteAudit}
          disabled={isAuditing || isLoading || !requestText.trim()}
        >
          <Cpu size={16} />
          {isAuditing ? 'Auditing Request in Cloud...' : 'Audit Request & Plan Extraction'}
        </button>
      </div>

      {isAuditing && (
        <div className="alert-box info" style={{ marginTop: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Cpu size={16} color="var(--color-accent)" />
          <span>Auditing demand text via Cloud Gemini (Firebase AI Logic)... Formulating minimal verification jobs.</span>
        </div>
      )}

      {currentAudit && !isAuditing && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            marginTop: '10px',
            transition: 'opacity 0.2s ease',
          }}
        >
          {currentAudit.scamRedFlags.map((flag, idx) => (
            <div key={idx} className="alert-box danger">
              <ShieldAlert size={20} style={{ flexShrink: 0 }} />
              <div>
                <strong>Security Phishing Warning:</strong>
                <div>{flag}</div>
              </div>
            </div>
          ))}

          {currentAudit.overAskingFlags.map((flag, idx) => (
            <div key={idx} className="alert-box warning">
              <AlertTriangle size={20} style={{ flexShrink: 0 }} />
              <div>
                <strong>Over-Asking Detected:</strong>
                <div>{flag}</div>
              </div>
            </div>
          ))}

          {!currentAudit.isSuspicious && currentAudit.overAskingFlags.length === 0 && (
            <div className="alert-box info">
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              <div>Request evaluated: standard qualification inquiry. Formulating minimal extraction jobs.</div>
            </div>
          )}

          <div style={{ background: 'var(--bg-surface)', padding: '14px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '6px' }}>
              <div>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '0.3px', display: 'block' }}>
                  PRE-DISCLOSURE COUNTER-OFFER (Send to requester before sharing documents)
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-dim)', display: 'block', marginTop: '2px' }}>
                  Airlock drafts this upfront response to decline sending raw bank statements and propose selective disclosure instead. The final attested answer sheet will be generated after extraction in Step 4.
                </span>
              </div>
              <button
                type="button"
                className="btn-preset"
                onClick={handleCopyProposal}
                style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}
              >
                <Copy size={12} />
                {copied ? 'Copied' : 'Copy Counter-Offer'}
              </button>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-main)', fontStyle: 'italic', lineHeight: '1.4', margin: '8px 0 0' }}>
              "{currentAudit.politeCounterProposal}"
            </p>
          </div>

          {onProceedToVault && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
              <button
                type="button"
                className="btn-primary"
                onClick={onProceedToVault}
                disabled={isLoading}
                style={{
                  padding: '9px 18px',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>Proceed to Step 2: Document Vault</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

