/**
 * Demo-friendly console logger for Airlock.
 *
 * RULES (so the logs never contradict the privacy claim):
 *  - Log field KEYS, byte counts, tiers, latencies, booleans and hash prefixes.
 *  - NEVER log raw values, exact quotes, salts, or document text.
 *
 * Usage:
 *   import { alog } from './airlockLog';
 *   alog.route('extract', { field: 'netMonthlySalary', tier: 'on_device_nano', ms: 412 });
 *   alog.claim({ key: 'amount_at_least:netMonthlySalary', result: true, approved: false });
 *   alog.net({ method: 'POST', host: 'firebasevertexai.googleapis.com', reqBytes: 612, resBytes: 1840, tier: 'cloud_ai' });
 *   alog.canary({ planted: 6, leaked: 0 });
 *   alog.quarantine({ field: 'netMonthlySalary', reason: 'instruction-like text in quote' });
 *   alog.step(3, 'Review & approve');
 */

type Tag = 'STEP' | 'ROUTE' | 'CLAIM' | 'NET' | 'CANARY' | 'DEFENSE' | 'REVOKE' | 'WARN';

const STYLE: Record<Tag, string> = {
  STEP: 'background:#1f2937;color:#fff',
  ROUTE: 'background:#0e7490;color:#fff',
  CLAIM: 'background:#047857;color:#fff',
  NET: 'background:#4338ca;color:#fff',
  CANARY: 'background:#b45309;color:#fff',
  DEFENSE: 'background:#b91c1c;color:#fff',
  REVOKE: 'background:#6b21a8;color:#fff',
  WARN: 'background:#92400e;color:#fff',
};

let enabled = true;
const BASE = 'padding:2px 8px;border-radius:3px;font-weight:700;font-size:13px';
const TEXT = 'font-size:13px;font-weight:600';

function line(tag: Tag, msg: string, detail?: Record<string, unknown>) {
  if (!enabled) return;
  console.log(`%c${tag}%c ${msg}`, `${STYLE[tag]};${BASE}`, TEXT);
  if (detail) console.table(detail);
}

const prefix = (h?: string) => (h ? h.slice(0, 12) + '…' : undefined);

export const alog = {
  enable(on: boolean) { enabled = on; },

  step(n: number, title: string) {
    line('STEP', `Step ${n} - ${title}`);
  },

  /** Which model tier handled a call. Never pass prompts or documents here. */
  route(task: string, d: { field?: string; tier: 'on_device_nano' | 'cloud_gemini'; ms: number; inputBytes?: number }) {
    const where = d.tier === 'on_device_nano' ? 'ON-DEVICE (nothing sent)' : 'CLOUD';
    line('ROUTE', `${task} -> ${where} in ${d.ms} ms`, { field: d.field, tier: d.tier, ms: d.ms, inputBytes: d.inputBytes });
  },

  claim(d: { key: string; result: boolean; approved: boolean; commitment?: string }) {
    line('CLAIM', `${d.key} = ${d.result ? 'YES' : 'NO'} (approved by user: ${d.approved})`, {
      predicate: d.key, result: d.result, approved: d.approved, commitment: prefix(d.commitment),
    });
  },

  net(d: { method: string; host: string; reqBytes: number; resBytes: number; tier: string }) {
    line('NET', `${d.method} ${d.host}  out ${d.reqBytes} B / in ${d.resBytes} B`, { ...d });
  },

  canary(d: { planted: number; leaked: number }) {
    const ok = d.leaked === 0;
    line('CANARY', ok ? `0 of ${d.planted} sealed values appeared in outbound traffic` : `LEAK: ${d.leaked} of ${d.planted} found`, d);
  },

  quarantine(d: { field: string; reason: string }) {
    line('DEFENSE', `QUARANTINED ${d.field}: ${d.reason}`);
  },

  revoke(d: { id: string; payloadWiped: boolean }) {
    line('REVOKE', `Share link ${d.id.slice(0, 8)}… revoked; payload wiped: ${d.payloadWiped}`);
  },

  warn(msg: string) {
    line('WARN', msg);
  },
};
