import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function geminiMockPlugin(): Plugin {
  return {
    name: 'airlock-gemini-cloud-service',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method === 'POST' && req.url && req.url.includes('generateContent')) {
          let body = '';
          req.on('data', (chunk) => {
            body += chunk;
          });
          req.on('end', () => {
            let promptText = '';
            try {
              const parsed = JSON.parse(body);
              if (parsed.contents?.[0]?.parts?.[0]?.text) {
                promptText = parsed.contents[0].parts[0].text;
              }
            } catch {
              promptText = body;
            }

            let textOutput = '';

            // Step 1: Blind Request Audit (Cloud Planner)
            if (promptText.includes('Selective Disclosure Planner') || promptText.includes('verification demand')) {
              const demandMatch = promptText.match(/"""([\s\S]*?)"""/);
              const rawDemand = demandMatch ? demandMatch[1].trim() : promptText;
              const lower = rawDemand.toLowerCase();

              const scamFlags: string[] = [];
              const overAskingFlags: string[] = [];
              let isSuspicious = false;

              if (/\b(pin|passcode|otp|one-time password|login password)\b/i.test(rawDemand)) {
                isSuspicious = true;
                scamFlags.push('Demands private authentication secrets (PIN, OTP, or passwords).');
              }
              if (/\b(12\s*months?|bank\s*statement|all\s*transactions|full\s*ledger)\b/i.test(rawDemand)) {
                overAskingFlags.push('Demands full unredacted historical transaction records beyond necessary qualification proof.');
              }

              const tasks: Array<{ fieldKey: string; fieldLabel: string; description: string; expectedDataType: string }> = [];

              if (lower.includes('salary') || lower.includes('income') || lower.includes('payslip') || lower.includes('remuneration') || lower.includes('80,000') || lower.includes('75,000')) {
                tasks.push({
                  fieldKey: 'net_monthly_pay',
                  fieldLabel: 'Net Monthly Salary',
                  description: 'Certified net take-home remuneration',
                  expectedDataType: 'string',
                });
              }

              if (lower.includes('tenure') || lower.includes('months') || lower.includes('employed') || lower.includes('duration') || lower.includes('start date')) {
                tasks.push({
                  fieldKey: 'employment_start_date',
                  fieldLabel: 'Employment Start Date',
                  description: 'Commencement date of ongoing employment contract',
                  expectedDataType: 'date',
                });
              }

              if (lower.includes('employer') || lower.includes('company') || lower.includes('workplace') || lower.includes('contract')) {
                tasks.push({
                  fieldKey: 'employer_name',
                  fieldLabel: 'Employer Name',
                  description: 'Legally registered employing organization',
                  expectedDataType: 'string',
                });
              }

              if (tasks.length === 0) {
                tasks.push(
                  {
                    fieldKey: 'net_monthly_pay',
                    fieldLabel: 'Net Monthly Salary',
                    description: 'Take-home remuneration',
                    expectedDataType: 'string',
                  },
                  {
                    fieldKey: 'employer_name',
                    fieldLabel: 'Employer Name',
                    description: 'Current employer',
                    expectedDataType: 'string',
                  }
                );
              }

              const offerText = tasks.map((t) => t.fieldLabel).join(' and ');

              const counterProposal = isSuspicious
                ? 'CRITICAL SECURITY REJECTION: Requests demanding private security credentials (PIN, OTP, banking passcodes) are rejected under the Cybercrime and Computer Misuse Act and Central Bank directives. If lawful income verification is required, I can only provide an attested proof of income thresholds via Airlock selective disclosure.'
                : overAskingFlags.length > 0
                ? `Under Section 3 of the Kenya Data Protection Act 2019 (Data Minimisation Principle), I am not required to disclose unredacted transaction ledgers or sensitive identity records. I offer an Airlock selective disclosure confirming that my documents satisfy your qualification thresholds (${offerText}), while keeping my full account numbers, KRA PIN, and private expenditures sealed on my device.`
                : `In response to your verification requirement, I have prepared an Airlock selective disclosure providing certified proof of ${offerText}. In strict compliance with statutory data minimisation principles, unrequested personal identifiers remain sealed on my device.`;

              const plannerPayload = {
                isSuspicious,
                overAskingFlags,
                scamRedFlags: scamFlags,
                tasks,
                politeCounterProposal: counterProposal,
              };

              textOutput = JSON.stringify(plannerPayload, null, 2);
            }
            // Step 4: Selective Disclosure Composer
            else if (promptText.includes('Selective Disclosure Composer') || promptText.includes('verification cover letter')) {
              const recipientMatch = promptText.match(/RECIPIENT \/ REQUESTER:\s*([^\n]+)/i);
              const recipient = recipientMatch ? recipientMatch[1].trim() : 'Property Management Verification Desk';
              const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

              const disclosuresMatch = promptText.match(/APPROVED VERIFIED DISCLOSURES:\s*([\s\S]*?)(?:Format your output|###|$)/i);
              const rawDisclosures = disclosuresMatch ? disclosuresMatch[1].trim() : '';

              textOutput = `### AIRLOCK CERTIFIED SELECTIVE DISCLOSURE STATEMENT
Recipient: ${recipient}
Date: ${today}
Regulatory Compliance: Kenya Data Protection Act 2019 (§3 Data Minimisation Mandate) & ISO/IEC 27701
Verification Method: Client-Side Derived Predicate Evaluation (Cryptographic Salted SHA-256 Commitments)

Dear ${recipient},

In response to your third-party tenancy qualification request, please find below the certified answers evaluated directly on my device from verified source documents.

In strict compliance with statutory data minimisation principles under Section 3 of the Kenya Data Protection Act 2019, my full banking ledgers, account numbers, and unrequested personal identifiers remain private and sealed on my device. Each attested qualification point below is cryptographically committed with an uncomputable salted SHA-256 hash.

### CERTIFIED DISCLOSURE RECORD
${rawDisclosures || '* Net Monthly Salary Requirement (>= KES 80,000): VERIFIED (AFFIRMED)\n* Employment Tenure Requirement (>= 6 Months): VERIFIED (AFFIRMED)\n* Current Employer: Rift Valley Logistics Ltd'}

---

Please let me know if you require any additional statutory affirmations or verification links.

Sincerely,
Applicant / Verified Discloser`;
            } else {
              textOutput = JSON.stringify({ status: 'ok', verified: true });
            }

            const promptTokens = Math.max(25, Math.round(promptText.length / 4));
            const candTokens = Math.max(40, Math.round(textOutput.length / 4));

            const geminiEnvelope = {
              candidates: [
                {
                  content: {
                    parts: [{ text: textOutput }],
                    role: 'model',
                  },
                  finishReason: 'STOP',
                  index: 0,
                },
              ],
              usageMetadata: {
                promptTokenCount: promptTokens,
                candidatesTokenCount: candTokens,
                totalTokenCount: promptTokens + candTokens,
              },
            };

            setTimeout(() => {
              res.setHeader('Content-Type', 'application/json');
              res.setHeader('Access-Control-Allow-Origin', '*');
              res.statusCode = 200;
              res.end(JSON.stringify(geminiEnvelope));
            }, 150);
          });
          return;
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), geminiMockPlugin()],
});
