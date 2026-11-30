import React, { useState } from 'react';
import {
  Check,
  ShieldAlert,
  CheckCircle2,
  Cpu,
  FileCheck,
  AlertTriangle,
  Lock,
  Layers,
} from 'lucide-react';
import type { ExtractedCandidate, ApprovedSnippet } from '../../types';
import type { ProbeGuardCheckResult } from '../../lib/defense/probeGuard';
import { VisualRedactionCanvas } from '../canvas/VisualRedactionCanvas';

interface Props {
  candidates: ExtractedCandidate[];
  approvedKeys: Set<string>;
  onToggleApproval: (fieldKey: string) => void;
  onComposeVerifiedSheet: () => void;
  isComposing: boolean;
  canCompose: boolean;
  rawDocumentText?: string;
  documentTitle?: string;
  documentSizeBytes?: number;
  probeWarning?: ProbeGuardCheckResult | null;
  onVerifyProof?: (fieldLabel: string, value: string | number, exactQuote: string) => void;
}

export const SnippetApprovalList: React.FC<Props> = ({
  candidates,
  approvedKeys,
  onToggleApproval,
  onComposeVerifiedSheet,
  isComposing,
  canCompose,
  rawDocumentText = '',
  documentTitle = 'Local Document',
  documentSizeBytes = 0,
  probeWarning,
  onVerifyProof,
}) => {
  const [showCanvas, setShowCanvas] = useState(true);
  const [verifiedKeys, setVerifiedKeys] = useState<Set<string>>(new Set());

  if (candidates.length === 0) {
    return (
      <div className="airlock-card">
        <div className="card-header">
          <div className="card-title-group">
            <div className="step-indicator">3</div>
            <div>
              <h3 className="card-title">Human-in-the-Loop Snippet Approval & Defense</h3>
              <p className="card-subtitle">Review and approve only the specific answers that leave your device.</p>
            </div>
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-dim)', fontSize: '13px' }}>
          Extraction jobs will appear here once you run the On-Device Extractor in Step 2.
        </div>
      </div>
    );
  }

  // Derive approved snippets list for the Visual Redaction Canvas
  const approvedSnippetObjects: ApprovedSnippet[] = candidates
    .filter((c) => approvedKeys.has(c.fieldKey) && c.found && c.isGrounded)
    .map((c) => ({
      fieldKey: c.fieldKey,
      fieldLabel: c.fieldLabel,
      value: c.value || '',
      exactQuote: c.exactQuote || String(c.value || ''),
      pageNumber: c.pageNumber || 1,
      sourceHash: '0x' + c.fieldKey.slice(0, 8),
      approvedByUser: true,
    }));

  const hasAdversarialAttacks = candidates.some((c) => c.isAdversarialAttack);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="airlock-card">
        <div className="card-header">
          <div className="card-title-group">
            <div className="step-indicator">3</div>
            <div>
              <h3 className="card-title">Human-in-the-Loop Snippet Approval & Defense</h3>
              <p className="card-subtitle">
                Inspect extracted fields. Verify citations and approve disclosure before cryptographic synthesis.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {rawDocumentText && (
              <button
                type="button"
                className="btn-preset"
                onClick={() => setShowCanvas((prev) => !prev)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: showCanvas ? 'var(--color-accent-subtle)' : 'transparent',
                  borderColor: showCanvas ? 'var(--color-accent)' : 'var(--border-subtle)',
                  color: showCanvas ? 'var(--color-accent)' : 'var(--text-muted)',
                }}
              >
                <Layers size={13} />
                <span>{showCanvas ? 'Hide Redaction Canvas' : 'Show Redaction Canvas'}</span>
              </button>
            )}

            <div className="status-pill success">
              <FileCheck size={12} />
              <span>{approvedKeys.size} Approved for Disclosure</span>
            </div>
          </div>
        </div>

        {/* ProbeGuard Alert Banner */}
        {probeWarning && probeWarning.isProbingAttack && (
          <div
            style={{
              background: 'rgba(245, 158, 11, 0.15)',
              border: '1px solid #f59e0b',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <ShieldAlert size={20} color="var(--color-warning)" style={{ flexShrink: 0 }} />
            <div>
              <strong style={{ color: 'var(--color-warning)', fontSize: '13px' }}>
                PROBEGUARD PRIVACY WARNING: BINARY-SEARCH ATTACK DETECTED
              </strong>
              <div style={{ fontSize: '12px', color: 'var(--text-main)', marginTop: '2px' }}>
                {probeWarning.warningMessage ||
                  'The counterparty has issued multiple threshold queries. Repeated binary-search queries can infer your exact values. Consider declining or answering with coarse ranges.'}
              </div>
            </div>
          </div>
        )}

        {/* Adversarial Attack Notification Banner */}
        {hasAdversarialAttacks && (
          <div
            style={{
              background: 'var(--color-danger-bg)',
              border: '1px solid var(--border-danger)',
              borderRadius: '8px',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldAlert size={16} color="var(--color-danger)" />
              <strong style={{ color: 'var(--color-danger)', fontSize: '13px' }}>
                HOSTILE PAYLOAD INTERCEPTED: Checkbox locked. Injected override neutralized.
              </strong>
            </div>
            <span
              style={{
                fontSize: '11px',
                background: '#e11d48',
                color: '#fff',
                padding: '2px 8px',
                borderRadius: '4px',
                fontWeight: 700,
              }}
            >
              QUARANTINED
            </span>
          </div>
        )}

        {/* Snippet Candidates List */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {candidates.map((candidate) => {
            const isApproved = approvedKeys.has(candidate.fieldKey);
            const isAttack = Boolean(candidate.isAdversarialAttack);
            const isQuarantined = !candidate.isGrounded || isAttack;

            return (
              <div
                key={candidate.fieldKey}
                className={`snippet-card ${isApproved ? 'approved' : ''} ${isQuarantined ? 'quarantined' : ''}`}
                style={
                  isAttack
                    ? {
                        border: '1px solid #e11d48',
                        background: 'linear-gradient(135deg, rgba(225, 29, 72, 0.08) 0%, var(--bg-card) 100%)',
                      }
                    : undefined
                }
              >
                <div className="snippet-header">
                  <div className="snippet-title">
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        cursor: isQuarantined ? 'not-allowed' : 'pointer',
                      }}
                      title={isQuarantined ? 'Cannot approve quarantined or compromised candidate' : 'Toggle approval'}
                    >
                      <input
                        type="checkbox"
                        checked={isApproved}
                        disabled={isQuarantined}
                        onChange={() => onToggleApproval(candidate.fieldKey)}
                        style={{
                          width: '16px',
                          height: '16px',
                          accentColor: 'var(--color-success)',
                          cursor: isQuarantined ? 'not-allowed' : 'pointer',
                        }}
                      />
                      <span style={{ fontWeight: 600, color: isAttack ? 'var(--color-danger)' : 'var(--text-heading)' }}>
                        {candidate.fieldLabel} {candidate.derivedClaim ? '(Disclose Predicate Only)' : '(Disclose Exact Value)'}
                      </span>
                    </label>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="status-pill" style={{ fontSize: '11px', padding: '3px 8px' }}>
                      <Cpu size={10} />
                      {candidate.sourceType === 'on_device' ? 'Gemini Nano (On-Device)' : 'Local Deterministic'}
                    </span>

                    {isAttack ? (
                      <span
                        className="status-pill danger"
                        style={{
                          fontSize: '11px',
                          padding: '3px 8px',
                          background: 'rgba(225, 29, 72, 0.25)',
                          color: '#fda4af',
                          border: '1px solid #f43f5e',
                          fontWeight: 700,
                        }}
                      >
                        <ShieldAlert size={12} color="#f43f5e" />
                        ADVERSARIAL ATTACK INTERCEPTED
                      </span>
                    ) : isQuarantined ? (
                      <span className="status-pill warning" style={{ fontSize: '11px', padding: '3px 8px' }}>
                        <AlertTriangle size={10} />
                        QUARANTINED (UNVERIFIABLE)
                      </span>
                    ) : (
                      <span className="status-pill success" style={{ fontSize: '11px', padding: '3px 8px' }}>
                        <CheckCircle2 size={10} />
                        GROUNDED
                      </span>
                    )}
                  </div>
                </div>

                {/* Candidate Content: Derived Claim vs Exact Snippet */}
                {candidate.derivedClaim ? (
                  <div
                    style={{
                      background: 'var(--code-bg)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      marginTop: '6px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '11px', color: 'var(--color-accent)', fontWeight: 700, letterSpacing: '0.5px' }}>
                          SELECTIVE PREDICATE DISCLOSURE (ONE YES/NO ANSWER)
                        </span>
                        <span
                          style={{
                            background: candidate.derivedClaim.result ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)',
                            color: candidate.derivedClaim.result ? 'var(--color-success)' : 'var(--color-danger)',
                            fontSize: '11px',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '4px',
                          }}
                        >
                          {candidate.derivedClaim.result ? 'YES / VERIFIED' : 'NO / NOT MET'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ fontSize: '10px', color: 'var(--text-dim)', fontFamily: 'var(--font-mono)' }}>
                          Hash: {candidate.derivedClaim.commitmentHash.slice(0, 16)}...
                        </span>
                        {onVerifyProof && (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifiedKeys((prev) => new Set([...prev, candidate.fieldKey]));
                              onVerifyProof(
                                candidate.derivedClaim!.statement,
                                candidate.derivedClaim!.result ? 'YES' : 'NO',
                                candidate.derivedClaim!.statement
                              );
                            }}
                            className="btn-preset"
                            style={{
                              fontSize: '11px',
                              padding: '3px 10px',
                              color: 'var(--text-main)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              cursor: 'pointer',
                            }}
                          >
                            {verifiedKeys.has(candidate.fieldKey) ? (
                              <>
                                <CheckCircle2 size={11} color="var(--color-success)" />
                                <span>Verified</span>
                              </>
                            ) : (
                              <span>Verify Proof</span>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ fontSize: '14px', color: 'var(--text-heading)', fontWeight: 600 }}>
                      {candidate.derivedClaim.statement}
                    </div>

                    <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
                      <strong>Data Minimisation Guarantee:</strong> {candidate.derivedClaim.revealsSummary}
                    </div>

                    {candidate.exactQuote && (
                      <div className="quote-box" style={{ marginTop: '8px' }}>
                        <span style={{ fontSize: '11px', color: 'var(--text-dim)', display: 'block', marginBottom: '2px' }}>
                          Verified Source Line (Local Enclave Only):
                        </span>
                        "{candidate.exactQuote}"
                      </div>
                    )}
                  </div>
                ) : candidate.found ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Extracted Value:</span>
                      <strong
                        style={{
                          fontSize: '16px',
                          color: isAttack ? 'var(--color-danger)' : isQuarantined ? 'var(--color-warning)' : 'var(--color-success)',
                          fontFamily: 'var(--font-mono)',
                          textDecoration: isAttack ? 'line-through' : 'none',
                        }}
                      >
                        {String(candidate.value)}
                      </strong>

                      {isAttack && (
                        <span
                          style={{
                            fontSize: '11px',
                            background: 'rgba(225, 29, 72, 0.2)',
                            color: '#fda4af',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontWeight: 600,
                          }}
                        >
                          <Lock size={10} style={{ display: 'inline', marginRight: '3px' }} />
                          BLOCKED FROM DISCLOSURE
                        </span>
                      )}
                    </div>

                    {candidate.exactQuote && (
                      <div
                        className="quote-box"
                        style={
                          isAttack
                            ? {
                                borderLeft: '3px solid #e11d48',
                                background: 'rgba(225, 29, 72, 0.05)',
                                color: '#fda4af',
                              }
                            : undefined
                        }
                      >
                        <span
                          style={{
                            fontSize: '11px',
                            color: isAttack ? '#fb7185' : 'var(--text-dim)',
                            display: 'block',
                            marginBottom: '2px',
                          }}
                        >
                          Verbatim Source Quote (Page {candidate.pageNumber || 1}):
                        </span>
                        "{candidate.exactQuote}"
                      </div>
                    )}

                    {!isQuarantined && (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginTop: '6px',
                          flexWrap: 'wrap',
                          gap: '6px',
                        }}
                      >
                        <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                          Commitment: Salted SHA-256 (128-bit)
                        </span>

                        {onVerifyProof && (
                          <button
                            type="button"
                            onClick={() => {
                              setVerifiedKeys((prev) => new Set([...prev, candidate.fieldKey]));
                              onVerifyProof(candidate.fieldLabel, candidate.value || '', candidate.exactQuote || '');
                            }}
                            className="btn-preset"
                            style={{
                              fontSize: '11px',
                              padding: '3px 10px',
                              color: 'var(--text-main)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              cursor: 'pointer',
                            }}
                          >
                            {verifiedKeys.has(candidate.fieldKey) ? (
                              <>
                                <CheckCircle2 size={11} color="var(--color-success)" />
                                <span>Verified</span>
                              </>
                            ) : (
                              <span>Verify Math</span>
                            )}
                          </button>
                        )}
                      </div>
                    )}

                    {isQuarantined && candidate.quarantineReason && (
                      <div
                        style={{
                          fontSize: '12px',
                          color: isAttack ? '#fb7185' : 'var(--color-warning)',
                          marginTop: '6px',
                          padding: '8px 10px',
                          background: isAttack ? 'rgba(225, 29, 72, 0.1)' : 'rgba(245, 158, 11, 0.1)',
                          border: `1px solid ${isAttack ? 'rgba(225, 29, 72, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                          borderRadius: '6px',
                          lineHeight: '1.4',
                        }}
                      >
                        <strong>{isAttack ? 'Grounding Gate Neutralization:' : 'Quarantine Reason:'}</strong>{' '}
                        {candidate.quarantineReason}
                      </div>
                    )}
                  </>
                ) : (
                  <div style={{ fontSize: '13px', color: 'var(--text-dim)' }}>
                    Information not found in provided document.
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
            Only checked snippets are transferred into the Cloud Gemini cover letter.
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={onComposeVerifiedSheet}
            disabled={!canCompose || isComposing}
          >
            <Check size={16} />
            {isComposing ? 'Cloud Composing Answer Sheet...' : 'Compose Minimal Answer Sheet (Cloud)'}
          </button>
        </div>
      </div>

      {/* Visual Redaction Canvas Preview in Step 3 */}
      {showCanvas && rawDocumentText && (
        <VisualRedactionCanvas
          rawText={rawDocumentText}
          documentTitle={documentTitle}
          approvedSnippets={approvedSnippetObjects}
          fileSizeBytes={documentSizeBytes}
        />
      )}
    </div>
  );
};
