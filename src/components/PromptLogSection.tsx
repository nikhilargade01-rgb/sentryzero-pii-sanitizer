import React, { useState } from 'react';
import type { PromptLogEntry } from '../engine/types';
import { DownloadIcon, PlusIcon, TerminalIcon } from './Icons';

interface PromptLogSectionProps {
  entries: PromptLogEntry[];
  onAddEntry: (entry: Omit<PromptLogEntry, 'id' | 'timestamp'>) => void;
  onNotify: (tone: 'success' | 'danger' | 'info', title: string, detail?: string) => void;
}

export const PromptLogSection: React.FC<PromptLogSectionProps> = ({
  entries,
  onAddEntry,
  onNotify,
}) => {
  const [author, setAuthor] = useState('Security Engineer');
  const [stage, setStage] = useState('Verification Note');
  const [promptText, setPromptText] = useState('');
  const [outcome, setOutcome] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) return;
    onAddEntry({
      author: author.trim() || 'Engineer',
      stage: stage.trim() || 'Manual Entry',
      prompt: promptText.trim(),
      outcome: outcome.trim() || 'Recorded locally in session prompt log.',
    });
    setPromptText('');
    setOutcome('');
    onNotify('success', 'Prompt log entry added', 'Stored in local session memory.');
  };

  const handleExportMarkdown = () => {
    const lines = [
      '# SentryZero — Engineering & Audit Prompt Log',
      '',
      `Exported: ${new Date().toISOString()}`,
      `Execution Context: 100% Client-Side Browser Memory`,
      '',
      '---',
      '',
    ];

    entries.forEach((entry, idx) => {
      lines.push(`## ${idx + 1}. ${entry.stage}`);
      lines.push(`- **Timestamp:** \`${entry.timestamp}\``);
      lines.push(`- **Author:** ${entry.author}`);
      lines.push(`- **Prompt / Instruction:** ${entry.prompt}`);
      lines.push(`- **Outcome:** ${entry.outcome}`);
      lines.push('');
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'prompt-log.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('success', 'Exported prompt-log.md', `${entries.length} entries formatted as Markdown.`);
  };

  return (
    <section id="prompt-log" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-telemetry text-xs font-semibold tracking-widest text-[#00E599] uppercase">
            05 / Submission Deliverable
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] text-white sm:text-3xl">
            Interactive Engineering Prompt Log
          </h2>
          <p className="mt-1 text-sm text-[#8E93A4]">
            Append engineering/audit notes and export the full structured history as{' '}
            <code className="text-white">prompt-log.md</code> in 1 click.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#050507] transition-colors hover:bg-neutral-200"
        >
          <DownloadIcon className="h-3.5 w-3.5" />
          <span>Export prompt-log.md</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Timeline List */}
        <div className="surface-card rounded-2xl p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between border-b border-white/[0.08] pb-3">
            <span className="flex items-center gap-2 font-mono-telemetry text-xs font-bold text-white uppercase">
              <TerminalIcon className="h-4 w-4 text-[#00E599]" />
              Build &amp; Audit History ({entries.length})
            </span>
          </div>

          <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className="rounded-xl border border-white/[0.08] bg-[#08090D] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono-telemetry text-[10px] font-bold text-white">
                      #{String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-bold text-white">{entry.stage}</span>
                  </div>
                  <span className="font-mono-telemetry text-[10px] text-[#8E93A4]">
                    {entry.author} • {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>
                <p className="mt-2 font-mono-telemetry text-xs leading-relaxed text-[#D7DBE7]">
                  {entry.prompt}
                </p>
                <p className="mt-2 border-t border-white/[0.06] pt-2 text-[11px] text-[#00E599]">
                  Outcome: {entry.outcome}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Add Note Form */}
        <form
          onSubmit={handleSubmit}
          className="surface-card flex flex-col justify-between rounded-2xl p-5 lg:col-span-5"
        >
          <div className="space-y-3.5">
            <h3 className="text-sm font-bold text-white">Append Prompt / Audit Note</h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="log-stage"
                  className="mb-1 block font-mono-telemetry text-[10px] uppercase tracking-wider text-[#8E93A4]"
                >
                  Stage
                </label>
                <input
                  id="log-stage"
                  type="text"
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#08090D] px-3 py-2 text-xs text-white focus:border-[#00E599] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="log-author"
                  className="mb-1 block font-mono-telemetry text-[10px] uppercase tracking-wider text-[#8E93A4]"
                >
                  Author
                </label>
                <input
                  id="log-author"
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#08090D] px-3 py-2 text-xs text-white focus:border-[#00E599] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="log-prompt"
                className="mb-1 block font-mono-telemetry text-[10px] uppercase tracking-wider text-[#8E93A4]"
              >
                Prompt / Engineering Note
              </label>
              <textarea
                id="log-prompt"
                rows={4}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="Document an engineering decision, compliance check, or prompt refinement..."
                className="w-full resize-none rounded-lg border border-white/10 bg-[#08090D] px-3 py-2 font-mono-telemetry text-xs text-white placeholder-[#8E93A4]/50 focus:border-[#00E599] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="log-outcome"
                className="mb-1 block font-mono-telemetry text-[10px] uppercase tracking-wider text-[#8E93A4]"
              >
                Verified Outcome
              </label>
              <input
                id="log-outcome"
                type="text"
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                placeholder="e.g. Verified 0 outbound bytes and Luhn decoy preservation."
                className="w-full rounded-lg border border-white/10 bg-[#08090D] px-3 py-2 text-xs text-white placeholder-[#8E93A4]/50 focus:border-[#00E599] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!promptText.trim()}
            className="mt-5 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#050507] transition-colors hover:bg-neutral-200 disabled:opacity-40"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Add Entry to Log</span>
          </button>
        </form>
      </div>
    </section>
  );
};
