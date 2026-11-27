import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_CATEGORIES,
  CATEGORY_META,
  type CompliancePreset,
  type CustomRule,
  type EntityCategory,
  type RedactionMode,
  type RedactionResult,
  type ScanResult,
} from '../engine/types';
import { type SampleDatasetId } from '../engine/sampleGenerator';
import { buildAuditCertificate, calculateRiskScore, computeSha256 } from '../engine/audit';
import {
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  EyeIcon,
  FileCertIcon,
  PlusIcon,
  RefreshIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TableIcon,
  UploadIcon,
} from './Icons';

interface WorkbenchSectionProps {
  rawText: string;
  onChangeText: (next: string) => void;
  activeSampleId: SampleDatasetId | null;
  onLoadSample: (id: SampleDatasetId) => void;
  preset: CompliancePreset;
  onChangePreset: (preset: CompliancePreset) => void;
  mode: RedactionMode;
  onChangeMode: (mode: RedactionMode) => void;
  customRules: CustomRule[];
  onAddCustomRule: (pattern: string, isRegex: boolean) => void;
  onRemoveCustomRule: (id: string) => void;
  scanResult: ScanResult;
  redactionResult: RedactionResult;
  ignoredIds: Set<string>;
  onToggleIgnore: (detectionId: string) => void;
  onClearIgnored: () => void;
  isCsvDetected: boolean;
  csvColCount: number;
  bytesSent: number;
  externalCalls: number;
  onNotify: (tone: 'success' | 'danger' | 'info', title: string, detail?: string) => void;
}

const SAMPLE_OPTIONS: Array<{ id: SampleDatasetId; label: string; sub: string }> = [
  { id: 'support', label: 'Support & Payment Log', sub: 'Luhn + IP + Repeated Email' },
  { id: 'hr', label: 'HR Resume & KYC', sub: 'Verhoeff D5 + PAN' },
  { id: 'csv', label: 'Clinical & Audit CSV', sub: 'RFC-4180 Multi-Column' },
];

const PRESET_OPTIONS: Array<{ id: CompliancePreset; label: string }> = [
  { id: 'ALL', label: 'All PII' },
  { id: 'INDIA_DPDP', label: 'India DPDP' },
  { id: 'PCI_DSS', label: 'PCI-DSS' },
  { id: 'GDPR', label: 'GDPR' },
];

const MODE_OPTIONS: Array<{ id: RedactionMode; label: string }> = [
  { id: 'FULL_MASK', label: 'Full Mask' },
  { id: 'PARTIAL_MASK', label: 'Partial Mask' },
  { id: 'PSEUDONYMIZE', label: 'Pseudonymize' },
];

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const WorkbenchSection: React.FC<WorkbenchSectionProps> = ({
  rawText,
  onChangeText,
  activeSampleId,
  onLoadSample,
  preset,
  onChangePreset,
  mode,
  onChangeMode,
  customRules,
  onAddCustomRule,
  onRemoveCustomRule,
  scanResult,
  redactionResult,
  ignoredIds,
  onToggleIgnore,
  onClearIgnored,
  isCsvDetected,
  csvColCount,
  bytesSent,
  externalCalls,
  onNotify,
}) => {
  const [leftView, setLeftView] = useState<'audit' | 'edit'>('audit');
  const [categoryFilter, setCategoryFilter] = useState<EntityCategory | null>(null);
  const [showDecoyDetails, setShowDecoyDetails] = useState(false);
  const [ruleInput, setRuleInput] = useState('');
  const [ruleIsRegex, setRuleIsRegex] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [inputSha256, setInputSha256] = useState<string>('');
  const [outputSha256, setOutputSha256] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const leftPaneRef = useRef<HTMLDivElement | null>(null);
  const leftTextAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const syncLockRef = useRef<'left' | 'right' | null>(null);

  const activeDetections = useMemo(
    () => scanResult.detections.filter((d) => !ignoredIds.has(d.id)),
    [scanResult.detections, ignoredIds],
  );

  const preRiskScore = useMemo(() => calculateRiskScore(activeDetections), [activeDetections]);
  const postRiskScore = 0;

  // Compute local Web Crypto SHA-256 digests whenever input or sanitized output changes
  useEffect(() => {
    let cancelled = false;
    Promise.all([computeSha256(rawText), computeSha256(redactionResult.sanitizedText)])
      .then(([inHash, outHash]) => {
        if (!cancelled) {
          setInputSha256(inHash);
          setOutputSha256(outHash);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInputSha256('web-crypto-unavailable');
          setOutputSha256('web-crypto-unavailable');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [rawText, redactionResult.sanitizedText]);

  const handleFileLoad = useCallback(
    (file: File) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        onChangeText(text);
        setLeftView('audit');
        onNotify('success', `Loaded ${file.name} locally`, `${text.length.toLocaleString()} chars parsed in RAM`);
      };
      reader.onerror = () => {
        onNotify('danger', 'Failed to read file', 'Ensure the file is a valid UTF-8 .txt or .csv file.');
      };
      reader.readAsText(file);
    },
    [onChangeText, onNotify],
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileLoad(file);
    }
  };

  const syncScroll = (source: 'left' | 'right') => {
    if (syncLockRef.current && syncLockRef.current !== source) {
      return;
    }
    const leftEl = leftView === 'edit' ? leftTextAreaRef.current : leftPaneRef.current;
    const rightEl = rightPaneRef.current;
    if (!leftEl || !rightEl) return;

    syncLockRef.current = source;
    const src = source === 'left' ? leftEl : rightEl;
    const dst = source === 'left' ? rightEl : leftEl;

    const srcMax = Math.max(1, src.scrollHeight - src.clientHeight);
    const dstMax = Math.max(0, dst.scrollHeight - dst.clientHeight);
    const ratio = src.scrollTop / srcMax;
    dst.scrollTop = Math.round(ratio * dstMax);

    window.requestAnimationFrame(() => {
      syncLockRef.current = null;
    });
  };

  const handleSubmitRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleInput.trim()) return;
    onAddCustomRule(ruleInput.trim(), ruleIsRegex);
    setRuleInput('');
  };

  const handleCopyOutput = async () => {
    try {
      await navigator.clipboard.writeText(redactionResult.sanitizedText);
      onNotify('success', 'Sanitized output copied', 'Clipboard updated from browser memory.');
    } catch {
      onNotify('danger', 'Clipboard access denied', 'Use Download Sanitized File instead.');
    }
  };

  const handleDownloadSanitized = () => {
    const ext = isCsvDetected ? 'csv' : 'txt';
    const mime = isCsvDetected ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8';
    downloadBlob(redactionResult.sanitizedText, `sentryzero-sanitized.${ext}`, mime);
    onNotify('success', `Downloaded sentryzero-sanitized.${ext}`, 'Generated locally via client-side Blob.');
  };

  const handleDownloadCertificate = async (format: 'txt' | 'json') => {
    const inHash = inputSha256 || (await computeSha256(rawText));
    const outHash = outputSha256 || (await computeSha256(redactionResult.sanitizedText));
    const cert = buildAuditCertificate({
      compliancePreset: preset,
      redactionMode: mode,
      preRiskScore,
      activeCounts: redactionResult.activeCounts,
      redactedEntities: redactionResult.activeCount,
      whitelistedEntities: redactionResult.ignoredCount,
      decoys: scanResult.decoys,
      inputHash: inHash,
      outputHash: outHash,
      outboundBytesSent: bytesSent,
      externalRequests: externalCalls,
    });

    if (format === 'json') {
      downloadBlob(
        JSON.stringify(cert.json, null, 2),
        `sentryzero-audit-${cert.json.certificateId.toLowerCase()}.json`,
        'application/json;charset=utf-8',
      );
      onNotify('success', 'Exported SHA-256 Audit Certificate (.json)', cert.json.certificateId);
    } else {
      downloadBlob(
        cert.text,
        `sentryzero-audit-${cert.json.certificateId.toLowerCase()}.txt`,
        'text/plain;charset=utf-8',
      );
      onNotify('success', 'Exported SHA-256 Audit Certificate (.txt)', cert.json.certificateId);
    }
  };

  // Build interactive left-pane fragments
  const leftFragments = useMemo(() => {
    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    for (const det of scanResult.detections) {
      if (det.start > cursor) {
        nodes.push(
          <span key={`plain-${cursor}`}>{rawText.slice(cursor, det.start)}</span>,
        );
      }

      const meta = CATEGORY_META[det.category];
      const isIgnored = ignoredIds.has(det.id);
      const isDimmed = categoryFilter !== null && categoryFilter !== det.category;

      nodes.push(
        <button
          key={det.id}
          type="button"
          onClick={() => onToggleIgnore(det.id)}
          title={
            isIgnored
              ? `${meta.label} (Whitelisted — click to re-enable redaction)`
              : `${meta.label}${det.subtype ? ` • ${det.subtype}` : ''} (${det.confidenceNote ?? 'Detected'}) — click to whitelist/ignore`
          }
          className={`mx-0.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-left font-mono-telemetry text-[13px] transition-all ${
            isIgnored
              ? 'border border-white/15 bg-white/[0.04] text-[#8E93A4] line-through opacity-65 hover:opacity-100'
              : 'border hover:brightness-125'
          } ${isDimmed ? 'opacity-25' : ''}`}
          style={
            isIgnored
              ? undefined
              : {
                  color: meta.color,
                  backgroundColor: meta.bgTint,
                  borderColor: meta.borderTint,
                }
          }
        >
          <span>{det.value}</span>
          <span className="rounded bg-black/35 px-1 text-[9px] font-bold tracking-wider uppercase">
            {isIgnored ? 'SKIP' : meta.shortLabel}
          </span>
        </button>,
      );
      cursor = det.end;
    }

    if (cursor < rawText.length) {
      nodes.push(<span key={`plain-end-${cursor}`}>{rawText.slice(cursor)}</span>);
    }

    return nodes;
  }, [rawText, scanResult.detections, ignoredIds, categoryFilter, onToggleIgnore]);

  // Build highlighted right-pane fragments
  const rightFragments = useMemo(() => {
    const outText = redactionResult.sanitizedText;
    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    for (const span of redactionResult.spans) {
      if (span.outStart > cursor) {
        nodes.push(<span key={`out-plain-${cursor}`}>{outText.slice(cursor, span.outStart)}</span>);
      }
      const meta = CATEGORY_META[span.category];
      const isDimmed = categoryFilter !== null && categoryFilter !== span.category;

      if (span.ignored) {
        nodes.push(
          <span
            key={`out-skip-${span.detectionId}`}
            className={`rounded border border-white/10 bg-white/[0.04] px-1 py-0.5 text-[#C5C9D6] ${isDimmed ? 'opacity-30' : ''}`}
          >
            {span.replacement}
          </span>,
        );
      } else {
        nodes.push(
          <span
            key={`out-mask-${span.detectionId}`}
            className={`rounded border border-[#00E599]/35 bg-[#00E599]/10 px-1.5 py-0.5 font-semibold text-[#00E599] ${isDimmed ? 'opacity-30' : ''}`}
            title={`Redacted ${meta.shortLabel} entity`}
          >
            {span.replacement}
          </span>,
        );
      }
      cursor = span.outEnd;
    }

    if (cursor < outText.length) {
      nodes.push(<span key={`out-end-${cursor}`}>{outText.slice(cursor)}</span>);
    }

    return nodes;
  }, [redactionResult, categoryFilter]);

  // SVG Risk Gauge geometry
  const gaugeRadius = 26;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference - (preRiskScore / 100) * gaugeCircumference;
  const gaugeStroke =
    preRiskScore >= 60 ? '#FF3B5C' : preRiskScore >= 25 ? '#F59E0B' : '#00E599';

  return (
    <section id="workbench" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      {/* Section Heading */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs font-semibold tracking-widest text-[#00E599] uppercase">
            01 / Core Redaction Engine
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            Live PII Sanitizer Workbench
          </h2>
        </div>

        {isCsvDetected && (
          <a
            href="#csv-studio"
            className="inline-flex items-center gap-2 rounded-lg border border-[#00E599]/35 bg-[#00E599]/10 px-3.5 py-2 text-xs font-semibold text-[#00E599] transition-colors hover:bg-[#00E599]/20"
          >
            <TableIcon className="h-4 w-4" />
            <span>CSV Detected ({csvColCount} Columns) — Open CSV Studio</span>
          </a>
        )}
      </div>

      {/* Top Control Strip */}
      <div className="surface-card rounded-2xl p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 1-Click Runtime Sample Loader */}
          <div className="lg:col-span-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono-telemetry text-[11px] font-semibold tracking-wider text-[#8E93A4] uppercase">
                Runtime Synthetic Datasets
              </span>
              {activeSampleId && (
                <button
                  type="button"
                  onClick={() => onLoadSample(activeSampleId)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#00E599] hover:underline"
                >
                  <RefreshIcon className="h-3 w-3" />
                  Regenerate IDs
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {SAMPLE_OPTIONS.map((sample) => {
                const active = activeSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => onLoadSample(sample.id)}
                    className={`rounded-xl border px-3 py-2 text-left transition-all ${
                      active
                        ? 'border-white/40 bg-white/[0.08] text-white'
                        : 'border-white/[0.08] bg-[#08090D] text-[#8E93A4] hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <p className="text-xs font-semibold text-white">{sample.label}</p>
                    <p className="mt-0.5 truncate font-mono-telemetry text-[10px] text-[#8E93A4]">
                      {sample.sub}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Drag & Drop FileReader Uploader */}
          <div className="lg:col-span-3">
            <span className="mb-2 block font-mono-telemetry text-[11px] font-semibold tracking-wider text-[#8E93A4] uppercase">
              Local FileReader (.txt / .csv)
            </span>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
              }}
              className={`flex h-[54px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-3 transition-all ${
                isDraggingFile
                  ? 'border-[#00E599] bg-[#00E599]/10 text-[#00E599]'
                  : 'border-white/15 bg-[#08090D] text-[#8E93A4] hover:border-white/30 hover:text-white'
              }`}
            >
              <UploadIcon className="h-4 w-4 shrink-0" />
              <span className="truncate text-xs font-medium">
                Drop .txt / .csv or <span className="text-white underline">Browse</span>
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.csv,.log,.json,.md"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileLoad(file);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* Compliance Preset + Redaction Mode */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-4">
            <div>
              <span className="mb-1.5 block font-mono-telemetry text-[11px] font-semibold tracking-wider text-[#8E93A4] uppercase">
                Compliance Preset
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePreset(opt.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                      preset === opt.id
                        ? 'border-white bg-white text-[#050507]'
                        : 'border-white/10 bg-[#08090D] text-[#8E93A4] hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block font-mono-telemetry text-[11px] font-semibold tracking-wider text-[#8E93A4] uppercase">
                Redaction Mode
              </span>
              <div className="grid grid-cols-3 rounded-xl border border-white/10 bg-[#08090D] p-1">
                {MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeMode(opt.id)}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-all ${
                      mode === opt.id
                        ? 'bg-white text-[#050507] shadow-sm'
                        : 'text-[#8E93A4] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Custom Rule Input Bar */}
        <div className="mt-4 border-t border-white/[0.08] pt-4">
          <form onSubmit={handleSubmitRule} className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-telemetry text-[11px] font-semibold tracking-wider text-[#8E93A4] uppercase">
              Custom Rules:
            </span>
            <input
              type="text"
              value={ruleInput}
              onChange={(e) => setRuleInput(e.target.value)}
              placeholder={ruleIsRegex ? 'Enter JS regex e.g. EMP-\\d{4}' : 'Add keyword e.g. Project-Obsidian-Vault'}
              className="min-w-[220px] flex-1 rounded-lg border border-white/10 bg-[#08090D] px-3 py-1.5 font-mono-telemetry text-xs text-white placeholder-[#8E93A4]/60 focus:border-[#EC4899] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setRuleIsRegex((v) => !v)}
              className={`rounded-lg border px-2.5 py-1.5 font-mono-telemetry text-xs font-semibold transition-colors ${
                ruleIsRegex
                  ? 'border-[#EC4899]/60 bg-[#EC4899]/15 text-[#EC4899]'
                  : 'border-white/10 bg-[#08090D] text-[#8E93A4] hover:text-white'
              }`}
            >
              {ruleIsRegex ? 'Mode: Regex' : 'Mode: Keyword'}
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#050507] transition-colors hover:bg-neutral-200"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              <span>Add Rule</span>
            </button>

            {/* Active custom rule chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {customRules.map((rule) => {
                const err = scanResult.ruleErrors[rule.id];
                return (
                  <span
                    key={rule.id}
                    title={err || undefined}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-telemetry text-[11px] ${
                      err
                        ? 'border-[#FF3B5C]/50 bg-[#FF3B5C]/15 text-[#FF3B5C]'
                        : 'border-[#EC4899]/40 bg-[#EC4899]/12 text-[#EC4899]'
                    }`}
                  >
                    <span>
                      {rule.isRegex ? `/${rule.pattern}/` : rule.pattern}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomRule(rule.id)}
                      className="rounded-full p-0.5 hover:bg-white/10"
                      aria-label={`Remove rule ${rule.pattern}`}
                    >
                      <CloseIcon className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          </form>
        </div>
      </div>

      {/* Live Audit Telemetry Bar */}
      <div className="surface-card mt-4 rounded-2xl p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          {/* Risk Score Gauge */}
          <div className="flex items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden="true">
                <circle
                  cx="32"
                  cy="32"
                  r={gaugeRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={gaugeRadius}
                  fill="none"
                  stroke={gaugeStroke}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeOffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <span className="font-mono-telemetry absolute text-sm font-bold text-white">
                {preRiskScore}
              </span>
            </div>

            <div>
              <p className="font-mono-telemetry text-[11px] uppercase tracking-wider text-[#8E93A4]">
                Privacy Risk Gauge
              </p>
              <div className="mt-1 flex items-center gap-2 font-mono-telemetry text-xs">
                <span className="text-[#FF3B5C]">Raw: {preRiskScore}/100</span>
                <span className="text-[#8E93A4]">→</span>
                <span className="rounded bg-[#00E599]/15 px-1.5 py-0.5 font-bold text-[#00E599]">
                  Clean: {postRiskScore}/100
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#8E93A4]">
                {redactionResult.activeCount} masked • {redactionResult.ignoredCount} whitelisted
                {redactionResult.ignoredCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearIgnored}
                    className="ml-2 text-[#00E599] underline hover:text-white"
                  >
                    Reset Whitelist
                  </button>
                )}
              </p>
            </div>
          </div>

          {/* Clickable Color-Coded Entity Count Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {ALL_CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const count = redactionResult.activeCounts[cat];
              const isSelected = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter((prev) => (prev === cat ? null : cat))}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-telemetry text-[11px] font-semibold transition-all ${
                    isSelected
                      ? 'ring-2 ring-white/60'
                      : count === 0
                        ? 'opacity-45 hover:opacity-80'
                        : 'hover:brightness-125'
                  }`}
                  style={{
                    color: meta.color,
                    backgroundColor: meta.bgTint,
                    borderColor: meta.borderTint,
                  }}
                  title="Click to highlight/filter this entity category in the diff viewer"
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span>{meta.shortLabel}</span>
                  <span className="rounded bg-black/40 px-1.5 py-0.2 text-white">{count}</span>
                </button>
              );
            })}
          </div>

          {/* False Positives Preserved Shield */}
          <button
            type="button"
            onClick={() => setShowDecoyDetails((prev) => !prev)}
            className="flex shrink-0 items-center gap-2.5 rounded-xl border border-[#00E599]/35 bg-[#00E599]/[0.07] px-3.5 py-2 text-left transition-colors hover:bg-[#00E599]/15"
          >
            <ShieldCheckIcon className="h-5 w-5 text-[#00E599]" />
            <div>
              <p className="font-mono-telemetry text-xs font-bold text-[#00E599]">
                {scanResult.decoys.length} False Positives Preserved
              </p>
              <p className="text-[11px] text-[#8E93A4]">
                Non-Luhn / Non-Verhoeff decoys untouched
              </p>
            </div>
          </button>
        </div>

        {/* Expandable Preserved Decoy Audit Strip */}
        {showDecoyDetails && (
          <div className="mt-3 border-t border-white/[0.08] pt-3">
            <p className="mb-2 font-mono-telemetry text-[11px] font-semibold text-[#00E599]">
              PRESERVED DECOY AUDIT TRAIL ({scanResult.decoys.length} safely ignored):
            </p>
            {scanResult.decoys.length === 0 ? (
              <p className="text-xs text-[#8E93A4]">
                No rejected numeric decoys detected in the current payload.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {scanResult.decoys.map((decoy) => (
                  <div
                    key={decoy.id}
                    className="rounded-lg border border-white/[0.08] bg-[#08090D] px-3 py-2 font-mono-telemetry text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{decoy.value}</span>
                      <span className="text-[10px] text-[#00E599]">{decoy.candidateType}</span>
                    </div>
                    <p className="mt-1 text-[10px] text-[#8E93A4]">{decoy.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Synchronized Side-by-Side Diff Viewer */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left Pane: Original Input / Click-to-Ignore Chips */}
        <div className="surface-card flex flex-col overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#090A0F] px-4 py-3">
            <div className="flex items-center gap-2">
              <ShieldAlertIcon className="h-4 w-4 text-[#FF3B5C]" />
              <span className="text-xs font-bold tracking-wide text-white uppercase">
                Original Input
              </span>
              <span className="font-mono-telemetry text-[11px] text-[#8E93A4]">
                {leftView === 'audit' ? 'Click any chip to whitelist' : 'Raw Editor'}
              </span>
            </div>

            <div className="flex items-center rounded-lg border border-white/10 bg-[#050507] p-0.5">
              <button
                type="button"
                onClick={() => setLeftView('audit')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  leftView === 'audit' ? 'bg-white text-[#050507]' : 'text-[#8E93A4] hover:text-white'
                }`}
              >
                <EyeIcon className="h-3 w-3" />
                Audit Chips
              </button>
              <button
                type="button"
                onClick={() => setLeftView('edit')}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  leftView === 'edit' ? 'bg-white text-[#050507]' : 'text-[#8E93A4] hover:text-white'
                }`}
              >
                Edit Raw
              </button>
            </div>
          </div>

          {leftView === 'edit' ? (
            <textarea
              ref={leftTextAreaRef}
              value={rawText}
              onChange={(e) => onChangeText(e.target.value)}
              onScroll={() => syncScroll('left')}
              spellCheck={false}
              placeholder="Paste raw logs, KYC dossiers, support tickets, or drop a .txt / .csv file..."
              className="font-mono-telemetry h-[380px] w-full resize-none bg-[#050507]/60 p-4 text-[13px] leading-[1.65] text-[#E6E8F0] placeholder-[#8E93A4]/50 focus:outline-none"
            />
          ) : (
            <div
              ref={leftPaneRef}
              onScroll={() => syncScroll('left')}
              className="font-mono-telemetry h-[380px] overflow-y-auto whitespace-pre-wrap break-words bg-[#050507]/60 p-4 text-[13px] leading-[1.65] text-[#D7DBE7]"
            >
              {rawText.length === 0 ? (
                <span className="text-[#8E93A4]">
                  RAM buffer cleared. Load a sample dataset above or switch to &ldquo;Edit Raw&rdquo; to
                  paste text.
                </span>
              ) : (
                leftFragments
              )}
            </div>
          )}
        </div>

        {/* Right Pane: Sanitized Output */}
        <div className="surface-card flex flex-col overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] bg-[#090A0F] px-4 py-3">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="h-4 w-4 text-[#00E599]" />
              <span className="text-xs font-bold tracking-wide text-white uppercase">
                Sanitized Output
              </span>
              <span className="rounded border border-[#00E599]/30 bg-[#00E599]/10 px-1.5 py-0.5 font-mono-telemetry text-[10px] font-semibold text-[#00E599]">
                {mode.replace('_', ' ')}
              </span>
            </div>

            <span className="font-mono-telemetry text-[11px] text-[#8E93A4]">
              Sync Scroll Locked
            </span>
          </div>

          <div
            ref={rightPaneRef}
            onScroll={() => syncScroll('right')}
            data-testid="sanitized-output-pane"
            className="font-mono-telemetry h-[380px] overflow-y-auto whitespace-pre-wrap break-words bg-[#050507]/60 p-4 text-[13px] leading-[1.65] text-[#E6E8F0]"
          >
            {rawText.length === 0 ? (
              <span className="text-[#8E93A4]">Sanitized output will appear here in real time.</span>
            ) : (
              rightFragments
            )}
          </div>
        </div>
      </div>

      {/* Export Action Bar */}
      <div className="surface-card mt-4 flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
        <div className="font-mono-telemetry space-y-1 text-[11px] text-[#8E93A4]">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              INPUT SHA-256:{' '}
              <span className="text-white">{inputSha256 ? inputSha256.slice(0, 16) : '...'}…</span>
            </span>
            <span>•</span>
            <span>
              CLEAN SHA-256:{' '}
              <span className="text-[#00E599]">
                {outputSha256 ? outputSha256.slice(0, 16) : '...'}…
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopyOutput}
            disabled={!rawText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#08090D] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.06] disabled:opacity-40"
          >
            <CopyIcon className="h-3.5 w-3.5" />
            <span>Copy Clean Output</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSanitized}
            disabled={!rawText}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#050507] transition-colors hover:bg-neutral-200 disabled:opacity-40"
          >
            <DownloadIcon className="h-3.5 w-3.5" />
            <span>Download Sanitized File (.{isCsvDetected ? 'csv' : 'txt'})</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadCertificate('txt')}
            disabled={!rawText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E599]/40 bg-[#00E599]/10 px-3 py-2 text-xs font-semibold text-[#00E599] transition-colors hover:bg-[#00E599]/20 disabled:opacity-40"
          >
            <FileCertIcon className="h-3.5 w-3.5" />
            <span>Audit Cert (.txt)</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadCertificate('json')}
            disabled={!rawText}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#00E599]/40 bg-[#00E599]/10 px-3 py-2 text-xs font-semibold text-[#00E599] transition-colors hover:bg-[#00E599]/20 disabled:opacity-40"
          >
            <FileCertIcon className="h-3.5 w-3.5" />
            <span>Audit Cert (.json)</span>
          </button>
        </div>
      </div>
    </section>
  );
};
