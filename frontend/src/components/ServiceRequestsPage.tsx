import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { trustPassApi } from '../api/client';
import type { ApplicationStatus, ServiceApplication, StaffUser } from '../types';
import { ApplicationStatusBadge } from './StatusBadge';
import { RejectReasonModal } from './RejectReasonModal';

interface ServiceRequestsPageProps {
  staffUser: StaffUser;
  onBack: () => void;
}

export function ServiceRequestsPage({
  staffUser,
  onBack,
}: ServiceRequestsPageProps) {
  const queryClient = useQueryClient();
  const isSupervisor = staffUser.role === 'ADMIN';

  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [programmeFilter, setProgrammeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [rejectTarget, setRejectTarget] = useState<ServiceApplication | null>(
    null,
  );
  const [isRejecting, setIsRejecting] = useState(false);

  const { data: metrics } = useQuery({
    queryKey: ['metrics'],
    queryFn: trustPassApi.getMetrics,
  });

  const { data: programmes = [] } = useQuery({
    queryKey: ['programmes'],
    queryFn: trustPassApi.getProgrammes,
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      'applications-paginated',
      page,
      limit,
      statusFilter,
      programmeFilter,
      search,
    ],
    queryFn: () =>
      trustPassApi.listApplicationsPaginated({
        page,
        limit,
        status: statusFilter || undefined,
        programmeCode: programmeFilter || undefined,
        search: search.trim() || undefined,
      }),
  });

  const handleTransition = async (
    id: string,
    status: ApplicationStatus,
    customNotes?: string,
  ) => {
    try {
      const res = await trustPassApi.updateApplicationStatus(id, {
        status,
        reviewedBy: staffUser.fullName,
        reviewNotes:
          customNotes ??
          (status === 'REJECTED'
            ? undefined
            : `Transitioned to ${status} via Case Registry`),
      });
      toast.success(res.message);
      await queryClient.invalidateQueries({ queryKey: ['applications'] });
      await queryClient.invalidateQueries({
        queryKey: ['applications-paginated'],
      });
      await queryClient.invalidateQueries({ queryKey: ['metrics'] });
      await queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      toast.error(axiosErr.response?.data?.message || 'Status update failed');
    }
  };

  const statusTabs: Array<{
    key: ApplicationStatus | '';
    label: string;
    count: number;
  }> = [
    { key: '', label: 'All', count: metrics?.totalApplications ?? 0 },
    {
      key: 'SUBMITTED',
      label: 'Submitted',
      count: metrics?.byStatus?.SUBMITTED ?? 0,
    },
    {
      key: 'UNDER_REVIEW',
      label: 'Under Review',
      count: metrics?.byStatus?.UNDER_REVIEW ?? 0,
    },
    {
      key: 'APPROVED',
      label: 'Approved',
      count: metrics?.byStatus?.APPROVED ?? 0,
    },
    {
      key: 'COMPLETED',
      label: 'Completed',
      count: metrics?.byStatus?.COMPLETED ?? 0,
    },
    {
      key: 'REJECTED',
      label: 'Rejected',
      count: metrics?.byStatus?.REJECTED ?? 0,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {isSupervisor ? 'Admin & Audit' : 'Review Queue'}
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              All Service Requests & Case Registry
            </h2>
            <p className="text-xs text-slate-500">
              Filter by lifecycle status, programme, Reference Number, or LagID
            </p>
          </div>
        </div>
      </div>

      {/* Main Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-4">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
                  setPage(0);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#0A2540] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search, Programme & Page Size Controls */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search reference, LagID, or resident name..."
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-8 text-xs text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(0);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={programmeFilter}
              onChange={(e) => {
                setProgrammeFilter(e.target.value);
                setPage(0);
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="">All Programmes</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.code}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(0);
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="mt-4 overflow-x-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" />
              <span className="text-xs">Loading service requests...</span>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Reference</th>
                  <th className="px-3 py-2.5">Resident</th>
                  <th className="px-3 py-2.5">Programme</th>
                  <th className="px-3 py-2.5">Submitted</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Reviewer</th>
                  <th className="px-3 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.items ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-3 py-10 text-center text-slate-500"
                    >
                      No service requests match your current filters.
                    </td>
                  </tr>
                ) : (
                  (data?.items ?? []).map((app) => (
                    <tr key={app.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3 font-mono font-semibold text-[#0A2540]">
                        {app.referenceNumber}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-slate-800">
                          {app.firstName} {app.lastName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {app.lagId}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        <p className="font-medium">{app.programme.name}</p>
                        <p className="font-mono text-[10px] text-slate-400">
                          {app.programme.code}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-slate-500">
                        {new Date(app.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-3">
                        <ApplicationStatusBadge status={app.status} />
                      </td>
                      <td className="px-3 py-3 text-slate-600">
                        {app.reviewedBy || '—'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-nowrap items-center gap-1.5 whitespace-nowrap">
                          {app.status === 'SUBMITTED' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleTransition(app.id, 'UNDER_REVIEW')
                              }
                              className="rounded bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-200"
                            >
                              Review
                            </button>
                          )}
                          {(app.status === 'SUBMITTED' ||
                            app.status === 'UNDER_REVIEW') &&
                            isSupervisor && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleTransition(app.id, 'APPROVED')
                                }
                                className="rounded bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-200"
                              >
                                Approve
                              </button>
                            )}
                          {app.status === 'APPROVED' && isSupervisor && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleTransition(app.id, 'COMPLETED')
                              }
                              className="inline-flex items-center gap-1 rounded bg-teal-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-700"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Complete
                            </button>
                          )}
                          {(app.status === 'SUBMITTED' ||
                            app.status === 'UNDER_REVIEW' ||
                            app.status === 'APPROVED') &&
                            isSupervisor && (
                              <button
                                type="button"
                                onClick={() => setRejectTarget(app)}
                                className="inline-flex items-center gap-1 rounded bg-rose-100 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-200"
                              >
                                <XCircle className="h-3 w-3" /> Reject
                              </button>
                            )}
                          {!isSupervisor &&
                            (app.status === 'UNDER_REVIEW' ||
                              app.status === 'APPROVED') && (
                              <span className="text-[11px] text-slate-400">
                                Requires Supervisor
                              </span>
                            )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
          <span>
            Showing page <strong>{(data?.page ?? 0) + 1}</strong> of{' '}
            <strong>{data?.totalPages ?? 1}</strong> ·{' '}
            <strong>{data?.totalElements ?? 0}</strong> matching requests
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={!data || page + 1 >= data.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <RejectReasonModal
        application={rejectTarget}
        isSubmitting={isRejecting}
        onClose={() => setRejectTarget(null)}
        onConfirm={async (id, reason) => {
          setIsRejecting(true);
          try {
            await handleTransition(id, 'REJECTED', reason);
            setRejectTarget(null);
          } finally {
            setIsRejecting(false);
          }
        }}
      />
    </div>
  );
}
