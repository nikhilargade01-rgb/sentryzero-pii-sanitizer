import React, { useState } from 'react';
import type { NetworkTelemetryState } from '../engine/networkGuard';
import { LockIcon, ShieldAlertIcon, ShieldCheckIcon, SparkIcon, TerminalIcon } from './Icons';

interface ZeroTrustProofSectionProps {
  telemetry: NetworkTelemetryState;
  onSimulateOutboundLeak: () => Promise<void>;
}

const USE_CASES = [
  {
    title: 'Safe AI Prompting',
    tag: 'LLM PRIVACY',
    description:
      'Pseudonymize customer emails, cards, and Aadhaar numbers into EMAIL_01 / CARD_01 before pasting into external LLMs, then re-hydrate answers locally.',
  },
  {
    title: 'Developer Logs & Stack Traces',
    tag: 'DEVSECOPS',
    description:
      'Scrub production trace dumps of IPv4/IPv6 hosts, bearer secrets, and payment cards prior to attaching them to Jira tickets or GitHub issues.',
  },
  {
    title: 'Blind Hiring & HR KYC',
    tag: 'TALENT OPS',
    description:
      'Mask applicant emails, phones, PANs, and Aadhaar numbers automatically while leaving non-PII applicant reference IDs intact.',
  },
  {
    title: 'DPDP / PCI-DSS / GDPR Alignment',
    tag: 'COMPLIANCE',
    description:
      'Switch regulatory presets in 1 click and export tamper-evident SHA-256 audit certificates proving local zero-egress redaction.',
  },
];

export const ZeroTrustProofSection: React.FC<ZeroTrustProofSectionProps> = ({
  telemetry,
  onSimulateOutboundLeak,
}) => {
  const [testing, setTesting] = useState(false);

  const handleLeakTest = async () => {
    setTesting(true);
    try {
      await onSimulateOutboundLeak();
    } finally {
      setTesting(false);
    }
  };

  return (
    <section id="zero-trust" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-6">
        <p className="font-mono-telemetry text-xs font-semibold tracking-widest text-[#00E599] uppercase">
          04 / Cryptographic &amp; Algorithmic Proof
        </p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
          Zero-Trust Proof &amp; Precision Architecture
        </h2>
      </div>

      {/* Bento Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Leak Test Card */}
        <div className="surface-elevated flex flex-col justify-between rounded-2xl p-5 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LockIcon className="h-4 w-4 text-[#00E599]" />
                <h3 className="text-base font-bold text-white">
                  Outbound Air-Gap Verification Test
                </h3>
              </div>
              <span className="rounded-full border border-[#00E599]/35 bg-[#00E599]/10 px-2.5 py-0.5 font-mono-telemetry text-[10px] font-bold text-[#00E599]">
                {telemetry.bytesSent} BYTES SENT • {telemetry.externalCalls} EXTERNAL CALLS
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#8E93A4]">
              Verify zero-telemetry enforcement live. Clicking below fires an intentional{' '}
              <code className="text-white">fetch()</code> exfiltration probe to an external endpoint
              and verifies via <code className="text-white">PerformanceObserver</code> that{' '}
              <code className="text-[#00E599]">connect-src &apos;none&apos;</code> and SentryZero&apos;s
              Air-Gap Guard block 100% of outbound traffic.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2.5 font-mono-telemetry">
              <div className="rounded-xl border border-white/[0.08] bg-[#08090D] p-3">
                <p className="text-[10px] text-[#8E93A4]">BUILD CSP</p>
                <p className="mt-1 text-xs font-bold text-[#00E599]">
                  {telemetry.cspActive ? "connect-src 'none'" : "Enforced in Build"}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#08090D] p-3">
                <p className="text-[10px] text-[#8E93A4]">RUNTIME GUARD</p>
                <p className="mt-1 text-xs font-bold text-[#00E599]">
                  {telemetry.airGapGuardActive ? 'ACTIVE' : 'PENDING'}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#08090D] p-3">
                <p className="text-[10px] text-[#8E93A4]">BLOCKED PROBES</p>
                <p className="mt-1 text-xs font-bold text-white">{telemetry.blockedAttempts}</p>
              </div>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={handleLeakTest}
              disabled={testing}
              data-testid="simulate-leak-btn"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#050507] transition-all hover:bg-neutral-200 disabled:opacity-50"
            >
              <ShieldAlertIcon className="h-4 w-4 text-[#FF3B5C]" />
              <span>{testing ? 'Probing Air-Gap Policy...' : 'Simulate Outbound Leak'}</span>
            </button>

            {telemetry.history.length > 0 && (
              <div className="mt-3 max-h-40 space-y-2 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#050507] p-3 font-mono-telemetry text-[11px]">
                {telemetry.history.map((item) => (
                  <div key={item.id} className="border-b border-white/[0.06] pb-2 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#00E599]">
                        {item.blocked ? 'BLOCKED (0 BYTES)' : 'WARN'} • {item.mechanism}
                      </span>
                      <span className="text-[10px] text-[#8E93A4]">
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="mt-0.5 break-all text-[10px] text-[#8E93A4]">{item.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Math Precision Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
          <div className="surface-card rounded-2xl p-5">
            <span className="rounded border border-[#FF3B5C]/40 bg-[#FF3B5C]/12 px-2 py-0.5 font-mono-telemetry text-[10px] font-bold text-[#FF3B5C]">
              LUHN MOD-10
            </span>
            <h3 className="mt-3 text-sm font-bold text-white">Payment Card Precision</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8E93A4]">
              13–19 digit candidates are verified right-to-left by doubling alternate digits and
              folding values &gt;9. Random 16-digit <code className="text-white">Order_ID</code>{' '}
              strings failing mod-10 are preserved untouched as decoys.
            </p>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <span className="rounded border border-[#A855F7]/40 bg-[#A855F7]/12 px-2 py-0.5 font-mono-telemetry text-[10px] font-bold text-[#A855F7]">
              VERHOEFF D5
            </span>
            <h3 className="mt-3 text-sm font-bold text-white">Dihedral Aadhaar Checksum</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8E93A4]">
              Uses full <code className="text-white">d[10][10]</code>,{' '}
              <code className="text-white">p[8][10]</code>, and{' '}
              <code className="text-white">inv[10]</code> tables to catch 100% of single-digit &amp;
              adjacent-transposition errors, ignoring 12-digit timestamps.
            </p>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <span className="rounded border border-[#A855F7]/40 bg-[#A855F7]/12 px-2 py-0.5 font-mono-telemetry text-[10px] font-bold text-[#A855F7]">
              PAN 4TH-CHAR
            </span>
            <h3 className="mt-3 text-sm font-bold text-white">Strict Entity Classification</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8E93A4]">
              Matches <code className="text-white">[A-Z]&#123;5&#125;[0-9]&#123;4&#125;[A-Z]</code>{' '}
              and rejects tokens unless index 3 is an official ITD code:{' '}
              <code className="text-white">P, C, H, F, A, T, B, L, J, G</code>.
            </p>
          </div>

          <div className="surface-card rounded-2xl p-5">
            <span className="rounded border border-[#00E599]/40 bg-[#00E599]/12 px-2 py-0.5 font-mono-telemetry text-[10px] font-bold text-[#00E599]">
              LOCAL VS CLOUD
            </span>
            <h3 className="mt-3 text-sm font-bold text-white">Zero Subprocessor Exposure</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-[#8E93A4]">
              <li className="flex items-center gap-1.5">
                <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-[#00E599]" />
                <span>0ms upload latency vs cloud DLP APIs</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-[#00E599]" />
                <span>Zero server retention or log persistence</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheckIcon className="h-3.5 w-3.5 shrink-0 text-[#00E599]" />
                <span>Instant Web Crypto SHA-256 verification</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Real-World Use Cases Strip */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {USE_CASES.map((uc) => (
          <div
            key={uc.title}
            className="surface-card rounded-2xl p-5 transition-colors hover:border-white/15"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-telemetry text-[10px] font-bold tracking-wider text-[#00E599]">
                {uc.tag}
              </span>
              <SparkIcon className="h-3.5 w-3.5 text-[#8E93A4]" />
            </div>
            <h4 className="mt-2.5 text-sm font-bold text-white">{uc.title}</h4>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8E93A4]">{uc.description}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#08090D] px-4 py-2.5 font-mono-telemetry text-[11px] text-[#8E93A4]">
        <span className="flex items-center gap-2">
          <TerminalIcon className="h-3.5 w-3.5 text-[#00E599]" />
          All assets, SVG iconography, and CSS bundled locally — zero external CDNs or web fonts.
        </span>
        <span className="hidden text-white sm:inline">LOCAL ENCLAVE READY</span>
      </div>
    </section>
  );
};
