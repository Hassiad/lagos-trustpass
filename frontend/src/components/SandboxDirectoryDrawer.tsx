import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { trustPassApi } from '../api/client';
import type { ApiTelemetry } from '../types';

interface SandboxDirectoryDrawerProps {
  open: boolean;
  onClose: () => void;
  onSelectLagId: (lagId: string) => void;
  onTelemetry: (t: ApiTelemetry) => void;
}

export function SandboxDirectoryDrawer({
  open,
  onClose,
  onSelectLagId,
  onTelemetry,
}: SandboxDirectoryDrawerProps) {
  const [page, setPage] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const limit = 10;

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['sandbox-directory', page, limit],
    queryFn: async () => {
      const res = await trustPassApi.getDirectory(page, limit);
      onTelemetry(res.telemetry);
      return res.data;
    },
    enabled: open,
  });

  const filteredContent = useMemo(() => {
    const list = data?.content ?? [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return list;
    return list.filter((p) => {
      const fullName = `${p.first_name} ${p.last_name}`.toLowerCase();
      return (
        p.lag_id.toLowerCase().includes(q) ||
        fullName.includes(q)
      );
    });
  }, [data?.content, searchTerm]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-slate-900/50 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col overflow-hidden bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0A2540] text-white">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                LagID Resident Directory
              </h2>
              <p className="text-xs text-slate-500">
                Assisted staff lookup & edge-case testing
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close directory"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search + Edge-Case Test IDs */}
        <div className="shrink-0 space-y-3 border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by LagID or resident name..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-8 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Edge-Case Test IDs (Negative Paths)
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onSelectLagId('LAG999999');
                  onClose();
                }}
                className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
              >
                Test Inactive/404 (LAG999999)
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectLagId('not-an-id');
                  onClose();
                }}
                className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-800 hover:bg-rose-100"
              >
                Test Malformed (not-an-id)
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable List (single clean scrollbar) */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-500">
              <Loader2 className="mb-2 h-6 w-6 animate-spin text-emerald-600" />
              <span className="text-sm">Fetching active sandbox residents...</span>
            </div>
          ) : isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              Unable to load sandbox directory. Ensure backend is running and
              LAG_API_KEY is configured.
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Total active records:{' '}
                  <strong className="text-slate-900">
                    {data?.totalElements ?? 0}
                  </strong>
                </span>
                <span>
                  Page {(data?.page ?? 0) + 1} of {data?.totalPages ?? 1}
                </span>
              </div>

              {filteredContent.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No residents on this page match "{searchTerm}". Try clearing
                  search or switching pages.
                </div>
              ) : (
                filteredContent.map((person) => (
                  <div
                    key={person.lag_id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/40"
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-[#0A2540]">
                          {person.lag_id}
                        </span>
                        {person.verification_status && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        )}
                      </div>
                      <p className="text-sm font-medium text-slate-800">
                        {person.first_name} {person.last_name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectLagId(person.lag_id);
                        onClose();
                      }}
                      className="rounded-lg bg-[#0A2540] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0A2540]/90"
                    >
                      Use ID
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-slate-200 px-5 py-3">
          <button
            type="button"
            disabled={page === 0 || isLoading}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <button
            type="button"
            disabled={!data || page + 1 >= data.totalPages || isLoading}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
