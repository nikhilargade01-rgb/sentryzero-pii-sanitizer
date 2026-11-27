import { useCallback, useEffect, useMemo, useState } from 'react';
import { PRESET_CATEGORIES, scanText } from './engine/detector';
import { redactText } from './engine/redactor';
import { generateSampleDataset, type SampleDatasetId } from './engine/sampleGenerator';
import { parseCsv } from './engine/csvParser';
import {
  initNetworkTelemetry,
  runSimulatedLeakTest,
  subscribeNetworkTelemetry,
  type NetworkTelemetryState,
} from './engine/networkGuard';
import type {
  CompliancePreset,
  CustomRule,
  EntityCategory,
  PromptLogEntry,
  RedactionMode,
} from './engine/types';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { WorkbenchSection } from './components/WorkbenchSection';
import { CsvStudioSection } from './components/CsvStudioSection';
import { KeyVaultSection } from './components/KeyVaultSection';
import { ZeroTrustProofSection } from './components/ZeroTrustProofSection';
import { PromptLogSection } from './components/PromptLogSection';
import { ToastContainer, type ToastMessage } from './components/Toast';
import { Footer } from './components/Footer';

const INITIAL_PROMPT_LOGS: PromptLogEntry[] = [
  {
    id: 'pl-1',
    timestamp: '2026-11-27T06:30:00.000Z',
    author: 'Principal Architect',
    stage: 'Architecture & Zero-Network Policy',
    prompt:
      'Design SentryZero as a 100% client-side React + TypeScript + Vite + Tailwind app with zero external CDNs, production CSP connect-src "none", and live PerformanceObserver egress monitoring.',
    outcome:
      'Bundled local SVG icons and system fonts; added build-time CSP injection and runtime Air-Gap Guard.',
  },
  {
    id: 'pl-2',
    timestamp: '2026-11-27T06:38:00.000Z',
    author: 'Security Engineer',
    stage: 'Checksum Precision & Overlap Resolver',
    prompt:
      'Implement Luhn mod-10 for 13-19 digit cards, full Verhoeff D5 dihedral checksum (d, p, inv) for 12-digit Aadhaar, strict Indian PAN 4th-char check, and priority-ordered overlap resolution.',
    outcome:
      'Random 16-digit order IDs and 12-digit timestamps are preserved untouched as logged decoys; zero index corruption.',
  },
  {
    id: 'pl-3',
    timestamp: '2026-11-27T06:45:00.000Z',
    author: 'Platform UI Lead',
    stage: 'Workbench, RFC-4180 CSV Studio & Offline Re-Hydrator',
    prompt:
      'Build synchronized side-by-side diff with click-to-ignore whitelisting, selective CSV column toggles, Map-based pseudonym vault export/import, and Web Crypto SHA-256 audit certificates.',
    outcome:
      'Verified round-trip pseudonymization -> local re-hydration and RFC-4180 handling of quoted commas and newlines.',
  },
];

export function App() {
  const [rawText, setRawText] = useState<string>(() => generateSampleDataset('support').content);
  const [activeSampleId, setActiveSampleId] = useState<SampleDatasetId | null>('support');
  const [preset, setPreset] = useState<CompliancePreset>('ALL');
  const [mode, setMode] = useState<RedactionMode>('PSEUDONYMIZE');
  const [customRules, setCustomRules] = useState<CustomRule[]>([
    { id: 'seed-rule-1', pattern: 'Project-Obsidian-Vault', isRegex: false },
  ]);
  const [ignoredIds, setIgnoredIds] = useState<Set<string>>(() => new Set());
  const [importedReverseMap, setImportedReverseMap] = useState<Map<string, string>>(
    () => new Map(),
  );
  const [activeSection, setActiveSection] = useState<string>('workbench');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [promptLogs, setPromptLogs] = useState<PromptLogEntry[]>(INITIAL_PROMPT_LOGS);
  const [telemetry, setTelemetry] = useState<NetworkTelemetryState>({
    bytesSent: 0,
    externalCalls: 0,
    blockedAttempts: 0,
    cspActive: false,
    airGapGuardActive: false,
    history: [],
  });

  const pushToast = useCallback(
    (tone: ToastMessage['tone'], title: string, detail?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, tone, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  // Initialize PerformanceObserver & Air-Gap Guard once on boot
  useEffect(() => {
    initNetworkTelemetry();
    return subscribeNetworkTelemetry(setTelemetry);
  }, []);

  // Track active nav pill via IntersectionObserver
  useEffect(() => {
    const ids = ['workbench', 'csv-studio', 'key-vault', 'zero-trust', 'prompt-log'];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0 || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: 0.05 },
    );

    for (const el of elements) {
      observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const enabledCategories = useMemo(() => new Set(PRESET_CATEGORIES[preset]), [preset]);

  const scanResult = useMemo(
    () => scanText(rawText, { enabledCategories, customRules }),
    [rawText, enabledCategories, customRules],
  );

  // Build seed forward map from any imported vault keys so imported mappings stay consistent
  const seedForwardMap = useMemo(() => {
    const forward = new Map<string, string>();
    for (const [token, original] of importedReverseMap.entries()) {
      forward.set(original, token);
    }
    return forward;
  }, [importedReverseMap]);

  const redactionResult = useMemo(
    () =>
      redactText(rawText, scanResult.detections, mode, {
        ignoredIds,
        seedForwardMap: mode === 'PSEUDONYMIZE' ? seedForwardMap : undefined,
      }),
    [rawText, scanResult.detections, mode, ignoredIds, seedForwardMap],
  );

  const csvInfo = useMemo(() => {
    const parsed = parseCsv(rawText);
    const isCsv = parsed.headers.length >= 2 && parsed.rows.length >= 1;
    return { isCsv, colCount: parsed.headers.length };
  }, [rawText]);

  const handleLoadSample = useCallback(
    (id: SampleDatasetId) => {
      const sample = generateSampleDataset(id);
      setRawText(sample.content);
      setActiveSampleId(id);
      setIgnoredIds(new Set());
      setCustomRules([
        {
          id: `sample-${id}-${Date.now()}`,
          pattern: sample.suggestedCustomRule,
          isRegex: false,
        },
      ]);
      if (id === 'hr') {
        setPreset('INDIA_DPDP');
      } else if (id === 'support') {
        setPreset('ALL');
      } else {
        setPreset('ALL');
      }
      pushToast(
        'info',
        `Loaded ${sample.label}`,
        'Fresh synthetic PII & decoy IDs generated locally.',
      );
    },
    [pushToast],
  );

  const handleChangeText = useCallback((next: string) => {
    setRawText(next);
    setActiveSampleId(null);
    setIgnoredIds(new Set());
  }, []);

  const handleToggleIgnore = useCallback((detectionId: string) => {
    setIgnoredIds((prev) => {
      const next = new Set(prev);
      if (next.has(detectionId)) {
        next.delete(detectionId);
      } else {
        next.add(detectionId);
      }
      return next;
    });
  }, []);

  const handleAddCustomRule = useCallback(
    (pattern: string, isRegex: boolean) => {
      const id = `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setCustomRules((prev) => [...prev, { id, pattern, isRegex }]);
      pushToast('info', 'Added custom rule', isRegex ? `/${pattern}/` : pattern);
    },
    [pushToast],
  );

  const handleRemoveCustomRule = useCallback((id: string) => {
    setCustomRules((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleImportKeyMap = useCallback(
    (entries: Array<{ token: string; original: string; category?: EntityCategory }>) => {
      setImportedReverseMap((prev) => {
        const next = new Map(prev);
        for (const item of entries) {
          next.set(item.token, item.original);
        }
        return next;
      });
    },
    [],
  );

  const handleWipeRam = useCallback(() => {
    setRawText('');
    setActiveSampleId(null);
    setCustomRules([]);
    setIgnoredIds(new Set());
    setImportedReverseMap(new Map());
    pushToast(
      'danger',
      'RAM Wiped Successfully',
      'All inputs, diff panes, custom rules, and pseudonym vault keys purged from browser memory.',
    );
  }, [pushToast]);

  const handleSimulateLeak = useCallback(async () => {
    const receipt = await runSimulatedLeakTest();
    if (receipt.blocked) {
      pushToast(
        'success',
        'Outbound Leak Blocked (0 Bytes Sent)',
        `Enforced by ${receipt.mechanism}.`,
      );
    } else {
      pushToast('danger', 'Leak Probe Warning', receipt.detail);
    }
  }, [pushToast]);

  const handleAddPromptLog = useCallback(
    (entry: Omit<PromptLogEntry, 'id' | 'timestamp'>) => {
      setPromptLogs((prev) => [
        ...prev,
        {
          ...entry,
          id: `pl-${Date.now()}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    },
    [],
  );

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-transparent text-[#F4F5F8]">
      <Navbar
        bytesSent={telemetry.bytesSent}
        externalCalls={telemetry.externalCalls}
        activeSection={activeSection}
        onWipeRam={handleWipeRam}
      />

      <main>
        <HeroSection
          onOpenWorkbench={() => scrollToSection('workbench')}
          onLoadSampleData={() => {
            handleLoadSample('support');
            scrollToSection('workbench');
          }}
        />

        <WorkbenchSection
          rawText={rawText}
          onChangeText={handleChangeText}
          activeSampleId={activeSampleId}
          onLoadSample={handleLoadSample}
          preset={preset}
          onChangePreset={setPreset}
          mode={mode}
          onChangeMode={setMode}
          customRules={customRules}
          onAddCustomRule={handleAddCustomRule}
          onRemoveCustomRule={handleRemoveCustomRule}
          scanResult={scanResult}
          redactionResult={redactionResult}
          ignoredIds={ignoredIds}
          onToggleIgnore={handleToggleIgnore}
          onClearIgnored={() => setIgnoredIds(new Set())}
          isCsvDetected={csvInfo.isCsv}
          csvColCount={csvInfo.colCount}
          bytesSent={telemetry.bytesSent}
          externalCalls={telemetry.externalCalls}
          onNotify={pushToast}
        />

        <CsvStudioSection
          rawText={rawText}
          preset={preset}
          mode={mode}
          customRules={customRules}
          onLoadCsvSample={() => handleLoadSample('csv')}
          onNotify={pushToast}
        />

        <KeyVaultSection
          mode={mode}
          onSwitchToPseudonymize={() => setMode('PSEUDONYMIZE')}
          activeVaultEntries={redactionResult.vaultEntries}
          activeReverseMap={redactionResult.reverseMap}
          importedReverseMap={importedReverseMap}
          onImportKeyMap={handleImportKeyMap}
          currentSanitizedText={redactionResult.sanitizedText}
          onNotify={pushToast}
        />

        <ZeroTrustProofSection
          telemetry={telemetry}
          onSimulateOutboundLeak={handleSimulateLeak}
        />

        <PromptLogSection
          entries={promptLogs}
          onAddEntry={handleAddPromptLog}
          onNotify={pushToast}
        />
      </main>

      <Footer />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
