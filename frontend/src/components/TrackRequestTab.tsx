import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, Search, XCircle } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { trustPassApi } from '../api/client';
import type { ApplicationStatus, ServiceApplication } from '../types';
import { ApplicationStatusBadge } from './StatusBadge';

const STEPS: ApplicationStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'COMPLETED',
];

export function TrackRequestTab({
  initialQuery,
}: {
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery || '');
  const [results, setResults] = useState<ServiceApplication[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const data = await trustPassApi.trackApplications(trimmed);
      setResults(data);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setResults([]);
      setError(
        axiosErr.response?.data?.message ||
          'No matching service requests found.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      void runSearch(initialQuery);
    }
  }, [initialQuery]);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-lg font-bold text-slate-900">
          Track Service Application
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Enter a TrustPass Reference Number (e.g.{' '}
          <code className="font-mono">LTP-2026-0001-XXX</code>) or a resident
          LagID (e.g. <code className="font-mono">LAG100001</code>).
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(query);
          }}
          className="mt-4 flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Reference Number or LagID..."
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-4 font-mono text-sm uppercase placeholder:normal-case focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A2540] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0A2540]/90 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Searching...
              </>
            ) : (
              'Track Status'
            )}
          </button>
        </form>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
          </div>
        )}
      </div>

      {results.map((app) => {
        const currentStepIdx = STEPS.indexOf(app.status);
        return (
          <div
            key={app.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
          >
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-base font-bold text-[#0A2540]">
                    {app.referenceNumber}
                  </span>
                  <ApplicationStatusBadge status={app.status} />
                </div>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {app.programme.name}
                </p>
                <p className="text-xs text-slate-500">
                  {app.firstName} {app.lastName} ({app.lagId}) · Submitted{' '}
                  {new Date(app.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="shrink-0 self-start rounded-xl border border-slate-200 p-2 sm:self-center">
                <QRCodeSVG
                  value={JSON.stringify({
                    ref: app.referenceNumber,
                    lagId: app.lagId,
                    status: app.status,
                  })}
                  size={64}
                />
              </div>
            </div>

            {app.status === 'REJECTED' ? (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold">Application Rejected</p>
                  {app.reviewNotes && (
                    <p className="mt-0.5 text-xs text-rose-700">
                      {app.reviewNotes}
                      {app.reviewedBy ? ` — ${app.reviewedBy}` : ''}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {STEPS.map((step, idx) => {
                  const done = currentStepIdx >= idx;
                  return (
                    <div
                      key={step}
                      className={`rounded-xl border p-3 ${
                        done
                          ? 'border-emerald-200 bg-emerald-50/70'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Clock className="h-4 w-4 text-slate-400" />
                        )}
                        <span
                          className={`text-xs font-bold ${
                            done ? 'text-emerald-900' : 'text-slate-500'
                          }`}
                        >
                          {step.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {app.reviewNotes && app.status !== 'REJECTED' && (
              <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <strong>Reviewer Note:</strong> {app.reviewNotes}{' '}
                {app.reviewedBy ? `— ${app.reviewedBy}` : ''}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
