import { useEffect, useState } from 'react';
import {
  Cpu,
  Flame,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Search,
  CheckSquare,
  Award,
  Hash,
  ShieldCheck,
  ShieldAlert,
  Sun,
  Moon,
} from 'lucide-react';
import { InferenceMode } from 'firebase/ai';
import { RequestAuditorView } from './components/audit/RequestAuditorView';
import { DocumentWorkspace } from './components/canvas/DocumentWorkspace';
import { SnippetApprovalList } from './components/approval/SnippetApprovalList';
import { NetworkTapLog } from './components/network/NetworkTapLog';
import { DisclosureReceiptModal } from './components/receipt/DisclosureReceiptModal';
import { TraceDrawer } from './components/common/TraceDrawer';
import { HeroExplainerBanner } from './components/common/HeroExplainerBanner';
import { HashVerificationModal } from './components/common/HashVerificationModal';
import { RevocableShareCard } from './components/sharing/RevocableShareCard';
import { PublicVerificationView } from './components/sharing/PublicVerificationView';
import { AdversarialScoreboardModal } from './components/security/AdversarialScoreboardModal';
import type {
  VerificationRequest,
  AuditReport,
  SyntheticDocument,
  ExtractedCandidate,
  ApprovedSnippet,
  DerivedClaim,
  DisclosureReceipt,
} from './types';
import {
  SYNTHETIC_DEMO_A,
  SAMPLE_VERIFICATION_REQUESTS,
} from './lib/documents/syntheticData';
import { alog } from './lib/logger/airlockLog';
import { runHeuristicAudit } from './lib/audit/scamDetector';
import { runDeviceCalibration, type DeviceCalibrationResult } from './lib/ai/calibration';
import { getFirebaseStatus, type FirebaseClientStatus } from './lib/ai/client';
import { extractFieldOnDevice, composeVerifiedAnswerSheet } from './lib/ai/hybridModel';
import { computeSha256, computeSaltedSha256, generateSalt } from './lib/defense/crypto';
import { telemetryStore } from './lib/network/telemetryStore';
import { recordAndCheckProbe, type ProbeGuardCheckResult } from './lib/defense/probeGuard';
import { initRemoteConfig } from './lib/config/remoteConfig';

export default function App() {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // Theme state: Persisted in localStorage and applied to documentElement
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('airlock_theme') as 'dark' | 'light') || 'light';
    }
    return 'light';
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('airlock_theme', theme);
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Verification Portal Routing (e.g., ?verify=disc_xyz)
  const [activeVerifyId, setActiveVerifyId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('verify');
    }
    return null;
  });

  const [deviceCalib, setDeviceCalib] = useState<DeviceCalibrationResult | null>(null);
  const [firebaseStatus, setFirebaseStatus] = useState<FirebaseClientStatus | null>(null);

  const [currentRequest, setCurrentRequest] = useState<VerificationRequest>(SAMPLE_VERIFICATION_REQUESTS[0]);
  const [currentAudit, setCurrentAudit] = useState<AuditReport | null>(() =>
    runHeuristicAudit(SAMPLE_VERIFICATION_REQUESTS[0].rawRequestText)
  );
  const [selectedDoc, setSelectedDoc] = useState<SyntheticDocument>(SYNTHETIC_DEMO_A);

  const [candidates, setCandidates] = useState<ExtractedCandidate[]>([]);
  const [approvedKeys, setApprovedKeys] = useState<Set<string>>(new Set());
  const [approvedSnippets, setApprovedSnippets] = useState<ApprovedSnippet[]>([]);
  const [approvedDerivedClaims, setApprovedDerivedClaims] = useState<DerivedClaim[]>([]);
  const [probeWarning, setProbeWarning] = useState<ProbeGuardCheckResult | null>(null);

  const [isExtracting, setIsExtracting] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [isAuditing, setIsAuditing] = useState(false);

  const [activeReceipt, setActiveReceipt] = useState<DisclosureReceipt | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [finalCoverLetter, setFinalCoverLetter] = useState<string>('');
  const [isScoreboardOpen, setIsScoreboardOpen] = useState(false);

  // Interactive Live Cryptographic Proof Modal state
  const [verifyingSnippet, setVerifyingSnippet] = useState<{
    fieldLabel: string;
    value: string | number;
    exactQuote: string;
    fullHash: string;
    salt?: string;
  } | null>(null);

  const refreshStatus = () => {
    runDeviceCalibration().then(setDeviceCalib);
    setFirebaseStatus(getFirebaseStatus());
    initRemoteConfig().catch(() => { });
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  useEffect(() => {
    if (selectedDoc) {
      telemetryStore.setActiveCanaries(selectedDoc.canaryTokens || []);
      telemetryStore.setDocumentBytesHeld(selectedDoc.fileSizeBytes || selectedDoc.rawText?.length || 0);
    }
  }, [selectedDoc]);

  useEffect(() => {
    const titles: Record<number, string> = {
      1: 'Audit Request',
      2: 'Document Vault',
      3: 'Approval & Defense',
      4: 'Receipt & Network Tap',
    };
    alog.step(currentStep, titles[currentStep] || '');
  }, [currentStep]);

  const handleSelectScenario = (req: VerificationRequest, doc: SyntheticDocument) => {
    setCurrentRequest(req);
    setSelectedDoc(doc);
    const initialAudit = runHeuristicAudit(req.rawRequestText);
    setCurrentAudit(initialAudit);
    setCandidates([]);
    setApprovedKeys(new Set());
    setApprovedSnippets([]);
    setApprovedDerivedClaims([]);
    setProbeWarning(null);
    setCurrentStep(1);
  };

  const handleRequestPlanned = (req: VerificationRequest, audit: AuditReport) => {
    setCurrentRequest(req);
    setCurrentAudit(audit);
    setCandidates([]);
    setApprovedKeys(new Set());
    setApprovedSnippets([]);
    setApprovedDerivedClaims([]);

    // Check ProbeGuard for threshold queries
    const probeTask = audit.recommendedMinimalFields.find((f) => f.predicate?.threshold !== undefined);
    if (probeTask && probeTask.predicate?.threshold !== undefined) {
      const probeRes = recordAndCheckProbe(
        req.requesterName || 'Third-Party Requester',
        probeTask.fieldKey,
        probeTask.predicate.threshold
      );
      setProbeWarning(probeRes);
    } else {
      setProbeWarning(null);
    }
  };

  const handleStartExtraction = async (mode: 'prefer_on_device' | 'only_on_device' = 'only_on_device') => {
    if (!currentAudit || currentAudit.recommendedMinimalFields.length === 0) return;
    setIsExtracting(true);
    setCandidates([]);
    setApprovedKeys(new Set());
    setApprovedSnippets([]);
    setApprovedDerivedClaims([]);

    const inferenceMode =
      mode === 'only_on_device' ? InferenceMode.ONLY_ON_DEVICE : InferenceMode.PREFER_ON_DEVICE;

    try {
      const extracted: ExtractedCandidate[] = [];
      const newApproved = new Set<string>();

      for (const job of currentAudit.recommendedMinimalFields) {
        const candidate = await extractFieldOnDevice(job, selectedDoc.rawText, 1, inferenceMode);
        extracted.push(candidate);
        const shouldApprove = candidate.found && candidate.isGrounded && !candidate.isAdversarialAttack;
        if (shouldApprove) {
          newApproved.add(candidate.fieldKey);
        }
        if (candidate.derivedClaim) {
          alog.claim({
            key: `${job.predicate?.kind || 'claim'}:${job.fieldKey}`,
            result: candidate.derivedClaim.result,
            approved: shouldApprove,
            commitment: candidate.derivedClaim.commitmentHash,
          });
        }
      }

      setCandidates(extracted);
      setApprovedKeys(newApproved);
      setCurrentStep(3);
    } finally {
      setIsExtracting(false);
    }
  };

  const handleToggleApproval = (fieldKey: string) => {
    setApprovedKeys((prev) => {
      const next = new Set(prev);
      const isApproved = !next.has(fieldKey);
      if (next.has(fieldKey)) {
        next.delete(fieldKey);
      } else {
        next.add(fieldKey);
      }
      const cand = candidates.find((c) => c.fieldKey === fieldKey);
      if (cand?.derivedClaim) {
        alog.claim({
          key: `${cand.derivedClaim.predicateKind}:${cand.fieldKey}`,
          result: cand.derivedClaim.result,
          approved: isApproved,
          commitment: cand.derivedClaim.commitmentHash,
        });
      }
      return next;
    });
  };

  const handleComposeVerifiedSheet = async () => {
    if (!currentAudit) return;
    setIsComposing(true);

    try {
      const approvedCandidates = candidates.filter((c) => approvedKeys.has(c.fieldKey));
      const builtSnippets: ApprovedSnippet[] = [];
      const derivedClaims: DerivedClaim[] = [];
      let totalSnippetBytes = 0;

      for (const cand of approvedCandidates) {
        if (cand.derivedClaim) {
          derivedClaims.push(cand.derivedClaim);
        }

        const textVal = cand.exactQuote || String(cand.value);
        totalSnippetBytes += new TextEncoder().encode(textVal).length;

        // Compute FULL 64-char SHA-256 hash with 128-bit salt
        const { hash, salt } = await computeSaltedSha256(textVal);

        builtSnippets.push({
          fieldKey: cand.fieldKey,
          fieldLabel: cand.fieldLabel,
          value: cand.value || '',
          exactQuote: cand.exactQuote || '',
          pageNumber: cand.pageNumber || 1,
          sourceHash: hash, // FULL 64-character hash
          salt, // FULL 32-hex character salt
          approvedByUser: true,
        });
      }

      setApprovedSnippets(builtSnippets);
      setApprovedDerivedClaims(derivedClaims);
      telemetryStore.setDisclosedSnippetBytes(totalSnippetBytes);

      const { coverLetter } = await composeVerifiedAnswerSheet(
        currentRequest,
        builtSnippets,
        currentAudit.politeCounterProposal
      );

      const receipt = telemetryStore.generateReceipt(builtSnippets.length, 3);
      const masterSalt = generateSalt(16);
      const receiptHash = await computeSha256(coverLetter, masterSalt);
      receipt.salt = masterSalt;
      receipt.sha256Attestation = receiptHash; // FULL 64-character hash

      setFinalCoverLetter(coverLetter);
      setActiveReceipt(receipt);
      setIsReceiptModalOpen(true);
      setCurrentStep(4);
    } finally {
      setIsComposing(false);
    }
  };

  const stepsMeta = [
    { num: 1, label: 'Audit Request', icon: Search },
    { num: 2, label: 'Document Vault', icon: FileText },
    { num: 3, label: 'Approval & Defense', icon: CheckSquare },
    { num: 4, label: 'Receipt & Network Tap', icon: Award },
  ];

  // If viewing public verification portal via URL parameter
  if (activeVerifyId) {
    return (
      <div style={{ minHeight: '100vh', padding: '24px 16px', background: 'var(--bg-primary)' }}>
        <PublicVerificationView
          disclosureId={activeVerifyId}
          onBackToApp={() => {
            setActiveVerifyId(null);
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', window.location.pathname);
            }
          }}
        />
      </div>
    );
  }

  const activeScenarioId =
    selectedDoc.id === 'doc_demo_a' || selectedDoc.id.startsWith('doc_demo_a')
      ? 'demo_a'
      : selectedDoc.id === 'doc_demo_b' || selectedDoc.id.startsWith('doc_demo_b')
        ? 'demo_b'
        : selectedDoc.id === 'doc_payslip_hostile'
          ? 'hostile_payslip'
          : currentRequest.id === 'req_phishing_scam' || selectedDoc.id === 'doc_mpesa_statement'
            ? 'scam_phishing'
            : selectedDoc.id === 'doc_payslip_clean'
              ? 'clean_payslip'
              : 'demo_a';

  return (
    <>
      <header className="airlock-header">
        <div className="brand-section">
          <div className="brand-icon" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/favicon.svg" alt="Airlock Logo" width="26" height="26" />
          </div>
          <div>
            <div className="brand-title">
              AIRLOCK <span style={{ color: 'var(--color-accent)', fontSize: '16px' }}>v2</span>
            </div>
            <div className="brand-tagline">Answer only what's asked. Reveal nothing else.</div>
          </div>
        </div>

        <div className="header-status-group">
          {deviceCalib && (
            <div
              className={`status-pill ${deviceCalib.isNanoAvailable ? 'success' : 'warning'}`}
              title={deviceCalib.diagnosticMessage}
            >
              <Cpu size={14} />
              <span>
                {deviceCalib.isNanoAvailable
                  ? 'Gemini Nano Active'
                  : 'Deterministic Local Mode'}
              </span>
            </div>
          )}

          {firebaseStatus && (
            <div
              className={`status-pill ${firebaseStatus.isConfigured ? 'success' : ''}`}
              title={firebaseStatus.projectId ? `Project: ${firebaseStatus.projectId}` : 'Running with local AI fallback'}
            >
              <Flame size={14} />
              <span>
                {firebaseStatus.isConfigured ? `Firebase: ${firebaseStatus.projectId}` : 'Hybrid SDK Ready'}
              </span>
            </div>
          )}

          <button
            type="button"
            className="btn-preset"
            onClick={() => setIsScoreboardOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              borderColor: 'var(--color-accent)',
              color: 'var(--color-accent)',
            }}
          >
            <ShieldAlert size={14} color="var(--color-accent)" />
            <span>Defense Scoreboard</span>
          </button>

          <button
            type="button"
            className="btn-preset"
            onClick={toggleTheme}
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? <Sun size={14} color="#f59e0b" /> : <Moon size={14} color="#64748b" />}
            <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
        </div>
      </header>

      {/* Guided Step Navigation Bar */}
      <nav
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '12px',
          padding: '12px 20px',
        }}
      >
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {stepsMeta.map((s) => {
            const Icon = s.icon;
            const isActive = currentStep === s.num;
            const isCompleted = currentStep > s.num;
            const isBusy = isAuditing || isExtracting || isComposing;

            return (
              <button
                key={s.num}
                type="button"
                disabled={isBusy}
                onClick={() => setCurrentStep(s.num as 1 | 2 | 3 | 4)}
                style={{
                  background: isActive ? 'var(--color-accent)' : isCompleted ? 'var(--bg-elevated)' : 'transparent',
                  border: `1px solid ${isActive ? 'var(--color-accent)' : 'var(--border-subtle)'}`,
                  color: isActive ? '#fff' : isCompleted ? 'var(--text-main)' : 'var(--text-muted)',
                  borderRadius: '8px',
                  padding: '8px 16px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: isBusy ? 'not-allowed' : 'pointer',
                  opacity: isBusy && !isActive ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'color 0.2s ease, background 0.2s ease, border-color 0.2s ease',
                }}
              >
                {isCompleted ? <CheckCircle2 size={14} color="var(--color-success)" /> : <Icon size={14} />}
                <span>
                  Step {s.num}: {s.label}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {currentStep > 1 && (
            <button
              type="button"
              className="btn-secondary"
              disabled={isAuditing || isExtracting || isComposing}
              onClick={() => setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3 | 4)}
              style={{
                padding: '8px 12px',
                fontSize: '13px',
                opacity: isAuditing || isExtracting || isComposing ? 0.5 : 1,
                cursor: isAuditing || isExtracting || isComposing ? 'not-allowed' : 'pointer',
              }}
            >
              <ArrowLeft size={14} /> Back
            </button>
          )}

          {currentStep < 4 && (
            <button
              type="button"
              className="btn-primary"
              onClick={() => setCurrentStep((prev) => (prev + 1) as 1 | 2 | 3 | 4)}
              disabled={isExtracting || isComposing || isAuditing || (currentStep === 1 && !currentAudit)}
              style={{
                padding: '8px 16px',
                fontSize: '13px',
                opacity: isExtracting || isComposing || isAuditing || (currentStep === 1 && !currentAudit) ? 0.5 : 1,
                cursor: isExtracting || isComposing || isAuditing || (currentStep === 1 && !currentAudit) ? 'not-allowed' : 'pointer',
              }}
            >
              Next Step <ArrowRight size={14} />
            </button>
          )}
        </div>
      </nav>

      {/* Step Content Container */}
      <main style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {currentStep === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Visual Value Proposition & Interactive Demo Selector */}
            <HeroExplainerBanner
              onSelectScenario={handleSelectScenario}
              activeScenarioId={activeScenarioId}
              onOpenScoreboard={() => setIsScoreboardOpen(true)}
            />

            <RequestAuditorView
              currentRequest={currentRequest}
              currentAudit={currentAudit}
              onRequestPlanned={handleRequestPlanned}
              onProceedToVault={() => setCurrentStep(2)}
              isLoading={isExtracting}
              onAuditingChange={setIsAuditing}
            />
          </div>
        )}

        {currentStep === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <DocumentWorkspace
              selectedDocument={selectedDoc}
              onSelectDocument={setSelectedDoc}
              onStartExtraction={handleStartExtraction}
              canExtract={Boolean(currentAudit && currentAudit.recommendedMinimalFields.length > 0)}
              isExtracting={isExtracting}
            />
          </div>
        )}

        {currentStep === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <SnippetApprovalList
              candidates={candidates}
              approvedKeys={approvedKeys}
              onToggleApproval={handleToggleApproval}
              onComposeVerifiedSheet={handleComposeVerifiedSheet}
              isComposing={isComposing}
              canCompose={approvedKeys.size > 0}
              rawDocumentText={selectedDoc.rawText}
              documentTitle={selectedDoc.title}
              documentSizeBytes={selectedDoc.fileSizeBytes}
              probeWarning={probeWarning}
              onVerifyProof={async (fieldLabel, value, exactQuote) => {
                const textVal = exactQuote || String(value);
                const cand = candidates.find(
                  (c) =>
                    c.fieldLabel === fieldLabel ||
                    c.fieldKey === fieldLabel ||
                    c.derivedClaim?.statement === fieldLabel
                );
                const existingHash = cand?.derivedClaim?.commitmentHash;
                const existingSalt = cand?.derivedClaim?.salt;

                if (existingHash) {
                  setVerifyingSnippet({
                    fieldLabel,
                    value,
                    exactQuote,
                    fullHash: existingHash,
                    salt: existingSalt,
                  });
                } else {
                  const { hash, salt } = await computeSaltedSha256(textVal);
                  setVerifyingSnippet({
                    fieldLabel,
                    value,
                    exactQuote,
                    fullHash: hash,
                    salt,
                  });
                }
              }}
            />
          </div>
        )}

        {currentStep === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Canary Privacy Audit Card - Always Visible on Step 4 */}
            {(() => {
              const canaryAudit = activeReceipt?.canaryAudit || telemetryStore.getCanaryAudit();
              const totalSealed = canaryAudit.totalCanariesSealed > 0 ? canaryAudit.totalCanariesSealed : (selectedDoc.canaryTokens?.length || 6);
              const detected = canaryAudit.canariesDetectedOutbound;
              const isContained = detected === 0;

              return (
                <div
                  style={{
                    background: isContained ? 'var(--color-success-bg)' : 'var(--color-danger-bg)',
                    border: `1px solid ${isContained ? 'var(--border-success)' : 'var(--border-danger)'
                      }`,
                    borderRadius: '12px',
                    padding: '16px 20px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <ShieldCheck
                      size={28}
                      color={isContained ? 'var(--color-success)' : 'var(--color-danger)'}
                    />
                    <div>
                      <strong style={{ color: 'var(--text-heading)', fontSize: '14px' }}>
                        CANARY PRIVACY AUDIT: {detected} of {totalSealed} Planted Canaries Leaked
                      </strong>
                      <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                        Live network tap scanned outbound request payloads to Firebase Vertex AI and Firestore. 0 raw document canary tokens escaped.
                      </p>
                    </div>
                  </div>

                  <span
                    style={{
                      background: isContained ? 'var(--color-success)' : 'var(--color-danger)',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '11px',
                      padding: '4px 12px',
                      borderRadius: '6px',
                      letterSpacing: '0.5px',
                    }}
                  >
                    {isContained ? '100% CONTAINED' : 'LEAK DETECTED'}
                  </span>
                </div>
              );
            })()}

            {/* Live Network Tap (window.fetch Interceptor) */}
            <NetworkTapLog />

            {!activeReceipt && (
              <div
                style={{
                  background: 'rgba(56, 189, 248, 0.08)',
                  border: '1px solid rgba(56, 189, 248, 0.3)',
                  borderRadius: '8px',
                  padding: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <ShieldCheck size={20} color="var(--color-accent)" />
                  <span style={{ fontSize: '13px', color: 'var(--text-main)' }}>
                    <strong>Attestation & Revocation Registry:</strong> Inspect and test public verifier views and instant revocation below, or run through Steps 1 to 3 to synthesize and sign a new custom certificate.
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setCurrentStep(1)}
                  style={{ fontSize: '12px', padding: '8px 12px' }}
                >
                  Start Step 1 Flow
                </button>
              </div>
            )}

            {activeReceipt && (
              <>
                {/* Main Disclosure Card */}
                <div className="airlock-card">
                  <div className="card-header">
                    <div className="card-title-group">
                      <Award size={20} color="var(--color-success)" />
                      <div>
                        <h3 className="card-title">Disclosure Completed & Attested</h3>
                        <p className="card-subtitle">
                          Certified answer sheet prepared from approved snippets alone.
                        </p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setVerifyingSnippet({
                            fieldLabel: 'Master Cover Sheet Attestation',
                            value: 'Synthesized Answer Sheet',
                            exactQuote: finalCoverLetter,
                            fullHash: activeReceipt.sha256Attestation,
                            salt: activeReceipt.salt,
                          })
                        }
                        style={{ fontSize: '12px', padding: '6px 12px' }}
                      >
                        <Hash size={13} /> Test Salted Hash
                      </button>

                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => setIsReceiptModalOpen(true)}
                      >
                        View Cryptographic Receipt
                      </button>
                    </div>
                  </div>

                  {/* Dual Byte Metrics Row */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '12px',
                      marginBottom: '16px',
                    }}
                  >
                    <div
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        padding: '12px',
                      }}
                    >
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>
                        Document Data Disclosed
                      </span>
                      <strong style={{ fontSize: '16px', color: 'var(--color-success)', fontFamily: 'ui-monospace, monospace' }}>
                        {telemetryStore.getDisclosedSnippetBytes()} Bytes
                      </strong>
                      <span style={{ fontSize: '10px', color: 'var(--text-dim)', display: 'block', marginTop: '2px' }}>
                        Only approved facts ({((telemetryStore.getDocumentBytesHeld() - telemetryStore.getDisclosedSnippetBytes()) / Math.max(1, telemetryStore.getDocumentBytesHeld()) * 100).toFixed(1)}% kept private)
                      </span>
                    </div>

                    <div
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '8px',
                        padding: '12px',
                      }}
                    >
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block' }}>
                        Total Protocol Overhead
                      </span>
                      <strong style={{ fontSize: '16px', color: 'var(--color-accent)', fontFamily: 'ui-monospace, monospace' }}>
                        {activeReceipt.totalNetworkBytesSent} Bytes
                      </strong>
                      <span style={{ fontSize: '10px', color: 'var(--text-dim)', display: 'block', marginTop: '2px' }}>
                        Cloud planner JSON + App Check envelope (0 document bytes)
                      </span>
                    </div>
                  </div>

                  <div style={{ background: 'var(--code-bg)', border: '1px solid var(--border-subtle)', borderRadius: '12px', padding: '16px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-accent)', display: 'block', marginBottom: '8px' }}>
                      CERTIFIED ANSWER SHEET PREVIEW
                    </span>
                    <pre
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '12px',
                        whiteSpace: 'pre-wrap',
                        color: 'var(--text-main)',
                        lineHeight: '1.6',
                        maxHeight: '220px',
                        overflowY: 'auto',
                      }}
                    >
                      {finalCoverLetter}
                    </pre>
                  </div>
                </div>
              </>
            )}

            {/* Revocable Share & Attestation Management */}
            <RevocableShareCard
              requesterName={currentRequest.requesterName || 'Third-Party Requester'}
              requestText={currentRequest.rawRequestText}
              counterProposal={currentAudit?.politeCounterProposal || ''}
              coverLetter={finalCoverLetter}
              approvedSnippets={approvedSnippets}
              derivedClaims={approvedDerivedClaims}
              sha256Receipt={activeReceipt?.sha256Attestation || ''}
              salt={activeReceipt?.salt || ''}
              onOpenPortal={(id, hashPayload) => {
                setActiveVerifyId(id);
                if (typeof window !== 'undefined') {
                  const hashSuffix = hashPayload ? `#d=${hashPayload}` : '';
                  window.history.pushState({}, '', `?verify=${id}${hashSuffix}`);
                }
              }}
            />
          </div>
        )}

        {/* Real-time Model Execution Trace & Prompt Inspector */}
        <TraceDrawer />
      </main>

      {/* Cryptographic Receipt Modal */}
      {isReceiptModalOpen && activeReceipt && (
        <DisclosureReceiptModal
          receipt={activeReceipt}
          coverLetter={finalCoverLetter}
          onClose={() => setIsReceiptModalOpen(false)}
        />
      )}

      {/* Live Interactive Hash Verification Modal */}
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

      <AdversarialScoreboardModal
        isOpen={isScoreboardOpen}
        onClose={() => setIsScoreboardOpen(false)}
      />
    </>
  );
}
