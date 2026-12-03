import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Upload,
  Zap,
} from 'lucide-react';
import { trustPassApi } from '../api/client';
import type { ApiTelemetry, BatchAuditRun, BatchResultItem } from '../types';
import { BatchStatusBadge } from './StatusBadge';

export function BulkAuditTab({
  onTelemetry,
}: {
  onTelemetry: (t: ApiTelemetry) => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('Lagos Ward Beneficiary Roster Audit');
  const [rawInput, setRawInput] = useState(
    'LAG100001\nLAG100002\nLAG100003\nLAG999999\nnot-an-id',
  );
  const [isRunning, setIsRunning] = useState(false);
  const [activeRun, setActiveRun] = useState<BatchAuditRun | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');

  const { data: recentRuns = [] } = useQuery({
    queryKey: ['batch-audits'],
    queryFn: trustPassApi.listBatchAudits,
  });

  const parseLagIds = (text: string): string[] => {
    return text
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    // Extract tokens that look like IDs or first column of CSV
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.split(',')[0]?.trim())
      .filter((cell) => cell && cell.toLowerCase() !== 'lag_id' && cell.toLowerCase() !== 'lagid');
    setRawInput(lines.slice(0, 100).join('\n'));
    setTitle(file.name.replace(/\.[^/.]+$/, ''));
    toast.success(`Loaded ${Math.min(lines.length, 100)} entries from ${file.name}`);
  };

  const handleRunBatch = async (overrideIds?: string[]) => {
    const ids = overrideIds || parseLagIds(rawInput);
    if (ids.length === 0) {
      toast.error('Enter at least 1 LagID');
      return;
    }
    if (ids.length > 100) {
      toast.error('Maximum 100 LagIDs allowed per batch request');
      return;
    }

    setIsRunning(true);
    try {
      const res = await trustPassApi.runBatchAudit({
        title: title.trim() || undefined,
        lagIds: ids,
      });
      onTelemetry(res.telemetry);
      setActiveRun(res.data);
      toast.success(
        `Batch complete: ${res.data.foundCount}/${res.data.requestedCount} verified`,
      );
      await queryClient.invalidateQueries({ queryKey: ['batch-audits'] });
      await queryClient.invalidateQueries({ queryKey: ['metrics'] });
      await queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      toast.error(axiosErr.response?.data?.message || 'Batch verification failed');
    } finally {
      setIsRunning(false);
    }
  };

  const handleInlineReverify = async (idx: number) => {
    if (!activeRun) return;
    const updatedIds = activeRun.resultsJson.map((item, i) =>
      i === idx ? editValue.trim() : item.lag_id,
    );
    setEditingIndex(null);
    setRawInput(updatedIds.join('\n'));
    await handleRunBatch(updatedIds);
  };

  const exportCsv = (run: BatchAuditRun) => {
    const header = 'lag_id,status,first_name,last_name,message\n';
    const rows = run.resultsJson
      .map((r: BatchResultItem) =>
        [
          r.lag_id,
          r.status,
          r.identity?.first_name || '',
          r.identity?.last_name || '',
          `"${(r.message || '').replace(/"/g, '""')}"`,
        ].join(','),
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${run.batchCode}-reconciliation.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const parsedCount = parseLagIds(rawInput).length;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left: Input & CSV Upload */}
      <div className="space-y-6 lg:col-span-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0A2540]/10 px-2.5 py-0.5 text-xs font-semibold text-[#0A2540]">
                POST /api/v1/identity/lag/batch
              </span>
              <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                Bulk Beneficiary Audit
              </h2>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Paste 1–100 LagIDs or upload a CSV to reconcile active residents,
            inactive records, and malformed IDs in a single call.
          </p>

          <div className="mt-4 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Audit Run Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV / TXT
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setRawInput(
                    'LAG100001\nLAG100002\nLAG100003\nLAG100004\nLAG999999\nnot-an-id\n  lag100005  ',
                  );
                  toast.success('Loaded mixed test batch (valid, inactive, malformed)');
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Zap className="h-3.5 w-3.5" />
                Load Mixed Test Batch
              </button>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  LagIDs (newline or comma separated)
                </span>
                <span
                  className={`font-mono ${
                    parsedCount > 100 ? 'font-bold text-rose-600' : 'text-slate-500'
                  }`}
                >
                  {parsedCount} / 100
                </span>
              </div>
              <textarea
                rows={7}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <button
              type="button"
              disabled={isRunning || parsedCount === 0 || parsedCount > 100}
              onClick={() => void handleRunBatch()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A2540] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0A2540]/90 disabled:opacity-50"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Reconciling Batch...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4" />
                  Run Batch Reconciliation
                </>
              )}
            </button>
          </div>
        </section>

        {/* Recent Batch Runs */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900">
            Recent Reconciliation Runs
          </h3>
          <div className="mt-3 space-y-2">
            {recentRuns.length === 0 ? (
              <p className="text-xs text-slate-500">No batch runs recorded yet.</p>
            ) : (
              recentRuns.slice(0, 5).map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={async () => {
                    const full = await trustPassApi.getBatchAudit(run.id);
                    setActiveRun(full);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 p-3 text-left transition hover:border-emerald-300 hover:bg-slate-50"
                >
                  <div>
                    <p className="text-xs font-bold text-[#0A2540]">
                      {run.batchCode} · {run.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {run.foundCount} found · {run.notFoundCount} missing ·{' '}
                      {run.invalidCount} invalid ({run.latencyMs}ms)
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Right: Reconciliation Results */}
      <div className="lg:col-span-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          {activeRun ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="font-mono text-xs font-bold text-emerald-700">
                    {activeRun.batchCode}
                  </p>
                  <h3 className="text-lg font-bold text-slate-900">
                    {activeRun.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => exportCsv(activeRun)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-slate-500">
                    Requested
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {activeRun.requestedCount}
                  </p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-emerald-700">
                    Found
                  </p>
                  <p className="mt-1 text-xl font-bold text-emerald-800">
                    {activeRun.foundCount}
                  </p>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-amber-700">
                    Not Found
                  </p>
                  <p className="mt-1 text-xl font-bold text-amber-800">
                    {activeRun.notFoundCount}
                  </p>
                </div>
                <div className="rounded-xl bg-rose-50 p-3">
                  <p className="text-[11px] font-semibold uppercase text-rose-700">
                    Invalid ID
                  </p>
                  <p className="mt-1 text-xl font-bold text-rose-800">
                    {activeRun.invalidCount}
                  </p>
                </div>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5">#</th>
                      <th className="px-3 py-2.5">LagID</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Resident</th>
                      <th className="px-3 py-2.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeRun.resultsJson.map((item, idx) => (
                      <tr key={`${item.lag_id}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="px-3 py-2.5 text-slate-400">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-900">
                          {editingIndex === idx ? (
                            <input
                              type="text"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-28 rounded border border-emerald-500 px-2 py-1 font-mono text-xs"
                            />
                          ) : (
                            item.lag_id
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <BatchStatusBadge status={item.status} />
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {item.identity
                            ? `${item.identity.first_name} ${item.identity.last_name}`
                            : item.message}
                        </td>
                        <td className="px-3 py-2.5">
                          {item.status !== 'FOUND' && (
                            editingIndex === idx ? (
                              <button
                                type="button"
                                onClick={() => void handleInlineReverify(idx)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white"
                              >
                                <RefreshCw className="h-3 w-3" /> Re-verify
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingIndex(idx);
                                  setEditValue(item.lag_id);
                                }}
                                className="font-semibold text-[#0A2540] hover:underline"
                              >
                                Fix ID
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FileSpreadsheet className="mb-3 h-10 w-10 text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">
                Ready for Bulk Reconciliation
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Click "Run Batch Reconciliation" on the left to verify up to 100
                LagIDs in one request and inspect per-ID statuses.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
