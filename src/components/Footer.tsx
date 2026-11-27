import React from 'react';
import { ShieldLogoIcon } from './Icons';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-white/[0.08] bg-[#050507]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-[#8E93A4] sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <ShieldLogoIcon className="h-4 w-4 text-white" />
          <span className="font-bold text-white">SentryZero</span>
          <span>• 100% Client-Side Browser PII Enclave</span>
        </div>

        <div className="font-mono-telemetry text-[11px]">
          Zero Servers • Web Crypto SHA-256 • Luhn + Verhoeff D5 • CSP connect-src &apos;none&apos;
        </div>
      </div>
    </footer>
  );
};
