import React from 'react';
import { CloseIcon, ShieldAlertIcon, ShieldCheckIcon } from './Icons';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'danger' | 'info';
  title: string;
  detail?: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2.5"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const borderAccent =
          toast.tone === 'danger'
            ? 'border-[#FF3B5C]/45 bg-[#120A0E]/95'
            : toast.tone === 'success'
              ? 'border-[#00E599]/40 bg-[#08120F]/95'
              : 'border-white/15 bg-[#0C0D12]/95';

        const iconColor =
          toast.tone === 'danger'
            ? 'text-[#FF3B5C]'
            : toast.tone === 'success'
              ? 'text-[#00E599]'
              : 'text-sky-400';

        return (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md transition-all ${borderAccent}`}
          >
            <div className={`mt-0.5 shrink-0 ${iconColor}`}>
              {toast.tone === 'danger' ? (
                <ShieldAlertIcon className="h-4 w-4" />
              ) : (
                <ShieldCheckIcon className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">{toast.title}</p>
              {toast.detail && (
                <p className="mt-0.5 text-xs text-[#8E93A4]">{toast.detail}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="rounded-md p-1 text-[#8E93A4] transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Dismiss notification"
            >
              <CloseIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
