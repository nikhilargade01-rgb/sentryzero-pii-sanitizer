import React, { useMemo, useRef, useState } from 'react';
import { rehydrateText } from '../engine/redactor';
import { CATEGORY_META, type EntityCategory, type RedactionMode, type VaultEntry } from '../engine/types';
import {
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  EyeOffIcon,
  KeyIcon,
  LockIcon,
  RefreshIcon,
  ShieldCheckIcon,
  UploadIcon,
} from './Icons';

interface KeyVaultSectionProps {
  mode: RedactionMode;
  onSwitchToPseudonymize: () => void;
  activeVaultEntries: VaultEntry[];
  activeReverseMap: Map<string, string>;
  importedReverseMap: Map<string, string>;
  onImportKeyMap: (entries: Array<{ token: string; original: string; category?: EntityCategory }>) => void;
  currentSanitizedText: string;
  onNotify: (tone: 'success' | 'danger' | 'info', title: string, detail?: string) => void;
}

export const KeyVaultSection: React.FC<KeyVaultSectionProps> = ({
  mode,
  onSwitchToPseudonymize,
  activeVaultEntries,
  activeReverseMap,
  importedReverseMap,
  onImportKeyMap,
  currentSanitizedText,
  onNotify,
}) => {
  const [revealOriginals, setRevealOriginals] = useState(false);
  const [rehydrateInput, setRehydrateInput] = useState('');
  const keyFileInputRef = useRef<HTMLInputElement | null>(null);

  const mergedReverseMap = useMemo(() => {
    const merged = new Map<string, string>(importedReverseMap);
    for (const [token, original] of activeReverseMap.entries()) {
      merged.set(token, original);
    }
    return merged;
  }, [importedReverseMap, activeReverseMap]);

  const combinedRows = useMemo(() => {
    const map = new Map<string, VaultEntry>();
    for (const [token, original] of importedReverseMap.entries()) {
      const prefix = token.split('_')[0];
      const cat =
        (Object.keys(CATEGORY_META) as EntityCategory[]).find(
          (k) => CATEGORY_META[k].tokenPrefix === prefix,
        ) ?? 'CUSTOM';
      map.set(token, { token, original, category: cat, occurrences: 0 });
    }
    for (const entry of activeVaultEntries) {
      map.set(entry.token, entry);
    }
    return Array.from(map.values());
  }, [importedReverseMap, activeVaultEntries]);

  const rehydratedResult = useMemo(
    () => rehydrateText(rehydrateInput, mergedReverseMap),
    [rehydrateInput, mergedReverseMap],
  );

  const handleExportKeyJson = () => {
    if (combinedRows.length === 0) return;
    const payload = {
      schema: 'sentryzero-key-v1',
      exportedAt: new Date().toISOString(),
      executionMode: '100% Client-Side RAM Vault',
      mappings: combinedRows.map((entry) => ({
        token: entry.token,
        original: entry.original,
        category: entry.category,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sentryzero-key.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify(
      'success',
      'Exported sentryzero-key.json',
      `${combinedRows.length} token mappings saved locally.`,
    );
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result ?? '{}'));
        const list = Array.isArray(parsed.mappings)
          ? parsed.mappings
          : Array.isArray(parsed)
            ? parsed
            : null;
        if (!list) {
          throw new Error('Expected { mappings: [{ token, original }] } structure.');
        }
        const validEntries = list.filter(
          (item: unknown): item is { token: string; original: string; category?: EntityCategory } =>
            Boolean(
              item &&
                typeof item === 'object' &&
                typeof (item as Record<string, unknown>).token === 'string' &&
                typeof (item as Record<string, unknown>).original === 'string',
            ),
        );
        onImportKeyMap(validEntries);
        onNotify(
          'success',
          `Imported ${validEntries.length} vault keys`,
          'Keys loaded strictly into browser memory.',
        );
      } catch (err) {
        onNotify(
          'danger',
          'Invalid key JSON file',
          err instanceof Error ? err.message : 'Unable to parse key vault.',
        );
      }
    };
    reader.readAsText(file);
  };

  const handleCopyRestored = async () => {
    if (!rehydratedResult.rehydratedText) return;
    try {
      await navigator.clipboard.writeText(rehydratedResult.rehydratedText);
      onNotify('success', 'Restored text copied', 'Re-hydrated locally in browser memory.');
    } catch {
      onNotify('danger', 'Clipboard unavailable', 'Select and copy the restored output manually.');
    }
  };

  return (
    <section id="key-vault" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs font-semibold tracking-widest text-[#00E599] uppercase">
            03 / Reversible Pseudonymization
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            Local Key Vault &amp; Offline Re-Hydrator
          </h2>
          <p className="mt-1 text-sm text-[#8E93A4]">
            Inspect deterministic Map bindings, export or import{' '}
            <code className="text-white">sentryzero-key.json</code>, and restore AI responses
            containing <code className="text-[#00E599]">EMAIL_01</code> tokens completely offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode !== 'PSEUDONYMIZE' && (
            <button
              type="button"
              onClick={onSwitchToPseudonymize}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E599]/40 bg-[#00E599]/10 px-3.5 py-2 text-xs font-semibold text-[#00E599] transition-colors hover:bg-[#00E599]/20"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              <span>Enable Pseudonymize Mode</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => keyFileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0C0D12] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.06]"
          >
            <UploadIcon className="h-3.5 w-3.5" />
            <span>Import Key JSON</span>
          </button>
          <input
            ref={keyFileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportFile(file);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={handleExportKeyJson}
            disabled={combinedRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#050507] transition-colors hover:bg-neutral-200 disabled:opacity-40"
          >
            <DownloadIcon className="h-3.5 w-3.5" />
            <span>Export sentryzero-key.json</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Pseudonym Mapping Table */}
        <div className="surface-card flex flex-col overflow-hidden rounded-2xl lg:col-span-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#090A0F] px-4 py-3">
            <div className="flex items-center gap-2">
              <KeyIcon className="h-4 w-4 text-[#00E599]" />
              <span className="text-xs font-bold tracking-wide text-white uppercase">
                Pseudonym Mapping Table
              </span>
              <span className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono-telemetry text-[10px] text-white">
                {combinedRows.length} keys
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRevealOriginals((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#050507] px-2.5 py-1 text-[11px] font-semibold text-[#8E93A4] transition-colors hover:text-white"
            >
              {revealOriginals ? (
                <>
                  <EyeOffIcon className="h-3.5 w-3.5" />
                  <span>Blur Originals</span>
                </>
              ) : (
                <>
                  <EyeIcon className="h-3.5 w-3.5" />
                  <span>Reveal Originals</span>
                </>
              )}
            </button>
          </div>

          <div className="max-h-[340px] flex-1 overflow-y-auto">
            {combinedRows.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <LockIcon className="h-7 w-7 text-[#8E93A4]" />
                <p className="mt-2.5 text-sm font-semibold text-white">Key Vault Empty</p>
                <p className="mt-1 max-w-xs text-xs text-[#8E93A4]">
                  Switch the Workbench mode to <span className="text-white">Pseudonymize</span> or
                  import a saved <code className="text-white">sentryzero-key.json</code>.
                </p>
              </div>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead className="sticky top-0 border-b border-white/[0.08] bg-[#08090D] font-mono-telemetry text-[10px] tracking-wider text-[#8E93A4] uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Token</th>
                    <th className="px-4 py-2.5">Original Value</th>
                    <th className="px-4 py-2.5 text-right">Hits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-mono-telemetry text-xs">
                  {combinedRows.map((row) => {
                    const meta = CATEGORY_META[row.category];
                    return (
                      <tr key={row.token} className="hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5">
                          <span
                            className="inline-block rounded border px-2 py-0.5 text-[11px] font-bold"
                            style={{
                              color: meta.color,
                              backgroundColor: meta.bgTint,
                              borderColor: meta.borderTint,
                            }}
                          >
                            {row.token}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`text-white transition-all ${
                              revealOriginals ? '' : 'select-none blur-[5px]'
                            }`}
                          >
                            {row.original}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right text-[#8E93A4]">
                          {row.occurrences > 0 ? `${row.occurrences}×` : 'imported'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Right: Offline Re-Hydrator */}
        <div className="surface-card flex flex-col overflow-hidden rounded-2xl lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#090A0F] px-4 py-3">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="h-4 w-4 text-[#00E599]" />
              <span className="text-xs font-bold tracking-wide text-white uppercase">
                Offline Re-Hydrator
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRehydrateInput(currentSanitizedText)}
              disabled={!currentSanitizedText}
              className="rounded-lg border border-white/10 bg-[#050507] px-2.5 py-1 text-[11px] font-semibold text-[#00E599] transition-colors hover:border-[#00E599]/40 disabled:opacity-40"
            >
              Paste Current Sanitized Text
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-4">
            <div>
              <label
                htmlFor="rehydrate-input"
                className="mb-1.5 block font-mono-telemetry text-[11px] uppercase tracking-wider text-[#8E93A4]"
              >
                Sanitized AI Prompt / Response Input
              </label>
              <textarea
                id="rehydrate-input"
                value={rehydrateInput}
                onChange={(e) => setRehydrateInput(e.target.value)}
                rows={5}
                spellCheck={false}
                placeholder="Paste text containing tokens like EMAIL_01, PHONE_01, CARD_01 to restore original values locally..."
                className="font-mono-telemetry w-full resize-none rounded-xl border border-white/10 bg-[#050507]/80 p-3 text-xs leading-relaxed text-white placeholder-[#8E93A4]/50 focus:border-[#00E599] focus:outline-none"
              />
            </div>

            <div className="flex flex-1 flex-col">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-mono-telemetry text-[11px] uppercase tracking-wider text-[#8E93A4]">
                  Restored Local Output ({rehydratedResult.restoredCount} tokens restored)
                </span>
                <button
                  type="button"
                  onClick={handleCopyRestored}
                  disabled={!rehydratedResult.rehydratedText}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-white hover:text-[#00E599] disabled:opacity-40"
                >
                  <CopyIcon className="h-3 w-3" />
                  Copy Restored
                </button>
              </div>
              <div
                data-testid="rehydrated-output"
                className="font-mono-telemetry min-h-[115px] flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-[#00E599]/25 bg-[#050507]/80 p-3 text-xs leading-relaxed text-[#E6E8F0]"
              >
                {rehydratedResult.rehydratedText ? (
                  rehydratedResult.rehydratedText
                ) : (
                  <span className="text-[#8E93A4]/60">
                    Restored plaintext will appear here without any outbound calls.
                  </span>
                )}
              </div>
              {rehydratedResult.unknownTokens.length > 0 && (
                <p className="mt-2 font-mono-telemetry text-[11px] text-amber-400">
                  Unmapped tokens in input: {rehydratedResult.unknownTokens.join(', ')}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
