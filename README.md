# SentryZero — 100% Client-Side PII Sanitization Platform

SentryZero is a high-contrast, dark-mode data security web application and interactive PII sanitization workbench. All detection, mathematical validation, redaction, SHA-256 hashing, CSV column scrubbing, and pseudonym re-hydration run **100% locally in browser memory** with zero backend servers and zero outbound data transmission.

## Core Capabilities

- **Mathematical Anti-False-Positive Detection (`src/engine/`)**:
  - **Credit Cards**: 13–19 digit candidates verified via **Luhn mod-10** (`validators.ts`). Random 16-digit order/tracking IDs fail Luhn and are logged as preserved decoys.
  - **Indian Aadhaar Format**: 12-digit candidates verified using the full **Verhoeff D5** dihedral checksum (`d[10][10]`, `p[8][10]`, `inv[10]`). Random 12-digit timestamps/reference IDs are preserved untouched.
  - **Indian PAN**: `[A-Z]{5}[0-9]{4}[A-Z]` with strict 4th-character entity validation (`P, C, H, F, A, T, B, L, J, G`).
  - **Emails, Phones & IPv4/IPv6**: Validated pattern scanners with custom keyword and JS regex rule support.
  - **Priority Overlap Resolver**: Resolves overlapping/nested spans cleanly without index corruption.
- **Three Redaction Modes**:
  - **Full Mask**: `[EMAIL_REDACTED]`, `[CARD_REDACTED]`, `[AADHAAR_REDACTED]`, etc.
  - **Partial Mask**: Retains minimal verification context (e.g., `a***@domain.example`, last 4 digits).
  - **Consistent Pseudonymization**: In-memory `Map` assigns deterministic tokens (`EMAIL_01`, `CARD_01`) across repeated instances and powers the **Offline Re-Hydrator**.
- **Interactive Workbench, CSV Studio & Key Vault (`src/components/`)**:
  - Runtime synthetic sample generator (`sampleGenerator.ts`) — zero hardcoded real IDs.
  - Synchronized side-by-side diff with click-to-ignore chip whitelisting and live SVG Privacy Risk Gauge (`0–100`).
  - RFC-4180 CSV Column Studio (`csvParser.ts`) with per-column sanitization switches and `.csv` export.
  - Local Key Vault (`sentryzero-key.json` export/import) and Web Crypto `SHA-256` audit certificate export (`.txt` & `.json`).
- **Zero-Network Guarantees**:
  - Production build injects `<meta http-equiv="Content-Security-Policy" content="... connect-src 'none' ...">` via `vite.config.ts`.
  - Live `PerformanceObserver` network monitor and runtime Air-Gap Guard with an interactive **Simulate Outbound Leak** verification test.

## Local Development

```bash
npm install
npm run test
npm run dev
```

Build the production bundle (with `connect-src 'none'` CSP):

```bash
npm run build
npm run preview
```
