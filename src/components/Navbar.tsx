import React from 'react';
import { ShieldLogoIcon, TrashWipeIcon } from './Icons';

interface NavbarProps {
  bytesSent: number;
  externalCalls: number;
  activeSection: string;
  onWipeRam: () => void;
}

const NAV_LINKS = [
  { id: 'workbench', label: 'Workbench' },
  { id: 'csv-studio', label: 'CSV Studio' },
  { id: 'key-vault', label: 'Key Vault' },
  { id: 'zero-trust', label: 'Zero-Trust Proof' },
  { id: 'prompt-log', label: 'Prompt Log' },
];

export const Navbar: React.FC<NavbarProps> = ({
  bytesSent,
  externalCalls,
  activeSection,
  onWipeRam,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#050507]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Minimalist Shield + Wordmark */}
        <a href="#top" className="group flex items-center gap-2.5 focus:outline-none">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#0C0D12] text-white transition-colors group-hover:border-[#00E599]/40">
            <ShieldLogoIcon className="h-5 w-5" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-extrabold tracking-[-0.03em] text-white">
              SentryZero
            </span>
            <span className="hidden rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono-telemetry text-[10px] text-[#8E93A4] sm:inline-block">
              AIR-GAPPED
            </span>
          </div>
        </a>

        {/* Center: Smooth-scroll nav tabs */}
        <nav
          aria-label="Primary sections"
          className="hidden items-center gap-1 rounded-full border border-white/[0.08] bg-[#0C0D12] p-1 lg:flex"
        >
          {NAV_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-white text-[#050507] shadow-sm'
                    : 'text-[#8E93A4] hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Right: Pulsing Telemetry Badge + Wipe RAM */}
        <div className="flex items-center gap-2.5">
          <div
            title={`PerformanceObserver monitor: ${bytesSent} bytes sent, ${externalCalls} external calls`}
            className="hidden items-center gap-2 rounded-full border border-[#00E599]/30 bg-[#00E599]/[0.08] px-3 py-1.5 sm:flex"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00E599] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#00E599]" />
            </span>
            <span className="font-mono-telemetry text-[11px] font-semibold tracking-wide text-[#00E599]">
              {bytesSent} BYTES SENT • {externalCalls === 0 ? '100% LOCAL' : `${externalCalls} EXT`}
            </span>
          </div>

          <button
            type="button"
            onClick={onWipeRam}
            data-testid="wipe-ram-btn"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FF3B5C]/45 bg-[#FF3B5C]/15 px-3 py-1.5 text-xs font-semibold text-[#FF3B5C] transition-all hover:border-[#FF3B5C] hover:bg-[#FF3B5C] hover:text-white active:scale-[0.98]"
          >
            <TrashWipeIcon className="h-3.5 w-3.5" />
            <span>Wipe RAM</span>
          </button>
        </div>
      </div>

      {/* Mobile horizontal nav strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-t border-white/[0.05] px-4 py-2 lg:hidden">
        {NAV_LINKS.map((link) => (
          <a
            key={link.id}
            href={`#${link.id}`}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
              activeSection === link.id
                ? 'bg-white text-[#050507]'
                : 'border border-white/[0.08] bg-[#0C0D12] text-[#8E93A4]'
            }`}
          >
            {link.label}
          </a>
        ))}
      </div>
    </header>
  );
};
