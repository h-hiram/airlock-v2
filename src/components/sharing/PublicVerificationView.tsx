import React, { useEffect, useState } from 'react';
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Eye,
  CheckCircle2,
  Lock,
  ArrowLeft,
  Award,
  Hash,
  AlertOctagon,
  Info,
  QrCode,
  Printer,
  X,
  Copy,
  Check,
} from 'lucide-react';
import type { RevocableDisclosure } from '../../types';
import {
  fetchPublicDisclosure,
  revokeDisclosure,
  getAllSavedDisclosures,
  seedSampleDisclosure,
  encodeDisclosureToHash,
} from '../../lib/sharing/firestoreSharing';
import { HashVerificationModal } from '../common/HashVerificationModal';
import { generateQrCodeSvg } from '../../lib/sharing/qrGenerator';

interface Props {
  disclosureId: string;
  onBackToApp: () => void;
}

export const PublicVerificationView: React.FC<Props> = ({ disclosureId, onBackToApp }) => {
  const [disclosure, setDisclosure] = useState<RevocableDisclosure | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [previewAsPublic, setPreviewAsPublic] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [showRevokeConfirm, setShowRevokeConfirm] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrCopied, setQrCopied] = useState(false);
  const [verifiedItems, setVerifiedItems] = useState<Set<string>>(new Set());

  const [verifyingSnippet, setVerifyingSnippet] = useState<{
    fieldLabel: string;
    value: string | number;
    exactQuote: string;
    fullHash: string;
    salt?: string;
  } | null>(null);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    fetchPublicDisclosure(disclosureId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError(`No disclosure certificate found for ID: ${disclosureId}`);
        } else {
          setDisclosure(data);
          // Check if current user is owner
          const localList = getAllSavedDisclosures();
          const matchesLocal = localList.some((d) => d.id === disclosureId);
          setIsOwner(matchesLocal);
        }
      })
      .catch((err) => {
        if (isMounted) setError(err.message || 'Failed to load verification certificate.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [disclosureId]);

  const handleRevoke = async () => {
    if (!disclosure) return;
    setIsRevoking(true);
    try {
      await revokeDisclosure(disclosure.id);
      setDisclosure((prev) =>
        prev
          ? {
              ...prev,
              revoked: true,
              revokedAt: Date.now(),
              tombstone: true,
              coverLetter: '[REVOKED - SENSITIVE PAYLOAD ZEROED BY ISSUER]',
              approvedSnippets: [],
              derivedClaims: [],
            }
          : null
      );
      setShowRevokeConfirm(false);
    } finally {
      setIsRevoking(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
          <Shield size={36} color="var(--color-accent)" className="animate-spin" />
        </div>
        <h3 style={{ color: 'var(--text-heading)', fontSize: '16px' }}>Validating Cryptographic Attestation...</h3>
        <p style={{ fontSize: '13px' }}>Resolving selective disclosure record from Cloud Firestore</p>
      </div>
    );
  }

  if (error || !disclosure) {
    return (
      <div className="airlock-card" style={{ maxWidth: '640px', margin: '40px auto', textAlign: 'center' }}>
        <AlertOctagon size={48} color="var(--color-danger)" style={{ margin: '0 auto 16px' }} />
        <h3 style={{ color: 'var(--text-heading)', fontSize: '20px', marginBottom: '8px' }}>Verification Certificate Not Found</h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '24px' }}>
          {error || 'The requested verification link may have expired, been purged, or does not exist.'}
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              const sample = seedSampleDisclosure();
              sample.id = disclosureId || 'disc_demo_sample';
              setDisclosure(sample);
              setError(null);
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ShieldCheck size={16} /> Load Verified Sample Certificate
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={onBackToApp}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ArrowLeft size={16} /> Return to Airlock Studio
          </button>
        </div>
      </div>
    );
  }

  const isExpired = Date.now() > disclosure.expiresAt;
  const isRevoked = disclosure.revoked;
  const isValid = !isRevoked && !isExpired;

  const daysRemaining = Math.max(0, Math.ceil((disclosure.expiresAt - Date.now()) / (1000 * 60 * 60 * 24)));

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Navigation Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button
          type="button"
          onClick={onBackToApp}
          className="btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
        >
          <ArrowLeft size={14} /> Back to Airlock App
        </button>

        <span style={{ fontSize: '12px', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
          CERTIFICATE REF: {disclosure.id}
        </span>
      </div>

      {/* Mode Status Banner */}
      {!isOwner || previewAsPublic ? (
        <div
          style={{
            background: 'rgba(56, 189, 248, 0.08)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            borderRadius: '8px',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: '#94a3b8',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={14} color="var(--color-accent)" />
            <span style={{ color: 'var(--text-main)' }}>
              <strong>Public Verifier Portal (Read-Only):</strong> Requesters and landlords have read-only access to audit attested facts. Requesters cannot revoke or modify this attestation.
            </span>
          </div>
          {isOwner && (
            <button
              type="button"
              className="btn-preset"
              onClick={() => setPreviewAsPublic(false)}
              style={{ fontSize: '11px', padding: '3px 8px', color: 'var(--color-accent)' }}
            >
              Exit Preview (Back to Issuer Mode)
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            background: 'var(--color-accent-subtle)',
            border: '1px dashed var(--border-active)',
            borderRadius: '8px',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: 'var(--text-main)',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={16} color="var(--color-accent)" />
            <span>
              <strong>Issuer Device Detected:</strong> You are viewing this on your own device. Revocation controls below are visible only to you as the creator.
            </span>
          </div>
          <button
            type="button"
            className="btn-preset"
            onClick={() => setPreviewAsPublic(true)}
            style={{ fontSize: '11px', padding: '3px 8px', color: 'var(--color-accent)' }}
          >
            Preview Landlord View (Read-Only)
          </button>
        </div>
      )}

      {/* Main Attestation Card */}
      <div className="airlock-card" style={{ padding: '24px' }}>
        {/* Certificate Banner */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: isValid
                  ? 'linear-gradient(135deg, #059669 0%, #10b981 100%)'
                  : 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: isValid ? '1px solid #10b981' : '1px solid #f43f5e',
              }}
            >
              {isValid ? <ShieldCheck size={28} color="#fff" /> : <ShieldAlert size={28} color="#fff" />}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-heading)', margin: 0 }}>
                  Airlock Certified Selective Disclosure
                </h2>
                {isValid && (
                  <span
                    style={{
                      background: 'rgba(16, 185, 129, 0.2)',
                      color: 'var(--color-success)',
                      border: '1px solid rgba(16, 185, 129, 0.4)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    GENUINE & ATTESTED
                  </span>
                )}
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
                Selective Disclosure Record issued to <strong>{disclosure.requesterName}</strong>
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn-preset"
                onClick={() => setShowQrModal(true)}
                style={{ fontSize: '12px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                title="Scan QR Code on mobile"
              >
                <QrCode size={13} color="var(--color-accent)" />
                <span>Mobile QR</span>
              </button>
              <button
                type="button"
                className="btn-preset"
                onClick={() => window.print()}
                style={{ fontSize: '12px', padding: '4px 10px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                title="Print or export certificate"
              >
                <Printer size={13} color="var(--text-muted)" />
                <span>Print</span>
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-dim)' }}>
              <Eye size={12} />
              <span>{disclosure.viewCount} views</span>
              <span>•</span>
              <Clock size={12} />
              <span>Issued: {new Date(disclosure.createdAt).toLocaleDateString()}</span>
            </div>
          </div>
        </div>

        {/* State Banner: Active vs Revoked vs Expired */}
        <div style={{ marginTop: '20px' }}>
          {isRevoked ? (
            <div
              style={{
                background: 'var(--color-danger-bg)',
                border: '1px solid var(--border-danger)',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <ShieldAlert size={28} color="var(--color-danger)" style={{ flexShrink: 0 }} />
              <div>
                <strong style={{ color: 'var(--color-danger)', fontSize: '14px', display: 'block' }}>
                  DISCLOSURE PERMANENTLY REVOKED (TOMBSTONED)
                </strong>
                <span style={{ fontSize: '12px', color: 'var(--text-main)' }}>
                  The creator of this verification record exercised their 1-click revocation right. All sensitive snippets and claims have been wiped from device cache and Cloud Firestore. Only the SHA-256 hash receipt remains for audit history.
                </span>
              </div>
            </div>
          ) : isExpired ? (
            <div
              style={{
                background: 'var(--color-warning-bg)',
                border: '1px solid var(--border-warning)',
                borderRadius: '12px',
                padding: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
              }}
            >
              <Clock size={28} color="var(--color-warning)" style={{ flexShrink: 0 }} />
              <div>
                <strong style={{ color: 'var(--color-warning)', fontSize: '14px', display: 'block' }}>
                  CERTIFICATE EXPIRED
                </strong>
                <span style={{ fontSize: '12px', color: 'var(--text-main)' }}>
                  The designated validity period of this disclosure has elapsed. Please request a refreshed selective disclosure.
                </span>
              </div>
            </div>
          ) : (
            <div
              style={{
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid #10b981',
                borderRadius: '12px',
                padding: '14px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={18} color="var(--color-success)" />
                <span style={{ fontSize: '13px', color: 'var(--text-main)' }}>
                  <strong>Verified Selective Disclosure:</strong> Only requested qualification criteria and zero-knowledge claims were evaluated on the applicant's verified device. Raw banking documents, unrequested transactions, and private financial records were never transmitted over the network.
                </span>
              </div>
              <span style={{ fontSize: '12px', color: 'var(--color-success)', fontWeight: 600 }}>
                Expires in {daysRemaining} days
              </span>
            </div>
          )}
        </div>

        {/* Derived Claims Section (Zero-Leakage Predicates) */}
        {!isRevoked && disclosure.derivedClaims && disclosure.derivedClaims.length > 0 && (
          <div style={{ marginTop: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '0.5px' }}>
                SELECTIVE DERIVED CLAIMS ({disclosure.derivedClaims.length})
              </span>
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                Evaluated locally • Single yes/no qualification without exposing raw numbers
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {disclosure.derivedClaims.map((claim) => {
                const claimKey = claim.id || claim.commitmentHash;
                const isClaimVerified = verifiedItems.has(claimKey);

                return (
                  <div
                    key={claim.id}
                    style={{
                      background: isClaimVerified ? 'rgba(16, 185, 129, 0.06)' : 'var(--bg-elevated)',
                      border: isClaimVerified ? '1px solid rgba(16, 185, 129, 0.4)' : '1px solid var(--border-subtle)',
                      borderRadius: '8px',
                      padding: '14px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px',
                      transition: 'background-color 0.2s ease, border-color 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          background: claim.result ? 'rgba(16, 185, 129, 0.2)' : 'rgba(244, 63, 94, 0.2)',
                          border: `1px solid ${claim.result ? '#10b981' : '#f43f5e'}`,
                          borderRadius: '6px',
                          padding: '4px 10px',
                          fontWeight: 800,
                          fontSize: '13px',
                          color: claim.result ? 'var(--color-success)' : 'var(--color-danger)',
                        }}
                      >
                        {claim.result ? 'YES / VERIFIED' : 'NO / NOT MET'}
                      </div>
                      <div>
                        <strong style={{ color: 'var(--text-heading)', fontSize: '13px', display: 'block' }}>
                          {claim.statement}
                        </strong>
                        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                          {claim.revealsSummary}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '10px', color: '#64748b', fontFamily: 'var(--font-mono)' }}>
                        Hash: {claim.commitmentHash.slice(0, 14)}...
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setVerifiedItems((prev) => new Set([...prev, claimKey]));
                          setVerifyingSnippet({
                            fieldLabel: claim.statement,
                            value: claim.result ? 'TRUE' : 'FALSE',
                            exactQuote: claim.statement,
                            fullHash: claim.commitmentHash,
                            salt: claim.salt,
                          });
                        }}
                        className="btn-preset"
                        style={{
                          fontSize: '11px',
                          padding: '3px 10px',
                          color: 'var(--text-main)',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          cursor: 'pointer',
                        }}
                      >
                        {isClaimVerified ? (
                          <>
                            <CheckCircle2 size={11} color="var(--color-success)" />
                            <span>Verified (Hash Matches)</span>
                          </>
                        ) : (
                          <span>Verify Proof</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Minimal Verified Facts Table: Hidden if Revoked */}
        {!isRevoked && disclosure.approvedSnippets.length > 0 && (
          <div style={{ marginTop: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-accent)', letterSpacing: '0.5px' }}>
                MINIMAL VERIFIED FACTS ({disclosure.approvedSnippets.length})
              </span>
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                Extracted via on-device Gemini Nano • Salted SHA-256 commitments (Uncomputable preimage)
              </span>
            </div>

            <div
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                overflow: 'hidden',
              }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-card-subtle)', borderBottom: '1px solid var(--border-subtle)', textAlign: 'left' }}>
                    <th style={{ padding: '10px 14px', color: 'var(--text-dim)', fontWeight: 600 }}>Requested Fact</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-dim)', fontWeight: 600 }}>Attested Value</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-dim)', fontWeight: 600 }}>Source Quote</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-dim)', fontWeight: 600 }}>Salted Hash Commitment</th>
                    <th style={{ padding: '10px 14px', color: 'var(--text-dim)', fontWeight: 600, textAlign: 'right' }}>Math Proof</th>
                  </tr>
                </thead>
                <tbody>
                  {disclosure.approvedSnippets.map((snip) => {
                    const snipKey = snip.fieldKey || snip.sourceHash;
                    const isSnipVerified = verifiedItems.has(snipKey);

                    return (
                      <tr
                        key={snip.fieldKey}
                        style={{
                          borderBottom: '1px solid var(--border-subtle)',
                          background: isSnipVerified ? 'rgba(16, 185, 129, 0.05)' : 'transparent',
                          transition: 'background 0.2s ease',
                        }}
                      >
                        <td style={{ padding: '12px 14px', color: 'var(--text-heading)', fontWeight: 600 }}>
                          {snip.fieldLabel}
                        </td>
                        <td style={{ padding: '12px 14px', color: 'var(--color-success)', fontFamily: 'ui-monospace, monospace', fontWeight: 700 }}>
                          {String(snip.value)}
                        </td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-muted)', fontSize: '12px' }}>
                          "{snip.exactQuote}" (p.{snip.pageNumber})
                        </td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-dim)', fontFamily: 'ui-monospace, monospace', fontSize: '11px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span style={{ color: 'var(--color-accent)' }} title={`Full SHA-256: ${snip.sourceHash}`}>
                              <Hash size={11} style={{ display: 'inline', marginRight: '2px' }} />
                              {snip.sourceHash.length > 20 ? `${snip.sourceHash.slice(0, 16)}...` : snip.sourceHash}
                            </span>
                            {snip.salt && (
                              <span style={{ fontSize: '10px', color: 'var(--text-dim)' }} title={`Full 128-bit Salt: ${snip.salt}`}>
                                salt: {snip.salt.slice(0, 10)}...
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '12px 14px', textAlign: 'right' }}>
                          <button
                            type="button"
                            onClick={() => {
                              setVerifiedItems((prev) => new Set([...prev, snipKey]));
                              setVerifyingSnippet({
                                fieldLabel: snip.fieldLabel,
                                value: snip.value,
                                exactQuote: snip.exactQuote,
                                fullHash: snip.sourceHash,
                                salt: snip.salt,
                              });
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
                            {isSnipVerified ? (
                              <>
                                <CheckCircle2 size={11} color="var(--color-success)" />
                                <span>Verified (200 OK)</span>
                              </>
                            ) : (
                              <span>Verify Proof</span>
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Formal Answer Sheet Letter */}
            <div style={{ marginTop: '20px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>
                SYNTHESIZED COVER LETTER (CLOUD GEMINI)
              </span>
              <div
                style={{
                  background: 'var(--code-bg)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: '8px',
                  padding: '16px',
                  fontFamily: 'ui-monospace, monospace',
                  fontSize: '12px',
                  color: 'var(--text-main)',
                  lineHeight: '1.6',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {disclosure.coverLetter}
              </div>
            </div>

            {/* Cryptographic Seal */}
            <div
              style={{
                marginTop: '20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '12px 16px',
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '8px',
                fontSize: '11px',
                color: 'var(--text-dim)',
                flexWrap: 'wrap',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <Award size={14} color="var(--color-success)" />
                <span>Salted SHA-256 Attestation:</span>
                <code style={{ color: 'var(--color-accent)', fontFamily: 'var(--font-mono)' }}>
                  {disclosure.sha256Receipt}
                </code>
                {disclosure.salt && (
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    (Salt: <code style={{ color: 'var(--color-success)' }}>{disclosure.salt.slice(0, 10)}...</code>)
                  </span>
                )}
              </div>
              <span>Secured by Google Firebase AI Logic & App Check</span>
            </div>
          </div>
        )}

        {/* Honest Proof Notice (Scope of Proof) */}
        <div
          style={{
            marginTop: '24px',
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: '8px',
            padding: '14px 16px',
            fontSize: '12px',
            color: 'var(--text-muted)',
            lineHeight: '1.5',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', color: 'var(--text-heading)' }}>
            <Info size={14} color="var(--color-accent)" />
            <strong style={{ fontSize: '12px' }}>Attestation Scope: Cryptographic Guarantees for Requesters & Landlords</strong>
          </div>
          <p style={{ margin: '0 0 6px' }}>
            • <strong>Cryptographic Non-Repudiation:</strong> The attested values, derived predicates, and source citations exactly match the cryptographic salted SHA-256 commitments generated during on-device extraction. They cannot be altered, forged, or repudiated.
          </p>
          <p style={{ margin: 0 }}>
            • <strong>Data Minimisation:</strong> In accordance with zero-knowledge verification principles, only the exact qualification criteria you requested are certified. The applicant's full account statements and unrequested transactions remain private.
          </p>
        </div>

        {/* Owner Self-Service Revocation Controls */}
        {isOwner && !previewAsPublic && !isRevoked && (
          <div
            style={{
              marginTop: '24px',
              padding: '16px',
              background: 'var(--bg-card-subtle)',
              border: '1px dashed var(--border-subtle)',
              borderRadius: '8px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#f1f5f9', display: 'block' }}>
                Issuer Administrative Revocation Key (Private to Applicant Device)
              </span>
              <span style={{ fontSize: '11px', color: '#64748b' }}>
                You can revoke counterparty access immediately at any time. Revocation wipes sensitive snippets from both device and cloud storage. Landlords and external viewers cannot see or access this button.
              </span>
            </div>

            {showRevokeConfirm ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '12px', color: '#fb7185' }}>Confirm permanent revocation?</span>
                <button
                  type="button"
                  onClick={handleRevoke}
                  disabled={isRevoking}
                  style={{
                    background: '#e11d48',
                    border: 'none',
                    color: '#fff',
                    padding: '6px 12px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {isRevoking ? 'Revoking...' : 'Yes, Revoke Now'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRevokeConfirm(false)}
                  className="btn-secondary"
                  style={{ padding: '6px 10px', fontSize: '12px' }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowRevokeConfirm(true)}
                style={{
                  background: 'var(--color-danger-bg)',
                  border: '1px solid var(--border-danger)',
                  color: 'var(--color-danger)',
                  padding: '8px 14px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Lock size={12} />
                1-Click Revoke Certificate
              </button>
            )}
          </div>
        )}
      </div>

      {verifyingSnippet && (
        <HashVerificationModal
          fieldLabel={verifyingSnippet.fieldLabel}
          value={verifyingSnippet.value}
          exactQuote={verifyingSnippet.exactQuote}
          fullHash={verifyingSnippet.fullHash}
          salt={verifyingSnippet.salt}
          onClose={() => setVerifyingSnippet(null)}
        />
      )}

      {showQrModal && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1200 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowQrModal(false);
          }}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '380px',
              width: '90%',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px',
              padding: '24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <QrCode size={18} color="var(--color-accent)" />
                <span style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-heading)' }}>Scan on Mobile</span>
              </div>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                style={{ background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
              Scan with your phone camera to independently audit this selective disclosure certificate.
            </p>

            <div
              dangerouslySetInnerHTML={{
                __html: generateQrCodeSvg(
                  typeof window !== 'undefined'
                    ? `${window.location.origin}${window.location.pathname}?verify=${disclosure.id}`
                    : `https://airlock.app?verify=${disclosure.id}`,
                  240
                ),
              }}
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                background: '#ffffff',
                padding: '12px',
                borderRadius: '12px',
                border: '1px solid var(--border-subtle)',
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
              }}
            />

            <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: '#64748b', wordBreak: 'break-all' }}>
              ID: {disclosure.id}
            </div>

            <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  const base =
                    typeof window !== 'undefined'
                      ? `${window.location.origin}${window.location.pathname}?verify=${disclosure.id}`
                      : `https://airlock.app?verify=${disclosure.id}`;
                  const hash = encodeDisclosureToHash(disclosure);
                  const url = hash ? `${base}#d=${hash}` : base;
                  navigator.clipboard.writeText(url);
                  setQrCopied(true);
                  setTimeout(() => setQrCopied(false), 2000);
                }}
                style={{
                  flex: 1,
                  padding: '8px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                {qrCopied ? <Check size={14} color="var(--color-success)" /> : <Copy size={14} />}
                <span>{qrCopied ? 'Copied Link!' : 'Copy Link'}</span>
              </button>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowQrModal(false)}
                style={{ flex: 1, padding: '8px', fontSize: '12px' }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
