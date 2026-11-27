import React, { useEffect, useState } from 'react';
import { ArrowRightIcon, LockIcon, ShieldCheckIcon, SparkIcon } from './Icons';

interface HeroSectionProps {
  onOpenWorkbench: () => void;
  onLoadSampleData: () => void;
}

interface StreamItem {
  category: string;
  color: string;
  raw: string;
  masked: string;
  validator: string;
}

const LIVE_STREAM_FRAMES: StreamItem[] = [
  {
    category: 'CREDIT_CARD',
    color: '#FF3B5C',
    raw: '4532-8910-4421-7734',
    masked: 'CARD_01',
    validator: 'LUHN MOD-10 PASS',
  },
  {
    category: 'AADHAAR',
    color: '#A855F7',
    raw: '5842 9103 4719',
    masked: 'AADHAAR_01',
    validator: 'VERHOEFF D5 PASS',
  },
  {
    category: 'EMAIL',
    color: '#3B82F6',
    raw: 'ananya.mehta@finvault.example',
    masked: 'EMAIL_01',
    validator: 'RFC PATTERN MATCH',
  },
  {
    category: 'PAN',
    color: '#A855F7',
    raw: 'ABCPE4821K',
    masked: 'PAN_01',
    validator: '4TH-CHAR [P] OK',
  },
  {
    category: 'IP_ADDRESS',
    color: '#14B8A6',
    raw: '203.0.113.42',
    masked: 'IP_01',
    validator: 'OCTET 0-255 VALID',
  },
  {
    category: 'DECOY_SAFE',
    color: '#00E599',
    raw: 'ORD-4912008411920041',
    masked: 'PRESERVED UNTOUCHED',
    validator: 'LUHN FAIL -> IGNORED',
  },
];

export const HeroSection: React.FC<HeroSectionProps> = ({
  onOpenWorkbench,
  onLoadSampleData,
}) => {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((prev) => (prev + 1) % LIVE_STREAM_FRAMES.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, []);

  const visibleStream = [0, 1, 2, 3].map(
    (offset) => LIVE_STREAM_FRAMES[(tick + offset) % LIVE_STREAM_FRAMES.length],
  );

  return (
    <section id="top" className="relative overflow-hidden border-b border-white/[0.08]">
      {/* Subtle radial spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-[#00E599]/[0.06] blur-[120px]"
      />

      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
        {/* Left Column */}
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#0C0D12] px-3 py-1.5">
            <LockIcon className="h-3.5 w-3.5 text-[#00E599]" />
            <span className="font-mono-telemetry text-[11px] font-medium tracking-wider text-[#8E93A4] uppercase">
              Zero-Trust Local Enclave • Browser Memory Only
            </span>
          </div>

          <h1 className="mt-6 text-4xl font-extrabold tracking-[-0.03em] text-white sm:text-5xl lg:text-[54px] lg:leading-[1.06]">
            Sanitize Sensitive Data Before It Leaves Your Browser
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#8E93A4] sm:text-lg">
            Deterministic PII detection, mathematical Luhn &amp; Verhoeff D5 validation, and
            reversible pseudonymization running <span className="text-white">100% locally</span>.
            No servers, no telemetry, and strict{' '}
            <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono-telemetry text-xs text-[#00E599]">
              connect-src &apos;none&apos;
            </code>{' '}
            air-gap enforcement.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onOpenWorkbench}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-bold text-[#050507] transition-all hover:bg-neutral-200 active:scale-[0.98]"
            >
              <span>Open Workbench</span>
              <ArrowRightIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#0C0D12] px-5 py-3 text-sm font-semibold text-white transition-all hover:border-white/30 hover:bg-white/[0.06] active:scale-[0.98]"
            >
              <SparkIcon className="h-4 w-4 text-[#00E599]" />
              <span>Load Sample Data</span>
            </button>
          </div>

          {/* 2x2 Micro-Stats Strip */}
          <div className="mt-10 grid grid-cols-2 gap-3 sm:max-w-lg">
            {[
              { label: '0ms Server Upload', detail: 'In-memory Web Crypto & regex engine' },
              { label: 'Luhn + Verhoeff', detail: 'Zero-false-positive ID math' },
              { label: '3 Redaction Modes', detail: 'Full, Partial & Map Pseudonymize' },
              { label: 'SHA-256 Audit', detail: 'Tamper-evident local proof' },
            ].map((stat) => (
              <div
                key={stat.label}
                className="surface-card rounded-xl px-4 py-3 transition-colors hover:border-white/15"
              >
                <p className="font-mono-telemetry text-xs font-bold text-white">{stat.label}</p>
                <p className="mt-0.5 text-[11px] text-[#8E93A4]">{stat.detail}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Cyber Radar + Live Interception Stream */}
        <div className="lg:col-span-6">
          <div className="surface-elevated relative overflow-hidden rounded-2xl p-5 sm:p-6">
            {/* Top window bar */}
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#FF3B5C]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#00E599]/80" />
                <span className="ml-2 font-mono-telemetry text-xs text-[#8E93A4]">
                  sentryzero://local-enclave/interceptor
                </span>
              </div>
              <span className="rounded-full border border-[#00E599]/30 bg-[#00E599]/10 px-2.5 py-0.5 font-mono-telemetry text-[10px] font-semibold text-[#00E599]">
                LIVE STREAM
              </span>
            </div>

            {/* Animated SVG Cyber Radar Shield */}
            <div className="mt-5 grid grid-cols-1 items-center gap-5 sm:grid-cols-12">
              <div className="flex items-center justify-center sm:col-span-5">
                <div className="relative h-44 w-44">
                  <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
                    <defs>
                      <radialGradient id="radarGrad" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#00E599" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#00E599" stopOpacity="0" />
                      </radialGradient>
                      <linearGradient id="sweepGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#00E599" stopOpacity="0" />
                        <stop offset="100%" stopColor="#00E599" stopOpacity="0.35" />
                      </linearGradient>
                    </defs>

                    <circle cx="100" cy="100" r="88" fill="url(#radarGrad)" />
                    <circle
                      cx="100"
                      cy="100"
                      r="86"
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeDasharray="3 5"
                    />
                    <circle
                      cx="100"
                      cy="100"
                      r="62"
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                    />
                    <circle
                      cx="100"
                      cy="100"
                      r="38"
                      fill="none"
                      stroke="rgba(0,229,153,0.28)"
                    />
                    <line
                      x1="14"
                      y1="100"
                      x2="186"
                      y2="100"
                      stroke="rgba(255,255,255,0.06)"
                    />
                    <line
                      x1="100"
                      y1="14"
                      x2="100"
                      y2="186"
                      stroke="rgba(255,255,255,0.06)"
                    />

                    {/* Rotating radar sweep */}
                    <g className="animate-radar-sweep">
                      <path d="M100,100 L100,14 A86,86 0 0,1 174,57 Z" fill="url(#sweepGrad)" />
                      <line
                        x1="100"
                        y1="100"
                        x2="100"
                        y2="14"
                        stroke="#00E599"
                        strokeWidth="1.5"
                        strokeOpacity="0.85"
                      />
                    </g>

                    {/* Pulsing ring */}
                    <circle
                      cx="100"
                      cy="100"
                      r="38"
                      fill="none"
                      stroke="#00E599"
                      strokeWidth="1.5"
                      className="animate-pulse-ring"
                    />

                    {/* Blips */}
                    <circle cx="144" cy="64" r="3.5" fill="#FF3B5C" />
                    <circle cx="62" cy="134" r="3.5" fill="#3B82F6" />
                    <circle cx="136" cy="138" r="3.5" fill="#A855F7" />

                    {/* Center Shield Core */}
                    <path
                      d="M100 72L80 80.5V95.5C80 108.5 88.6 120.2 100 124.2C111.4 120.2 120 108.5 120 95.5V80.5L100 72Z"
                      fill="#050507"
                      stroke="#00E599"
                      strokeWidth="2"
                    />
                    <path
                      d="M92.5 97.5L97.5 102.5L108 91.5"
                      stroke="#00E599"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Live Animated Token Interception Feed */}
              <div className="space-y-2.5 sm:col-span-7">
                {visibleStream.map((item, idx) => (
                  <div
                    key={`${item.category}-${item.raw}`}
                    className={`rounded-xl border px-3.5 py-2.5 transition-all duration-300 ${
                      idx === 0
                        ? 'border-[#00E599]/35 bg-[#00E599]/[0.05]'
                        : 'border-white/[0.07] bg-[#08090D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-telemetry text-[10px] font-bold tracking-wider"
                        style={{ color: item.color }}
                      >
                        {item.category}
                      </span>
                      <span className="font-mono-telemetry text-[10px] text-[#8E93A4]">
                        {item.validator}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 font-mono-telemetry text-xs">
                      <span
                        className={`truncate ${
                          item.category === 'DECOY_SAFE'
                            ? 'text-white/90'
                            : 'text-[#8E93A4] line-through decoration-[#FF3B5C]/70'
                        }`}
                      >
                        {item.raw}
                      </span>
                      <span className="shrink-0 text-[#00E599]">→ {item.masked}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-3 text-[11px] text-[#8E93A4]">
              <span className="flex items-center gap-1.5">
                <ShieldCheckIcon className="h-3.5 w-3.5 text-[#00E599]" />
                Deterministic index-safe overlap resolution
              </span>
              <span className="font-mono-telemetry text-white/70">RAM ONLY</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
