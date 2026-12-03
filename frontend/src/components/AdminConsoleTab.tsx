import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  ShieldAlert,
  Users,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { trustPassApi } from '../api/client';
import type { ApplicationStatus, ServiceApplication, StaffUser } from '../types';
import { RejectReasonModal } from './RejectReasonModal';
import { ApplicationStatusBadge } from './StatusBadge';

export function AdminConsoleTab({
  staffUser,
  onViewAllRequests,
}: {
  staffUser: StaffUser;
  onViewAllRequests: () => void;
}) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | ''>('');
  const [auditPage, setAuditPage] = useState(0);
  const [auditLimit, setAuditLimit] = useState(10);
  const [auditActionFilter, setAuditActionFilter] = useState('');
  const [rejectTarget, setRejectTarget] = useState<ServiceApplication | null>(
    null,
  );
  const [isRejecting, setIsRejecting] = useState(false);

  const { data: metrics } = useQuery({
    queryKey: ['metrics'],
    queryFn: trustPassApi.getMetrics,
  });

  const { data: applications = [] } = useQuery({
    queryKey: ['applications', statusFilter],
    queryFn: () =>
      trustPassApi.listApplications(statusFilter || undefined),
  });

  const isSupervisor = staffUser.role === 'ADMIN';

  const { data: auditPageData } = useQuery({
    queryKey: ['audit-logs', auditPage, auditLimit, auditActionFilter],
    queryFn: () =>
      trustPassApi.getAuditLogs(
        auditPage,
        auditLimit,
        auditActionFilter || undefined,
      ),
    enabled: isSupervisor,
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
            : `Transitioned to ${status}`),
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

  const recentQueue = applications.slice(0, 5);

  const SHORT_LABELS: Record<string, string> = {
    FOOD_RELIEF: 'Food',
    SME_MICROGRANT: 'SME',
    HEALTH_VOUCHER: 'Health',
    TRANSIT_SUBSIDY: 'Transit',
    HOUSING_AID: 'Housing',
    EDUCATION_BURSARY: 'Bursary',
  };

  const chartData = (metrics?.byProgramme ?? []).map((p) => ({
    ...p,
    shortLabel: SHORT_LABELS[p.code] || p.code,
  }));

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Total Applications</span>
            <Activity className="h-4 w-4 text-[#0A2540]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {metrics?.totalApplications ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Verified Residents</span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">
            {metrics?.uniqueVerifiedResidents ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Duplicates Blocked</span>
            <ShieldAlert className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">
            {metrics?.duplicatesBlocked ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Bulk Audits Run</span>
            <FileSpreadsheet className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {metrics?.batchRunsCount ?? 0}
          </p>
        </div>
      </div>

      {/* Chart + Review Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h3 className="text-sm font-bold text-slate-900">
            Applications by Programme
          </h3>
          <div className="mt-4 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
              >
                <XAxis
                  dataKey="shortLabel"
                  interval={0}
                  tick={{ fontSize: 11, fill: '#475569' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip
                  formatter={(value) => [value, 'Applications']}
                  labelFormatter={(label) => {
                    const found = chartData.find((d) => d.shortLabel === label);
                    return found ? found.name : String(label);
                  }}
                />
                <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Service Request Review Queue
              </h3>
              <p className="text-[11px] text-slate-500">
                Showing latest 5 requests · {metrics?.totalApplications ?? 0}{' '}
                total
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as ApplicationStatus | '')
                }
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="">All Statuses</option>
                <option value="SUBMITTED">SUBMITTED</option>
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="APPROVED">APPROVED</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="REJECTED">REJECTED</option>
              </select>
              <button
                type="button"
                onClick={onViewAllRequests}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0A2540] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0A2540]/90"
              >
                View All Requests
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Reference</th>
                  <th className="px-3 py-2">Resident</th>
                  <th className="px-3 py-2">Programme</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentQueue.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-8 text-center text-slate-500"
                    >
                      No service applications match this filter.
                    </td>
                  </tr>
                ) : (
                  recentQueue.map((app) => (
                    <tr key={app.id}>
                      <td className="px-3 py-2.5 font-mono font-semibold text-[#0A2540]">
                        {app.referenceNumber}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-medium text-slate-800">
                          {app.firstName} {app.lastName}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {app.lagId}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        {app.programme.code}
                      </td>
                      <td className="px-3 py-2.5">
                        <ApplicationStatusBadge status={app.status} />
                      </td>
                      <td className="px-3 py-2.5">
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
          </div>
        </div>
      </div>

      {/* Immutable Audit Log (Supervisor Only) */}
      {isSupervisor ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Immutable Security & LagID Telemetry Audit Trail
              </h3>
              <p className="text-xs text-slate-500">
                Total recorded events:{' '}
                <strong className="text-slate-800">
                  {auditPageData?.totalElements ?? 0}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditActionFilter}
                onChange={(e) => {
                  setAuditActionFilter(e.target.value);
                  setAuditPage(0);
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="">All Actions</option>
                <option value="LAGID_VERIFY_SINGLE">LAGID_VERIFY_SINGLE</option>
                <option value="LAGID_VERIFY_BATCH">LAGID_VERIFY_BATCH</option>
                <option value="LAGID_DIRECTORY_LIST">LAGID_DIRECTORY_LIST</option>
                <option value="APPLICATION_SUBMITTED">APPLICATION_SUBMITTED</option>
                <option value="APPLICATION_DUPLICATE_BLOCKED">
                  APPLICATION_DUPLICATE_BLOCKED
                </option>
                <option value="APPLICATION_STATUS_UPDATED">
                  APPLICATION_STATUS_UPDATED
                </option>
                <option value="STAFF_LOGIN_SUCCESS">STAFF_LOGIN_SUCCESS</option>
                <option value="STAFF_LOGIN_FAILED">STAFF_LOGIN_FAILED</option>
              </select>

              <select
                value={auditLimit}
                onChange={(e) => {
                  setAuditLimit(Number(e.target.value));
                  setAuditPage(0);
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value={10}>10 / page</option>
                <option value={20}>20 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Timestamp</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">LagID / Ref</th>
                  <th className="px-3 py-2">HTTP</th>
                  <th className="px-3 py-2">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(auditPageData?.items ?? []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-6 text-center text-slate-500"
                    >
                      No audit events match the selected filter.
                    </td>
                  </tr>
                ) : (
                  (auditPageData?.items ?? []).map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 font-mono font-semibold text-slate-800">
                        {log.action}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{log.actor}</td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {log.referenceNumber || log.lagId || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono">
                        {log.statusCode ?? '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-500">
                        {log.latencyMs != null ? `${log.latencyMs}ms` : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Page <strong>{(auditPageData?.page ?? 0) + 1}</strong> of{' '}
              <strong>{auditPageData?.totalPages ?? 1}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={auditPage === 0}
                onClick={() => setAuditPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={
                  !auditPageData ||
                  auditPage + 1 >= auditPageData.totalPages
                }
                onClick={() => setAuditPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
          <strong>Separation of Duties:</strong> Bulk Beneficiary Audits, Final
          Disbursement Approval/Completion, and the System Security Audit Trail
          are restricted to the <strong>Supervisor (ADMIN)</strong> role.
        </div>
      )}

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
