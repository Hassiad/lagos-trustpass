import { useEffect, useState } from 'react';
import { Loader2, X, XCircle } from 'lucide-react';
import type { ServiceApplication } from '../types';

interface RejectReasonModalProps {
  application: ServiceApplication | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (applicationId: string, reason?: string) => Promise<void>;
}

export function RejectReasonModal({
  application,
  isSubmitting,
  onClose,
  onConfirm,
}: RejectReasonModalProps) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!application) return;
    setReason('');
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [application]);

  if (!application) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Reject Service Application
              </h3>
              <p className="font-mono text-xs text-slate-500">
                {application.referenceNumber} · {application.firstName}{' '}
                {application.lastName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Rejection Note (Optional — visible to resident in Track Request)
          </label>
          <textarea
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Supporting household documentation incomplete or outside programme catchment..."
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-800 focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
          <p className="mt-1 text-right text-[11px] text-slate-400">
            {reason.length}/500
          </p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() =>
              void onConfirm(application.id, reason.trim() || undefined)
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Rejecting...
              </>
            ) : (
              'Confirm Rejection'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
