import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  QrCode,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { trustPassApi } from '../api/client';
import type { StaffUser } from '../types';

interface LandingPageProps {
  staffUser: StaffUser | null;
  onStartVerify: (programmeCode?: string) => void;
  onStartTrack: () => void;
  onOpenStaffPortal: () => void;
}

export function LandingPage({
  staffUser,
  onStartVerify,
  onStartTrack,
  onOpenStaffPortal,
}: LandingPageProps) {
  const { data: programmes = [] } = useQuery({
    queryKey: ['programmes'],
    queryFn: trustPassApi.getProgrammes,
  });

  return (
    <div className="space-y-10">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0A2540] via-[#0F3257] to-[#064E3B] px-6 py-10 text-white shadow-lg sm:px-10 sm:py-14">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/30">
            <ShieldCheck className="h-3.5 w-3.5" />
            Official LagID-Powered Digital Service Gateway
          </div>

          <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">
            One Verified LagID.
            <span className="block text-emerald-300">
              Faster, Accountable Public Services.
            </span>
          </h2>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Lagos TrustPass connects verified Lagos State residents to essential
            welfare, healthcare, transit, and SME support programmes—eliminating
            repeated paperwork, blocking duplicate applications, and empowering
            agencies with bulk LagID reconciliation.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onStartVerify()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-400"
            >
              Verify LagID & Apply
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onStartTrack}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/20"
            >
              <Search className="h-4 w-4" />
              Track Application
            </button>

            <button
              type="button"
              onClick={onOpenStaffPortal}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/40 bg-slate-900/40 px-5 py-3 text-sm font-semibold text-emerald-200 transition hover:bg-slate-900/60"
            >
              <Lock className="h-4 w-4" />
              {staffUser ? 'Open Staff Console' : 'Agency / Staff Sign In'}
            </button>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">
            1. Live LagID KYC Check
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Residents verify once using their LagID against the official LagID
            verification API. Inactive or invalid IDs are stopped before
            submission.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0A2540]">
            <QrCode className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">
            2. Duplicate Guard & QR Pass
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Each verified LagID can hold one active request per programme.
            Approved submissions receive a unique reference number and QR
            TrustPass receipt.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-base font-bold text-slate-900">
            3. Protected Agency Bulk Audit
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Authenticated agency supervisors audit up to 100 beneficiary LagIDs
            at once, review cases, and inspect an immutable security audit
            trail.
          </p>
        </div>
      </section>

      {/* Active Lagos Programmes */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              Active Lagos State Programmes
            </h3>
            <p className="text-xs text-slate-500">
              Select any programme below to verify your LagID and submit a
              request.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartVerify()}
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            Go to Resident Portal →
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {programmes.map((prog) => (
            <div
              key={prog.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 p-4 transition hover:border-emerald-300 hover:bg-emerald-50/30"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {prog.category}
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <h4 className="mt-2.5 text-sm font-bold text-slate-900">
                  {prog.name}
                </h4>
                <p className="mt-1 text-xs text-slate-600">
                  {prog.description}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Building2 className="h-3.5 w-3.5" />
                  {prog.agency.split('(')[0].trim()}
                </span>
                <button
                  type="button"
                  onClick={() => onStartVerify(prog.code)}
                  className="text-xs font-bold text-[#0A2540] hover:text-emerald-700"
                >
                  Apply →
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
