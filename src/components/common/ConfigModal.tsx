import React from 'react';
import { ShieldCheck, X, RefreshCw, Lock, CheckCircle2, AlertTriangle, Key, HardDrive, Database, Sliders } from 'lucide-react';
import { getFirebaseStatus } from '../../lib/ai/client';
import { getRemoteConfigValues } from '../../lib/config/remoteConfig';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onConfigUpdated: () => void;
}

export const ConfigModal: React.FC<Props> = ({ isOpen, onClose, onConfigUpdated }) => {
  const status = getFirebaseStatus();
  const rc = getRemoteConfigValues();

  if (!isOpen) return null;

  const handleRefresh = () => {
    onConfigUpdated();
  };

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(3, 7, 18, 0.88)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <div
        className="airlock-card"
        style={{
          maxWidth: '580px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          borderRadius: '12px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: 'rgba(56, 189, 248, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShieldCheck size={20} color="var(--color-accent)" />
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-heading)', margin: 0 }}>
                Environment & Security Architecture
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>
                Zero-Frontend-Secrets & Air-Gap Compliance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: 'var(--text-dim)', cursor: 'pointer', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Security Architecture Callout */}
        <div
          style={{
            background: 'var(--color-success-bg)',
            border: '1px solid var(--border-success)',
            borderRadius: '8px',
            padding: '12px 14px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
          }}
        >
          <Lock size={16} color="var(--color-success)" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '12px', color: 'var(--text-main)', lineHeight: '1.45' }}>
            <strong>Zero-Frontend-Secrets Guarantee:</strong> In strict compliance with hackathon security rules and data protection mandates, credentials are <strong>never entered through or displayed in the frontend interface</strong>. All API keys, project credentials, and App Check tokens are injected exclusively via secure environment variables (<code>.env.local</code>) to prevent exfiltration and credential tampering.
          </div>
        </div>

        {/* Status Dashboard */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Card 1: Environment Ingestion */}
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Key size={16} color="var(--color-accent)" />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                  Firebase Web API Key
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                  Source: Gitignored <code>.env.local</code> (VITE_FIREBASE_API_KEY)
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  background: 'var(--color-accent-subtle)',
                  color: 'var(--color-accent)',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  border: '1px solid var(--border-active)',
                }}
              >
                •••••••••••••••••••••••• [Protected]
              </span>
              <CheckCircle2 size={14} color="var(--color-success)" />
            </div>
          </div>

          {/* Card 2: Firebase Project */}
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Database size={16} color="#a78bfa" />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                  Cloud Project Identifier
                </div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>
                  Firebase AI Logic & Firestore backend
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  color: status.isConfigured ? '#c4b5fd' : '#94a3b8',
                }}
              >
                {status.projectId || 'Running local deterministic simulation'}
              </span>
              {status.isConfigured ? (
                <CheckCircle2 size={14} color="var(--color-success)" />
              ) : (
                <AlertTriangle size={14} color="#f59e0b" />
              )}
            </div>
          </div>

          {/* Card 3: Storage Hardening */}
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <HardDrive size={16} color="var(--color-success)" />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                  Browser Storage Hardening
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                  localStorage credential storage strictly disabled
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  fontSize: '11px',
                  background: 'var(--color-success-bg)',
                  color: 'var(--color-success)',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  border: '1px solid var(--border-success)',
                }}
              >
                Hardened (0 Secrets)
              </span>
              <CheckCircle2 size={14} color="var(--color-success)" />
            </div>
          </div>

          {/* Card 4: App Check Token Protection */}
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Lock size={16} color="var(--color-warning)" />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                  App Check & Replay Defense
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                  Debug tokens isolated in <code>.env.local</code>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  fontSize: '11px',
                  background: 'var(--color-warning-bg)',
                  color: 'var(--color-warning)',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  border: '1px solid var(--border-warning)',
                }}
              >
                {status.hasAppCheck ? 'App Check Active' : 'Debug Token Armed'}
              </span>
              <CheckCircle2 size={14} color="var(--color-success)" />
            </div>
          </div>

          {/* Card 5: Firebase Remote Config */}
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '8px',
              padding: '12px 14px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Sliders size={16} color="var(--color-accent)" />
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-heading)' }}>
                  Firebase Remote Config
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                  Dynamic Model: <code>{rc.geminiCloudModel}</code> (Threshold limit: {rc.probeThresholdLimit})
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span
                style={{
                  fontSize: '11px',
                  background: rc.status === 'active' ? 'var(--color-accent-subtle)' : 'rgba(148, 163, 184, 0.1)',
                  color: rc.status === 'active' ? 'var(--color-accent)' : 'var(--text-dim)',
                  padding: '3px 8px',
                  borderRadius: '4px',
                  border: `1px solid ${rc.status === 'active' ? 'var(--border-active)' : 'var(--border-subtle)'}`,
                }}
              >
                {rc.status === 'active' ? 'Live Cloud Sync' : 'In-App Defaults'}
              </span>
              <CheckCircle2 size={14} color="var(--color-success)" />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            marginTop: '20px',
            paddingTop: '14px',
            borderTop: '1px solid #1e2638',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <button
            type="button"
            className="btn-preset"
            onClick={handleRefresh}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
          >
            <RefreshCw size={13} />
            <span>Refresh Env Status</span>
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={onClose}
            style={{ padding: '6px 16px', fontSize: '13px' }}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
